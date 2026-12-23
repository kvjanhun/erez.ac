import { createDefaultContent } from '$lib/server/content/defaults';
import { type ContentStore, setContentStoreForTests } from '$lib/server/content/repository';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { load } from './+layout.server';

function makeStubStore(): ContentStore {
	const content = createDefaultContent();
	return {
		getSiteContent: async () => content,
		saveProfile: async () => {},
		saveProject: async () => {},
		deleteProject: async () => {},
		saveGalleryItem: async () => {},
		deleteGalleryItem: async () => {},
		saveStackGroup: async () => {},
		deleteStackGroup: async () => {},
		getMessages: async () => [],
		getUnreadMessageCount: async () => 0,
		saveMessage: async () => {},
		setMessageRead: async () => false,
		setMessagesRead: async () => 0,
		deleteMessage: async () => {},
		deleteMessages: async () => 0
	};
}

describe('public layout server load cache headers', () => {
	afterEach(() => {
		setContentStoreForTests(null);
	});

	it('sets must-revalidate without stale-while-revalidate on SSR HTML responses', async () => {
		setContentStoreForTests(makeStubStore());
		const setHeaders = vi.fn();

		const res = await load({
			params: {},
			url: new URL('https://erez.ac/projects'),
			isDataRequest: false,
			setHeaders
		} as unknown as Parameters<typeof load>[0]);

		expect(setHeaders).toHaveBeenCalledWith({
			'cache-control': 'public, max-age=0, must-revalidate'
		});
		expect(res && 'content' in res && 'gallery' in res.content).toBe(false);
	});

	it('does not overwrite SvelteKit no-store cache-control on __data.json requests', async () => {
		setContentStoreForTests(makeStubStore());
		const setHeaders = vi.fn();

		await load({
			params: {},
			url: new URL('https://erez.ac/projects'),
			isDataRequest: true,
			setHeaders
		} as unknown as Parameters<typeof load>[0]);

		expect(setHeaders).not.toHaveBeenCalled();
	});
});
