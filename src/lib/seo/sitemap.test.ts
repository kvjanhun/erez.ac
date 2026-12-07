import { createDefaultContent } from '$lib/server/content/defaults';
import { describe, expect, it } from 'vitest';
import { computeSitemapEntries, renderSitemapXml } from './sitemap';

describe('dynamic sitemap builder', () => {
	it('computes accurate lastmod timestamps per route from granular documents', () => {
		const content = createDefaultContent();
		const newer = '2026-12-07T12:34:56.000Z';
		if (content.projects[0]) {
			content.projects[0].updatedAt = newer;
		}

		const entries = computeSitemapEntries(content);
		const projectsEntry = entries.find((e) => e.path === '/projects');
		const rootEntry = entries.find((e) => e.path === '/');

		expect(projectsEntry?.lastmod).toBe(newer);
		expect(rootEntry?.lastmod).toBe(content.profile.updatedAt);
	});

	it('renders valid bilingual EN/FI sitemap XML with hreflang alternates', () => {
		const content = createDefaultContent();
		const xml = renderSitemapXml('https://erez.ac/', content);

		expect(xml).toContain('<loc>https://erez.ac/</loc>');
		expect(xml).toContain('<loc>https://erez.ac/fi</loc>');
		expect(xml).toContain('<loc>https://erez.ac/projects</loc>');
		expect(xml).toContain('<loc>https://erez.ac/fi/projects</loc>');
		expect(xml).toContain('hreflang="en" href="https://erez.ac/stack"');
		expect(xml).toContain('hreflang="fi" href="https://erez.ac/fi/stack"');
		expect(xml).toContain('<loc>https://erez.ac/privacy</loc>');
		expect(xml).toContain('<loc>https://erez.ac/fi/privacy</loc>');
		expect(xml).toContain('<loc>https://erez.ac/licenses</loc>');
		expect(xml).toContain('<loc>https://erez.ac/fi/licenses</loc>');
		expect(xml).toContain('hreflang="x-default"');
	});

	it('omits disabled sections from both EN and FI sitemap entries while keeping overview and notice pages', () => {
		const content = createDefaultContent();
		content.profile.sections = { projects: false, stack: false, contact: true };

		const entries = computeSitemapEntries(content);
		expect(entries.map((e) => e.path)).toEqual(['/', '/contact', '/privacy', '/licenses']);

		const xml = renderSitemapXml('https://erez.ac', content);
		expect(xml).toContain('<loc>https://erez.ac/</loc>');
		expect(xml).toContain('<loc>https://erez.ac/fi</loc>');
		expect(xml).toContain('<loc>https://erez.ac/contact</loc>');
		expect(xml).toContain('<loc>https://erez.ac/fi/contact</loc>');
		expect(xml).toContain('<loc>https://erez.ac/privacy</loc>');
		expect(xml).toContain('<loc>https://erez.ac/licenses</loc>');
		expect(xml).not.toContain('/projects');
		expect(xml).not.toContain('/stack');

		content.profile.sections = { projects: false, stack: false, contact: false };
		expect(computeSitemapEntries(content).map((e) => e.path)).toEqual([
			'/',
			'/privacy',
			'/licenses'
		]);
	});
});
