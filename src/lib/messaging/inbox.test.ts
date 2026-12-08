import type { ContactMessage } from '$lib/schemas/content';
import { describe, expect, it } from 'vitest';
import {
	DEFAULT_LAST_DAYS,
	DEFAULT_MESSAGE_FILTERS,
	buildBulkDeletePrompt,
	contactTypeLabel,
	filterMessages,
	hasActiveMessageFilters
} from './inbox';

const NOW = Date.parse('2026-12-08T12:00:00.000Z');

const SAMPLE_MESSAGES: ContactMessage[] = [
	{
		id: 'msg-1',
		name: 'Ada Lovelace',
		contact: 'ada@example.com',
		contactType: 'email',
		message: 'Interested in collaborating on a SvelteKit project.',
		locale: 'en',
		read: false,
		createdAt: '2026-12-08T09:00:00.000Z'
	},
	{
		id: 'msg-2',
		name: '',
		contact: '@matti_dev',
		contactType: 'handle',
		message: 'Hieno portfolio ja selkeä rakenne!',
		locale: 'fi',
		read: true,
		createdAt: '2026-11-28T15:30:00.000Z'
	},
	{
		id: 'msg-3',
		name: 'Grace Hopper',
		contact: '+358 40 123 4567',
		contactType: 'other',
		message: 'Please give me a quick call about cloud architecture.',
		locale: 'en',
		read: false,
		createdAt: '2026-06-06T12:00:00.000Z'
	},
	{
		id: 'msg-old',
		name: 'Alan Turing',
		contact: 'alan@example.com',
		contactType: 'email',
		message: 'Older message from over a year ago.',
		locale: 'en',
		read: true,
		createdAt: '2025-10-01T12:00:00.000Z'
	}
];

describe('messages inbox filtering and bulk helpers', () => {
	it('defaults to filtering the last 366 days and supports custom lastDays or cleared date cutoff', () => {
		expect(DEFAULT_LAST_DAYS).toBe(366);
		expect(DEFAULT_MESSAGE_FILTERS.lastDays).toBe(366);
		expect(hasActiveMessageFilters(DEFAULT_MESSAGE_FILTERS)).toBe(false);
		expect(hasActiveMessageFilters({ ...DEFAULT_MESSAGE_FILTERS, query: '   ' })).toBe(false);
		expect(hasActiveMessageFilters({ ...DEFAULT_MESSAGE_FILTERS, lastDays: 30 })).toBe(true);
		expect(hasActiveMessageFilters({ ...DEFAULT_MESSAGE_FILTERS, lastDays: null })).toBe(true);

		// Default 366-day filter keeps messages within 366 days and hides the 2025 message
		expect(filterMessages(SAMPLE_MESSAGES, DEFAULT_MESSAGE_FILTERS, NOW).map((m) => m.id)).toEqual([
			'msg-1',
			'msg-2',
			'msg-3'
		]);

		// Last 7 days keeps only today's message
		expect(
			filterMessages(SAMPLE_MESSAGES, { ...DEFAULT_MESSAGE_FILTERS, lastDays: 7 }, NOW).map(
				(m) => m.id
			)
		).toEqual(['msg-1']);

		// Last 30 days keeps today's and 10-day-old messages
		expect(
			filterMessages(SAMPLE_MESSAGES, { ...DEFAULT_MESSAGE_FILTERS, lastDays: 30 }, NOW).map(
				(m) => m.id
			)
		).toEqual(['msg-1', 'msg-2']);

		// Clearing lastDays (null) reveals older messages too
		expect(
			filterMessages(SAMPLE_MESSAGES, { ...DEFAULT_MESSAGE_FILTERS, lastDays: null }, NOW).map(
				(m) => m.id
			)
		).toEqual(['msg-1', 'msg-2', 'msg-3', 'msg-old']);
	});

	it('filters case-insensitively across name, Anonymous fallback, contact, and body with multi-token queries', () => {
		expect(
			filterMessages(
				SAMPLE_MESSAGES,
				{ ...DEFAULT_MESSAGE_FILTERS, query: 'ADA sveltekit' },
				NOW
			).map((m) => m.id)
		).toEqual(['msg-1']);

		expect(
			filterMessages(
				SAMPLE_MESSAGES,
				{ ...DEFAULT_MESSAGE_FILTERS, query: 'anonymous matti' },
				NOW
			).map((m) => m.id)
		).toEqual(['msg-2']);

		expect(
			filterMessages(SAMPLE_MESSAGES, { ...DEFAULT_MESSAGE_FILTERS, query: '+358 cloud' }, NOW).map(
				(m) => m.id
			)
		).toEqual(['msg-3']);
	});

	it('applies status, contactType, locale, and lastDays filters independently and together', () => {
		expect(
			filterMessages(SAMPLE_MESSAGES, { ...DEFAULT_MESSAGE_FILTERS, status: 'unread' }, NOW).map(
				(m) => m.id
			)
		).toEqual(['msg-1', 'msg-3']);

		expect(
			filterMessages(SAMPLE_MESSAGES, { ...DEFAULT_MESSAGE_FILTERS, status: 'read' }, NOW).map(
				(m) => m.id
			)
		).toEqual(['msg-2']);

		expect(
			filterMessages(
				SAMPLE_MESSAGES,
				{ ...DEFAULT_MESSAGE_FILTERS, contactType: 'handle' },
				NOW
			).map((m) => m.id)
		).toEqual(['msg-2']);

		expect(
			filterMessages(
				SAMPLE_MESSAGES,
				{
					query: 'cloud',
					status: 'unread',
					contactType: 'other',
					locale: 'en',
					lastDays: 366
				},
				NOW
			).map((m) => m.id)
		).toEqual(['msg-3']);

		expect(hasActiveMessageFilters({ ...DEFAULT_MESSAGE_FILTERS, contactType: 'email' })).toBe(
			true
		);
	});

	it('builds accurate confirmation prompts for selected, filtered, and full bulk deletes', () => {
		expect(
			buildBulkDeletePrompt({ selectedCount: 1, visibleCount: 3, totalCount: 3, filtered: false })
		).toEqual({
			title: 'Delete 1 selected message?',
			message: 'This permanently removes the 1 selected message from your inbox.',
			confirmLabel: 'Delete selected'
		});

		expect(
			buildBulkDeletePrompt({ selectedCount: 2, visibleCount: 3, totalCount: 3, filtered: false })
		).toEqual({
			title: 'Delete 2 selected messages?',
			message: 'This permanently removes the 2 selected messages from your inbox.',
			confirmLabel: 'Delete selected'
		});

		expect(
			buildBulkDeletePrompt({ selectedCount: 0, visibleCount: 3, totalCount: 3, filtered: false })
		).toEqual({
			title: 'Delete all 3 messages?',
			message: 'This permanently removes all 3 messages from your inbox.',
			confirmLabel: 'Delete all'
		});

		expect(
			buildBulkDeletePrompt({ selectedCount: 0, visibleCount: 1, totalCount: 3, filtered: true })
		).toEqual({
			title: 'Delete all 1 matching message?',
			message:
				'This permanently removes all 1 message matching your current filter. 2 other messages outside this filter will be kept.',
			confirmLabel: 'Delete all'
		});
	});

	it('formats contact type labels cleanly', () => {
		expect(contactTypeLabel('email')).toBe('Email');
		expect(contactTypeLabel('handle')).toBe('@Handle');
		expect(contactTypeLabel('other')).toBe('Contact');
	});
});
