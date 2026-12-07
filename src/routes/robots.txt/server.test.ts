import { env as privateEnv } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';
import { afterEach, describe, expect, it } from 'vitest';
import { GET } from './+server';

describe('/robots.txt route', () => {
	const origPublicSiteUrl = publicEnv.PUBLIC_SITE_URL;
	const origNoindex = privateEnv.NOINDEX_SITE;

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
	});

	it('uses request origin for Sitemap when PUBLIC_SITE_URL is unset', async () => {
		Reflect.deleteProperty(publicEnv, 'PUBLIC_SITE_URL');
		Reflect.deleteProperty(privateEnv, 'NOINDEX_SITE');

		const resp = await GET({
			url: new URL('https://erez-ac-demo.europe-north1.run.app/robots.txt')
		} as Parameters<typeof GET>[0]);
		const text = await resp.text();

		expect(text).toContain('Allow: /');
		expect(text).toContain('Disallow: /admin');
		expect(text).toContain('Sitemap: https://erez-ac-demo.europe-north1.run.app/sitemap.xml');
	});

	it('blocks all crawlers when NOINDEX_SITE=true', async () => {
		Reflect.deleteProperty(publicEnv, 'PUBLIC_SITE_URL');
		privateEnv.NOINDEX_SITE = 'true';

		const resp = await GET({
			url: new URL('https://erez-ac-demo.europe-north1.run.app/robots.txt')
		} as Parameters<typeof GET>[0]);
		const text = await resp.text();

		expect(text).toBe('User-agent: *\nDisallow: /\n');
	});
});
