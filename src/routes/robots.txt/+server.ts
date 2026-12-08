import { getConfig, resolveSiteUrl } from '$lib/server/env';
import { evaluateHostPolicy } from '$lib/server/host';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ request, url }) => {
	const cfg = getConfig();
	const { isNonCanonicalHost } = evaluateHostPolicy(request, url, cfg);
	const siteUrl = resolveSiteUrl(url.origin);
	const body =
		cfg.noindexSite || isNonCanonicalHost
			? ['User-agent: *', 'Disallow: /', ''].join('\n')
			: [
					'User-agent: *',
					'Allow: /',
					'Disallow: /admin',
					'Disallow: /admin/',
					'Disallow: /api/',
					`Sitemap: ${siteUrl}/sitemap.xml`,
					''
				].join('\n');

	return new Response(body, {
		headers: {
			'content-type': 'text/plain; charset=utf-8',
			'cache-control': 'public, max-age=3600',
			vary: 'Host'
		}
	});
};
