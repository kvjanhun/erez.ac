import type { Firestore } from '@google-cloud/firestore';
import { describe, expect, it, vi } from 'vitest';
import { createDefaultContent } from './defaults';
import { FirestoreContentStore } from './firestore-store';

type StoredCollections = Map<string, Map<string, Record<string, unknown>>>;

/**
 * Minimal in-memory Firestore fake implementing the exact subset of APIs
 * used by FirestoreContentStore (collection, doc, get, set, delete, orderBy, batch).
 */
function createFakeFirestore(initial?: Record<string, Record<string, Record<string, unknown>>>) {
	const store: StoredCollections = new Map();
	if (initial) {
		for (const [col, docs] of Object.entries(initial)) {
			store.set(col, new Map(Object.entries(docs)));
		}
	}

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
			const val = getCol(colName).get(docId);
			return {
				id: docId,
				exists: val !== undefined,
				data: () => (val ? structuredClone(val) : undefined)
			};
		},
		async set(data: Record<string, unknown>) {
			getCol(colName).set(docId, structuredClone(data));
		},
		async delete() {
			getCol(colName).delete(docId);
		}
	});

	const db = {
		collection(colName: string) {
			return {
				doc(docId: string) {
					return makeDocRef(colName, docId);
				},
				orderBy(field: string, direction: 'asc' | 'desc' = 'asc') {
					return {
						async get() {
							const entries = [...getCol(colName).entries()].sort(([, a], [, b]) => {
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
							return {
								empty: entries.length === 0,
								docs: entries.map(([id, data]) => ({
									id,
									exists: true,
									data: () => structuredClone(data)
								}))
							};
						}
					};
				}
			};
		},
		batch() {
			const ops: Array<() => void> = [];
			return {
				set(ref: { __col: string; __id: string }, data: Record<string, unknown>) {
					ops.push(() => {
						getCol(ref.__col).set(ref.__id, structuredClone(data));
					});
				},
				delete(ref: { __col: string; __id: string }) {
					ops.push(() => {
						getCol(ref.__col).delete(ref.__id);
					});
				},
				async commit() {
					for (const op of ops) op();
				}
			};
		}
	};

	return { db: db as unknown as Firestore, store };
}

describe('FirestoreContentStore contract', () => {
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

	it('stores contact messages in messages/{id} sorted newest-first, skips corrupt docs, and keeps them out of public SiteContent', async () => {
		const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
		const { db, store } = createFakeFirestore({
			messages: {
				'corrupt-msg': { broken: true }
			}
		});
		const contentStore = new FirestoreContentStore(db);

		await contentStore.saveMessage({
			id: 'msg-older',
			name: 'Ada',
			contact: 'ada@example.com',
			contactType: 'email',
			message: 'First hello message',
			locale: 'en',
			read: false,
			createdAt: '2026-12-07T09:00:00.000Z'
		});
		await contentStore.saveMessage({
			id: 'msg-newer',
			name: '',
			contact: '@konsta',
			contactType: 'handle',
			message: 'Second newer message',
			locale: 'fi',
			read: false,
			createdAt: '2026-12-07T11:00:00.000Z'
		});

		const loaded = await contentStore.getMessages();
		expect(loaded.map((m) => m.id)).toEqual(['msg-newer', 'msg-older']);
		expect(errSpy).toHaveBeenCalledTimes(1);

		expect(await contentStore.setMessageRead('msg-newer', true)).toBe(true);
		expect(await contentStore.setMessageRead('missing-id', true)).toBe(false);
		const afterRead = await contentStore.getMessages();
		expect(afterRead.find((m) => m.id === 'msg-newer')?.read).toBe(true);

		await contentStore.deleteMessage('msg-older');
		expect(store.get('messages')?.has('msg-older')).toBe(false);

		// Public site content must never expose contact messages
		const publicContent = await contentStore.getSiteContent();
		expect('messages' in publicContent).toBe(false);
		errSpy.mockRestore();
	});

	it('supports batched setMessagesRead and deleteMessages in FirestoreContentStore', async () => {
		const { db, store } = createFakeFirestore({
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
			await contentStore.setMessagesRead(['b1', 'b1', 'b2', 'b3', 'corrupt-doc', 'missing'], true)
		).toBe(2);
		expect(store.get('messages')?.get('b1')?.read).toBe(true);
		expect(store.get('messages')?.get('b3')?.read).toBe(true);

		expect(await contentStore.deleteMessages(['b1', 'b2', 'missing'])).toBe(2);
		expect(store.get('messages')?.has('b1')).toBe(false);
		expect(store.get('messages')?.has('b2')).toBe(false);
		expect(store.get('messages')?.has('b3')).toBe(true);
	});
});
