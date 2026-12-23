import { type ContactMessage, safeDocIdSchema } from '$lib/schemas/content';
import type { z } from 'zod';

export function parseSafeIds(ids: readonly string[]): string[] {
	const valid: string[] = [];
	const seen = new Set<string>();
	for (const raw of ids) {
		const parsed = safeDocIdSchema.safeParse(raw);
		if (parsed.success && !seen.has(parsed.data)) {
			seen.add(parsed.data);
			valid.push(parsed.data);
		}
	}
	return valid;
}

export function sortByOrder<T extends { sortOrder: number }>(items: readonly T[]): T[] {
	return [...items].sort((a, b) => a.sortOrder - b.sortOrder);
}

export function sortMessagesNewestFirst(messages: readonly ContactMessage[]): ContactMessage[] {
	return [...messages].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export function parseSortedCollection<T extends { sortOrder: number }>(
	docs: readonly { id: string; data: Record<string, unknown> }[],
	schema: z.ZodType<T, z.ZodTypeDef, unknown>,
	sourceLabel: string,
	collectionName: string
): T[] {
	const items: T[] = [];
	for (const doc of docs) {
		const parsed = schema.safeParse({ ...doc.data, id: doc.id });
		if (parsed.success) {
			items.push(parsed.data);
		} else {
			console.error(
				`[${sourceLabel}] skipping invalid ${collectionName}/${doc.id}:`,
				parsed.error.issues
			);
		}
	}
	return sortByOrder(items);
}
