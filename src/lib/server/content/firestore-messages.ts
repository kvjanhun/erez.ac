import { getMessageExpireAtMs, isMessageExpired } from '$lib/messaging/retention';
import { type ContactMessage, contactMessageSchema, safeDocIdSchema } from '$lib/schemas/content';
import { type Firestore, Timestamp } from '@google-cloud/firestore';
import { parseSafeIds, sortMessagesNewestFirst } from './store-helpers';

const FIRESTORE_BATCH_LIMIT = 500;
const TTL_BACKFILL_CONCURRENCY = 20;

export type FirestoreMessageDocument = ContactMessage & {
	/** Native Firestore Timestamp consumed by the collection-group TTL policy on `messages`. */
	expireAt: Timestamp;
};

function hasMatchingExpireAt(rawExpireAt: unknown, expectedMs: number): boolean {
	return rawExpireAt instanceof Timestamp && rawExpireAt.toMillis() === expectedMs;
}

function toMessageDocument(message: ContactMessage): FirestoreMessageDocument {
	const validated = contactMessageSchema.parse(message);
	return {
		...validated,
		expireAt: Timestamp.fromMillis(getMessageExpireAtMs(validated.createdAt))
	};
}

/**
 * Admin-only `messages/{id}` Firestore collection store with two-layer 1-year retention:
 * 1. Persists a native Firestore `Timestamp` in `expireAt` (`createdAt + 365 days`) and lazily
 *    backfills legacy documents so Firestore's managed TTL deletes expired messages even at zero traffic.
 * 2. Enforces exact 365-day expiration immediately on reads and read-state updates so expired
 *    messages never linger during Firestore TTL's background sweep window.
 */
export class FirestoreMessageStore {
	private readonly db: Firestore;

	constructor(db: Firestore) {
		this.db = db;
	}

	private async deleteIdsInBatches(ids: readonly string[]): Promise<void> {
		const col = this.db.collection('messages');
		for (let i = 0; i < ids.length; i += FIRESTORE_BATCH_LIMIT) {
			const batch = this.db.batch();
			for (const id of ids.slice(i, i + FIRESTORE_BATCH_LIMIT)) {
				batch.delete(col.doc(id));
			}
			await batch.commit();
		}
	}

	async getMessages(now = Date.now()): Promise<ContactMessage[]> {
		// Fetch without `.orderBy('createdAt')` so malformed docs lacking `createdAt`
		// still reach `safeParse` and get logged cleanly; sort valid entries newest-first in JS.
		const snap = await this.db.collection('messages').get();
		const messages: ContactMessage[] = [];
		const expiredIds: string[] = [];
		const needsTtlBackfill: Array<{ id: string; expireAt: Timestamp }> = [];

		for (const doc of snap.docs) {
			const raw = doc.data();
			const parsed = contactMessageSchema.safeParse({ ...raw, id: doc.id });
			if (!parsed.success) {
				console.error(`[firestore] skipping invalid messages/${doc.id}:`, parsed.error.issues);
				continue;
			}

			if (isMessageExpired(parsed.data.createdAt, now)) {
				expiredIds.push(doc.id);
				continue;
			}

			messages.push(parsed.data);

			const expectedExpireAtMs = getMessageExpireAtMs(parsed.data.createdAt);
			if (!hasMatchingExpireAt(raw.expireAt, expectedExpireAtMs)) {
				needsTtlBackfill.push({
					id: doc.id,
					expireAt: Timestamp.fromMillis(expectedExpireAtMs)
				});
			}
		}

		const sorted = sortMessagesNewestFirst(messages);

		if (expiredIds.length > 0) {
			try {
				await this.deleteIdsInBatches(expiredIds);
			} catch (err) {
				console.error('[firestore] failed to purge expired messages:', err);
			}
		}

		if (needsTtlBackfill.length > 0) {
			const col = this.db.collection('messages');
			for (let i = 0; i < needsTtlBackfill.length; i += TTL_BACKFILL_CONCURRENCY) {
				await Promise.all(
					needsTtlBackfill.slice(i, i + TTL_BACKFILL_CONCURRENCY).map(async ({ id, expireAt }) => {
						try {
							await col.doc(id).update({ expireAt });
						} catch (err) {
							console.error(`[firestore] failed to backfill expireAt on messages/${id}:`, err);
						}
					})
				);
			}
		}

		return sorted;
	}

	async getUnreadMessageCount(now = Date.now()): Promise<number> {
		const snap = await this.db.collection('messages').where('read', '==', false).get();
		let count = 0;
		for (const doc of snap.docs) {
			const parsed = contactMessageSchema.safeParse({ ...doc.data(), id: doc.id });
			if (parsed.success && !parsed.data.read && !isMessageExpired(parsed.data.createdAt, now)) {
				count += 1;
			}
		}
		return count;
	}

	async saveMessage(message: ContactMessage): Promise<void> {
		const doc = toMessageDocument(message);
		await this.db.collection('messages').doc(doc.id).set(doc);
	}

	async setMessageRead(id: string, read: boolean, now = Date.now()): Promise<boolean> {
		const parsedId = safeDocIdSchema.safeParse(id);
		if (!parsedId.success) return false;
		const ref = this.db.collection('messages').doc(parsedId.data);
		const snap = await ref.get();
		if (!snap.exists) return false;
		const parsed = contactMessageSchema.safeParse({ ...snap.data(), id: snap.id });
		if (!parsed.success) return false;
		if (isMessageExpired(parsed.data.createdAt, now)) {
			await ref.delete();
			return false;
		}
		await ref.set(toMessageDocument({ ...parsed.data, read }));
		return true;
	}

	private async getSnapshotsInBatches(ids: readonly string[]) {
		const col = this.db.collection('messages');
		const snaps = [];
		for (let i = 0; i < ids.length; i += FIRESTORE_BATCH_LIMIT) {
			const refs = ids.slice(i, i + FIRESTORE_BATCH_LIMIT).map((id) => col.doc(id));
			if (refs.length > 0) {
				snaps.push(...(await this.db.getAll(...refs)));
			}
		}
		return snaps;
	}

	async setMessagesRead(ids: string[], read: boolean, now = Date.now()): Promise<number> {
		const uniqueIds = parseSafeIds(ids);
		if (uniqueIds.length === 0) return 0;

		const col = this.db.collection('messages');
		const snaps = await this.getSnapshotsInBatches(uniqueIds);
		const updates: Array<{ id: string; data: FirestoreMessageDocument }> = [];
		const expiredIds: string[] = [];

		for (const snap of snaps) {
			if (!snap.exists) continue;
			const parsed = contactMessageSchema.safeParse({ ...snap.data(), id: snap.id });
			if (!parsed.success) continue;
			if (isMessageExpired(parsed.data.createdAt, now)) {
				expiredIds.push(snap.id);
				continue;
			}
			if (parsed.data.read === read) continue;
			updates.push({ id: snap.id, data: toMessageDocument({ ...parsed.data, read }) });
		}

		if (expiredIds.length > 0) {
			await this.deleteIdsInBatches(expiredIds);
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
		const docId = safeDocIdSchema.parse(id);
		await this.db.collection('messages').doc(docId).delete();
	}

	async deleteMessages(ids: string[]): Promise<number> {
		const uniqueIds = parseSafeIds(ids);
		if (uniqueIds.length === 0) return 0;

		await this.deleteIdsInBatches(uniqueIds);
		return uniqueIds.length;
	}
}
