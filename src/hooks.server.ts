import { getSectionForPath } from '$lib/sections';
import { getAdminSessionFromCookies } from '$lib/server/auth/session';
import { getCachedSiteContent } from '$lib/server/content/repository';
import { getConfig } from '$lib/server/env';
import { evaluateHostPolicy } from '$lib/server/host';
import { type Handle, redirect } from '@sveltejs/kit';

const PUBLIC_ADMIN_PATHS = [
	'/admin/login',
	'/admin/auth/google',
	'/admin/auth/callback',
	'/admin/auth/logout'
];

function isAdminPath(pathname: string): boolean {
	return pathname === '/admin' || pathname.startsWith('/admin/');
}

function isPublicAdminPath(pathname: string): boolean {
	return PUBLIC_ADMIN_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export const handle: Handle = async ({ event, resolve }) => {
	const cfg = getConfig();
	const hostPolicy = evaluateHostPolicy(event.request, event.url, cfg);
	if (hostPolicy.redirectLocation) {
		const headers = new Headers({
			location: hostPolicy.redirectLocation,
			'x-content-type-options': 'nosniff',
			'referrer-policy': 'strict-origin-when-cross-origin',
			'strict-transport-security': 'max-age=31536000; includeSubDomains'
		});
		if (hostPolicy.redirectStatus === 301) {
			headers.set('cache-control', 'public, max-age=3600');
		}
		return new Response(null, { status: hostPolicy.redirectStatus, headers });
	}

	const { pathname } = event.url;
	const adminRoute = isAdminPath(pathname);
	event.locals.admin = adminRoute ? getAdminSessionFromCookies(event.cookies) : null;

	if (adminRoute && !isPublicAdminPath(pathname) && !event.locals.admin) {
		throw redirect(303, '/admin/login');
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
				if (pathname === '/fi' || pathname.startsWith('/fi/')) {
					return html.replace('<html lang="en">', '<html lang="fi">');
				}
				return html;
			}
		});
	}

	response.headers.set('x-content-type-options', 'nosniff');
	response.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
	response.headers.set('x-frame-options', 'DENY');
	response.headers.set('cross-origin-opener-policy', 'same-origin-allow-popups');
	response.headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=()');

	if (cfg.isProd) {
		response.headers.set('strict-transport-security', 'max-age=31536000; includeSubDomains');
	}

	if (cfg.noindexSite || hostPolicy.isNonCanonicalHost || adminRoute) {
		response.headers.set('x-robots-tag', 'noindex, nofollow');
	}

	if (adminRoute) {
		response.headers.set('cache-control', 'no-store');
	} else if (event.isDataRequest) {
		response.headers.set('cache-control', 'private, no-store');
	}

	return response;
};
