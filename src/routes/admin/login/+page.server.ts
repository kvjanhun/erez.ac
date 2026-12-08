import { isGoogleOAuthConfigured, resolveOAuthErrorMessage } from '$lib/server/auth/google-oauth';
import { setAdminSessionCookie } from '$lib/server/auth/session';
import { getConfig } from '$lib/server/env';
import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	if (locals.admin) {
		throw redirect(303, '/admin');
	}
	const cfg = getConfig();
	return {
		oauthReady: isGoogleOAuthConfigured(),
		devBypassEnabled: cfg.devAuthBypass,
		errorMessage: resolveOAuthErrorMessage(url.searchParams.get('error'))
	};
};

export const actions: Actions = {
	devLogin: ({ cookies }) => {
		const cfg = getConfig();
		if (!cfg.devAuthBypass) {
			return fail(403, { error: 'Local dev login bypass is disabled.' });
		}
		setAdminSessionCookie(cookies, cfg.adminEmail);
		throw redirect(303, '/admin');
	}
};
