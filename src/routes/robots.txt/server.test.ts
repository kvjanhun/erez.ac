import { env as privateEnv } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';
import { afterEach, describe, expect, it } from 'vitest';
import { GET } from './+server';

describe('/robots.txt route', () => {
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

	it('uses request origin for Sitemap when PUBLIC_SITE_URL is unset', async () => {
		Reflect.deleteProperty(publicEnv, 'PUBLIC_SITE_URL');
		Reflect.deleteProperty(privateEnv, 'NOINDEX_SITE');

		const url = new URL('https://erez-ac-demo.europe-north1.run.app/robots.txt');
		const resp = await GET({
			request: new Request(url, { headers: { host: 'erez-ac-demo.europe-north1.run.app' } }),
			url
		} as Parameters<typeof GET>[0]);
		const text = await resp.text();

		expect(text).toContain('Allow: /');
		expect(text).toContain('Disallow: /admin');
		expect(text).toContain('Disallow: /api/');
		expect(text).toContain('Sitemap: https://erez-ac-demo.europe-north1.run.app/sitemap.xml');
		expect(resp.headers.get('vary')).toBe('Host');
	});

	it('blocks all crawlers when NOINDEX_SITE=true', async () => {
		Reflect.deleteProperty(publicEnv, 'PUBLIC_SITE_URL');
		privateEnv.NOINDEX_SITE = 'true';

		const url = new URL('https://erez-ac-demo.europe-north1.run.app/robots.txt');
		const resp = await GET({
			request: new Request(url, { headers: { host: 'erez-ac-demo.europe-north1.run.app' } }),
			url
		} as Parameters<typeof GET>[0]);
		const text = await resp.text();

		expect(text).toBe('User-agent: *\nDisallow: /\n');
	});

	it('blocks crawlers on non-canonical hosts (e.g. *.run.app) in production once PUBLIC_SITE_URL is set', async () => {
		process.env.NODE_ENV = 'production';
		publicEnv.PUBLIC_SITE_URL = 'https://erez.ac';
		Reflect.deleteProperty(privateEnv, 'NOINDEX_SITE');

		const url = new URL('https://erez.ac/robots.txt');
		const nonCanonicalResp = await GET({
			request: new Request(url, { headers: { host: 'erez-ac-arpssk2p4q-lz.a.run.app' } }),
			url
		} as Parameters<typeof GET>[0]);
		expect(await nonCanonicalResp.text()).toBe('User-agent: *\nDisallow: /\n');

		const canonicalResp = await GET({
			request: new Request(url, { headers: { host: 'erez.ac' } }),
			url
		} as Parameters<typeof GET>[0]);
		expect(await canonicalResp.text()).toContain('Sitemap: https://erez.ac/sitemap.xml');
	});
});
