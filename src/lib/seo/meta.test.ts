import { createDefaultContent } from '$lib/server/content/defaults';
import { describe, expect, it } from 'vitest';
import { buildPageSeo, maxIsoDate, resolvePublicRoute } from './meta';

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
		expect(resolvePublicRoute('/privacy')).toBe('/privacy');
		expect(resolvePublicRoute('/fi/privacy')).toBe('/privacy');
		expect(resolvePublicRoute('/licenses')).toBe('/licenses');
		expect(resolvePublicRoute('/fi/licenses')).toBe('/licenses');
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
			stack: [],
			sortOrder: 1,
			published: false,
			updatedAt: '2026-12-06T20:00:00.000Z'
		});

		const enPaths = ['/', '/projects', '/stack', '/contact', '/privacy', '/licenses'];
		const enMeta = enPaths.map((path) =>
			buildPageSeo('https://erez.ac/', path, 'en', content.profile, content.projects)
		);

		expect(new Set(enMeta.map((m) => m.title)).size).toBe(6);
		expect(new Set(enMeta.map((m) => m.description)).size).toBe(6);
		expect(enMeta[1]?.title).toBe('Projects — Konsta Janhunen');
		expect(enMeta[3]?.title).toBe('Message — Konsta Janhunen');
		expect(enMeta[1]?.description).toContain('Sanakenno');
		expect(enMeta[1]?.description).not.toContain('Visuals');
		expect(enMeta[1]?.description).not.toContain('Secret Draft');
		expect(enMeta[0]?.ogLocale).toBe('en_US');
		expect(enMeta[0]?.ogLocaleAlternate).toBe('fi_FI');
		expect(enMeta[0]?.ogImage).toBe('https://erez.ac/og-image.png');
		expect(enMeta[0]?.siteName).toBe('Konsta Janhunen');
		expect(enMeta[0]?.links.canonical).toBe('https://erez.ac/');
		expect(enMeta[0]?.links.fi).toBe('https://erez.ac/fi');
		expect(enMeta[4]?.links.canonical).toBe('https://erez.ac/privacy');
		expect(enMeta[4]?.links.fi).toBe('https://erez.ac/fi/privacy');
		expect(enMeta[5]?.links.canonical).toBe('https://erez.ac/licenses');

		const fiPaths = [
			'/fi',
			'/fi/projects',
			'/fi/stack',
			'/fi/contact',
			'/fi/privacy',
			'/fi/licenses'
		];
		const fiMeta = fiPaths.map((path) =>
			buildPageSeo('https://erez.ac', path, 'fi', content.profile, content.projects)
		);

		expect(new Set(fiMeta.map((m) => m.title)).size).toBe(6);
		expect(new Set(fiMeta.map((m) => m.description)).size).toBe(6);
		expect(fiMeta[1]?.title).toBe('Projektit — Konsta Janhunen');
		expect(fiMeta[3]?.title).toBe('Viesti — Konsta Janhunen');
		expect(fiMeta[0]?.ogLocale).toBe('fi_FI');
		expect(fiMeta[0]?.ogLocaleAlternate).toBe('en_US');
		expect(fiMeta[1]?.links.canonical).toBe('https://erez.ac/fi/projects');
		expect(fiMeta[1]?.links.en).toBe('https://erez.ac/projects');
		expect(fiMeta[4]?.links.canonical).toBe('https://erez.ac/fi/privacy');
		expect(fiMeta[4]?.links.en).toBe('https://erez.ac/privacy');
		expect(fiMeta[5]?.links.canonical).toBe('https://erez.ac/fi/licenses');
	});

	it('compares ISO timestamps chronologically across mixed timezone offsets', () => {
		// 13:00+02:00 is 11:00Z, which is earlier than 12:00Z even though "13:00" > "12:00" lexicographically
		expect(maxIsoDate(['2026-12-08T13:00:00+02:00', '2026-12-08T12:00:00.000Z'])).toBe(
			'2026-12-08T12:00:00.000Z'
		);
	});
});
