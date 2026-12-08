import { describe, expect, it } from 'vitest';
import {
	MESSAGE_RETENTION_DAYS,
	MESSAGE_RETENTION_MS,
	MS_PER_DAY,
	getMessageCutoffMs,
	getMessageExpireAtDate,
	getMessageExpireAtMs,
	isMessageExpired
} from './retention';

describe('message 1-year retention policy helpers', () => {
	const now = Date.parse('2026-12-08T12:00:00.000Z');

	it('defines a 365-day retention window', () => {
		expect(MESSAGE_RETENTION_DAYS).toBe(365);
		expect(MESSAGE_RETENTION_MS).toBe(365 * MS_PER_DAY);
		expect(getMessageCutoffMs(now)).toBe(Date.parse('2025-12-08T12:00:00.000Z'));
	});

	it('marks messages strictly over 365 days old as expired and keeps messages at or under 365 days', () => {
		const exactOneYear = new Date(now - MESSAGE_RETENTION_MS).toISOString();
		const justUnderOneYear = new Date(now - MESSAGE_RETENTION_MS + 1).toISOString();
		const justOverOneYear = new Date(now - MESSAGE_RETENTION_MS - 1).toISOString();
		const wayOverOneYear = new Date(now - 400 * MS_PER_DAY).toISOString();

		expect(isMessageExpired(justUnderOneYear, now)).toBe(false);
		expect(isMessageExpired(exactOneYear, now)).toBe(false);
		expect(isMessageExpired(justOverOneYear, now)).toBe(true);
		expect(isMessageExpired(wayOverOneYear, now)).toBe(true);
	});

	it('handles ISO timestamps with non-Z timezone offsets accurately and ignores unparseable values', () => {
		// 2025-12-08T13:59:59+02:00 === 2025-12-08T11:59:59Z (1 second over 365 days)
		expect(isMessageExpired('2025-12-08T13:59:59+02:00', now)).toBe(true);
		// 2025-12-08T14:00:01+02:00 === 2025-12-08T12:00:01Z (1 second under 365 days)
		expect(isMessageExpired('2025-12-08T14:00:01+02:00', now)).toBe(false);
		expect(isMessageExpired('not-a-date', now)).toBe(false);
	});

	it('computes exact expireAt timestamps and throws on invalid createdAt values', () => {
		const createdAt = '2026-12-08T10:30:00.000Z';
		expect(getMessageExpireAtMs(createdAt)).toBe(Date.parse('2027-12-08T10:30:00.000Z'));
		expect(getMessageExpireAtDate(createdAt).toISOString()).toBe('2027-12-08T10:30:00.000Z');
		expect(() => getMessageExpireAtMs('invalid')).toThrow(RangeError);
	});
});
