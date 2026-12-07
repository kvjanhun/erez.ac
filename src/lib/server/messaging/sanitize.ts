import {
	CONTACT_MAX_LENGTH,
	MESSAGE_MAX_LENGTH,
	NAME_MAX_LENGTH,
	sniffContactType
} from '$lib/messaging/contact';
import type { ContactType } from '$lib/schemas/content';

function isUnsafeCodeUnit(code: number, allowNewline: boolean): boolean {
	if (allowNewline && code === 0x0a) return false;
	// C0 controls (0x00-0x1F), DEL + C1 controls (0x7F-0x9F)
	if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) return true;
	// Unicode bidirectional spoofing/override/isolate characters
	if (
		code === 0x061c ||
		code === 0x200e ||
		code === 0x200f ||
		(code >= 0x202a && code <= 0x202e) ||
		(code >= 0x2066 && code <= 0x2069)
	) {
		return true;
	}
	return false;
}

function stripUnsafeCharacters(value: string, allowNewline: boolean): string {
	let out = '';
	for (let i = 0; i < value.length; i++) {
		const code = value.charCodeAt(i);
		if (!isUnsafeCodeUnit(code, allowNewline)) {
			out += value[i];
		}
	}
	return out;
}

/**
 * Sanitizes single-line fields (name, contact):
 * - NFC Unicode normalization
 * - Replaces CR/LF/tabs with spaces (prevents log/header injection)
 * - Strips null bytes, control chars, and Unicode bidi spoofing overrides
 * - Collapses repeated whitespace and enforces max length
 */
export function sanitizeSingleLine(raw: string, maxLength: number): string {
	const collapsed = raw.normalize('NFC').replace(/[\r\n\t]+/g, ' ');
	return stripUnsafeCharacters(collapsed, false).replace(/ {2,}/g, ' ').trim().slice(0, maxLength);
}

/**
 * Sanitizes multiline message bodies while preserving plain text safely:
 * - NFC Unicode normalization
 * - Normalizes CRLF/CR to LF
 * - Strips null bytes, control chars (except LF), and Unicode bidi spoofing overrides
 * - Collapses excessive blank lines (3+ -> 2) and enforces max length
 */
export function sanitizeMultiline(raw: string, maxLength: number): string {
	const normalized = raw.normalize('NFC').replace(/\r\n?/g, '\n').replace(/\t/g, ' ');
	return stripUnsafeCharacters(normalized, true)
		.replace(/\n{3,}/g, '\n\n')
		.trim()
		.slice(0, maxLength);
}

export interface SanitizedContactSubmission {
	name: string;
	contact: string;
	contactType: ContactType;
	message: string;
}

export function sanitizeContactSubmission(input: {
	name: string;
	contact: string;
	message: string;
}): SanitizedContactSubmission {
	const name = sanitizeSingleLine(input.name, NAME_MAX_LENGTH);
	const contact = sanitizeSingleLine(input.contact, CONTACT_MAX_LENGTH);
	const message = sanitizeMultiline(input.message, MESSAGE_MAX_LENGTH);
	const contactType = sniffContactType(contact);
	return { name, contact, contactType, message };
}
