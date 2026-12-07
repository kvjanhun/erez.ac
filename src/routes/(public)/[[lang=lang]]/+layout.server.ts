import type { Locale } from '$lib/schemas/content';
import { getCachedSiteContent } from '$lib/server/content/repository';
import { resolveSiteUrl } from '$lib/server/env';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ params, setHeaders, url }) => {
	const locale: Locale = params.lang === 'fi' ? 'fi' : 'en';
	const content = await getCachedSiteContent();
	const siteUrl = resolveSiteUrl(url.origin);

	setHeaders({
		'cache-control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600'
	});

	return {
		locale,
		siteUrl,
		content: {
			profile: content.profile,
			projects: content.projects.filter((p) => p.published),
			gallery: content.gallery.filter((g) => g.published),
			stack: content.stack
		}
	};
};
