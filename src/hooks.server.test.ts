import { env as privateEnv } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';
import type { Cookies } from '@sveltejs/kit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { handle } from './hooks.server';

function makeCookies(): Cookies {
	return {
		get: () => undefined,
		getAll: () => [],
		set: () => {},
		delete: () => {},
		serialize: () => ''
	};
}

describe('hooks.server handle canonical host guard', () => {
	const origPublicSiteUrl = publicEnv.PUBLIC_SITE_URL;
	const origNoindex = privateEnv.NOINDEX_SITE;
	const origNodeEnv = process.env.NODE_ENV;

	afterEach(() => {
		if (origPublicSiteUrl === undefined) {
			Reflect.deleteProperty(publicEnv, 'PUBLIC_SITE_URL');
		} else {
			publicEnv.PUBLIC_SITE_URL = origPublicSiteUrl;
		}
		if (origNoindex === undefined) {
			Reflect.deleteProperty(privateEnv, 'NOINDEX_SITE');
		} else {
			privateEnv.NOINDEX_SITE = origNoindex;
		}
		if (origNodeEnv === undefined) {
			Reflect.deleteProperty(process.env, 'NODE_ENV');
		} else {
			process.env.NODE_ENV = origNodeEnv;
		}
	});

	it('redirects www.erez.ac GET requests with 301 and security headers without invoking resolve', async () => {
		process.env.NODE_ENV = 'production';
		publicEnv.PUBLIC_SITE_URL = 'https://erez.ac';
		Reflect.deleteProperty(privateEnv, 'NOINDEX_SITE');

		const resolve = vi.fn(async () => new Response('ok'));
		const url = new URL('https://erez.ac/fi/projects?tab=1');
		const resp = await handle({
			event: {
				request: new Request(url, { method: 'GET', headers: { host: 'www.erez.ac' } }),
				url,
				cookies: makeCookies(),
				locals: { admin: null },
				isDataRequest: false
			} as unknown as Parameters<typeof handle>[0]['event'],
			resolve
		});

		expect(resolve).not.toHaveBeenCalled();
		expect(resp.status).toBe(301);
		expect(resp.headers.get('location')).toBe('https://erez.ac/fi/projects?tab=1');
		expect(resp.headers.get('strict-transport-security')).toContain('max-age=');
		expect(resp.headers.get('cache-control')).toBe('public, max-age=3600');
	});

	it('redirects www.erez.ac POST requests with 308 and no public cache-control', async () => {
		process.env.NODE_ENV = 'production';
		publicEnv.PUBLIC_SITE_URL = 'https://erez.ac';
		Reflect.deleteProperty(privateEnv, 'NOINDEX_SITE');

		const resolve = vi.fn(async () => new Response('ok'));
		const url = new URL('https://erez.ac/contact');
		const resp = await handle({
			event: {
				request: new Request(url, { method: 'POST', headers: { host: 'www.erez.ac' } }),
				url,
				cookies: makeCookies(),
				locals: { admin: null },
				isDataRequest: false
			} as unknown as Parameters<typeof handle>[0]['event'],
			resolve
		});

		expect(resolve).not.toHaveBeenCalled();
		expect(resp.status).toBe(308);
		expect(resp.headers.get('location')).toBe('https://erez.ac/contact');
		expect(resp.headers.get('cache-control')).toBeNull();
	});

	it('serves /health 200 OK on *.run.app with X-Robots-Tag: noindex, nofollow and allows indexing on canonical host', async () => {
		process.env.NODE_ENV = 'production';
		publicEnv.PUBLIC_SITE_URL = 'https://erez.ac';
		Reflect.deleteProperty(privateEnv, 'NOINDEX_SITE');

		const healthUrl = new URL('https://erez.ac/health');
		const runAppResp = await handle({
			event: {
				request: new Request(healthUrl, {
					method: 'GET',
					headers: { host: 'erez-ac-arpssk2p4q-lz.a.run.app' }
				}),
				url: healthUrl,
				cookies: makeCookies(),
				locals: { admin: null },
				isDataRequest: false
			} as unknown as Parameters<typeof handle>[0]['event'],
			resolve: async () => new Response(JSON.stringify({ ok: true }), { status: 200 })
		});

		expect(runAppResp.status).toBe(200);
		expect(runAppResp.headers.get('x-robots-tag')).toBe('noindex, nofollow');

		const homeUrl = new URL('https://erez.ac/');
		const canonicalResp = await handle({
			event: {
				request: new Request(homeUrl, { method: 'GET', headers: { host: 'erez.ac' } }),
				url: homeUrl,
				cookies: makeCookies(),
				locals: { admin: null },
				isDataRequest: false
			} as unknown as Parameters<typeof handle>[0]['event'],
			resolve: async () => new Response('<html lang="en"></html>', { status: 200 })
		});

		expect(canonicalResp.status).toBe(200);
		expect(canonicalResp.headers.get('x-robots-tag')).toBeNull();
		expect(canonicalResp.headers.get('x-frame-options')).toBe('DENY');
		expect(canonicalResp.headers.get('cross-origin-opener-policy')).toBe(
			'same-origin-allow-popups'
		);
	});

	it('forces private, no-store cache-control on SvelteKit __data.json requests', async () => {
		const url = new URL('https://erez.ac/projects/__data.json');
		const resp = await handle({
			event: {
				request: new Request(url, { method: 'GET', headers: { host: 'erez.ac' } }),
				url,
				cookies: makeCookies(),
				locals: { admin: null },
				isDataRequest: true
			} as unknown as Parameters<typeof handle>[0]['event'],
			resolve: async () =>
				new Response(JSON.stringify({ type: 'data', nodes: [] }), {
					status: 200,
					headers: {
						'content-type': 'application/json',
						'cache-control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600'
					}
				})
		});

		expect(resp.status).toBe(200);
		expect(resp.headers.get('cache-control')).toBe('private, no-store');
	});

	it('allows unauthenticated /admin/auth/logout through so expired session cookies can be cleared', async () => {
		const url = new URL('https://erez.ac/admin/auth/logout');
		const resolve = vi.fn(async () => new Response(null, { status: 303 }));
		const resp = await handle({
			event: {
				request: new Request(url, { method: 'POST', headers: { host: 'erez.ac' } }),
				url,
				cookies: makeCookies(),
				locals: { admin: null },
				isDataRequest: false
			} as unknown as Parameters<typeof handle>[0]['event'],
			resolve
		});

		expect(resolve).toHaveBeenCalledTimes(1);
		expect(resp.status).toBe(303);
		expect(resp.headers.get('cache-control')).toBe('no-store');
	});
});
