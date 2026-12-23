import { pickLocale } from '$lib/i18n/ui';
import { LICENSES_LASTMOD } from '$lib/notices/licenses';
import {
	type GalleryItem,
	type Locale,
	type Profile,
	type Project,
	type StackGroup,
	isHttpUrl
} from '$lib/schemas/content';
import { type PublicRoute, maxIsoDate } from './meta';

export interface JsonLdInput {
	siteUrl: string;
	route: PublicRoute;
	canonicalUrl: string;
	locale: Locale;
	pageTitle: string;
	pageDescription: string;
	profile: Profile;
	projects?: Project[];
	gallery?: GalleryItem[];
	stack?: StackGroup[];
}

function resolveAbsoluteUrl(base: string, maybeRelative: string): string {
	try {
		return new URL(maybeRelative, `${base}/`).toString();
	} catch {
		return maybeRelative;
	}
}

/**
 * Drops empty values, non-http(s) URLs, and generic bare-root URLs (e.g. placeholder
 * https://www.linkedin.com) so Person.sameAs only advertises actual identity profiles.
 */
function sanitizeSameAs(urls: string[]): string[] {
	const result: string[] = [];
	for (const raw of urls) {
		const trimmed = raw.trim();
		if (!trimmed || !isHttpUrl(trimmed)) continue;
		try {
			const parsed = new URL(trimmed);
			const path = parsed.pathname.replace(/\/+$/, '');
			if (!path) continue;
			if (!result.includes(trimmed)) result.push(trimmed);
		} catch {
			// Ignore malformed URLs
		}
	}
	return result;
}

function extractAlternateNames(profile: Profile): string[] {
	const names = new Set<string>();
	const domain = profile.domain.trim();
	if (domain && domain.toLowerCase() !== profile.name.toLowerCase()) {
		names.add(domain);
	}
	try {
		const gh = new URL(profile.githubUrl);
		const segments = gh.pathname.split('/').filter(Boolean);
		const handle = segments.length === 1 ? segments[0] : undefined;
		if (handle && handle.toLowerCase() !== profile.name.toLowerCase()) {
			names.add(handle);
		}
	} catch {
		// Ignore malformed githubUrl
	}
	return [...names];
}

function extractKnowsAbout(stack: StackGroup[], enabled: boolean): string[] {
	if (!enabled) return [];
	const seen = new Set<string>();
	for (const group of stack) {
		for (const entry of group.entries) {
			const name = entry.name.trim();
			if (name) seen.add(name);
		}
	}
	return [...seen];
}

function buildProjectSchemaItem(
	base: string,
	locale: Locale,
	project: Project
): Record<string, unknown> {
	const image = project.images[0]?.url
		? resolveAbsoluteUrl(base, project.images[0].url)
		: undefined;
	const baseFields: Record<string, unknown> = {
		name: project.title,
		description: pickLocale(project.summary, locale),
		author: { '@id': `${base}/#person` }
	};
	if (image) {
		baseFields.image = image;
	}

	if (project.url) {
		return {
			'@type': 'SoftwareApplication',
			...baseFields,
			url: project.url,
			applicationCategory: 'WebApplication',
			operatingSystem: 'Any'
		};
	}

	return {
		'@type': 'CreativeWork',
		...baseFields
	};
}

export function buildJsonLd(input: JsonLdInput): string {
	const {
		siteUrl,
		route,
		canonicalUrl,
		locale,
		pageTitle,
		pageDescription,
		profile,
		projects = [],
		gallery = [],
		stack = []
	} = input;

	const base = siteUrl.replace(/\/+$/, '');
	const sameAs = sanitizeSameAs([profile.githubUrl, profile.linkedinUrl]);
	const alternateNames = extractAlternateNames(profile);
	const knowsAbout = extractKnowsAbout(stack, profile.sections.stack);

	const personNode: Record<string, unknown> = {
		'@type': 'Person',
		'@id': `${base}/#person`,
		name: profile.name,
		url: `${base}/`,
		jobTitle: pickLocale(profile.role, locale),
		description: pickLocale(profile.statement, locale)
	};
	if (alternateNames.length > 0) {
		personNode.alternateName = alternateNames;
	}
	if (sameAs.length > 0) {
		personNode.sameAs = sameAs;
	}
	if (knowsAbout.length > 0) {
		personNode.knowsAbout = knowsAbout;
	}

	const websiteNode: Record<string, unknown> = {
		'@type': 'WebSite',
		'@id': `${base}/#website`,
		url: `${base}/`,
		name: profile.name,
		alternateName: profile.domain,
		inLanguage: ['en', 'fi'],
		publisher: { '@id': `${base}/#person` }
	};

	const basePageNode: Record<string, unknown> = {
		'@id': `${canonicalUrl}#webpage`,
		url: canonicalUrl,
		name: pageTitle,
		description: pageDescription,
		inLanguage: locale,
		isPartOf: { '@id': `${base}/#website` }
	};

	let pageNode: Record<string, unknown>;

	if (route === '/') {
		pageNode = {
			'@type': 'ProfilePage',
			...basePageNode,
			mainEntity: { '@id': `${base}/#person` },
			dateModified: profile.updatedAt
		};
	} else if (route === '/projects') {
		const publishedProjects = profile.sections.projects ? projects.filter((p) => p.published) : [];
		const publishedGallery = profile.sections.projects ? gallery.filter((g) => g.published) : [];
		const projectDates = [
			...publishedProjects.map((p) => p.updatedAt),
			...publishedGallery.map((g) => g.updatedAt)
		];
		const projectsLastmod = projectDates.length > 0 ? maxIsoDate(projectDates) : profile.updatedAt;

		pageNode = {
			'@type': 'CollectionPage',
			...basePageNode,
			about: { '@id': `${base}/#person` },
			dateModified: projectsLastmod
		};

		if (publishedProjects.length > 0) {
			pageNode.mainEntity = {
				'@type': 'ItemList',
				itemListElement: publishedProjects.map((project, index) => ({
					'@type': 'ListItem',
					position: index + 1,
					item: buildProjectSchemaItem(base, locale, project)
				}))
			};
		}
	} else if (route === '/stack') {
		const stackDates = profile.sections.stack ? stack.map((s) => s.updatedAt) : [];
		const stackLastmod = stackDates.length > 0 ? maxIsoDate(stackDates) : profile.updatedAt;
		pageNode = {
			'@type': 'WebPage',
			...basePageNode,
			about: { '@id': `${base}/#person` },
			dateModified: stackLastmod
		};
	} else if (route === '/contact') {
		pageNode = {
			'@type': 'ContactPage',
			...basePageNode,
			about: { '@id': `${base}/#person` },
			dateModified: profile.updatedAt
		};
	} else {
		pageNode = {
			'@type': 'WebPage',
			...basePageNode,
			about: { '@id': `${base}/#person` },
			dateModified: route === '/licenses' ? LICENSES_LASTMOD : profile.updatedAt
		};
	}

	return JSON.stringify({
		'@context': 'https://schema.org',
		'@graph': [websiteNode, personNode, pageNode]
	})
		.replace(/</g, '\\u003c')
		.replace(/\u2028/g, '\\u2028')
		.replace(/\u2029/g, '\\u2029');
}
