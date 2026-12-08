import {
	type ContactMessage,
	type GalleryItem,
	type Profile,
	type Project,
	type SiteContent,
	type StackGroup,
	galleryItemSchema,
	profileSchema,
	projectSchema,
	safeDocIdSchema,
	stackGroupSchema
} from '$lib/schemas/content';
import { Firestore } from '@google-cloud/firestore';
import { createDefaultContent } from './defaults';
import { FirestoreMessageStore } from './firestore-messages';
import type { ContentStore } from './repository';

/**
 * Granular Firestore document layout (no monolithic blob):
 * - site/profile
 * - projects/{slug}
 * - gallery/{id}
 * - stack/{id}
 * - messages/{id} (admin-only inbox with 1-year TTL; never included in public SiteContent)
 */
export class FirestoreContentStore implements ContentStore {
	private readonly db: Firestore;
	private readonly messages: FirestoreMessageStore;

	constructor(projectIdOrDb?: string | Firestore) {
		if (projectIdOrDb && typeof projectIdOrDb !== 'string') {
			this.db = projectIdOrDb;
		} else {
			this.db = new Firestore(projectIdOrDb ? { projectId: projectIdOrDb } : {});
		}
		this.messages = new FirestoreMessageStore(this.db);
	}

	async getSiteContent(): Promise<SiteContent> {
		const defaults = createDefaultContent();

		// Fetch full collections without `.orderBy('sortOrder')` because Cloud Firestore
		// silently excludes documents lacking the ordered field (breaking legacy v1 docs).
		const [profileSnap, projectsSnap, gallerySnap, stackSnap] = await Promise.all([
			this.db.collection('site').doc('profile').get(),
			this.db.collection('projects').get(),
			this.db.collection('gallery').get(),
			this.db.collection('stack').get()
		]);

		// First-boot auto-seed if Firestore is completely empty
		if (!profileSnap.exists && projectsSnap.empty && gallerySnap.empty && stackSnap.empty) {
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
		projects.sort((a, b) => a.sortOrder - b.sortOrder);

		const gallery: GalleryItem[] = [];
		for (const doc of gallerySnap.docs) {
			const parsed = galleryItemSchema.safeParse({ ...doc.data(), id: doc.id });
			if (parsed.success) {
				gallery.push(parsed.data);
			} else {
				console.error(`[firestore] skipping invalid gallery/${doc.id}:`, parsed.error.issues);
			}
		}
		gallery.sort((a, b) => a.sortOrder - b.sortOrder);

		const stack: StackGroup[] = [];
		for (const doc of stackSnap.docs) {
			const parsed = stackGroupSchema.safeParse({ ...doc.data(), id: doc.id });
			if (parsed.success) {
				stack.push(parsed.data);
			} else {
				console.error(`[firestore] skipping invalid stack/${doc.id}:`, parsed.error.issues);
			}
		}
		stack.sort((a, b) => a.sortOrder - b.sortOrder);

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
		const docId = safeDocIdSchema.parse(id);
		await this.db.collection('projects').doc(docId).delete();
	}

	async saveGalleryItem(item: GalleryItem): Promise<void> {
		const validated = galleryItemSchema.parse(item);
		await this.db.collection('gallery').doc(validated.id).set(validated);
	}

	async deleteGalleryItem(id: string): Promise<void> {
		const docId = safeDocIdSchema.parse(id);
		await this.db.collection('gallery').doc(docId).delete();
	}

	async saveStackGroup(group: StackGroup): Promise<void> {
		const validated = stackGroupSchema.parse(group);
		await this.db.collection('stack').doc(validated.id).set(validated);
	}

	async deleteStackGroup(id: string): Promise<void> {
		const docId = safeDocIdSchema.parse(id);
		await this.db.collection('stack').doc(docId).delete();
	}

	getMessages(now?: number): Promise<ContactMessage[]> {
		return this.messages.getMessages(now);
	}

	saveMessage(message: ContactMessage): Promise<void> {
		return this.messages.saveMessage(message);
	}

	setMessageRead(id: string, read: boolean, now?: number): Promise<boolean> {
		return this.messages.setMessageRead(id, read, now);
	}

	setMessagesRead(ids: string[], read: boolean, now?: number): Promise<number> {
		return this.messages.setMessagesRead(ids, read, now);
	}

	deleteMessage(id: string): Promise<void> {
		return this.messages.deleteMessage(id);
	}

	deleteMessages(ids: string[]): Promise<number> {
		return this.messages.deleteMessages(ids);
	}
}
