import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { MESSAGE_RETENTION_MS, MS_PER_DAY } from '../../messaging/retention';
import { LocalJsonContentStore } from './local-store';

let tempDir: string | null = null;
const NOW = Date.parse('2026-12-08T12:00:00.000Z');

afterEach(async () => {
	if (tempDir) {
		await rm(tempDir, { recursive: true, force: true });
		tempDir = null;
	}
});

describe('LocalJsonContentStore resilience', () => {
	it('seeds defaults when file does not exist', async () => {
		tempDir = await mkdtemp(join(tmpdir(), 'erez-store-'));
		const filePath = join(tempDir, 'content.json');
		const store = new LocalJsonContentStore(filePath);

		const content = await store.getSiteContent();
		expect(content.profile.domain).toBe('erez.ac');
		const persisted = await readFile(filePath, 'utf8');
		expect(persisted).toContain('erez.ac');
	});

	it('throws instead of overwriting corrupt local JSON data', async () => {
		tempDir = await mkdtemp(join(tmpdir(), 'erez-store-'));
		const filePath = join(tempDir, 'content.json');
		await writeFile(filePath, '{ invalid json', 'utf8');

		const store = new LocalJsonContentStore(filePath);
		await expect(store.getSiteContent()).rejects.toThrow();

		// Original corrupt file is preserved intact for manual recovery
		const raw = await readFile(filePath, 'utf8');
		expect(raw).toBe('{ invalid json');
	});

	it('persists contact messages newest-first without exposing them on public SiteContent', async () => {
		tempDir = await mkdtemp(join(tmpdir(), 'erez-store-'));
		const filePath = join(tempDir, 'content.json');
		const store = new LocalJsonContentStore(filePath);

		await store.saveMessage({
			id: 'msg-1',
			name: '',
			contact: '@first',
			contactType: 'handle',
			message: 'First message body',
			locale: 'en',
			read: false,
			createdAt: '2026-12-07T08:00:00.000Z'
		});
		await store.saveMessage({
			id: 'msg-2',
			name: 'Ada',
			contact: 'ada@example.com',
			contactType: 'email',
			message: 'Second message body',
			locale: 'fi',
			read: false,
			createdAt: '2026-12-07T10:00:00.000Z'
		});

		const messages = await store.getMessages(NOW);
		expect(messages.map((m) => m.id)).toEqual(['msg-2', 'msg-1']);

		expect(await store.setMessageRead('msg-2', true, NOW)).toBe(true);
		expect((await store.getMessages(NOW))[0]?.read).toBe(true);

		// Updating site content must preserve messages while excluding them from SiteContent
		const site = await store.getSiteContent();
		expect('messages' in site).toBe(false);
		await store.saveProfile({ ...site.profile, name: 'Konsta Updated' });
		expect((await store.getMessages(NOW)).length).toBe(2);

		await store.deleteMessage('msg-1');
		expect((await store.getMessages(NOW)).map((m) => m.id)).toEqual(['msg-2']);
	});

	it('supports batch mark-read and batch delete atomically on contact messages', async () => {
		tempDir = await mkdtemp(join(tmpdir(), 'erez-store-'));
		const filePath = join(tempDir, 'content.json');
		const store = new LocalJsonContentStore(filePath);

		for (const [id, read, createdAt] of [
			['m1', false, '2026-12-07T08:00:00.000Z'],
			['m2', true, '2026-12-07T09:00:00.000Z'],
			['m3', false, '2026-12-07T10:00:00.000Z']
		] as const) {
			await store.saveMessage({
				id,
				name: `Sender ${id}`,
				contact: `${id}@example.com`,
				contactType: 'email',
				message: `Body for ${id}`,
				locale: 'en',
				read,
				createdAt
			});
		}

		// Marks only unread target messages and deduplicates / ignores missing IDs
		expect(await store.setMessagesRead(['m1', 'm1', 'm2', 'missing'], true, NOW)).toBe(1);
		const afterMark = await store.getMessages(NOW);
		expect(afterMark.find((m) => m.id === 'm1')?.read).toBe(true);
		expect(afterMark.find((m) => m.id === 'm3')?.read).toBe(false);

		expect(await store.deleteMessages([])).toBe(0);
		expect(await store.deleteMessages(['m1', 'm3', 'missing'])).toBe(2);
		expect((await store.getMessages(NOW)).map((m) => m.id)).toEqual(['m2']);
	});

	it('automatically deletes messages over 1 year old on read, purge, and read toggles without concurrent write races', async () => {
		tempDir = await mkdtemp(join(tmpdir(), 'erez-store-'));
		const filePath = join(tempDir, 'content.json');
		const store = new LocalJsonContentStore(filePath);

		await store.saveMessage({
			id: 'recent',
			name: 'Recent',
			contact: 'recent@example.com',
			contactType: 'email',
			message: 'Recent message within 1 year',
			locale: 'en',
			read: false,
			createdAt: new Date(NOW - 10 * MS_PER_DAY).toISOString()
		});
		await store.saveMessage({
			id: 'boundary',
			name: 'Boundary',
			contact: 'boundary@example.com',
			contactType: 'email',
			message: 'Exactly 365 days old',
			locale: 'en',
			read: false,
			createdAt: new Date(NOW - MESSAGE_RETENTION_MS).toISOString()
		});
		await store.saveMessage({
			id: 'expired',
			name: 'Expired',
			contact: 'expired@example.com',
			contactType: 'email',
			message: 'Strictly over 365 days old',
			locale: 'en',
			read: false,
			createdAt: new Date(NOW - MESSAGE_RETENTION_MS - 1).toISOString()
		});

		// Concurrent reads (like /admin/+layout.server.ts + /admin/messages/+page.server.ts) serialize safely
		const [first, second] = await Promise.all([store.getMessages(NOW), store.getMessages(NOW)]);
		expect(first.map((m) => m.id)).toEqual(['recent', 'boundary']);
		expect(second.map((m) => m.id)).toEqual(['recent', 'boundary']);

		// Expired message is permanently gone from the JSON file on disk
		const persisted = JSON.parse(await readFile(filePath, 'utf8')) as {
			messages: Array<{ id: string }>;
		};
		expect(persisted.messages.map((m) => m.id)).toEqual(['recent', 'boundary']);

		// Explicit purgeExpiredMessages removes newly seeded expired entries and returns exact count
		await store.saveMessage({
			id: 'old-1',
			name: 'Old 1',
			contact: 'old1@example.com',
			contactType: 'email',
			message: 'Older than one year',
			locale: 'en',
			read: false,
			createdAt: new Date(NOW - 400 * MS_PER_DAY).toISOString()
		});
		expect(await store.purgeExpiredMessages(NOW)).toBe(1);
		expect(await store.purgeExpiredMessages(NOW)).toBe(0);

		// setMessageRead / setMessagesRead remove expired entries instead of toggling them
		await store.saveMessage({
			id: 'old-toggle',
			name: 'Old Toggle',
			contact: 'oldtoggle@example.com',
			contactType: 'email',
			message: 'Expired before toggle',
			locale: 'en',
			read: false,
			createdAt: new Date(NOW - 370 * MS_PER_DAY).toISOString()
		});
		expect(await store.setMessageRead('old-toggle', true, NOW)).toBe(false);

		await store.saveMessage({
			id: 'old-bulk',
			name: 'Old Bulk',
			contact: 'oldbulk@example.com',
			contactType: 'email',
			message: 'Expired before bulk toggle',
			locale: 'en',
			read: false,
			createdAt: new Date(NOW - 370 * MS_PER_DAY).toISOString()
		});
		expect(await store.setMessagesRead(['old-bulk', 'recent'], true, NOW)).toBe(1);
		expect((await store.getMessages(NOW)).map((m) => m.id)).toEqual(['recent', 'boundary']);
	});
});
