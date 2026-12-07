import { verifyGoogleCallback } from '$lib/server/auth/google-oauth';
import { setAdminSessionCookie } from '$lib/server/auth/session';
import { getConfig, resolveSiteUrl } from '$lib/server/env';
import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ cookies, url }) => {
	const cfg = getConfig();
	const origin = cfg.isProd ? resolveSiteUrl(url.origin) : url.origin;

	const result = await verifyGoogleCallback(cookies, origin, url);
	if (!result.ok) {
		throw redirect(303, `/admin/login?error=${encodeURIComponent(result.error)}`);
	}

	setAdminSessionCookie(cookies, result.email);
	throw redirect(303, '/admin');
};
