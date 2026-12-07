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
});
