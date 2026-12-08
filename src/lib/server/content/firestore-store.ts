import {
	type ContactMessage,
	type GalleryItem,
	type Profile,
	type Project,
	type SiteContent,
	type StackGroup,
	contactMessageSchema,
	galleryItemSchema,
	profileSchema,
	projectSchema,
	stackGroupSchema
} from '$lib/schemas/content';
import { Firestore } from '@google-cloud/firestore';
import { createDefaultContent } from './defaults';
import type { ContentStore } from './repository';

const FIRESTORE_BATCH_LIMIT = 500;

/**
 * Granular Firestore document layout (no monolithic blob):
 * - site/profile
 * - projects/{slug}
 * - gallery/{id}
 * - stack/{id}
 * - messages/{id} (admin-only inbox; never included in public SiteContent)
 */
export class FirestoreContentStore implements ContentStore {
	private readonly db: Firestore;

	constructor(projectIdOrDb?: string | Firestore) {
		if (projectIdOrDb && typeof projectIdOrDb !== 'string') {
			this.db = projectIdOrDb;
		} else {
			this.db = new Firestore(projectIdOrDb ? { projectId: projectIdOrDb } : {});
		}
	}

	async getSiteContent(): Promise<SiteContent> {
		const defaults = createDefaultContent();

		const [profileSnap, projectsSnap, gallerySnap, stackSnap] = await Promise.all([
			this.db.collection('site').doc('profile').get(),
			this.db.collection('projects').orderBy('sortOrder', 'asc').get(),
			this.db.collection('gallery').orderBy('sortOrder', 'asc').get(),
			this.db.collection('stack').orderBy('sortOrder', 'asc').get()
		]);

		// First-boot auto-seed if Firestore is completely empty
		if (!profileSnap.exists && projectsSnap.empty && stackSnap.empty) {
			await this.seedDefaults(defaults);
			return defaults;
		}

		let profile = defaults.profile;
		if (profileSnap.exists) {
			const parsedProfile = profileSchema.safeParse(profileSnap.data());
			if (parsedProfile.success) {
				profile = parsedProfile.data;
			} else {
				console.error(
					'[firestore] invalid site/profile document, falling back to default:',
					parsedProfile.error.issues
				);
			}
		}

		const projects: Project[] = [];
		for (const doc of projectsSnap.docs) {
			const parsed = projectSchema.safeParse({ ...doc.data(), id: doc.id });
			if (parsed.success) {
				projects.push(parsed.data);
			} else {
				console.error(`[firestore] skipping invalid projects/${doc.id}:`, parsed.error.issues);
			}
		}

		const gallery: GalleryItem[] = [];
		for (const doc of gallerySnap.docs) {
			const parsed = galleryItemSchema.safeParse({ ...doc.data(), id: doc.id });
			if (parsed.success) {
				gallery.push(parsed.data);
			} else {
				console.error(`[firestore] skipping invalid gallery/${doc.id}:`, parsed.error.issues);
			}
		}

		const stack: StackGroup[] = [];
		for (const doc of stackSnap.docs) {
			const parsed = stackGroupSchema.safeParse({ ...doc.data(), id: doc.id });
			if (parsed.success) {
				stack.push(parsed.data);
			} else {
				console.error(`[firestore] skipping invalid stack/${doc.id}:`, parsed.error.issues);
			}
		}

		return { profile, projects, gallery, stack };
	}

	private async seedDefaults(defaults: SiteContent): Promise<void> {
		const batch = this.db.batch();
		batch.set(this.db.collection('site').doc('profile'), defaults.profile);
		for (const project of defaults.projects) {
			batch.set(this.db.collection('projects').doc(project.id), project);
		}
		for (const item of defaults.gallery) {
			batch.set(this.db.collection('gallery').doc(item.id), item);
		}
		for (const group of defaults.stack) {
			batch.set(this.db.collection('stack').doc(group.id), group);
		}
		await batch.commit();
	}

	async saveProfile(profile: Profile): Promise<void> {
		const validated = profileSchema.parse(profile);
		await this.db.collection('site').doc('profile').set(validated);
	}

	async saveProject(project: Project): Promise<void> {
		const validated = projectSchema.parse(project);
		await this.db.collection('projects').doc(validated.id).set(validated);
	}

	async deleteProject(id: string): Promise<void> {
		await this.db.collection('projects').doc(id).delete();
	}

	async saveGalleryItem(item: GalleryItem): Promise<void> {
		const validated = galleryItemSchema.parse(item);
		await this.db.collection('gallery').doc(validated.id).set(validated);
	}

	async deleteGalleryItem(id: string): Promise<void> {
		await this.db.collection('gallery').doc(id).delete();
	}

	async saveStackGroup(group: StackGroup): Promise<void> {
		const validated = stackGroupSchema.parse(group);
		await this.db.collection('stack').doc(validated.id).set(validated);
	}

	async deleteStackGroup(id: string): Promise<void> {
		await this.db.collection('stack').doc(id).delete();
	}

	async getMessages(): Promise<ContactMessage[]> {
		const snap = await this.db.collection('messages').orderBy('createdAt', 'desc').get();
		const messages: ContactMessage[] = [];
		for (const doc of snap.docs) {
			const parsed = contactMessageSchema.safeParse({ ...doc.data(), id: doc.id });
			if (parsed.success) {
				messages.push(parsed.data);
			} else {
				console.error(`[firestore] skipping invalid messages/${doc.id}:`, parsed.error.issues);
			}
		}
		return messages;
	}

	async saveMessage(message: ContactMessage): Promise<void> {
		const validated = contactMessageSchema.parse(message);
		await this.db.collection('messages').doc(validated.id).set(validated);
	}

	async setMessageRead(id: string, read: boolean): Promise<boolean> {
		const ref = this.db.collection('messages').doc(id);
		const snap = await ref.get();
		if (!snap.exists) return false;
		const parsed = contactMessageSchema.safeParse({ ...snap.data(), id: snap.id });
		if (!parsed.success) return false;
		await ref.set({ ...parsed.data, read });
		return true;
	}

	async setMessagesRead(ids: string[], read: boolean): Promise<number> {
		const uniqueIds = [...new Set(ids.map((id) => id.trim()).filter(Boolean))];
		if (uniqueIds.length === 0) return 0;

		const col = this.db.collection('messages');
		const snaps = await Promise.all(uniqueIds.map((id) => col.doc(id).get()));
		const updates: Array<{ id: string; data: ContactMessage }> = [];

		for (const snap of snaps) {
			if (!snap.exists) continue;
			const parsed = contactMessageSchema.safeParse({ ...snap.data(), id: snap.id });
			if (!parsed.success || parsed.data.read === read) continue;
			updates.push({ id: snap.id, data: { ...parsed.data, read } });
		}

		for (let i = 0; i < updates.length; i += FIRESTORE_BATCH_LIMIT) {
			const batch = this.db.batch();
			for (const entry of updates.slice(i, i + FIRESTORE_BATCH_LIMIT)) {
				batch.set(col.doc(entry.id), entry.data);
			}
			await batch.commit();
		}

		return updates.length;
	}

	async deleteMessage(id: string): Promise<void> {
		await this.db.collection('messages').doc(id).delete();
	}

	async deleteMessages(ids: string[]): Promise<number> {
		const uniqueIds = [...new Set(ids.map((id) => id.trim()).filter(Boolean))];
		if (uniqueIds.length === 0) return 0;

		const col = this.db.collection('messages');
		const snaps = await Promise.all(uniqueIds.map((id) => col.doc(id).get()));
		const existingIds = snaps.filter((snap) => snap.exists).map((snap) => snap.id);

		for (let i = 0; i < existingIds.length; i += FIRESTORE_BATCH_LIMIT) {
			const batch = this.db.batch();
			for (const id of existingIds.slice(i, i + FIRESTORE_BATCH_LIMIT)) {
				batch.delete(col.doc(id));
			}
			await batch.commit();
		}

		return existingIds.length;
	}
}
