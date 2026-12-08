import { describe, expect, it } from 'vitest';
import {
	evaluateHostPolicy,
	extractRequestHostname,
	getCanonicalHostname,
	resolveClientIp
} from './host';

describe('canonical host policy', () => {
	const prodCfg = {
		isProd: true,
		hasConfiguredSiteUrl: true,
		siteUrl: 'https://erez.ac'
	};

	it('normalizes Host headers, strips ports and trailing dots, and prefers Host over X-Forwarded-Host', () => {
		expect(extractRequestHostname(new Headers({ host: 'WWW.EREZ.AC.:443' }))).toBe('www.erez.ac');
		expect(
			extractRequestHostname(
				new Headers({
					host: 'erez.ac',
					'x-forwarded-host': 'evil.example.com'
				})
			)
		).toBe('erez.ac');
		expect(
			extractRequestHostname(
				new Headers({
					'x-forwarded-host': 'www.erez.ac, erez-ac.run.app'
				})
			)
		).toBe('www.erez.ac');
		expect(extractRequestHostname(new Headers({ host: '[::1]:4173' }))).toBe('[::1]');
		expect(extractRequestHostname(new Headers())).toBeNull();
	});

	it('extracts canonical hostname safely', () => {
		expect(getCanonicalHostname('https://erez.ac/')).toBe('erez.ac');
		expect(getCanonicalHostname('not-a-url')).toBeNull();
	});

	it('is a no-op outside production or without configured PUBLIC_SITE_URL', () => {
		const req = new Request('https://erez.ac/', { headers: { host: 'www.erez.ac' } });
		expect(
			evaluateHostPolicy(req, new URL('https://erez.ac/projects'), {
				...prodCfg,
				isProd: false
			})
		).toEqual({ redirectLocation: null, redirectStatus: 301, isNonCanonicalHost: false });

		expect(
			evaluateHostPolicy(req, new URL('https://erez.ac/projects'), {
				...prodCfg,
				hasConfiguredSiteUrl: false
			})
		).toEqual({ redirectLocation: null, redirectStatus: 301, isNonCanonicalHost: false });
	});

	it('allows canonical apex host without redirect or noindex', () => {
		const req = new Request('https://erez.ac/fi/projects', { headers: { host: 'erez.ac' } });
		expect(evaluateHostPolicy(req, new URL('https://erez.ac/fi/projects'), prodCfg)).toEqual({
			redirectLocation: null,
			redirectStatus: 301,
			isNonCanonicalHost: false
		});
	});

	it('redirects www.<canonical> to canonical apex with 301 for GET/HEAD and 308 for POST', () => {
		const getReq = new Request('https://erez.ac/fi/projects?view=all', {
			method: 'GET',
			headers: { host: 'www.erez.ac' }
		});
		expect(
			evaluateHostPolicy(getReq, new URL('https://erez.ac/fi/projects?view=all'), prodCfg)
		).toEqual({
			redirectLocation: 'https://erez.ac/fi/projects?view=all',
			redirectStatus: 301,
			isNonCanonicalHost: true
		});

		const postReq = new Request('https://erez.ac/contact', {
			method: 'POST',
			headers: { host: 'www.erez.ac' }
		});
		expect(evaluateHostPolicy(postReq, new URL('https://erez.ac/contact'), prodCfg)).toEqual({
			redirectLocation: 'https://erez.ac/contact',
			redirectStatus: 308,
			isNonCanonicalHost: true
		});
	});

	it('normalizes double-slash paths so redirects can never leave the canonical origin', () => {
		const req = new Request('https://erez.ac//evil.example/phish', {
			headers: { host: 'www.erez.ac' }
		});
		const policy = evaluateHostPolicy(req, new URL('https://erez.ac//evil.example/phish'), prodCfg);
		expect(policy.redirectLocation).toBe('https://erez.ac/evil.example/phish');
	});

	it('does not redirect /health on www alias or default *.run.app host, while marking them non-canonical', () => {
		const wwwHealth = new Request('https://erez.ac/health', { headers: { host: 'www.erez.ac' } });
		expect(evaluateHostPolicy(wwwHealth, new URL('https://erez.ac/health'), prodCfg)).toEqual({
			redirectLocation: null,
			redirectStatus: 301,
			isNonCanonicalHost: true
		});

		const runAppReq = new Request('https://erez.ac/', {
			headers: { host: 'erez-ac-arpssk2p4q-lz.a.run.app' }
		});
		expect(evaluateHostPolicy(runAppReq, new URL('https://erez.ac/'), prodCfg)).toEqual({
			redirectLocation: null,
			redirectStatus: 301,
			isNonCanonicalHost: true
		});
	});

	it('resolves client IP safely when adapter getClientAddress throws on short/missing X-Forwarded-For', () => {
		expect(resolveClientIp(() => '203.0.113.5', new Headers())).toBe('203.0.113.5');
		expect(
			resolveClientIp(
				() => {
					throw new Error('XFF_DEPTH is 2, but only found 1 addresses');
				},
				new Headers({ 'x-forwarded-for': '198.51.100.1, 203.0.113.9' })
			)
		).toBe('203.0.113.9');
		expect(
			resolveClientIp(() => {
				throw new Error('Address header missing');
			}, new Headers())
		).toBe('unknown');
	});
});
