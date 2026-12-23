import { env as privateEnv } from '$env/dynamic/private';
import { buildSafeMailtoHref, sniffContactType } from '$lib/messaging/contact';
import type { ContactMessage } from '$lib/schemas/content';
import { solveChallenge } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/pbkdf2';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAltchaChallenge, resetAltchaReplayGuard, verifyAltchaPayload } from './altcha';
import { checkContactRateLimit, consumeContactRateLimit, resetRateLimiters } from './rate-limit';
import { sanitizeContactSubmission, sanitizeMultiline, sanitizeSingleLine } from './sanitize';
import { formatTelegramMessage, notifyTelegram } from './telegram';

function encodePayload(obj: unknown): string {
	return Buffer.from(JSON.stringify(obj), 'utf8').toString('base64');
}

describe('contact sniffing, sanitization & mailto safety', () => {
	it('sniffs emails, @handles, and free-form contacts without rejecting them', () => {
		expect(sniffContactType('ada@example.com')).toBe('email');
		expect(sniffContactType('  konsta.j@erez.ac  ')).toBe('email');
		expect(sniffContactType('@konsta_dev')).toBe('handle');
		expect(sniffContactType('@user.name-1')).toBe('handle');
		expect(sniffContactType('+358 40 123 4567')).toBe('other');
		expect(sniffContactType('LinkedIn: Ada Lovelace')).toBe('other');
		expect(sniffContactType('@')).toBe('other');
	});

	it('generates RFC 6068 safe mailto links only for valid email addresses', () => {
		expect(buildSafeMailtoHref('ada@example.com', 'Re: erez.ac')).toBe(
			'mailto:ada@example.com?subject=Re%3A%20erez.ac'
		);
		expect(buildSafeMailtoHref('hello@erez.ac')).toBe('mailto:hello@erez.ac');
		expect(buildSafeMailtoHref('ada+tag@example.com', 'Hello world')).toBe(
			'mailto:ada%2Btag@example.com?subject=Hello%20world'
		);
		expect(buildSafeMailtoHref('javascript:alert(1)')).toBeNull();
		expect(buildSafeMailtoHref('@ada_dev')).toBeNull();
		expect(buildSafeMailtoHref('ada@example.com\r\nBcc: evil@example.com')).toBeNull();
	});

	it('strips control characters, bidi overrides, and CRLF injections while keeping safe plain text', () => {
		expect(sanitizeSingleLine('Ada\r\nBcc: evil@example.com\u0000\u202E', 80)).toBe(
			'Ada Bcc: evil@example.com'
		);
		expect(
			sanitizeMultiline(
				'Line 1\r\n\r\n\r\n\r\nLine 2\u0000\u0007\u202E <script>alert(1)</script>',
				500
			)
		).toBe('Line 1\n\nLine 2 <script>alert(1)</script>');

		const result = sanitizeContactSubmission({
			name: '  Konsta\t\nAdmin  ',
			contact: '  @handle\r\n  ',
			message: 'Hello!\r\nSecond line'
		});
		expect(result).toEqual({
			name: 'Konsta Admin',
			contact: '@handle',
			contactType: 'handle',
			message: 'Hello!\nSecond line'
		});
	});
});

describe('contact rate limiting (2 messages per 3 minutes)', () => {
	beforeEach(() => {
		resetRateLimiters();
	});

	it('allows 2 messages per 3-minute window per IP, blocks the 3rd, and resets after 3 minutes', () => {
		const t0 = 1_700_000_000_000;

		// Read-only check does not consume slots
		expect(checkContactRateLimit('203.0.113.10', t0).allowed).toBe(true);
		expect(checkContactRateLimit('203.0.113.10', t0).allowed).toBe(true);

		expect(consumeContactRateLimit('203.0.113.10', t0).allowed).toBe(true);
		expect(consumeContactRateLimit('203.0.113.10', t0 + 10_000).allowed).toBe(true);

		const blocked = consumeContactRateLimit('203.0.113.10', t0 + 20_000);
		expect(blocked.allowed).toBe(false);
		expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
		expect(checkContactRateLimit('203.0.113.10', t0 + 20_000).allowed).toBe(false);

		// Different IP is unaffected
		expect(consumeContactRateLimit('203.0.113.11', t0 + 20_000).allowed).toBe(true);

		// Original IP succeeds once the oldest slot exits the 3-minute window
		expect(consumeContactRateLimit('203.0.113.10', t0 + 3 * 60 * 1000 + 1000).allowed).toBe(true);
	});
});

describe('self-hosted ALTCHA challenge, verification & replay protection', () => {
	beforeEach(() => {
		resetAltchaReplayGuard();
	});

	it('accepts a freshly solved challenge once and blocks replays, tampering, and expiry', async () => {
		const challenge = await createAltchaChallenge();
		const solution = await solveChallenge({ challenge, deriveKey });
		expect(solution).not.toBeNull();
		if (!solution) return;

		const encoded = encodePayload({ challenge, solution });
		expect(await verifyAltchaPayload(encoded)).toEqual({ ok: true });

		// Replaying the exact same payload must be rejected
		expect(await verifyAltchaPayload(encoded)).toEqual({ ok: false, reason: 'replayed' });

		// Tampered signature must fail
		const tamperedSig = encodePayload({
			challenge: { ...challenge, signature: '0'.repeat(64) },
			solution
		});
		expect(await verifyAltchaPayload(tamperedSig)).toEqual({ ok: false, reason: 'invalid' });

		// Tampered derivedKey must fail
		const tamperedSol = encodePayload({
			challenge,
			solution: { ...solution, derivedKey: 'ff'.repeat(32) }
		});
		expect(await verifyAltchaPayload(tamperedSol)).toEqual({ ok: false, reason: 'invalid' });

		// Expired challenge must fail
		const expiredChallenge = await createAltchaChallenge(Date.now() - 10 * 60 * 1000);
		const expiredSolution = await solveChallenge({ challenge: expiredChallenge, deriveKey });
		expect(expiredSolution).not.toBeNull();
		if (expiredSolution) {
			const expiredPayload = encodePayload({
				challenge: expiredChallenge,
				solution: expiredSolution
			});
			expect(await verifyAltchaPayload(expiredPayload)).toEqual({ ok: false, reason: 'expired' });
		}

		// Missing / malformed / algorithm downgrade must fail
		expect(await verifyAltchaPayload('')).toEqual({ ok: false, reason: 'missing' });
		expect(await verifyAltchaPayload('not-valid-base64!!!')).toEqual({
			ok: false,
			reason: 'malformed'
		});
		expect(
			await verifyAltchaPayload(
				encodePayload({
					challenge: {
						...challenge,
						parameters: { ...challenge.parameters, algorithm: 'SHA-256' }
					},
					solution
				})
			)
		).toEqual({ ok: false, reason: 'malformed' });
	});
});

describe('Telegram plain-text notifier', () => {
	const origToken = privateEnv.TELEGRAM_BOT_TOKEN;
	const origChatId = privateEnv.TELEGRAM_CHAT_ID;

	const sampleMessage: ContactMessage = {
		id: 'msg-test-1',
		name: 'Ada Lovelace',
		contact: '@ada_dev',
		contactType: 'handle',
		message: 'Hello <script>alert(1)</script> *bold*',
		locale: 'fi',
		read: false,
		createdAt: '2026-12-07T10:30:00.000Z'
	};

	afterEach(() => {
		if (origToken === undefined) {
			Reflect.deleteProperty(privateEnv, 'TELEGRAM_BOT_TOKEN');
		} else {
			privateEnv.TELEGRAM_BOT_TOKEN = origToken;
		}
		if (origChatId === undefined) {
			Reflect.deleteProperty(privateEnv, 'TELEGRAM_CHAT_ID');
		} else {
			privateEnv.TELEGRAM_CHAT_ID = origChatId;
		}
	});

	it('formats PII-free plain-text alerts and sends without parse_mode or link previews', async () => {
		const text = formatTelegramMessage(sampleMessage, 'https://erez.ac/admin/messages');
		expect(text).toContain('New message on erez.ac');
		expect(text).toContain('Locale: FI');
		expect(text).toContain('Inbox: https://erez.ac/admin/messages');
		// Personal data must never leave Google Cloud EU via Telegram
		expect(text).not.toContain('Ada Lovelace');
		expect(text).not.toContain('@ada_dev');
		expect(text).not.toContain('Hello <script>');

		privateEnv.TELEGRAM_BOT_TOKEN = '123456:TEST-TOKEN';
		privateEnv.TELEGRAM_CHAT_ID = '987654321';

		const mockFetch = vi
			.fn<typeof fetch>()
			.mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));

		const res = await notifyTelegram(sampleMessage, 'https://erez.ac/admin/messages', mockFetch);
		expect(res).toEqual({ delivered: true, mode: 'telegram' });
		expect(mockFetch).toHaveBeenCalledTimes(1);

		const [url, init] = mockFetch.mock.calls[0] ?? [];
		expect(url).toBe('https://api.telegram.org/bot123456:TEST-TOKEN/sendMessage');
		const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
		expect(body.chat_id).toBe('987654321');
		expect(body.parse_mode).toBeUndefined();
		expect(body.link_preview_options).toEqual({ is_disabled: true });
		expect(String(body.text)).not.toContain('Ada Lovelace');
		expect(String(body.text)).not.toContain('@ada_dev');
		expect(String(body.text)).not.toContain('Hello <script>');
	});

	it('falls back to PII-free dev-log when unconfigured and handles Telegram API errors gracefully', async () => {
		Reflect.deleteProperty(privateEnv, 'TELEGRAM_BOT_TOKEN');
		Reflect.deleteProperty(privateEnv, 'TELEGRAM_CHAT_ID');
		const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});

		const devRes = await notifyTelegram(sampleMessage, 'http://localhost:5180/admin/messages');
		expect(devRes).toEqual({ delivered: true, mode: 'dev-log' });
		const loggedPayload = JSON.stringify(infoSpy.mock.calls);
		expect(loggedPayload).not.toContain('Ada Lovelace');
		expect(loggedPayload).not.toContain('@ada_dev');
		expect(loggedPayload).not.toContain('Hello <script>');
		infoSpy.mockRestore();

		privateEnv.TELEGRAM_BOT_TOKEN = '123456:SECRET';
		privateEnv.TELEGRAM_CHAT_ID = '987654321';
		const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
		const failingFetch = vi
			.fn<typeof fetch>()
			.mockResolvedValue(new Response('Bad Gateway', { status: 502 }));

		const failRes = await notifyTelegram(
			sampleMessage,
			'https://erez.ac/admin/messages',
			failingFetch
		);
		expect(failRes.delivered).toBe(false);
		expect(failRes.mode).toBe('telegram');
		// Never leak the secret bot token in error details
		expect(failRes.error).not.toContain('123456:SECRET');
		errSpy.mockRestore();
	});
});
