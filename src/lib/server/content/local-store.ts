import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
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

	constructor(filePath = resolve(process.cwd(), 'data/local-dev.json')) {
		this.filePath = filePath;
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

	async getSiteContent(): Promise<SiteContent> {
		const data = await this.readAll();
		return {
			profile: data.profile,
			projects: [...data.projects].sort((a, b) => a.sortOrder - b.sortOrder),
			gallery: [...data.gallery].sort((a, b) => a.sortOrder - b.sortOrder),
			stack: [...data.stack].sort((a, b) => a.sortOrder - b.sortOrder)
		};
	}

	async saveProfile(profile: Profile): Promise<void> {
		const data = await this.readAll();
		data.profile = profile;
		await this.writeAll(data);
	}

	async saveProject(project: Project): Promise<void> {
		const data = await this.readAll();
		const idx = data.projects.findIndex((p) => p.id === project.id);
		if (idx >= 0) {
			data.projects[idx] = project;
		} else {
			data.projects.push(project);
		}
		await this.writeAll(data);
	}

	async deleteProject(id: string): Promise<void> {
		const data = await this.readAll();
		data.projects = data.projects.filter((p) => p.id !== id);
		await this.writeAll(data);
	}

	async saveGalleryItem(item: GalleryItem): Promise<void> {
		const data = await this.readAll();
		const idx = data.gallery.findIndex((g) => g.id === item.id);
		if (idx >= 0) {
			data.gallery[idx] = item;
		} else {
			data.gallery.push(item);
		}
		await this.writeAll(data);
	}

	async deleteGalleryItem(id: string): Promise<void> {
		const data = await this.readAll();
		data.gallery = data.gallery.filter((g) => g.id !== id);
		await this.writeAll(data);
	}

	async saveStackGroup(group: StackGroup): Promise<void> {
		const data = await this.readAll();
		const idx = data.stack.findIndex((s) => s.id === group.id);
		if (idx >= 0) {
			data.stack[idx] = group;
		} else {
			data.stack.push(group);
		}
		await this.writeAll(data);
	}

	async deleteStackGroup(id: string): Promise<void> {
		const data = await this.readAll();
		data.stack = data.stack.filter((s) => s.id !== id);
		await this.writeAll(data);
	}

	async getMessages(): Promise<ContactMessage[]> {
		const data = await this.readAll();
		return [...data.messages].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
	}

	async saveMessage(message: ContactMessage): Promise<void> {
		const validated = contactMessageSchema.parse(message);
		const data = await this.readAll();
		const idx = data.messages.findIndex((m) => m.id === validated.id);
		if (idx >= 0) {
			data.messages[idx] = validated;
		} else {
			data.messages.push(validated);
		}
		await this.writeAll(data);
	}

	async setMessageRead(id: string, read: boolean): Promise<boolean> {
		const data = await this.readAll();
		const idx = data.messages.findIndex((m) => m.id === id);
		if (idx < 0) return false;
		const existing = data.messages[idx];
		if (!existing) return false;
		data.messages[idx] = { ...existing, read };
		await this.writeAll(data);
		return true;
	}

	async setMessagesRead(ids: string[], read: boolean): Promise<number> {
		const targetIds = new Set(ids.map((id) => id.trim()).filter(Boolean));
		if (targetIds.size === 0) return 0;

		const data = await this.readAll();
		let updated = 0;
		data.messages = data.messages.map((msg) => {
			if (!targetIds.has(msg.id) || msg.read === read) return msg;
			updated += 1;
			return { ...msg, read };
		});
		if (updated > 0) {
			await this.writeAll(data);
		}
		return updated;
	}

	async deleteMessage(id: string): Promise<void> {
		const data = await this.readAll();
		data.messages = data.messages.filter((m) => m.id !== id);
		await this.writeAll(data);
	}

	async deleteMessages(ids: string[]): Promise<number> {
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
	}
}
