import { type Challenge, type Solution, solveChallenge } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/web/pbkdf2';

const EXPIRY_BUFFER_MS = 30_000;
const WORKER_TIMEOUT_MS = 10_000;

interface CachedSolution {
	payload: string;
	expiresAtMs: number;
}

let cached: CachedSolution | null = null;
let inflight: Promise<CachedSolution | null> | null = null;

function encodePayload(challenge: Challenge, solution: Solution): string {
	const json = JSON.stringify({ challenge, solution });
	const bytes = new TextEncoder().encode(json);
	let binary = '';
	for (const byte of bytes) {
		binary += String.fromCharCode(byte);
	}
	return btoa(binary);
}

function solveInWorker(challenge: Challenge): Promise<Solution> {
	return new Promise((resolve, reject) => {
		const worker = new Worker(new URL('./altcha.worker.ts', import.meta.url), {
			type: 'module'
		});
		const timer = setTimeout(() => {
			worker.terminate();
			reject(new Error('Verification worker timed out.'));
		}, WORKER_TIMEOUT_MS);
		const finish = () => clearTimeout(timer);

		worker.onmessage = (event: MessageEvent<{ solution?: Solution; error?: string }>) => {
			finish();
			worker.terminate();
			if (event.data.solution) {
				resolve(event.data.solution);
			} else {
				reject(new Error(event.data.error ?? 'Failed to solve verification challenge.'));
			}
		};
		worker.onerror = (err) => {
			finish();
			worker.terminate();
			reject(err instanceof Error ? err : new Error('Verification worker error.'));
		};
		worker.postMessage({ challenge });
	});
}

async function solveChallengeClient(challenge: Challenge): Promise<Solution> {
	if (typeof Worker !== 'undefined') {
		try {
			return await solveInWorker(challenge);
		} catch {
			// Fall back to main-thread Web Crypto solver if Worker creation fails
		}
	}
	const solution = await solveChallenge({ challenge, deriveKey });
	if (!solution) {
		throw new Error('Verification challenge timed out.');
	}
	return solution;
}

async function fetchAndSolve(): Promise<CachedSolution> {
	const resp = await fetch('/api/altcha', {
		method: 'GET',
		credentials: 'same-origin',
		cache: 'no-store'
	});
	if (!resp.ok) {
		throw new Error(`Challenge request failed (${resp.status}).`);
	}
	const challenge = (await resp.json()) as Challenge;
	const solution = await solveChallengeClient(challenge);
	const expiresAtSec = challenge.parameters.expiresAt ?? Math.floor(Date.now() / 1000) + 300;
	const solved: CachedSolution = {
		payload: encodePayload(challenge, solution),
		expiresAtMs: expiresAtSec * 1000
	};
	cached = solved;
	return solved;
}

function hasFreshCache(): boolean {
	return cached !== null && cached.expiresAtMs - Date.now() > EXPIRY_BUFFER_MS;
}

/**
 * Starts solving an ALTCHA challenge in the background (e.g. on first form focus)
 * so submission feels instantaneous for real visitors.
 */
export function prefetchAltchaChallenge(): void {
	if (hasFreshCache() || inflight) return;
	inflight = fetchAndSolve()
		.catch(() => {
			cached = null;
			return null;
		})
		.finally(() => {
			inflight = null;
		});
}

/**
 * Returns a fresh base64-encoded ALTCHA payload and clears the single-use cache
 * so every subsequent submission solves a brand-new challenge.
 */
export async function consumeAltchaPayload(): Promise<string> {
	if (hasFreshCache() && cached) {
		const { payload } = cached;
		cached = null;
		return payload;
	}

	if (inflight) {
		const pending = await inflight;
		if (pending && pending.expiresAtMs - Date.now() > EXPIRY_BUFFER_MS) {
			cached = null;
			return pending.payload;
		}
	}

	const solved = await fetchAndSolve();
	cached = null;
	return solved.payload;
}

export function resetAltchaClientCache(): void {
	cached = null;
	inflight = null;
}
