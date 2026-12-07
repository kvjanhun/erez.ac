import type {
	ContactMessage,
	GalleryItem,
	Profile,
	Project,
	SiteContent,
	StackGroup
} from '$lib/schemas/content';
import { getConfig } from '$lib/server/env';
import { FirestoreContentStore } from './firestore-store';
import { LocalJsonContentStore } from './local-store';

export interface ContentStore {
	getSiteContent(): Promise<SiteContent>;
	saveProfile(profile: Profile): Promise<void>;
	saveProject(project: Project): Promise<void>;
	deleteProject(id: string): Promise<void>;
	saveGalleryItem(item: GalleryItem): Promise<void>;
	deleteGalleryItem(id: string): Promise<void>;
	saveStackGroup(group: StackGroup): Promise<void>;
	deleteStackGroup(id: string): Promise<void>;
	getMessages(): Promise<ContactMessage[]>;
	saveMessage(message: ContactMessage): Promise<void>;
	setMessageRead(id: string, read: boolean): Promise<boolean>;
	deleteMessage(id: string): Promise<void>;
}

const CACHE_TTL_MS = 60_000;

let storeSingleton: ContentStore | null = null;
let cachedContent: { data: SiteContent; expiresAt: number } | null = null;
let inflightLoad: Promise<SiteContent> | null = null;

export function getContentStore(): ContentStore {
	if (storeSingleton) return storeSingleton;
	const cfg = getConfig();
	storeSingleton =
		cfg.storageDriver === 'firestore'
			? new FirestoreContentStore(cfg.gcpProjectId)
			: new LocalJsonContentStore(cfg.localDataPath);
	return storeSingleton;
}

export function invalidateContentCache(): void {
	cachedContent = null;
	inflightLoad = null;
}

export async function getFreshSiteContent(): Promise<SiteContent> {
	const data = await getContentStore().getSiteContent();
	cachedContent = { data, expiresAt: Date.now() + CACHE_TTL_MS };
	return data;
}

export async function getCachedSiteContent(): Promise<SiteContent> {
	const now = Date.now();
	if (cachedContent && cachedContent.expiresAt > now) {
		return cachedContent.data;
	}
	if (!inflightLoad) {
		inflightLoad = getContentStore()
			.getSiteContent()
			.then((data) => {
				cachedContent = { data, expiresAt: Date.now() + CACHE_TTL_MS };
				return data;
			})
			.finally(() => {
				inflightLoad = null;
			});
	}
	return inflightLoad;
}
