const MAX_TRACKED_IPS = 5000;

export const CONTACT_RATE_WINDOW_MS = 3 * 60 * 1000; // 3 minutes
export const CONTACT_RATE_LIMIT = 2; // 2 messages per 3 minutes

export const ALTCHA_CHALLENGE_WINDOW_MS = 3 * 60 * 1000;
export const ALTCHA_CHALLENGE_LIMIT = 20; // Generous ceiling for challenge refreshes

export interface RateLimitResult {
	allowed: boolean;
	retryAfterSeconds: number;
}

export class SlidingWindowLimiter {
	private readonly hits = new Map<string, number[]>();

	constructor(
		private readonly limit: number,
		private readonly windowMs: number,
		private readonly maxTrackedKeys = MAX_TRACKED_IPS
	) {}

	private pruneExpired(now: number): void {
		for (const [key, timestamps] of this.hits) {
			const active = timestamps.filter((ts) => now - ts < this.windowMs);
			if (active.length === 0) {
				this.hits.delete(key);
			} else {
				this.hits.set(key, active);
			}
		}
	}

	private getActiveTimestamps(key: string, now: number): number[] {
		const existing = this.hits.get(key);
		if (!existing) return [];
		const active = existing.filter((ts) => now - ts < this.windowMs);
		if (active.length === 0) {
			this.hits.delete(key);
		} else {
			this.hits.set(key, active);
		}
		return active;
	}

	private computeRetryAfterSeconds(active: number[], now: number): number {
		const oldest = active[0];
		if (oldest === undefined) return 0;
		const remainingMs = Math.max(1000, this.windowMs - (now - oldest));
		return Math.ceil(remainingMs / 1000);
	}

	check(key: string, now = Date.now()): RateLimitResult {
		const active = this.getActiveTimestamps(key, now);
		if (active.length >= this.limit) {
			return { allowed: false, retryAfterSeconds: this.computeRetryAfterSeconds(active, now) };
		}
		return { allowed: true, retryAfterSeconds: 0 };
	}

	consume(key: string, now = Date.now()): RateLimitResult {
		if (this.hits.size >= this.maxTrackedKeys && !this.hits.has(key)) {
			this.pruneExpired(now);
			if (this.hits.size >= this.maxTrackedKeys) {
				const oldestKey = this.hits.keys().next().value;
				if (oldestKey !== undefined) this.hits.delete(oldestKey);
			}
		}

		const active = this.getActiveTimestamps(key, now);
		if (active.length >= this.limit) {
			return { allowed: false, retryAfterSeconds: this.computeRetryAfterSeconds(active, now) };
		}

		active.push(now);
		this.hits.set(key, active);
		return { allowed: true, retryAfterSeconds: 0 };
	}

	reset(): void {
		this.hits.clear();
	}
}

const contactLimiter = new SlidingWindowLimiter(CONTACT_RATE_LIMIT, CONTACT_RATE_WINDOW_MS);
const altchaChallengeLimiter = new SlidingWindowLimiter(
	ALTCHA_CHALLENGE_LIMIT,
	ALTCHA_CHALLENGE_WINDOW_MS
);

export function checkContactRateLimit(ip: string, now = Date.now()): RateLimitResult {
	return contactLimiter.check(ip, now);
}

export function consumeContactRateLimit(ip: string, now = Date.now()): RateLimitResult {
	return contactLimiter.consume(ip, now);
}

export function consumeAltchaChallengeLimit(ip: string, now = Date.now()): RateLimitResult {
	return altchaChallengeLimiter.consume(ip, now);
}

export function resetRateLimiters(): void {
	contactLimiter.reset();
	altchaChallengeLimiter.reset();
}
