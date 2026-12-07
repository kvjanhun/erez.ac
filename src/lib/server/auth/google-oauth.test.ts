import { env as privateEnv } from '$env/dynamic/private';
import type { Cookies } from '@sveltejs/kit';
import { afterEach, describe, expect, it } from 'vitest';
import { buildGoogleAuthUrl, verifyGoogleCallback } from './google-oauth';

function createMockCookies(): { cookies: Cookies; store: Map<string, string> } {
	const store = new Map<string, string>();
	const cookies = {
		get: (name: string) => store.get(name),
		set: (name: string, value: string) => {
			store.set(name, value);
		},
		delete: (name: string) => {
			store.delete(name);
		}
	} as unknown as Cookies;
	return { cookies, store };
}

describe('Google OAuth PKCE flow (oauth4webapi)', () => {
	const origId = privateEnv.GOOGLE_OAUTH_CLIENT_ID;
	const origSecret = privateEnv.GOOGLE_OAUTH_CLIENT_SECRET;

	afterEach(() => {
		if (origId === undefined) Reflect.deleteProperty(privateEnv, 'GOOGLE_OAUTH_CLIENT_ID');
		else privateEnv.GOOGLE_OAUTH_CLIENT_ID = origId;

		if (origSecret === undefined) Reflect.deleteProperty(privateEnv, 'GOOGLE_OAUTH_CLIENT_SECRET');
		else privateEnv.GOOGLE_OAUTH_CLIENT_SECRET = origSecret;
	});

	it('builds a PKCE S256 Google authorization URL and stores state/verifier cookies', async () => {
		privateEnv.GOOGLE_OAUTH_CLIENT_ID = 'test-client-id';
		const { cookies, store } = createMockCookies();

		const href = await buildGoogleAuthUrl(cookies, 'https://erez-ac.run.app/');
		const parsed = new URL(href);

		expect(parsed.origin).toBe('https://accounts.google.com');
		expect(parsed.searchParams.get('client_id')).toBe('test-client-id');
		expect(parsed.searchParams.get('redirect_uri')).toBe(
			'https://erez-ac.run.app/admin/auth/callback'
		);
		expect(parsed.searchParams.get('code_challenge_method')).toBe('S256');
		expect(parsed.searchParams.get('code_challenge')).toBeTruthy();
		expect(parsed.searchParams.get('state')).toBe(store.get('erez_oauth_state'));
		expect(store.get('erez_oauth_verifier')).toBeTruthy();
	});

	it('rejects callback with missing cookies or mismatched state and clears cookies', async () => {
		privateEnv.GOOGLE_OAUTH_CLIENT_ID = 'test-client-id';
		privateEnv.GOOGLE_OAUTH_CLIENT_SECRET = 'test-client-secret';
		const { cookies, store } = createMockCookies();

		await buildGoogleAuthUrl(cookies, 'https://erez-ac.run.app');
		const result = await verifyGoogleCallback(
			cookies,
			'https://erez-ac.run.app',
			new URL('https://erez-ac.run.app/admin/auth/callback?code=abc&state=wrong-state')
		);

		expect(result.ok).toBe(false);
		expect(store.size).toBe(0);
	});
});
