import { LICENSES_LASTMOD } from '$lib/notices/licenses';
import type { SiteContent } from '$lib/schemas/content';
import { maxIsoDate } from './meta';

export interface SitemapEntry {
	path: string;
	lastmod: string;
}

function escapeXml(value: string): string {
	return value
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&apos;');
}

export function computeSitemapEntries(content: SiteContent): SitemapEntry[] {
	const projectDates = [
		...content.projects.filter((p) => p.published).map((p) => p.updatedAt),
		...content.gallery.filter((g) => g.published).map((g) => g.updatedAt)
	];
	const projectsLastmod =
		projectDates.length > 0 ? maxIsoDate(projectDates) : content.profile.updatedAt;

	const stackDates = content.stack.map((s) => s.updatedAt);
	const stackLastmod = stackDates.length > 0 ? maxIsoDate(stackDates) : content.profile.updatedAt;

	const { sections } = content.profile;
	const entries: SitemapEntry[] = [{ path: '/', lastmod: content.profile.updatedAt }];
	if (sections.projects) {
		entries.push({ path: '/projects', lastmod: projectsLastmod });
	}
	if (sections.stack) {
		entries.push({ path: '/stack', lastmod: stackLastmod });
	}
	if (sections.contact) {
		entries.push({ path: '/contact', lastmod: content.profile.updatedAt });
	}
	entries.push(
		{ path: '/privacy', lastmod: content.profile.updatedAt },
		{ path: '/licenses', lastmod: LICENSES_LASTMOD }
	);
	return entries;
}

export function renderSitemapXml(siteUrl: string, content: SiteContent): string {
	const base = siteUrl.replace(/\/+$/, '');
	const entries = computeSitemapEntries(content);

	const urls: string[] = [];

	for (const entry of entries) {
		const enHref = `${base}${entry.path}`;
		const fiHref = `${base}${entry.path === '/' ? '/fi' : `/fi${entry.path}`}`;

		for (const loc of [enHref, fiHref]) {
			urls.push(
				[
					'  <url>',
					`    <loc>${escapeXml(loc)}</loc>`,
					`    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`,
					`    <xhtml:link rel="alternate" hreflang="en" href="${escapeXml(enHref)}" />`,
					`    <xhtml:link rel="alternate" hreflang="fi" href="${escapeXml(fiHref)}" />`,
					`    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(enHref)}" />`,
					'  </url>'
				].join('\n')
			);
		}
	}

	return [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
		...urls,
		'</urlset>',
		''
	].join('\n');
}
