import { getSectionForPath } from '$lib/sections';
import { getAdminSessionFromCookies } from '$lib/server/auth/session';
import { getCachedSiteContent } from '$lib/server/content/repository';
import { getConfig } from '$lib/server/env';
import { type Handle, redirect } from '@sveltejs/kit';

const PUBLIC_ADMIN_PATHS = ['/admin/login', '/admin/auth/google', '/admin/auth/callback'];

function isPublicAdminPath(pathname: string): boolean {
	return PUBLIC_ADMIN_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.admin = getAdminSessionFromCookies(event.cookies);

	const { pathname } = event.url;
	if (pathname.startsWith('/admin') && !isPublicAdminPath(pathname)) {
		if (!event.locals.admin) {
			throw redirect(303, '/admin/login');
		}
	}

	const section = getSectionForPath(pathname);
	let response: Response;
	if (
		section !== null &&
		event.isDataRequest &&
		!(await getCachedSiteContent()).profile.sections[section]
	) {
		response = new Response(JSON.stringify({ message: 'Not found' }), {
			status: 404,
			headers: {
				'content-type': 'application/json; charset=utf-8',
				'cache-control': 'no-store'
			}
		});
	} else {
		response = await resolve(event, {
			transformPageChunk: ({ html }) => {
				const lang = pathname === '/fi' || pathname.startsWith('/fi/') ? 'fi' : 'en';
				return html.replace('<html lang="en">', `<html lang="${lang}">`);
			}
		});
	}

	response.headers.set('x-content-type-options', 'nosniff');
	response.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
	response.headers.set('x-frame-options', 'SAMEORIGIN');
	response.headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=()');

	const cfg = getConfig();
	if (cfg.isProd) {
		response.headers.set('strict-transport-security', 'max-age=31536000; includeSubDomains');
	}

	if (cfg.noindexSite || pathname.startsWith('/admin')) {
		response.headers.set('x-robots-tag', 'noindex, nofollow');
	}

	if (pathname.startsWith('/admin')) {
		response.headers.set('cache-control', 'no-store');
	}

	return response;
};
