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
	getMessages(now?: number): Promise<ContactMessage[]>;
	getUnreadMessageCount(now?: number): Promise<number>;
	saveMessage(message: ContactMessage): Promise<void>;
	setMessageRead(id: string, read: boolean, now?: number): Promise<boolean>;
	setMessagesRead(ids: string[], read: boolean, now?: number): Promise<number>;
	deleteMessage(id: string): Promise<void>;
	deleteMessages(ids: string[]): Promise<number>;
}

const CACHE_TTL_MS = 60_000;

let storeSingleton: ContentStore | null = null;
let cachedContent: { data: SiteContent; expiresAt: number } | null = null;
let inflightLoad: Promise<SiteContent> | null = null;
let cacheGeneration = 0;

let cachedUnreadCount: { count: number; expiresAt: number } | null = null;
let inflightUnreadCount: Promise<number> | null = null;
let unreadCountGeneration = 0;

export function getContentStore(): ContentStore {
	if (storeSingleton) return storeSingleton;
	const cfg = getConfig();
	storeSingleton =
		cfg.storageDriver === 'firestore'
			? new FirestoreContentStore(cfg.gcpProjectId)
			: new LocalJsonContentStore(cfg.localDataPath);
	return storeSingleton;
}

/** Test hook to inject a deterministic ContentStore without touching env or disk. */
export function setContentStoreForTests(store: ContentStore | null): void {
	storeSingleton = store;
	invalidateContentCache();
	invalidateUnreadMessageCount();
}

export function invalidateContentCache(): void {
	cacheGeneration += 1;
	cachedContent = null;
	inflightLoad = null;
}

export function invalidateUnreadMessageCount(): void {
	unreadCountGeneration += 1;
	cachedUnreadCount = null;
	inflightUnreadCount = null;
}

export function setCachedUnreadMessageCount(count: number): void {
	unreadCountGeneration += 1;
	cachedUnreadCount = { count, expiresAt: Date.now() + CACHE_TTL_MS };
	inflightUnreadCount = null;
}

export async function getCachedUnreadMessageCount(): Promise<number> {
	const now = Date.now();
	if (cachedUnreadCount && cachedUnreadCount.expiresAt > now) {
		return cachedUnreadCount.count;
	}
	if (!inflightUnreadCount) {
		const generation = unreadCountGeneration;
		const loadPromise = getContentStore()
			.getUnreadMessageCount(now)
			.then((count) => {
				if (generation === unreadCountGeneration) {
					cachedUnreadCount = { count, expiresAt: Date.now() + CACHE_TTL_MS };
				}
				return count;
			})
			.finally(() => {
				if (inflightUnreadCount === loadPromise) {
					inflightUnreadCount = null;
				}
			});
		inflightUnreadCount = loadPromise;
	}
	return inflightUnreadCount;
}

export async function getFreshSiteContent(): Promise<SiteContent> {
	const generation = cacheGeneration;
	const data = await getContentStore().getSiteContent();
	if (generation === cacheGeneration) {
		cachedContent = { data, expiresAt: Date.now() + CACHE_TTL_MS };
	}
	return data;
}

export async function getCachedSiteContent(): Promise<SiteContent> {
	const now = Date.now();
	if (cachedContent && cachedContent.expiresAt > now) {
		return cachedContent.data;
	}
	if (!inflightLoad) {
		const generation = cacheGeneration;
		const loadPromise = getContentStore()
			.getSiteContent()
			.then((data) => {
				if (generation === cacheGeneration) {
					cachedContent = { data, expiresAt: Date.now() + CACHE_TTL_MS };
				}
				return data;
			})
			.finally(() => {
				if (inflightLoad === loadPromise) {
					inflightLoad = null;
				}
			});
		inflightLoad = loadPromise;
	}
	return inflightLoad;
}
