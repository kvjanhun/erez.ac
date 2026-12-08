import type { SiteContent } from '$lib/schemas/content';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDefaultContent } from './defaults';
import {
	type ContentStore,
	MESSAGE_PURGE_INTERVAL_MS,
	getCachedSiteContent,
	getFreshSiteContent,
	invalidateContentCache,
	purgeExpiredMessagesIfDue,
	setContentStoreForTests
} from './repository';

function createDeferred<T>() {
	let resolve!: (value: T) => void;
	let reject!: (reason?: unknown) => void;
	const promise = new Promise<T>((res, rej) => {
		resolve = res;
		reject = rej;
	});
	return { promise, resolve, reject };
}

function createStubStore(
	getSiteContent: () => Promise<SiteContent>,
	purgeExpiredMessages?: (now?: number) => Promise<number>
): ContentStore {
	const unimplemented = async () => {
		throw new Error('Unexpected store method call in cache test');
	};
	return {
		getSiteContent,
		saveProfile: unimplemented,
		saveProject: unimplemented,
		deleteProject: unimplemented,
		saveGalleryItem: unimplemented,
		deleteGalleryItem: unimplemented,
		saveStackGroup: unimplemented,
		deleteStackGroup: unimplemented,
		getMessages: unimplemented,
		saveMessage: unimplemented,
		setMessageRead: unimplemented,
		setMessagesRead: unimplemented,
		deleteMessage: unimplemented,
		deleteMessages: unimplemented,
		purgeExpiredMessages: purgeExpiredMessages ?? unimplemented
	};
}

afterEach(() => {
	setContentStoreForTests(null);
});

describe('content repository cache invalidation', () => {
	it('does not let a stale in-flight cached load re-poison the cache or clobber a newer load', async () => {
		const staleRead = createDeferred<SiteContent>();
		const freshRead = createDeferred<SiteContent>();
		const getSiteContent = vi
			.fn<() => Promise<SiteContent>>()
			.mockReturnValueOnce(staleRead.promise)
			.mockReturnValueOnce(freshRead.promise);

		setContentStoreForTests(createStubStore(getSiteContent));

		const staleContent = createDefaultContent();
		staleContent.profile.name = 'Stale Before Save';
		const freshContent = createDefaultContent();
		freshContent.profile.name = 'Fresh After Save';

		// Start initial public read while cache is cold
		const firstCall = getCachedSiteContent();
		expect(getSiteContent).toHaveBeenCalledTimes(1);

		// Concurrent admin mutation invalidates cache before first read resolves
		invalidateContentCache();

		// A newer read starts after invalidation
		const secondCall = getCachedSiteContent();
		expect(getSiteContent).toHaveBeenCalledTimes(2);

		// Stale read settles first; it must neither populate cachedContent nor clear secondCall's inflightLoad
		staleRead.resolve(staleContent);
		expect((await firstCall).profile.name).toBe('Stale Before Save');

		// Third caller while secondCall is still in flight should coalesce onto secondCall (no 3rd store hit)
		const thirdCall = getCachedSiteContent();
		expect(getSiteContent).toHaveBeenCalledTimes(2);

		freshRead.resolve(freshContent);
		expect((await secondCall).profile.name).toBe('Fresh After Save');
		expect((await thirdCall).profile.name).toBe('Fresh After Save');

		// Subsequent cached read serves the fresh value without hitting the store again
		expect((await getCachedSiteContent()).profile.name).toBe('Fresh After Save');
		expect(getSiteContent).toHaveBeenCalledTimes(2);
	});

	it('does not let an older getFreshSiteContent() call re-populate the cache after invalidation', async () => {
		const olderFreshRead = createDeferred<SiteContent>();
		const staleContent = createDefaultContent();
		staleContent.profile.sections.projects = true;

		const updatedContent = createDefaultContent();
		updatedContent.profile.sections.projects = false;

		const getSiteContent = vi
			.fn<() => Promise<SiteContent>>()
			.mockReturnValueOnce(olderFreshRead.promise)
			.mockResolvedValueOnce(updatedContent);

		setContentStoreForTests(createStubStore(getSiteContent));

		const inflightFresh = getFreshSiteContent();
		invalidateContentCache();

		olderFreshRead.resolve(staleContent);
		expect((await inflightFresh).profile.sections.projects).toBe(true);

		// Cache must remain empty after invalidation so the next public read fetches updatedContent
		const loaded = await getCachedSiteContent();
		expect(loaded.profile.sections.projects).toBe(false);
		expect(getSiteContent).toHaveBeenCalledTimes(2);
	});

	it('recovers cleanly after a rejected load without leaving a broken inflight promise', async () => {
		const recovered = createDefaultContent();
		recovered.profile.name = 'Recovered';

		const getSiteContent = vi
			.fn<() => Promise<SiteContent>>()
			.mockRejectedValueOnce(new Error('Transient Firestore error'))
			.mockResolvedValueOnce(recovered);

		setContentStoreForTests(createStubStore(getSiteContent));

		await expect(getCachedSiteContent()).rejects.toThrow('Transient Firestore error');
		expect((await getCachedSiteContent()).profile.name).toBe('Recovered');
		expect(getSiteContent).toHaveBeenCalledTimes(2);
	});
});

describe('throttled message expiration sweep', () => {
	it('coalesces concurrent sweeps, throttles within the interval, and retries after errors', async () => {
		const firstPurge = createDeferred<number>();
		const purgeExpiredMessages = vi
			.fn<(now?: number) => Promise<number>>()
			.mockReturnValueOnce(firstPurge.promise)
			.mockRejectedValueOnce(new Error('Transient purge failure'))
			.mockResolvedValueOnce(3);

		setContentStoreForTests(
			createStubStore(async () => createDefaultContent(), purgeExpiredMessages)
		);

		const t0 = Date.parse('2026-12-08T12:00:00.000Z');
		const p1 = purgeExpiredMessagesIfDue(t0);
		const p2 = purgeExpiredMessagesIfDue(t0 + 1000);
		expect(purgeExpiredMessages).toHaveBeenCalledTimes(1);

		firstPurge.resolve(2);
		expect(await p1).toBe(2);
		expect(await p2).toBe(2);

		// Within the 6-hour interval: skipped with zero store hits
		expect(await purgeExpiredMessagesIfDue(t0 + MESSAGE_PURGE_INTERVAL_MS - 1)).toBe(0);
		expect(purgeExpiredMessages).toHaveBeenCalledTimes(1);

		// Once the interval elapses, a transient failure logs cleanly and does not advance the throttle
		const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
		const t1 = t0 + MESSAGE_PURGE_INTERVAL_MS;
		expect(await purgeExpiredMessagesIfDue(t1)).toBe(0);
		expect(errSpy).toHaveBeenCalledTimes(1);
		errSpy.mockRestore();

		// Immediate retry after failure succeeds
		expect(await purgeExpiredMessagesIfDue(t1 + 1000)).toBe(3);
		expect(purgeExpiredMessages).toHaveBeenCalledTimes(3);
	});
});
