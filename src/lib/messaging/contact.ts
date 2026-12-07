import type { ContactType } from '$lib/schemas/content';
import { z } from 'zod';

export const MESSAGE_MIN_LENGTH = 5;
export const MESSAGE_MAX_LENGTH = 500;
export const CONTACT_MIN_LENGTH = 2;
export const CONTACT_MAX_LENGTH = 120;
export const NAME_MAX_LENGTH = 80;

const emailCheckSchema = z.string().email();
const handlePattern = /^@[A-Za-z0-9._-]{2,64}$/;

/**
 * Sniffs contact channel without rejecting free-form input.
 * - 'email' for valid email addresses
 * - 'handle' for @handles (Telegram, X, Discord, etc.)
 * - 'other' for phone numbers, URLs, or free-form notes
 */
export function sniffContactType(rawContact: string): ContactType {
	const value = rawContact.trim();
	if (emailCheckSchema.safeParse(value).success) {
		return 'email';
	}
	if (handlePattern.test(value)) {
		return 'handle';
	}
	return 'other';
}

function hasControlChar(value: string): boolean {
	for (let i = 0; i < value.length; i++) {
		const code = value.charCodeAt(i);
		if (code <= 0x1f || code === 0x7f) return true;
	}
	return false;
}

/**
 * Generates a safe `mailto:` URL only when the contact is strictly a valid email
 * address without control characters, preventing `javascript:` or header injection.
 */
export function buildSafeMailtoHref(contact: string, subject?: string): string | null {
	const trimmed = contact.trim();
	if (hasControlChar(trimmed)) return null;
	if (!emailCheckSchema.safeParse(trimmed).success) return null;

	const params = new URLSearchParams();
	if (subject?.trim()) {
		params.set('subject', subject.replace(/[\r\n]+/g, ' ').trim());
	}
	const query = params.toString();
	return query
		? `mailto:${encodeURIComponent(trimmed)}?${query}`
		: `mailto:${encodeURIComponent(trimmed)}`;
}
