import { createHmac, randomInt } from 'node:crypto';
import { MIN_SESSION_SECRET_LENGTH, getConfig } from '$lib/server/env';
import { CappedMap, type Challenge, createChallenge, verifySolution } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/pbkdf2';
import { z } from 'zod';

export const ALTCHA_ALGORITHM = 'PBKDF2/SHA-256';
export const ALTCHA_COST = 5_000;
export const ALTCHA_TTL_MS = 5 * 60 * 1000; // 5 minutes
const ALTCHA_COUNTER_MIN = 25;
const ALTCHA_COUNTER_MAX = 90;
const MAX_PAYLOAD_BYTES = 8192;

const usedChallengeSignatures = new CappedMap<string, number>({ maxSize: 5000 });

const altchaPayloadSchema = z.object({
	challenge: z.object({
		parameters: z.object({
			algorithm: z.literal(ALTCHA_ALGORITHM),
			nonce: z.string().regex(/^[0-9a-f]+$/i),
			salt: z.string().regex(/^[0-9a-f]+$/i),
			cost: z.number().int().positive(),
			keyLength: z.number().int().positive(),
			keyPrefix: z.string().regex(/^[0-9a-f]+$/i),
			keySignature: z.string().regex(/^[0-9a-f]+$/i),
			expiresAt: z.number().int().positive()
		}),
		signature: z.string().regex(/^[0-9a-f]+$/i)
	}),
	solution: z.object({
		counter: z.number().int().nonnegative(),
		derivedKey: z.string().regex(/^(?:[0-9a-f]{2})+$/),
		time: z.number().optional()
	})
});

function deriveAltchaSecrets(): { sigSecret: string; keySecret: string } {
	const { sessionSecret } = getConfig();
	if (!sessionSecret || sessionSecret.length < MIN_SESSION_SECRET_LENGTH) {
		throw new Error(
			`SESSION_SECRET must be configured (${MIN_SESSION_SECRET_LENGTH}+ characters) for ALTCHA signing.`
		);
	}
	const sigSecret = createHmac('sha256', sessionSecret).update('altcha-sig-v2').digest('hex');
	const keySecret = createHmac('sha256', sessionSecret).update('altcha-key-v2').digest('hex');
	return { sigSecret, keySecret };
}

function pruneExpiredReplays(now: number): void {
	for (const [sig, expiresAtMs] of usedChallengeSignatures) {
		if (expiresAtMs <= now) {
			usedChallengeSignatures.delete(sig);
		}
	}
}

export function resetAltchaReplayGuard(): void {
	usedChallengeSignatures.clear();
}

export async function createAltchaChallenge(now = Date.now()): Promise<Challenge> {
	const { sigSecret, keySecret } = deriveAltchaSecrets();
	return createChallenge({
		algorithm: ALTCHA_ALGORITHM,
		cost: ALTCHA_COST,
		counter: randomInt(ALTCHA_COUNTER_MIN, ALTCHA_COUNTER_MAX),
		deriveKey,
		expiresAt: new Date(now + ALTCHA_TTL_MS),
		hmacSignatureSecret: sigSecret,
		hmacKeySignatureSecret: keySecret
	});
}

export type AltchaVerifyResult =
	| { ok: true }
	| { ok: false; reason: 'missing' | 'malformed' | 'expired' | 'invalid' | 'replayed' };

export async function verifyAltchaPayload(
	encodedPayload: string,
	now = Date.now()
): Promise<AltchaVerifyResult> {
	const trimmed = encodedPayload.trim();
	if (!trimmed) {
		return { ok: false, reason: 'missing' };
	}
	if (trimmed.length > MAX_PAYLOAD_BYTES) {
		return { ok: false, reason: 'malformed' };
	}

	let decodedJson: unknown;
	try {
		const raw = Buffer.from(trimmed, 'base64').toString('utf8');
		decodedJson = JSON.parse(raw);
	} catch {
		return { ok: false, reason: 'malformed' };
	}

	const parsed = altchaPayloadSchema.safeParse(decodedJson);
	if (!parsed.success) {
		return { ok: false, reason: 'malformed' };
	}

	const { challenge, solution } = parsed.data;
	const expiresAtMs = challenge.parameters.expiresAt * 1000;
	if (expiresAtMs <= now) {
		return { ok: false, reason: 'expired' };
	}

	const { sigSecret, keySecret } = deriveAltchaSecrets();
	const result = await verifySolution({
		challenge,
		solution,
		deriveKey,
		hmacSignatureSecret: sigSecret,
		hmacKeySignatureSecret: keySecret
	});

	if (!result.verified) {
		return { ok: false, reason: result.expired ? 'expired' : 'invalid' };
	}

	pruneExpiredReplays(now);
	const accepted = usedChallengeSignatures.setIfAbsent(challenge.signature, expiresAtMs);
	if (!accepted) {
		return { ok: false, reason: 'replayed' };
	}

	return { ok: true };
}
