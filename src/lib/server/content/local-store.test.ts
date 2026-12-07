import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { LocalJsonContentStore } from './local-store';

let tempDir: string | null = null;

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

		const messages = await store.getMessages();
		expect(messages.map((m) => m.id)).toEqual(['msg-2', 'msg-1']);

		expect(await store.setMessageRead('msg-2', true)).toBe(true);
		expect((await store.getMessages())[0]?.read).toBe(true);

		// Updating site content must preserve messages while excluding them from SiteContent
		const site = await store.getSiteContent();
		expect('messages' in site).toBe(false);
		await store.saveProfile({ ...site.profile, name: 'Konsta Updated' });
		expect((await store.getMessages()).length).toBe(2);

		await store.deleteMessage('msg-1');
		expect((await store.getMessages()).map((m) => m.id)).toEqual(['msg-2']);
	});
});
