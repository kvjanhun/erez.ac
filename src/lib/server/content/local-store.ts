import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import {
	type GalleryItem,
	type Profile,
	type Project,
	type SiteContent,
	type StackGroup,
	siteContentSchema
} from '$lib/schemas/content';
import { createDefaultContent } from './defaults';
import type { ContentStore } from './repository';

export class LocalJsonContentStore implements ContentStore {
	private readonly filePath: string;

	constructor(filePath = resolve(process.cwd(), 'data/local-dev.json')) {
		this.filePath = filePath;
	}

	private async readAll(): Promise<SiteContent> {
		let raw: string;
		try {
			raw = await readFile(this.filePath, 'utf8');
		} catch (err) {
			if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') {
				const seeded = createDefaultContent();
				await this.writeAll(seeded);
				return seeded;
			}
			throw err;
		}
		return siteContentSchema.parse(JSON.parse(raw));
	}

	private async writeAll(content: SiteContent): Promise<void> {
		const validated = siteContentSchema.parse(content);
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
}
