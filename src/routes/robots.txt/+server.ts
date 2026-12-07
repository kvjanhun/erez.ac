import { getConfig, resolveSiteUrl } from '$lib/server/env';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url }) => {
	const { noindexSite } = getConfig();
	const siteUrl = resolveSiteUrl(url.origin);
	const body = noindexSite
		? ['User-agent: *', 'Disallow: /', ''].join('\n')
		: [
				'User-agent: *',
				'Allow: /',
				'Disallow: /admin',
				'Disallow: /admin/',
				`Sitemap: ${siteUrl}/sitemap.xml`,
				''
			].join('\n');

	return new Response(body, {
		headers: {
			'content-type': 'text/plain; charset=utf-8',
			'cache-control': 'public, max-age=3600'
		}
	});
};
