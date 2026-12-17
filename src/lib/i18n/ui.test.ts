import { describe, expect, it } from 'vitest';
import { UI_COPY, localePath, stripLocalePrefix, switchLocalePath } from './ui';

describe('UI_COPY and locale helpers', () => {
	it('exposes the expected EN and FI left-pane titles, subtitles, and contact privacy text', () => {
		expect(UI_COPY.en.tabs.overview).toEqual({
			title: 'Overview',
			hint: 'About my approach'
		});
		expect(UI_COPY.fi.tabs.overview).toEqual({
			title: 'Yleiskatsaus',
			hint: 'Lyhyesti työtavoistani'
		});

		expect(UI_COPY.en.tabs.projects).toEqual({
			title: 'Projects',
			hint: 'Selected work of mine'
		});
		expect(UI_COPY.fi.tabs.projects).toEqual({
			title: 'Projektit',
			hint: 'Esittelyssä valikoituja töitäni'
		});

		expect(UI_COPY.en.tabs.contact).toEqual({
			title: 'Message me',
			hint: 'Send a private message'
		});
		expect(UI_COPY.fi.tabs.contact).toEqual({
			title: 'Lähetä viesti',
			hint: 'Ota yhteyttä yksityisesti'
		});

		expect(UI_COPY.en.contact.privacySummary).toBe('Messages are private and only readable by me.');
		expect(UI_COPY.fi.contact.privacySummary).toBe(
			'Viestit ovat yksityisiä ja vain minä voin lukea ne.'
		);

		expect(UI_COPY.en.overview.ctaProjects).toBe('Explore Projects');
		expect(UI_COPY.fi.overview.ctaProjects).toBe('Katso projektit');
		expect(UI_COPY.en.seo.projectsPrefix).toBe('Projects');
		expect(UI_COPY.fi.seo.projectsPrefix).toBe('Projektit');
		expect(UI_COPY.en.seo.contactPrefix).toBe('Message');
		expect(UI_COPY.fi.seo.contactPrefix).toBe('Viesti');
		expect(UI_COPY.en.lightbox).toEqual({
			previous: 'Previous image',
			next: 'Next image',
			zoomIn: 'Zoom to original size',
			zoomOut: 'Fit to frame'
		});
		expect(UI_COPY.fi.lightbox).toEqual({
			previous: 'Edellinen kuva',
			next: 'Seuraava kuva',
			zoomIn: 'Suurenna alkuperäiseen kokoon',
			zoomOut: 'Sovita kehykseen'
		});
	});

	it('maps and switches EN/FI paths symmetrically', () => {
		expect(localePath('/', 'en')).toBe('/');
		expect(localePath('/', 'fi')).toBe('/fi');
		expect(localePath('/projects', 'fi')).toBe('/fi/projects');
		expect(stripLocalePrefix('/fi/contact')).toBe('/contact');
		expect(switchLocalePath('/fi/projects', 'en')).toBe('/projects');
		expect(switchLocalePath('/contact', 'fi')).toBe('/fi/contact');
	});
});
