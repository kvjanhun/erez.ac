import { getConfig } from '$lib/server/env';
import type { Cookies } from '@sveltejs/kit';
import * as oauth from 'oauth4webapi';

const OAUTH_STATE_COOKIE = 'erez_oauth_state';
const OAUTH_VERIFIER_COOKIE = 'erez_oauth_verifier';

const GOOGLE_AS: oauth.AuthorizationServer = {
	issuer: 'https://accounts.google.com',
	authorization_endpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
	token_endpoint: 'https://oauth2.googleapis.com/token'
};

export type OAuthErrorCode =
	| 'invalid_state'
	| 'not_configured'
	| 'unverified'
	| 'unauthorized'
	| 'failed';

export const OAUTH_ERROR_MESSAGES: Record<OAuthErrorCode, string> = {
	invalid_state: 'Invalid OAuth state. Please try signing in again.',
	not_configured: 'Google OAuth credentials are not configured.',
	unverified: 'Google account email is not verified.',
	unauthorized: 'This Google account is not authorized to administer erez.ac.',
	failed: 'Failed to verify Google OAuth sign-in. Please try again.'
};

export function resolveOAuthErrorMessage(code: string | null): string | null {
	if (!code) return null;
	if (Object.hasOwn(OAUTH_ERROR_MESSAGES, code)) {
		return OAUTH_ERROR_MESSAGES[code as OAuthErrorCode];
	}
	return null;
}

export function isGoogleOAuthConfigured(): boolean {
	const cfg = getConfig();
	return Boolean(cfg.googleClientId && cfg.googleClientSecret);
}

export async function buildGoogleAuthUrl(cookies: Cookies, origin: string): Promise<string> {
	const cfg = getConfig();
	if (!cfg.googleClientId) {
		throw new Error('GOOGLE_OAUTH_CLIENT_ID is not configured');
	}

	const state = oauth.generateRandomState();
	const verifier = oauth.generateRandomCodeVerifier();
	const challenge = await oauth.calculatePKCECodeChallenge(verifier);

	const cookieOpts = {
		path: '/admin/auth',
		httpOnly: true,
		sameSite: 'lax' as const,
		secure: cfg.isProd,
		maxAge: 600
	};
	cookies.set(OAUTH_STATE_COOKIE, state, cookieOpts);
	cookies.set(OAUTH_VERIFIER_COOKIE, verifier, cookieOpts);

	const authUrl = new URL(GOOGLE_AS.authorization_endpoint as string);
	authUrl.searchParams.set('client_id', cfg.googleClientId);
	authUrl.searchParams.set('redirect_uri', `${origin.replace(/\/+$/, '')}/admin/auth/callback`);
	authUrl.searchParams.set('response_type', 'code');
	authUrl.searchParams.set('scope', 'openid email');
	authUrl.searchParams.set('state', state);
	authUrl.searchParams.set('code_challenge', challenge);
	authUrl.searchParams.set('code_challenge_method', 'S256');
	authUrl.searchParams.set('prompt', 'select_account');
	return authUrl.href;
}

export async function verifyGoogleCallback(
	cookies: Cookies,
	origin: string,
	callbackUrl: URL
): Promise<{ ok: true; email: string } | { ok: false; code: OAuthErrorCode }> {
	const cfg = getConfig();
	const storedState = cookies.get(OAUTH_STATE_COOKIE);
	const verifier = cookies.get(OAUTH_VERIFIER_COOKIE);

	cookies.delete(OAUTH_STATE_COOKIE, { path: '/admin/auth' });
	cookies.delete(OAUTH_VERIFIER_COOKIE, { path: '/admin/auth' });

	if (!storedState || !verifier) {
		return { ok: false, code: 'invalid_state' };
	}
	if (!cfg.googleClientId || !cfg.googleClientSecret) {
		return { ok: false, code: 'not_configured' };
	}

	const client: oauth.Client = { client_id: cfg.googleClientId };
	const clientAuth = oauth.ClientSecretPost(cfg.googleClientSecret);
	const redirectUri = `${origin.replace(/\/+$/, '')}/admin/auth/callback`;

	try {
		const params = oauth.validateAuthResponse(GOOGLE_AS, client, callbackUrl, storedState);
		const tokenResp = await oauth.authorizationCodeGrantRequest(
			GOOGLE_AS,
			client,
			clientAuth,
			params,
			redirectUri,
			verifier,
			{ signal: AbortSignal.timeout(5000) }
		);
		const tokenResult = await oauth.processAuthorizationCodeResponse(GOOGLE_AS, client, tokenResp);
		const claims = oauth.getValidatedIdTokenClaims(tokenResult);
		if (!claims) {
			console.error('[auth:google-oauth] missing validated ID token claims');
			return { ok: false, code: 'failed' };
		}

		const email = typeof claims.email === 'string' ? claims.email.trim().toLowerCase() : '';
		if (!email || claims.email_verified !== true) {
			return { ok: false, code: 'unverified' };
		}
		if (email !== cfg.adminEmail) {
			return { ok: false, code: 'unauthorized' };
		}
		return { ok: true, email };
	} catch (err) {
		console.error(
			'[auth:google-oauth] callback verification failed:',
			err instanceof Error ? err.message : 'Unknown error'
		);
		return { ok: false, code: 'failed' };
	}
}
