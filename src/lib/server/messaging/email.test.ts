import { beforeEach, describe, expect, it } from 'vitest';
import { checkContactRateLimit, resetContactRateLimiter, sanitizeHeaderText } from './email';

describe('contact messaging hardening', () => {
	beforeEach(() => {
		resetContactRateLimiter();
	});

	it('enforces 5 requests per 10-minute window per IP and resets after window expires', () => {
		const t0 = 1_700_000_000_000;
		for (let i = 0; i < 5; i++) {
			expect(checkContactRateLimit('203.0.113.10', t0 + i * 1000)).toBe(true);
		}
		expect(checkContactRateLimit('203.0.113.10', t0 + 6000)).toBe(false);
		// Different IP is unaffected
		expect(checkContactRateLimit('203.0.113.11', t0 + 6000)).toBe(true);
		// Original IP succeeds after 10 minutes
		expect(checkContactRateLimit('203.0.113.10', t0 + 10 * 60 * 1000 + 10_000)).toBe(true);
	});

	it('strips CR/LF sequences from email subject names', () => {
		expect(sanitizeHeaderText('Ada\r\nBcc: evil@example.com')).toBe('Ada Bcc: evil@example.com');
	});
});
