import { createDefaultContent } from '$lib/server/content/defaults';
import { describe, expect, it } from 'vitest';
import { buildJsonLd } from './jsonld';

describe('JSON-LD builder', () => {
	it('escapes HTML script breakout characters and excludes unpublished projects', () => {
		const content = createDefaultContent();
		content.profile.name = 'Konsta </script><script>alert(1)</script>';
		content.projects.push({
			id: 'secret-draft',
			title: 'Secret Draft',
			url: 'https://secret.example.com',
			urlLabel: 'secret.example.com',
			summary: { en: 'Hidden draft', fi: 'Piilotettu luonnos' },
			images: [],
			sortOrder: 1,
			published: false,
			updatedAt: '2026-12-06T20:00:00.000Z'
		});

		const output = buildJsonLd('https://erez.ac', 'en', content.profile, content.projects);
		expect(output).not.toContain('</script>');
		expect(output).toContain('\\u003c/script>');
		expect(output).not.toContain('Secret Draft');
	});

	it('omits SoftwareApplication project entries when the projects section is hidden', () => {
		const content = createDefaultContent();
		content.profile.sections.projects = false;

		const output = buildJsonLd('https://erez.ac', 'en', content.profile, content.projects);
		expect(output).toContain('"@type":"Person"');
		expect(output).not.toContain('SoftwareApplication');
		expect(output).not.toContain('Sanakenno');
	});
});
