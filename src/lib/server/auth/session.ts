import { createHmac, timingSafeEqual } from 'node:crypto';
import { MIN_SESSION_SECRET_LENGTH, getConfig } from '$lib/server/env';
import { type Cookies, error } from '@sveltejs/kit';

export const SESSION_COOKIE_NAME = 'erez_admin_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface AdminSession {
	email: string;
	exp: number;
}

function signPayload(payloadB64: string, secret: string): string {
	return createHmac('sha256', secret).update(payloadB64).digest('base64url');
}

export function createSessionToken(
	email: string,
	secret: string,
	nowSeconds = Math.floor(Date.now() / 1000)
): string {
	if (!secret || secret.length < MIN_SESSION_SECRET_LENGTH) {
		throw new Error(`SESSION_SECRET must be at least ${MIN_SESSION_SECRET_LENGTH} characters`);
	}
	const payload: AdminSession = {
		email: email.toLowerCase(),
		exp: nowSeconds + SESSION_TTL_SECONDS
	};
	const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
	const signature = signPayload(encoded, secret);
	return `${encoded}.${signature}`;
}

export function verifySessionToken(
	token: string | undefined,
	secret: string,
	nowSeconds = Math.floor(Date.now() / 1000)
): AdminSession | null {
	if (!token || !secret) return null;
	const parts = token.split('.');
	if (parts.length !== 2) return null;

	const [encoded, providedSig] = parts;
	if (!encoded || !providedSig) return null;

	const expectedSig = signPayload(encoded, secret);
	const a = Buffer.from(providedSig, 'utf8');
	const b = Buffer.from(expectedSig, 'utf8');
	if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

	try {
		const parsed = JSON.parse(
			Buffer.from(encoded, 'base64url').toString('utf8')
		) as Partial<AdminSession>;
		if (typeof parsed.email !== 'string' || typeof parsed.exp !== 'number') return null;
		if (parsed.exp <= nowSeconds) return null;
		return { email: parsed.email, exp: parsed.exp };
	} catch {
		return null;
	}
}

export function setAdminSessionCookie(cookies: Cookies, email: string): void {
	const cfg = getConfig();
	const token = createSessionToken(email, cfg.sessionSecret);
	cookies.set(SESSION_COOKIE_NAME, token, {
		path: '/admin',
		httpOnly: true,
		sameSite: 'lax',
		secure: cfg.isProd,
		maxAge: SESSION_TTL_SECONDS
	});
}

export function clearAdminSessionCookie(cookies: Cookies): void {
	cookies.delete(SESSION_COOKIE_NAME, { path: '/admin' });
	// Also clear any legacy root-scoped session cookies from earlier deploys
	cookies.delete(SESSION_COOKIE_NAME, { path: '/' });
}

export function getAdminSessionFromCookies(cookies: Cookies): AdminSession | null {
	const cfg = getConfig();
	const token = cookies.get(SESSION_COOKIE_NAME);
	const session = verifySessionToken(token, cfg.sessionSecret);
	if (!session) return null;
	if (session.email !== cfg.adminEmail) return null;
	return session;
}

export function requireAdmin(locals: App.Locals): AdminSession {
	if (!locals.admin) {
		throw error(401, 'Admin authentication required.');
	}
	return locals.admin;
}
