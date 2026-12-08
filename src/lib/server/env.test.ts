import { env as privateEnv } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';
import { afterEach, describe, expect, it } from 'vitest';
import { getConfig, resolveSiteUrl } from './env';

describe('server env configuration & site URL resolution', () => {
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

	it('prefers PUBLIC_SITE_URL over requestOrigin and strips trailing slashes', () => {
		publicEnv.PUBLIC_SITE_URL = 'https://erez.ac///';
		expect(resolveSiteUrl('https://erez-ac-123.europe-north1.run.app')).toBe('https://erez.ac');
		expect(getConfig().hasConfiguredSiteUrl).toBe(true);
	});

	it('falls back to requestOrigin when PUBLIC_SITE_URL is unset (pre-domain Cloud Run URI)', () => {
		Reflect.deleteProperty(publicEnv, 'PUBLIC_SITE_URL');
		expect(resolveSiteUrl('https://erez-ac-123.europe-north1.run.app/')).toBe(
			'https://erez-ac-123.europe-north1.run.app'
		);
		expect(resolveSiteUrl()).toBe('https://erez.ac');
		expect(getConfig().hasConfiguredSiteUrl).toBe(false);
	});

	it('enables noindexSite strictly when NOINDEX_SITE=true', () => {
		Reflect.deleteProperty(privateEnv, 'NOINDEX_SITE');
		expect(getConfig().noindexSite).toBe(false);

		privateEnv.NOINDEX_SITE = 'false';
		expect(getConfig().noindexSite).toBe(false);

		privateEnv.NOINDEX_SITE = 'true';
		expect(getConfig().noindexSite).toBe(true);
	});

	it('trims SESSION_SECRET and falls back in dev when empty or whitespace', () => {
		const origSecret = privateEnv.SESSION_SECRET;
		try {
			privateEnv.SESSION_SECRET = '   ';
			expect(getConfig().sessionSecret).toBe('dev-only-insecure-session-secret-change-in-prod-32');

			privateEnv.SESSION_SECRET = '  real-secret-value-at-least-16-bytes  ';
			expect(getConfig().sessionSecret).toBe('real-secret-value-at-least-16-bytes');
		} finally {
			if (origSecret === undefined) Reflect.deleteProperty(privateEnv, 'SESSION_SECRET');
			else privateEnv.SESSION_SECRET = origSecret;
		}
	});
});
