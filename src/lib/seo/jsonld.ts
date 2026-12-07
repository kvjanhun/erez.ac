import { pickLocale } from '$lib/i18n/ui';
import type { Locale, Profile, Project } from '$lib/schemas/content';

export function buildJsonLd(
	siteUrl: string,
	locale: Locale,
	profile: Profile,
	projects: Project[]
): string {
	const base = siteUrl.replace(/\/+$/, '');
	const publishedProjects = profile.sections.projects ? projects.filter((p) => p.published) : [];

	const graph: Record<string, unknown>[] = [
		{
			'@type': 'WebSite',
			'@id': `${base}/#website`,
			url: base,
			name: `${profile.name} — ${profile.domain}`,
			inLanguage: locale
		},
		{
			'@type': 'Person',
			'@id': `${base}/#person`,
			name: profile.name,
			url: base,
			jobTitle: pickLocale(profile.role, locale),
			sameAs: [profile.githubUrl, profile.linkedinUrl]
		}
	];

	for (const project of publishedProjects) {
		if (!project.url) continue;
		graph.push({
			'@type': 'SoftwareApplication',
			name: project.title,
			url: project.url,
			description: pickLocale(project.summary, locale),
			applicationCategory: 'WebApplication',
			author: { '@id': `${base}/#person` }
		});
	}

	return JSON.stringify({
		'@context': 'https://schema.org',
		'@graph': graph
	})
		.replace(/</g, '\\u003c')
		.replace(/\u2028/g, '\\u2028')
		.replace(/\u2029/g, '\\u2029');
}
