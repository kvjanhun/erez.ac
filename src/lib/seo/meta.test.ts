import { createDefaultContent } from '$lib/server/content/defaults';
import { describe, expect, it } from 'vitest';
import { buildPageSeo, resolvePublicRoute } from './meta';

describe('page SEO metadata builder', () => {
	it('resolves EN and FI pathnames to canonical public route keys', () => {
		expect(resolvePublicRoute('/')).toBe('/');
		expect(resolvePublicRoute('/fi')).toBe('/');
		expect(resolvePublicRoute('/projects')).toBe('/projects');
		expect(resolvePublicRoute('/fi/projects')).toBe('/projects');
		expect(resolvePublicRoute('/stack')).toBe('/stack');
		expect(resolvePublicRoute('/fi/stack')).toBe('/stack');
		expect(resolvePublicRoute('/contact')).toBe('/contact');
		expect(resolvePublicRoute('/fi/contact')).toBe('/contact');
	});

	it('generates distinct titles, descriptions, canonicals, and OG metadata per route and locale', () => {
		const content = createDefaultContent();
		content.projects.push({
			id: 'hidden-draft',
			title: 'Secret Draft',
			url: 'https://secret.example.com',
			urlLabel: 'secret.example.com',
			summary: { en: 'Draft', fi: 'Luonnos' },
			images: [],
			sortOrder: 1,
			published: false,
			updatedAt: '2026-12-06T20:00:00.000Z'
		});

		const enPaths = ['/', '/projects', '/stack', '/contact'];
		const enMeta = enPaths.map((path) =>
			buildPageSeo('https://erez.ac/', path, 'en', content.profile, content.projects)
		);

		expect(new Set(enMeta.map((m) => m.title)).size).toBe(4);
		expect(new Set(enMeta.map((m) => m.description)).size).toBe(4);
		expect(enMeta[1]?.description).toContain('Sanakenno');
		expect(enMeta[1]?.description).not.toContain('Secret Draft');
		expect(enMeta[0]?.ogLocale).toBe('en_US');
		expect(enMeta[0]?.ogLocaleAlternate).toBe('fi_FI');
		expect(enMeta[0]?.ogImage).toBe('https://erez.ac/og-image.png');
		expect(enMeta[0]?.siteName).toBe('Konsta Janhunen');
		expect(enMeta[0]?.links.canonical).toBe('https://erez.ac/');
		expect(enMeta[0]?.links.fi).toBe('https://erez.ac/fi');

		const fiPaths = ['/fi', '/fi/projects', '/fi/stack', '/fi/contact'];
		const fiMeta = fiPaths.map((path) =>
			buildPageSeo('https://erez.ac', path, 'fi', content.profile, content.projects)
		);

		expect(new Set(fiMeta.map((m) => m.title)).size).toBe(4);
		expect(new Set(fiMeta.map((m) => m.description)).size).toBe(4);
		expect(fiMeta[0]?.ogLocale).toBe('fi_FI');
		expect(fiMeta[0]?.ogLocaleAlternate).toBe('en_US');
		expect(fiMeta[1]?.links.canonical).toBe('https://erez.ac/fi/projects');
		expect(fiMeta[1]?.links.en).toBe('https://erez.ac/projects');
	});
});
