import { describe, expect, it } from 'vitest';
import { createSessionToken, verifySessionToken } from './session';

const SECRET = 'unit-test-hmac-secret-at-least-32-bytes';

describe('admin HMAC session tokens', () => {
	it('signs and verifies a valid session token', () => {
		const now = 1_700_000_000;
		const token = createSessionToken('Hello@erez.ac', SECRET, now);
		const verified = verifySessionToken(token, SECRET, now + 100);

		expect(verified).not.toBeNull();
		expect(verified?.email).toBe('hello@erez.ac');
	});

	it('rejects tampered payloads or wrong secrets', () => {
		const now = 1_700_000_000;
		const token = createSessionToken('hello@erez.ac', SECRET, now);
		const tampered = `${token.slice(0, -2)}xx`;

		expect(verifySessionToken(tampered, SECRET, now + 10)).toBeNull();
		expect(verifySessionToken(token, 'different-secret-at-least-32-bytes!', now + 10)).toBeNull();
	});

	it('rejects expired tokens and short session secrets', () => {
		const now = 1_700_000_000;
		const token = createSessionToken('hello@erez.ac', SECRET, now);
		const eightDaysLater = now + 60 * 60 * 24 * 8;

		expect(verifySessionToken(token, SECRET, eightDaysLater)).toBeNull();
		expect(() => createSessionToken('hello@erez.ac', 'short-secret-under-32', now)).toThrow();
	});
});
