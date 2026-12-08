import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { isMessageExpired } from '$lib/messaging/retention';
import {
	type ContactMessage,
	type GalleryItem,
	type Profile,
	type Project,
	type SiteContent,
	type StackGroup,
	contactMessageSchema,
	siteContentSchema
} from '$lib/schemas/content';
import { z } from 'zod';
import { createDefaultContent } from './defaults';
import type { ContentStore } from './repository';

const localStoreFileSchema = siteContentSchema.extend({
	messages: z.array(contactMessageSchema).default([])
});
type LocalStoreFile = z.infer<typeof localStoreFileSchema>;

export class LocalJsonContentStore implements ContentStore {
	private readonly filePath: string;
	private pendingOp: Promise<void> = Promise.resolve();

	constructor(filePath = resolve(process.cwd(), 'data/local-dev.json')) {
		this.filePath = filePath;
	}

	/** Serialize local JSON file operations to avoid concurrent read-modify-write races. */
	private enqueue<T>(op: () => Promise<T>): Promise<T> {
		const run = this.pendingOp.then(op, op);
		this.pendingOp = run.then(
			() => undefined,
			() => undefined
		);
		return run;
	}

	private async readAll(): Promise<LocalStoreFile> {
		let raw: string;
		try {
			raw = await readFile(this.filePath, 'utf8');
		} catch (err) {
			if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') {
				const seeded: LocalStoreFile = { ...createDefaultContent(), messages: [] };
				await this.writeAll(seeded);
				return seeded;
			}
			throw err;
		}
		return localStoreFileSchema.parse(JSON.parse(raw));
	}

	private async writeAll(content: LocalStoreFile): Promise<void> {
		const validated = localStoreFileSchema.parse(content);
		await mkdir(dirname(this.filePath), { recursive: true });
		await writeFile(this.filePath, `${JSON.stringify(validated, null, 2)}\n`, 'utf8');
	}

	getSiteContent(): Promise<SiteContent> {
		return this.enqueue(async () => {
			const data = await this.readAll();
			return {
				profile: data.profile,
				projects: [...data.projects].sort((a, b) => a.sortOrder - b.sortOrder),
				gallery: [...data.gallery].sort((a, b) => a.sortOrder - b.sortOrder),
				stack: [...data.stack].sort((a, b) => a.sortOrder - b.sortOrder)
			};
		});
	}

	saveProfile(profile: Profile): Promise<void> {
		return this.enqueue(async () => {
			const data = await this.readAll();
			data.profile = profile;
			await this.writeAll(data);
		});
	}

	saveProject(project: Project): Promise<void> {
		return this.enqueue(async () => {
			const data = await this.readAll();
			const idx = data.projects.findIndex((p) => p.id === project.id);
			if (idx >= 0) {
				data.projects[idx] = project;
			} else {
				data.projects.push(project);
			}
			await this.writeAll(data);
		});
	}

	deleteProject(id: string): Promise<void> {
		return this.enqueue(async () => {
			const data = await this.readAll();
			data.projects = data.projects.filter((p) => p.id !== id);
			await this.writeAll(data);
		});
	}

	saveGalleryItem(item: GalleryItem): Promise<void> {
		return this.enqueue(async () => {
			const data = await this.readAll();
			const idx = data.gallery.findIndex((g) => g.id === item.id);
			if (idx >= 0) {
				data.gallery[idx] = item;
			} else {
				data.gallery.push(item);
			}
			await this.writeAll(data);
		});
	}

	deleteGalleryItem(id: string): Promise<void> {
		return this.enqueue(async () => {
			const data = await this.readAll();
			data.gallery = data.gallery.filter((g) => g.id !== id);
			await this.writeAll(data);
		});
	}

	saveStackGroup(group: StackGroup): Promise<void> {
		return this.enqueue(async () => {
			const data = await this.readAll();
			const idx = data.stack.findIndex((s) => s.id === group.id);
			if (idx >= 0) {
				data.stack[idx] = group;
			} else {
				data.stack.push(group);
			}
			await this.writeAll(data);
		});
	}

	deleteStackGroup(id: string): Promise<void> {
		return this.enqueue(async () => {
			const data = await this.readAll();
			data.stack = data.stack.filter((s) => s.id !== id);
			await this.writeAll(data);
		});
	}

	getMessages(now = Date.now()): Promise<ContactMessage[]> {
		return this.enqueue(async () => {
			const data = await this.readAll();
			const retained = data.messages.filter((m) => !isMessageExpired(m.createdAt, now));
			if (retained.length !== data.messages.length) {
				data.messages = retained;
				await this.writeAll(data);
			}
			return [...retained].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
		});
	}

	saveMessage(message: ContactMessage): Promise<void> {
		return this.enqueue(async () => {
			const validated = contactMessageSchema.parse(message);
			const data = await this.readAll();
			const idx = data.messages.findIndex((m) => m.id === validated.id);
			if (idx >= 0) {
				data.messages[idx] = validated;
			} else {
				data.messages.push(validated);
			}
			await this.writeAll(data);
		});
	}

	setMessageRead(id: string, read: boolean, now = Date.now()): Promise<boolean> {
		return this.enqueue(async () => {
			const data = await this.readAll();
			const idx = data.messages.findIndex((m) => m.id === id);
			if (idx < 0) return false;
			const existing = data.messages[idx];
			if (!existing) return false;
			if (isMessageExpired(existing.createdAt, now)) {
				data.messages.splice(idx, 1);
				await this.writeAll(data);
				return false;
			}
			data.messages[idx] = { ...existing, read };
			await this.writeAll(data);
			return true;
		});
	}

	setMessagesRead(ids: string[], read: boolean, now = Date.now()): Promise<number> {
		return this.enqueue(async () => {
			const targetIds = new Set(ids.map((id) => id.trim()).filter(Boolean));
			if (targetIds.size === 0) return 0;

			const data = await this.readAll();
			let updated = 0;
			let purged = 0;
			const nextMessages: ContactMessage[] = [];

			for (const msg of data.messages) {
				if (isMessageExpired(msg.createdAt, now)) {
					purged += 1;
					continue;
				}
				if (targetIds.has(msg.id) && msg.read !== read) {
					updated += 1;
					nextMessages.push({ ...msg, read });
				} else {
					nextMessages.push(msg);
				}
			}

			if (updated > 0 || purged > 0) {
				data.messages = nextMessages;
				await this.writeAll(data);
			}
			return updated;
		});
	}

	deleteMessage(id: string): Promise<void> {
		return this.enqueue(async () => {
			const data = await this.readAll();
			data.messages = data.messages.filter((m) => m.id !== id);
			await this.writeAll(data);
		});
	}

	deleteMessages(ids: string[]): Promise<number> {
		return this.enqueue(async () => {
			const targetIds = new Set(ids.map((id) => id.trim()).filter(Boolean));
			if (targetIds.size === 0) return 0;

			const data = await this.readAll();
			const before = data.messages.length;
			data.messages = data.messages.filter((m) => !targetIds.has(m.id));
			const deleted = before - data.messages.length;
			if (deleted > 0) {
				await this.writeAll(data);
			}
			return deleted;
		});
	}

	purgeExpiredMessages(now = Date.now()): Promise<number> {
		return this.enqueue(async () => {
			const data = await this.readAll();
			const retained = data.messages.filter((m) => !isMessageExpired(m.createdAt, now));
			const deleted = data.messages.length - retained.length;
			if (deleted > 0) {
				data.messages = retained;
				await this.writeAll(data);
			}
			return deleted;
		});
	}
}
