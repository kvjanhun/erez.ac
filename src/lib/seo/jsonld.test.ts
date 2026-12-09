import { createDefaultContent } from '$lib/server/content/defaults';
import { describe, expect, it } from 'vitest';
import { buildJsonLd } from './jsonld';

describe('JSON-LD builder', () => {
	it('escapes HTML script breakout characters and emits ProfilePage + enriched Person on /', () => {
		const content = createDefaultContent();
		content.profile.name = 'Konsta </script><script>alert(1)</script>';
		content.profile.linkedinUrl = 'https://www.linkedin.com/in/konsta-janhunen';

		const output = buildJsonLd({
			siteUrl: 'https://erez.ac',
			route: '/',
			canonicalUrl: 'https://erez.ac/',
			locale: 'en',
			pageTitle: 'Konsta — Full-stack & integration developer',
			pageDescription: 'Portfolio overview.',
			profile: content.profile,
			projects: content.projects,
			stack: content.stack
		});

		expect(output).not.toContain('</script>');
		expect(output).toContain('\\u003c/script>');

		const parsed = JSON.parse(output) as { '@graph': Record<string, unknown>[] };
		const website = parsed['@graph'].find((n) => n['@type'] === 'WebSite');
		const person = parsed['@graph'].find((n) => n['@type'] === 'Person');
		const page = parsed['@graph'].find((n) => n['@type'] === 'ProfilePage');

		expect(website?.inLanguage).toEqual(['en', 'fi']);
		expect(website?.alternateName).toBe('erez.ac');
		expect(person?.alternateName).toEqual(['erez.ac', 'erezac']);
		expect(person?.sameAs).toEqual([
			'https://github.com/erezac',
			'https://www.linkedin.com/in/konsta-janhunen'
		]);
		expect(person?.knowsAbout).toContain('SvelteKit & React');
		expect(page?.dateModified).toBe(content.profile.updatedAt);
		expect(page?.mainEntity).toEqual({ '@id': 'https://erez.ac/#person' });
		// Projects are scoped to /projects, not emitted on /
		expect(output).not.toContain('SoftwareApplication');
		expect(output).not.toContain('Sanakenno');
	});

	it('drops generic bare-root placeholder URLs from Person.sameAs and hides stack knowsAbout when disabled', () => {
		const content = createDefaultContent();
		content.profile.linkedinUrl = 'https://www.linkedin.com';
		content.profile.sections.stack = false;

		const output = buildJsonLd({
			siteUrl: 'https://erez.ac',
			route: '/',
			canonicalUrl: 'https://erez.ac/',
			locale: 'en',
			pageTitle: 'Konsta Janhunen',
			pageDescription: 'Portfolio overview.',
			profile: content.profile,
			stack: content.stack
		});

		const parsed = JSON.parse(output) as { '@graph': Record<string, unknown>[] };
		const person = parsed['@graph'].find((n) => n['@type'] === 'Person');
		expect(person?.sameAs).toEqual(['https://github.com/erezac']);
		expect(person?.knowsAbout).toBeUndefined();
	});

	it('emits CollectionPage ItemList on /projects with SoftwareApplication and CreativeWork while excluding drafts', () => {
		const content = createDefaultContent();
		if (content.projects[0]) {
			content.projects[0].images = [
				{
					id: 'img-1',
					url: '/uploads/projects/shot.webp',
					alt: { en: 'Screenshot', fi: 'Kuvakaappaus' },
					caption: { en: 'Caption', fi: 'Kuvateksti' }
				}
			];
		}
		content.projects.push(
			{
				id: 'internal-tool',
				title: 'Internal Tool',
				url: '',
				urlLabel: '',
				summary: { en: 'Unlinked published case study', fi: 'Julkaistu projekti ilman linkkiä' },
				images: [],
				stack: [],
				sortOrder: 1,
				published: true,
				updatedAt: '2026-12-07T10:00:00.000Z'
			},
			{
				id: 'secret-draft',
				title: 'Secret Draft',
				url: 'https://secret.example.com',
				urlLabel: 'secret.example.com',
				summary: { en: 'Hidden draft', fi: 'Piilotettu luonnos' },
				images: [],
				stack: [],
				sortOrder: 2,
				published: false,
				updatedAt: '2026-12-07T11:00:00.000Z'
			}
		);

		const output = buildJsonLd({
			siteUrl: 'https://erez.ac',
			route: '/projects',
			canonicalUrl: 'https://erez.ac/projects',
			locale: 'en',
			pageTitle: 'Projects — Konsta Janhunen',
			pageDescription: 'Selected work.',
			profile: content.profile,
			projects: content.projects,
			gallery: content.gallery
		});

		expect(output).not.toContain('Secret Draft');
		const parsed = JSON.parse(output) as { '@graph': Record<string, unknown>[] };
		const page = parsed['@graph'].find((n) => n['@type'] === 'CollectionPage') as {
			dateModified: string;
			mainEntity: {
				'@type': string;
				itemListElement: { position: number; item: Record<string, unknown> }[];
			};
		};
		expect(page.dateModified).toBe('2026-12-07T10:00:00.000Z');
		expect(page.mainEntity['@type']).toBe('ItemList');
		expect(page.mainEntity.itemListElement).toHaveLength(2);
		expect(page.mainEntity.itemListElement[0]?.item['@type']).toBe('SoftwareApplication');
		expect(page.mainEntity.itemListElement[0]?.item.image).toBe(
			'https://erez.ac/uploads/projects/shot.webp'
		);
		expect(page.mainEntity.itemListElement[1]?.item['@type']).toBe('CreativeWork');
		expect(page.mainEntity.itemListElement[1]?.item.name).toBe('Internal Tool');
	});

	it('omits project items when projects section is hidden and uses ContactPage/WebPage on /contact and /stack', () => {
		const content = createDefaultContent();
		content.profile.sections.projects = false;

		const projectsOutput = buildJsonLd({
			siteUrl: 'https://erez.ac',
			route: '/projects',
			canonicalUrl: 'https://erez.ac/projects',
			locale: 'en',
			pageTitle: 'Projects',
			pageDescription: 'Projects',
			profile: content.profile,
			projects: content.projects
		});
		expect(projectsOutput).not.toContain('SoftwareApplication');
		expect(projectsOutput).not.toContain('Sanakenno');

		const contactOutput = buildJsonLd({
			siteUrl: 'https://erez.ac',
			route: '/contact',
			canonicalUrl: 'https://erez.ac/contact',
			locale: 'fi',
			pageTitle: 'Viesti — Konsta Janhunen',
			pageDescription: 'Ota yhteyttä.',
			profile: content.profile,
			projects: content.projects
		});
		expect(contactOutput).toContain('"@type":"ContactPage"');
		expect(contactOutput).not.toContain('SoftwareApplication');

		const stackOutput = buildJsonLd({
			siteUrl: 'https://erez.ac',
			route: '/stack',
			canonicalUrl: 'https://erez.ac/stack',
			locale: 'en',
			pageTitle: 'Tech Stack — Konsta Janhunen',
			pageDescription: 'Stack notes.',
			profile: content.profile,
			stack: content.stack
		});
		expect(stackOutput).toContain('"@type":"WebPage"');
		expect(stackOutput).not.toContain('SoftwareApplication');

		for (const route of ['/privacy', '/licenses'] as const) {
			const noticeOutput = buildJsonLd({
				siteUrl: 'https://erez.ac',
				route,
				canonicalUrl: `https://erez.ac${route}`,
				locale: 'en',
				pageTitle: `${route} — Konsta Janhunen`,
				pageDescription: 'Notice page.',
				profile: content.profile
			});
			expect(noticeOutput).toContain('"@type":"WebPage"');
			expect(noticeOutput).not.toContain('ContactPage');
			expect(noticeOutput).not.toContain('SoftwareApplication');
		}
	});
});
