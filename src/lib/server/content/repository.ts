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
	saveMessage(message: ContactMessage): Promise<void>;
	setMessageRead(id: string, read: boolean, now?: number): Promise<boolean>;
	setMessagesRead(ids: string[], read: boolean, now?: number): Promise<number>;
	deleteMessage(id: string): Promise<void>;
	deleteMessages(ids: string[]): Promise<number>;
	purgeExpiredMessages(now?: number): Promise<number>;
}

const CACHE_TTL_MS = 60_000;
export const MESSAGE_PURGE_INTERVAL_MS = 6 * 60 * 60 * 1000;

let storeSingleton: ContentStore | null = null;
let cachedContent: { data: SiteContent; expiresAt: number } | null = null;
let inflightLoad: Promise<SiteContent> | null = null;
let cacheGeneration = 0;

let lastMessagePurgeAt: number | null = null;
let inflightMessagePurge: Promise<number> | null = null;
let purgeGeneration = 0;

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
	purgeGeneration += 1;
	lastMessagePurgeAt = null;
	inflightMessagePurge = null;
}

export function invalidateContentCache(): void {
	cacheGeneration += 1;
	cachedContent = null;
	inflightLoad = null;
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

/**
 * Throttled opportunistic cleanup of messages older than one year.
 * Always awaited (never fire-and-forget on Cloud Run) and error-safe so a
 * transient purge failure never breaks the caller's request.
 */
export async function purgeExpiredMessagesIfDue(now = Date.now()): Promise<number> {
	if (lastMessagePurgeAt !== null && now - lastMessagePurgeAt < MESSAGE_PURGE_INTERVAL_MS) {
		return 0;
	}
	if (inflightMessagePurge) {
		return inflightMessagePurge;
	}

	const generation = purgeGeneration;
	const purgePromise = getContentStore()
		.purgeExpiredMessages(now)
		.then((deleted) => {
			if (generation === purgeGeneration) {
				lastMessagePurgeAt = now;
			}
			return deleted;
		})
		.catch((err) => {
			console.error('[messages:purge-error]', err);
			return 0;
		})
		.finally(() => {
			if (inflightMessagePurge === purgePromise) {
				inflightMessagePurge = null;
			}
		});

	inflightMessagePurge = purgePromise;
	return purgePromise;
}
