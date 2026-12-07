import type { ContactFormInput } from '$lib/schemas/content';
import { getConfig } from '$lib/server/env';

const RATE_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_REQUESTS_PER_IP = 5;
const MAX_TRACKED_IPS = 5000;
const ipHits = new Map<string, number[]>();

function pruneExpiredHits(now: number): void {
	for (const [key, timestamps] of ipHits) {
		const active = timestamps.filter((ts) => now - ts < RATE_WINDOW_MS);
		if (active.length === 0) {
			ipHits.delete(key);
		} else {
			ipHits.set(key, active);
		}
	}
}

export function resetContactRateLimiter(): void {
	ipHits.clear();
}

export function checkContactRateLimit(ip: string, now = Date.now()): boolean {
	if (ipHits.size >= MAX_TRACKED_IPS) {
		pruneExpiredHits(now);
		if (ipHits.size >= MAX_TRACKED_IPS) {
			const oldestKey = ipHits.keys().next().value;
			if (oldestKey !== undefined) ipHits.delete(oldestKey);
		}
	}

	const existing = (ipHits.get(ip) ?? []).filter((ts) => now - ts < RATE_WINDOW_MS);
	if (existing.length >= MAX_REQUESTS_PER_IP) {
		ipHits.set(ip, existing);
		return false;
	}
	existing.push(now);
	ipHits.set(ip, existing);
	return true;
}

export function sanitizeHeaderText(value: string): string {
	return value.replace(/[\r\n]+/g, ' ').trim();
}

export async function sendContactEmail(
	input: ContactFormInput,
	toEmail?: string
): Promise<{ delivered: boolean; mode: 'resend' | 'dev-log'; error?: string }> {
	const cfg = getConfig();
	const recipient = toEmail || cfg.contactToEmail;

	if (!cfg.resendApiKey) {
		if (cfg.isProd) {
			return {
				delivered: false,
				mode: 'resend',
				error: 'Email relay is not configured on the server.'
			};
		}
		console.info('[contact:dev-log]', {
			to: recipient,
			fromName: input.name,
			replyTo: input.email,
			messagePreview: input.message.slice(0, 200)
		});
		return { delivered: true, mode: 'dev-log' };
	}

	const resp = await fetch('https://api.resend.com/emails', {
		method: 'POST',
		headers: {
			authorization: `Bearer ${cfg.resendApiKey}`,
			'content-type': 'application/json'
		},
		body: JSON.stringify({
			from: `erez.ac Contact <${cfg.contactFromEmail}>`,
			to: [recipient],
			reply_to: input.email,
			subject: `[erez.ac] Message from ${sanitizeHeaderText(input.name)}`,
			text: `From: ${sanitizeHeaderText(input.name)} <${input.email}>\n\n${input.message}`
		})
	});

	if (!resp.ok) {
		const detail = await resp.text().catch(() => '');
		console.error('[contact:resend-error]', resp.status, detail);
		return {
			delivered: false,
			mode: 'resend',
			error: `Could not deliver your message right now. Please email ${recipient} directly.`
		};
	}

	return { delivered: true, mode: 'resend' };
}
