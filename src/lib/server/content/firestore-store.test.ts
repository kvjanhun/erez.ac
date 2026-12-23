import legacyProdV1 from '$lib/schemas/fixtures/legacy-prod-v1.json';
import { type Firestore, Timestamp } from '@google-cloud/firestore';
import { describe, expect, it, vi } from 'vitest';
import { MESSAGE_RETENTION_MS, MS_PER_DAY } from '../../messaging/retention';
import { createDefaultContent } from './defaults';
import { FirestoreContentStore } from './firestore-store';

type StoredCollections = Map<string, Map<string, Record<string, unknown>>>;

function cloneFirestoreValue(value: unknown): unknown {
	if (value instanceof Timestamp) {
		return Timestamp.fromMillis(value.toMillis());
	}
	if (Array.isArray(value)) {
		return value.map(cloneFirestoreValue);
	}
	if (value && typeof value === 'object') {
		const out: Record<string, unknown> = {};
		for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
			out[k] = cloneFirestoreValue(v);
		}
		return out;
	}
	return value;
}

function cloneDocData(data: Record<string, unknown>): Record<string, unknown> {
	return cloneFirestoreValue(data) as Record<string, unknown>;
}

/**
 * Minimal in-memory Firestore fake implementing the exact subset of APIs
 * used by FirestoreContentStore (collection, doc, get, getAll, set, update, delete, orderBy, where, batch).
 */
function createFakeFirestore(initial?: Record<string, Record<string, Record<string, unknown>>>) {
	const store: StoredCollections = new Map();
	if (initial) {
		for (const [col, docs] of Object.entries(initial)) {
			const map = new Map<string, Record<string, unknown>>();
			for (const [id, data] of Object.entries(docs)) {
				map.set(id, cloneDocData(data));
			}
			store.set(col, map);
		}
	}

	const stats = { singleGets: 0, batchGets: 0, updates: 0, deletes: 0 };

	const getCol = (name: string) => {
		let col = store.get(name);
		if (!col) {
			col = new Map();
			store.set(name, col);
		}
		return col;
	};

	const makeDocRef = (colName: string, docId: string) => ({
		__col: colName,
		__id: docId,
		async get() {
			stats.singleGets += 1;
			const val = getCol(colName).get(docId);
			return {
				id: docId,
				exists: val !== undefined,
				data: () => (val ? cloneDocData(val) : undefined)
			};
		},
		async set(data: Record<string, unknown>) {
			getCol(colName).set(docId, cloneDocData(data));
		},
		async update(patch: Record<string, unknown>) {
			const existing = getCol(colName).get(docId);
			if (!existing) {
				throw new Error(`NOT_FOUND: ${colName}/${docId}`);
			}
			stats.updates += 1;
			getCol(colName).set(docId, { ...existing, ...cloneDocData(patch) });
		},
		async delete() {
			stats.deletes += 1;
			getCol(colName).delete(docId);
		}
	});

	const db = {
		collection(colName: string) {
			const snapshotFrom = (entries: Array<[string, Record<string, unknown>]>) => ({
				empty: entries.length === 0,
				docs: entries.map(([id, data]) => ({
					id,
					exists: true,
					data: () => cloneDocData(data)
				}))
			});

			return {
				doc(docId: string) {
					if (!docId || docId.includes('/')) {
						throw new Error(`Invalid Firestore document ID: ${docId}`);
					}
					return makeDocRef(colName, docId);
				},
				async get() {
					return snapshotFrom([...getCol(colName).entries()]);
				},
				orderBy(field: string, direction: 'asc' | 'desc' = 'asc') {
					return {
						async get() {
							// Match real Cloud Firestore semantics: orderBy() excludes docs missing the ordered field.
							const entries = [...getCol(colName).entries()]
								.filter(([, data]) => data[field] !== undefined)
								.sort(([, a], [, b]) => {
									const rawA = a[field];
									const rawB = b[field];
									if (typeof rawA === 'string' || typeof rawB === 'string') {
										const cmp = String(rawA ?? '').localeCompare(String(rawB ?? ''));
										return direction === 'asc' ? cmp : -cmp;
									}
									const av = Number(rawA ?? 0);
									const bv = Number(rawB ?? 0);
									return direction === 'asc' ? av - bv : bv - av;
								});
							return snapshotFrom(entries);
						}
					};
				},
				where(field: string, op: '<' | '==', value: unknown) {
					return {
						async get() {
							const entries = [...getCol(colName).entries()].filter(([, data]) => {
								const raw = data[field];
								if (op === '==') return raw === value;
								if (typeof raw !== 'string' || typeof value !== 'string') return false;
								if (op === '<') return raw < value;
								return false;
							});
							return snapshotFrom(entries);
						}
					};
				}
			};
		},
		async getAll(...refs: Array<{ __col: string; __id: string }>) {
			stats.batchGets += 1;
			return refs.map((ref) => {
				const val = getCol(ref.__col).get(ref.__id);
				return {
					id: ref.__id,
					exists: val !== undefined,
					data: () => (val ? cloneDocData(val) : undefined)
				};
			});
		},
		batch() {
			const ops: Array<() => void> = [];
			return {
				set(ref: { __col: string; __id: string }, data: Record<string, unknown>) {
					ops.push(() => {
						getCol(ref.__col).set(ref.__id, cloneDocData(data));
					});
				},
				delete(ref: { __col: string; __id: string }) {
					ops.push(() => {
						stats.deletes += 1;
						getCol(ref.__col).delete(ref.__id);
					});
				},
				async commit() {
					for (const op of ops) op();
				}
			};
		}
	};

	return { db: db as unknown as Firestore, store, stats };
}

describe('FirestoreContentStore contract', () => {
	const NOW = Date.parse('2026-12-08T12:00:00.000Z');

	it('auto-seeds empty Firestore on first boot and persists granular documents', async () => {
		const { db, store } = createFakeFirestore();
		const contentStore = new FirestoreContentStore(db);

		const content = await contentStore.getSiteContent();
		expect(content.profile.domain).toBe('erez.ac');
		expect(store.get('site')?.has('profile')).toBe(true);
		expect(store.get('projects')?.has('sanakenno')).toBe(true);
		expect(store.get('stack')?.size).toBeGreaterThan(0);
	});

	it('supports CRUD operations and sorts documents by sortOrder', async () => {
		const { db } = createFakeFirestore();
		const contentStore = new FirestoreContentStore(db);
		const defaults = createDefaultContent();

		const baseProject = defaults.projects[0];
		if (!baseProject) throw new Error('Expected default seed project');

		await contentStore.saveProfile({
			...defaults.profile,
			name: 'Updated Name',
			sections: { projects: false, stack: false, contact: true }
		});
		await contentStore.saveProject({
			...baseProject,
			id: 'second',
			title: 'Second',
			sortOrder: 5
		});
		await contentStore.saveProject({
			...baseProject,
			id: 'first',
			title: 'First',
			sortOrder: 1
		});
		await contentStore.saveGalleryItem({
			id: 'photo-1',
			url: 'https://storage.googleapis.com/bucket/gallery/a.webp',
			title: { en: 'A', fi: 'A' },
			caption: { en: 'Cap', fi: 'Kuvateksti' },
			sortOrder: 0,
			published: true,
			updatedAt: '2026-12-06T20:00:00.000Z'
		});

		const loaded = await contentStore.getSiteContent();
		expect(loaded.profile.name).toBe('Updated Name');
		expect(loaded.profile.sections).toEqual({ projects: false, stack: false, contact: true });
		expect(loaded.projects.map((p) => p.id)).toEqual(['first', 'second']);
		expect(loaded.gallery).toHaveLength(1);

		await contentStore.deleteProject('second');
		await contentStore.deleteGalleryItem('photo-1');
		const afterDelete = await contentStore.getSiteContent();
		expect(afterDelete.projects.map((p) => p.id)).toEqual(['first']);
		expect(afterDelete.gallery).toHaveLength(0);
	});

	it('loads frozen legacy v1 documents omitting sortOrder without dropping them', async () => {
		const { db } = createFakeFirestore({
			site: {
				profile: legacyProdV1.profile as unknown as Record<string, unknown>
			},
			projects: {
				sanakenno: legacyProdV1.projects[0] as unknown as Record<string, unknown>
			},
			gallery: {
				'photo-001': legacyProdV1.gallery[0] as unknown as Record<string, unknown>
			},
			stack: {
				interface: legacyProdV1.stack[0] as unknown as Record<string, unknown>
			}
		});

		const contentStore = new FirestoreContentStore(db);
		const loaded = await contentStore.getSiteContent();

		expect(loaded.profile.email).toEqual({ en: 'hello@erez.ac', fi: 'hello@erez.ac' });
		expect(loaded.projects.map((p) => p.id)).toEqual(['sanakenno']);
		expect(loaded.projects[0]?.sortOrder).toBe(0);
		expect(loaded.gallery.map((g) => g.id)).toEqual(['photo-001']);
		expect(loaded.stack.map((s) => s.id)).toEqual(['interface']);
	});

	it('skips corrupt documents and falls back on invalid profile instead of crashing the site', async () => {
		const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
		const defaults = createDefaultContent();
		const { db } = createFakeFirestore({
			site: {
				profile: { broken: true }
			},
			projects: {
				valid: defaults.projects[0] as unknown as Record<string, unknown>,
				corrupt: { title: 12345, sortOrder: 1 }
			},
			stack: {
				interface: defaults.stack[0] as unknown as Record<string, unknown>,
				bad: { entries: [] }
			}
		});

		const contentStore = new FirestoreContentStore(db);
		const content = await contentStore.getSiteContent();

		expect(content.profile.domain).toBe('erez.ac');
		expect(content.projects.map((p) => p.id)).toEqual(['valid']);
		expect(content.stack.map((s) => s.id)).toEqual(['interface']);
		expect(errSpy).toHaveBeenCalledTimes(3);
		errSpy.mockRestore();
	});

	it('stores contact messages with native TTL expireAt sorted newest-first, skips corrupt docs, and keeps them out of public SiteContent', async () => {
		const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
		const { db, store } = createFakeFirestore({
			messages: {
				'corrupt-msg': { broken: true }
			}
		});
		const contentStore = new FirestoreContentStore(db);

		const olderCreatedAt = '2026-12-07T09:00:00.000Z';
		const newerCreatedAt = '2026-12-07T11:00:00.000Z';

		await contentStore.saveMessage({
			id: 'msg-older',
			name: 'Ada',
			contact: 'ada@example.com',
			contactType: 'email',
			message: 'First hello message',
			locale: 'en',
			read: false,
			createdAt: olderCreatedAt
		});
		await contentStore.saveMessage({
			id: 'msg-newer',
			name: '',
			contact: '@konsta',
			contactType: 'handle',
			message: 'Second newer message',
			locale: 'fi',
			read: false,
			createdAt: newerCreatedAt
		});

		// Stored Firestore document includes a native Firestore Timestamp in expireAt = createdAt + 365 days
		const rawOlder = store.get('messages')?.get('msg-older');
		expect(rawOlder?.expireAt).toBeInstanceOf(Timestamp);
		expect((rawOlder?.expireAt as Timestamp).toMillis()).toBe(
			Date.parse(olderCreatedAt) + MESSAGE_RETENTION_MS
		);

		const loaded = await contentStore.getMessages(NOW);
		expect(loaded.map((m) => m.id)).toEqual(['msg-newer', 'msg-older']);
		expect(await contentStore.getUnreadMessageCount(NOW)).toBe(2);
		// Returned ContactMessage remains pure JSON-serializable without non-POJO Timestamp fields
		expect('expireAt' in (loaded[0] ?? {})).toBe(false);
		expect(errSpy).toHaveBeenCalledTimes(1);

		expect(await contentStore.setMessageRead('msg-newer', true, NOW)).toBe(true);
		expect(await contentStore.getUnreadMessageCount(NOW)).toBe(1);
		expect(await contentStore.setMessageRead('missing-id', true, NOW)).toBe(false);
		expect(store.get('messages')?.get('msg-newer')?.expireAt).toBeInstanceOf(Timestamp);
		const afterRead = await contentStore.getMessages(NOW);
		expect(afterRead.find((m) => m.id === 'msg-newer')?.read).toBe(true);

		await contentStore.deleteMessage('msg-older');
		expect(store.get('messages')?.has('msg-older')).toBe(false);

		// Public site content must never expose contact messages
		const publicContent = await contentStore.getSiteContent();
		expect('messages' in publicContent).toBe(false);
		errSpy.mockRestore();
	});

	it('supports batched setMessagesRead and deleteMessages via db.getAll in FirestoreContentStore', async () => {
		const { db, store, stats } = createFakeFirestore({
			messages: {
				'corrupt-doc': { invalid: true }
			}
		});
		const contentStore = new FirestoreContentStore(db);

		await contentStore.saveMessage({
			id: 'b1',
			name: 'One',
			contact: 'one@example.com',
			contactType: 'email',
			message: 'First batch message',
			locale: 'en',
			read: false,
			createdAt: '2026-12-08T08:00:00.000Z'
		});
		await contentStore.saveMessage({
			id: 'b2',
			name: 'Two',
			contact: '@two',
			contactType: 'handle',
			message: 'Second batch message',
			locale: 'fi',
			read: true,
			createdAt: '2026-12-08T09:00:00.000Z'
		});
		await contentStore.saveMessage({
			id: 'b3',
			name: 'Three',
			contact: 'three@example.com',
			contactType: 'email',
			message: 'Third batch message',
			locale: 'en',
			read: false,
			createdAt: '2026-12-08T10:00:00.000Z'
		});

		// Only unread valid docs (b1, b3) change state; b2 (already read), corrupt-doc, and missing are skipped
		expect(
			await contentStore.setMessagesRead(
				['b1', 'b1', 'b2', 'b3', 'corrupt-doc', 'missing'],
				true,
				NOW
			)
		).toBe(2);
		expect(stats.batchGets).toBe(1);
		expect(stats.singleGets).toBe(0);
		expect(store.get('messages')?.get('b1')?.read).toBe(true);
		expect(store.get('messages')?.get('b3')?.read).toBe(true);
		expect(store.get('messages')?.get('b1')?.expireAt).toBeInstanceOf(Timestamp);

		// deleteMessages batches deletes directly without paying N extra getAll reads, ignoring unsafe IDs
		expect(await contentStore.deleteMessages(['b1', 'b2', 'bad/path'])).toBe(2);
		expect(stats.batchGets).toBe(1);
		expect(stats.singleGets).toBe(0);
		expect(store.get('messages')?.has('b1')).toBe(false);
		expect(store.get('messages')?.has('b2')).toBe(false);
		expect(store.get('messages')?.has('b3')).toBe(true);
	});

	it('automatically deletes messages over 1 year old on read and lazily backfills expireAt onto legacy docs once', async () => {
		const legacyCreatedAt = new Date(NOW - 30 * MS_PER_DAY).toISOString();
		const exactYearCreatedAt = new Date(NOW - MESSAGE_RETENTION_MS).toISOString();
		const justExpiredCreatedAt = new Date(NOW - MESSAGE_RETENTION_MS - 1).toISOString();
		const veryOldCreatedAt = new Date(NOW - 450 * MS_PER_DAY).toISOString();

		const { db, store, stats } = createFakeFirestore({
			messages: {
				'legacy-active': {
					name: 'Legacy Active',
					contact: 'legacy@example.com',
					contactType: 'email',
					message: 'Saved before expireAt existed',
					locale: 'en',
					read: true,
					createdAt: legacyCreatedAt
				},
				'exact-365d': {
					name: 'Boundary',
					contact: 'boundary@example.com',
					contactType: 'email',
					message: 'Exactly 365 days old',
					locale: 'en',
					read: false,
					createdAt: exactYearCreatedAt,
					expireAt: Timestamp.fromMillis(Date.parse(exactYearCreatedAt) + MESSAGE_RETENTION_MS)
				},
				'expired-1ms': {
					name: 'Just Expired',
					contact: 'expired@example.com',
					contactType: 'email',
					message: 'One millisecond over 365 days old',
					locale: 'en',
					read: false,
					createdAt: justExpiredCreatedAt
				},
				'expired-legacy': {
					name: 'Old Legacy',
					contact: 'old@example.com',
					contactType: 'email',
					message: 'Over a year old without expireAt',
					locale: 'fi',
					read: true,
					createdAt: veryOldCreatedAt
				}
			}
		});

		const contentStore = new FirestoreContentStore(db);
		expect(await contentStore.getUnreadMessageCount(NOW)).toBe(1);
		const messages = await contentStore.getMessages(NOW);

		// Only messages <= 365 days survive; expired docs are permanently removed from Firestore
		expect(messages.map((m) => m.id)).toEqual(['legacy-active', 'exact-365d']);
		expect(store.get('messages')?.has('expired-1ms')).toBe(false);
		expect(store.get('messages')?.has('expired-legacy')).toBe(false);

		// Legacy surviving doc gets its native Timestamp expireAt backfilled without clobbering read state
		const backfilled = store.get('messages')?.get('legacy-active');
		expect(backfilled?.read).toBe(true);
		expect(backfilled?.expireAt).toBeInstanceOf(Timestamp);
		expect((backfilled?.expireAt as Timestamp).toMillis()).toBe(
			Date.parse(legacyCreatedAt) + MESSAGE_RETENTION_MS
		);
		expect(stats.updates).toBe(1);

		// Subsequent read performs zero extra backfill writes or deletes
		const deletesAfterFirst = stats.deletes;
		await contentStore.getMessages(NOW);
		expect(stats.updates).toBe(1);
		expect(stats.deletes).toBe(deletesAfterFirst);
	});

	it('rejects read toggles on expired docs, handles timezone offsets, and deletes expired docs immediately', async () => {
		const { db, store } = createFakeFirestore({
			messages: {
				'keep-364d': {
					name: 'Almost Year',
					contact: 'keep@example.com',
					contactType: 'email',
					message: '364.5 days old, within one-year retention',
					locale: 'en',
					read: false,
					createdAt: new Date(NOW - MESSAGE_RETENTION_MS + 12 * 3_600_000).toISOString()
				},
				'expired-tz': {
					name: 'Expired Offset',
					contact: 'tz@example.com',
					contactType: 'email',
					message: 'Expired with +02:00 offset',
					locale: 'fi',
					read: false,
					// 2025-12-08T13:59:59+02:00 === 2025-12-08T11:59:59Z (1s over 365 days before NOW)
					createdAt: '2025-12-08T13:59:59+02:00'
				}
			}
		});

		const contentStore = new FirestoreContentStore(db);
		const active = await contentStore.getMessages(NOW);
		expect(active.map((m) => m.id)).toEqual(['keep-364d']);
		expect(store.get('messages')?.has('expired-tz')).toBe(false);

		// Attempting to mark an expired message read deletes it instead of updating
		await contentStore.saveMessage({
			id: 'late-expired-1',
			name: 'Late 1',
			contact: 'late1@example.com',
			contactType: 'email',
			message: 'Expired before toggleRead',
			locale: 'en',
			read: false,
			createdAt: new Date(NOW - 400 * MS_PER_DAY).toISOString()
		});
		await contentStore.saveMessage({
			id: 'late-expired-2',
			name: 'Late 2',
			contact: 'late2@example.com',
			contactType: 'email',
			message: 'Expired before bulkMarkRead',
			locale: 'en',
			read: false,
			createdAt: new Date(NOW - 400 * MS_PER_DAY).toISOString()
		});

		expect(await contentStore.setMessageRead('late-expired-1', true, NOW)).toBe(false);
		expect(store.get('messages')?.has('late-expired-1')).toBe(false);

		expect(await contentStore.setMessagesRead(['late-expired-2', 'keep-364d'], true, NOW)).toBe(1);
		expect(store.get('messages')?.has('late-expired-2')).toBe(false);
		expect(store.get('messages')?.get('keep-364d')?.read).toBe(true);

		// Rejects unsafe document IDs containing path separators
		await expect(contentStore.deleteProject('bad/id')).rejects.toThrow();
		expect(await contentStore.setMessageRead('bad/id', true, NOW)).toBe(false);
	});
});
