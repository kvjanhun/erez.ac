import { renderSitemapXml } from '$lib/seo/sitemap';
import { getCachedSiteContent } from '$lib/server/content/repository';
import { resolveSiteUrl } from '$lib/server/env';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url }) => {
	const content = await getCachedSiteContent();
	const xml = renderSitemapXml(resolveSiteUrl(url.origin), content);

	return new Response(xml, {
		headers: {
			'content-type': 'application/xml; charset=utf-8',
			'cache-control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=600'
		}
	});
};
