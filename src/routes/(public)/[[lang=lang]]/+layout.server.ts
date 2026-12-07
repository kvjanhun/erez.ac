import type { Locale } from '$lib/schemas/content';
import { isPathEnabled } from '$lib/sections';
import { getCachedSiteContent } from '$lib/server/content/repository';
import { resolveSiteUrl } from '$lib/server/env';
import { error } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ params, setHeaders, url }) => {
	const locale: Locale = params.lang === 'fi' ? 'fi' : 'en';
	const content = await getCachedSiteContent();
	const { sections } = content.profile;

	if (!isPathEnabled(url.pathname, sections)) {
		error(404, 'Not found');
	}

	const siteUrl = resolveSiteUrl(url.origin);

	setHeaders({
		'cache-control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600'
	});

	return {
		locale,
		siteUrl,
		content: {
			profile: content.profile,
			projects: sections.projects ? content.projects.filter((p) => p.published) : [],
			gallery: sections.projects ? content.gallery.filter((g) => g.published) : [],
			stack: sections.stack ? content.stack : []
		}
	};
};
