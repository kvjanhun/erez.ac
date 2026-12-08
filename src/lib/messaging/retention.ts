export const MS_PER_DAY = 86_400_000;
export const MESSAGE_RETENTION_DAYS = 365;
export const MESSAGE_RETENTION_MS = MESSAGE_RETENTION_DAYS * MS_PER_DAY;

/**
 * Earliest `createdAt` timestamp (in epoch ms) still retained at `now`.
 * Messages strictly older than 365 days (`createdMs < cutoffMs`) are expired.
 */
export function getMessageCutoffMs(now = Date.now()): number {
	return now - MESSAGE_RETENTION_MS;
}

/**
 * Exact expiration timestamp (epoch ms) for a message created at `createdAt`.
 * Used to populate Firestore's native TTL `expireAt` Timestamp field.
 */
export function getMessageExpireAtMs(createdAt: string): number {
	const createdMs = Date.parse(createdAt);
	if (Number.isNaN(createdMs)) {
		throw new RangeError(`Invalid message createdAt timestamp: ${createdAt}`);
	}
	return createdMs + MESSAGE_RETENTION_MS;
}

export function getMessageExpireAtDate(createdAt: string): Date {
	return new Date(getMessageExpireAtMs(createdAt));
}

export function isMessageExpired(createdAt: string, now = Date.now()): boolean {
	const createdMs = Date.parse(createdAt);
	if (Number.isNaN(createdMs)) return false;
	return createdMs < getMessageCutoffMs(now);
}
