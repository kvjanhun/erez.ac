import { buildGoogleAuthUrl, isGoogleOAuthConfigured } from '$lib/server/auth/google-oauth';
import { getConfig, resolveSiteUrl } from '$lib/server/env';
import { error, redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ cookies, url }) => {
	if (!isGoogleOAuthConfigured()) {
		throw error(503, 'Google OAuth is not configured on this server.');
	}
	const cfg = getConfig();
	const origin = cfg.isProd ? resolveSiteUrl(url.origin) : url.origin;
	const authUrl = await buildGoogleAuthUrl(cookies, origin);
	throw redirect(302, authUrl);
};
