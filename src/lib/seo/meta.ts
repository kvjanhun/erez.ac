import { UI_COPY, localePath, pickLocale, stripLocalePrefix } from '$lib/i18n/ui';
import type { Locale, Profile, Project } from '$lib/schemas/content';

export { stripLocalePrefix };

/** Returns the chronologically latest valid ISO timestamp, handling non-Z offsets accurately. */
export function maxIsoDate(dates: string[]): string {
	let bestMs = Number.NEGATIVE_INFINITY;
	let bestIso: string | null = null;
	for (const d of dates) {
		const ms = Date.parse(d);
		if (!Number.isNaN(ms) && ms > bestMs) {
			bestMs = ms;
			bestIso = d;
		}
	}
	return bestIso ?? new Date().toISOString();
}

export type PublicRoute = '/' | '/projects' | '/stack' | '/contact' | '/privacy' | '/licenses';

export interface SeoLinks {
	canonical: string;
	en: string;
	fi: string;
}

export interface PageSeo {
	route: PublicRoute;
	title: string;
	description: string;
	siteName: string;
	links: SeoLinks;
	ogLocale: 'en_US' | 'fi_FI';
	ogLocaleAlternate: 'en_US' | 'fi_FI';
	ogImage: string;
	ogImageAlt: string;
}

export function resolvePublicRoute(pathname: string): PublicRoute {
	const stripped = stripLocalePrefix(pathname);
	if (stripped === '/projects' || stripped.startsWith('/projects/')) return '/projects';
	if (stripped === '/stack' || stripped.startsWith('/stack/')) return '/stack';
	if (stripped === '/contact' || stripped.startsWith('/contact/')) return '/contact';
	if (stripped === '/privacy' || stripped.startsWith('/privacy/')) return '/privacy';
	if (stripped === '/licenses' || stripped.startsWith('/licenses/')) return '/licenses';
	return '/';
}

export function buildSeoLinks(siteUrl: string, routePath: string, locale: Locale): SeoLinks {
	const base = siteUrl.replace(/\/+$/, '');
	const enPath = localePath(routePath, 'en');
	const fiPath = localePath(routePath, 'fi');

	return {
		canonical: `${base}${locale === 'fi' ? fiPath : enPath}`,
		en: `${base}${enPath}`,
		fi: `${base}${fiPath}`
	};
}

function buildRouteDescription(
	route: PublicRoute,
	locale: Locale,
	profile: Profile,
	projects: Project[]
): string {
	const copy = UI_COPY[locale];

	switch (route) {
		case '/projects': {
			const baseDesc = `${profile.name} — ${copy.seo.projectsDescription}`;
			const titles = projects
				.filter((p) => p.published)
				.slice(0, 3)
				.map((p) => p.title);
			if (titles.length === 0) return baseDesc;
			const withProjects = `${baseDesc} ${copy.seo.projectsFeaturingPrefix} ${titles.join(', ')}.`;
			return withProjects.length <= 165 ? withProjects : baseDesc;
		}
		case '/stack':
			return `${profile.name} — ${copy.seo.stackDescription}`;
		case '/contact':
			return `${profile.name} — ${copy.seo.contactDescription}`;
		case '/privacy':
			return `${profile.name} — ${copy.seo.privacyDescription}`;
		case '/licenses':
			return `${profile.name} — ${copy.seo.licensesDescription}`;
		default:
			return `${profile.name} — ${pickLocale(profile.statement, locale)}`;
	}
}

export function buildPageSeo(
	siteUrl: string,
	pathname: string,
	locale: Locale,
	profile: Profile,
	projects: Project[]
): PageSeo {
	const base = siteUrl.replace(/\/+$/, '');
	const route = resolvePublicRoute(pathname);
	const copy = UI_COPY[locale];
	const role = pickLocale(profile.role, locale);

	let title: string;
	switch (route) {
		case '/projects':
			title = `${copy.seo.projectsPrefix} — ${profile.name}`;
			break;
		case '/stack':
			title = `${copy.seo.stackPrefix} — ${profile.name}`;
			break;
		case '/contact':
			title = `${copy.seo.contactPrefix} — ${profile.name}`;
			break;
		case '/privacy':
			title = `${copy.seo.privacyPrefix} — ${profile.name}`;
			break;
		case '/licenses':
			title = `${copy.seo.licensesPrefix} — ${profile.name}`;
			break;
		default:
			title = `${profile.name} — ${role}`;
	}

	return {
		route,
		title,
		description: buildRouteDescription(route, locale, profile, projects),
		siteName: profile.name,
		links: buildSeoLinks(base, route, locale),
		ogLocale: locale === 'fi' ? 'fi_FI' : 'en_US',
		ogLocaleAlternate: locale === 'fi' ? 'en_US' : 'fi_FI',
		ogImage: `${base}/og-image.png`,
		ogImageAlt: `${profile.name} — ${role} (${profile.domain})`
	};
}
