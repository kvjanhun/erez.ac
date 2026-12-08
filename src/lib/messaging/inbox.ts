import type { ContactMessage, ContactType, Locale } from '$lib/schemas/content';
import { MS_PER_DAY } from './retention';

export type MessageStatusFilter = 'all' | 'unread' | 'read';
export type MessageTypeFilter = 'all' | ContactType;
export type MessageLocaleFilter = 'all' | Locale;

export interface MessageFilters {
	query: string;
	status: MessageStatusFilter;
	contactType: MessageTypeFilter;
	locale: MessageLocaleFilter;
	lastDays: number | null;
}

export const DEFAULT_MESSAGE_FILTERS: MessageFilters = {
	query: '',
	status: 'all',
	contactType: 'all',
	locale: 'all',
	lastDays: null
};

export function contactTypeLabel(type: ContactType): string {
	if (type === 'email') return 'Email';
	if (type === 'handle') return '@Handle';
	return 'Contact';
}

export function hasActiveMessageFilters(filters: MessageFilters): boolean {
	const hasDaysFilter =
		typeof filters.lastDays === 'number' &&
		Number.isFinite(filters.lastDays) &&
		filters.lastDays > 0;
	return (
		filters.query.trim().length > 0 ||
		filters.status !== 'all' ||
		filters.contactType !== 'all' ||
		filters.locale !== 'all' ||
		hasDaysFilter
	);
}

export function filterMessages(
	messages: readonly ContactMessage[],
	filters: MessageFilters,
	now = Date.now()
): ContactMessage[] {
	const tokens = filters.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
	const days =
		typeof filters.lastDays === 'number' &&
		Number.isFinite(filters.lastDays) &&
		filters.lastDays > 0
			? filters.lastDays
			: null;
	const cutoffMs = days !== null ? now - days * MS_PER_DAY : null;

	return messages.filter((msg) => {
		if (filters.status === 'unread' && msg.read) return false;
		if (filters.status === 'read' && !msg.read) return false;
		if (filters.contactType !== 'all' && msg.contactType !== filters.contactType) return false;
		if (filters.locale !== 'all' && msg.locale !== filters.locale) return false;
		if (cutoffMs !== null) {
			const createdMs = Date.parse(msg.createdAt);
			if (!Number.isNaN(createdMs) && createdMs < cutoffMs) return false;
		}

		if (tokens.length === 0) return true;

		const haystack = [
			msg.name || 'Anonymous',
			msg.contact,
			msg.message,
			msg.contactType,
			contactTypeLabel(msg.contactType),
			msg.locale
		]
			.join(' ')
			.toLowerCase();

		return tokens.every((token) => haystack.includes(token));
	});
}

export interface BulkDeletePromptOptions {
	selectedCount: number;
	visibleCount: number;
	totalCount: number;
	filtered: boolean;
}

export function buildBulkDeletePrompt(opts: BulkDeletePromptOptions): {
	title: string;
	message: string;
	confirmLabel: string;
} {
	if (opts.selectedCount > 0) {
		const noun = opts.selectedCount === 1 ? 'message' : 'messages';
		return {
			title: `Delete ${opts.selectedCount} selected ${noun}?`,
			message: `This permanently removes the ${opts.selectedCount} selected ${noun} from your inbox.`,
			confirmLabel: 'Delete selected'
		};
	}

	const noun = opts.visibleCount === 1 ? 'message' : 'messages';
	if (opts.filtered && opts.visibleCount < opts.totalCount) {
		const kept = opts.totalCount - opts.visibleCount;
		const keptNoun = kept === 1 ? 'message' : 'messages';
		return {
			title: `Delete all ${opts.visibleCount} matching ${noun}?`,
			message: `This permanently removes all ${opts.visibleCount} ${noun} matching your current filter. ${kept} other ${keptNoun} outside this filter will be kept.`,
			confirmLabel: 'Delete all'
		};
	}

	return {
		title: `Delete all ${opts.visibleCount} ${noun}?`,
		message: `This permanently removes all ${opts.visibleCount} ${noun} from your inbox.`,
		confirmLabel: 'Delete all'
	};
}

export function formatMessageTimestamp(iso: string): string {
	try {
		return new Intl.DateTimeFormat('en-GB', {
			dateStyle: 'medium',
			timeStyle: 'short',
			timeZone: 'Europe/Helsinki'
		}).format(new Date(iso));
	} catch {
		return iso;
	}
}
