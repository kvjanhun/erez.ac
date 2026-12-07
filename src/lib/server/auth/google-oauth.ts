import { getConfig } from '$lib/server/env';
import type { Cookies } from '@sveltejs/kit';
import * as oauth from 'oauth4webapi';

const OAUTH_STATE_COOKIE = 'erez_oauth_state';
const OAUTH_VERIFIER_COOKIE = 'erez_oauth_verifier';

const GOOGLE_AS: oauth.AuthorizationServer = {
	issuer: 'https://accounts.google.com',
	authorization_endpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
	token_endpoint: 'https://oauth2.googleapis.com/token',
	userinfo_endpoint: 'https://openidconnect.googleapis.com/v1/userinfo'
};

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
): Promise<{ ok: true; email: string } | { ok: false; error: string }> {
	const cfg = getConfig();
	const storedState = cookies.get(OAUTH_STATE_COOKIE);
	const verifier = cookies.get(OAUTH_VERIFIER_COOKIE);

	cookies.delete(OAUTH_STATE_COOKIE, { path: '/admin/auth' });
	cookies.delete(OAUTH_VERIFIER_COOKIE, { path: '/admin/auth' });

	if (!storedState || !verifier) {
		return { ok: false, error: 'Invalid OAuth state. Please try signing in again.' };
	}
	if (!cfg.googleClientId || !cfg.googleClientSecret) {
		return { ok: false, error: 'Google OAuth credentials are not configured.' };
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
			verifier
		);
		const tokenResult = await oauth.processAuthorizationCodeResponse(GOOGLE_AS, client, tokenResp);
		const claims = oauth.getValidatedIdTokenClaims(tokenResult);

		const userResp = await oauth.userInfoRequest(GOOGLE_AS, client, tokenResult.access_token);
		const userInfo = await oauth.processUserInfoResponse(
			GOOGLE_AS,
			client,
			claims?.sub ?? oauth.skipSubjectCheck,
			userResp
		);

		const email = typeof userInfo.email === 'string' ? userInfo.email.trim().toLowerCase() : '';
		if (!email || userInfo.email_verified !== true) {
			return { ok: false, error: 'Google account email is not verified.' };
		}
		if (email !== cfg.adminEmail) {
			return { ok: false, error: 'This Google account is not authorized to administer erez.ac.' };
		}
		return { ok: true, email };
	} catch {
		return { ok: false, error: 'Failed to verify Google OAuth sign-in. Please try again.' };
	}
}
