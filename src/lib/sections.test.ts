import { describe, expect, it } from 'vitest';
import { getSectionForPath, isPathEnabled, stripLocalePrefix } from './sections';

describe('section visibility path helpers', () => {
	it('strips /fi locale prefixes and trailing slashes cleanly', () => {
		expect(stripLocalePrefix('/')).toBe('/');
		expect(stripLocalePrefix('/fi')).toBe('/');
		expect(stripLocalePrefix('/fi/')).toBe('/');
		expect(stripLocalePrefix('/projects')).toBe('/projects');
		expect(stripLocalePrefix('/projects/')).toBe('/projects');
		expect(stripLocalePrefix('/fi/projects')).toBe('/projects');
		expect(stripLocalePrefix('/fi/stack/')).toBe('/stack');
		expect(stripLocalePrefix('/fi/contact')).toBe('/contact');
	});

	it('maps public section routes to their toggle keys while keeping overview always enabled', () => {
		expect(getSectionForPath('/')).toBeNull();
		expect(getSectionForPath('/fi')).toBeNull();
		expect(getSectionForPath('/projects')).toBe('projects');
		expect(getSectionForPath('/fi/projects')).toBe('projects');
		expect(getSectionForPath('/projects/__data.json')).toBe('projects');
		expect(getSectionForPath('/fi/projects/__data.json')).toBe('projects');
		expect(getSectionForPath('/stack')).toBe('stack');
		expect(getSectionForPath('/fi/stack')).toBe('stack');
		expect(getSectionForPath('/stack/__data.json')).toBe('stack');
		expect(getSectionForPath('/contact')).toBe('contact');
		expect(getSectionForPath('/fi/contact')).toBe('contact');
		expect(getSectionForPath('/admin/projects')).toBeNull();
	});

	it('evaluates enabled state accurately across EN/FI routes', () => {
		const sections = { projects: false, stack: false, contact: true };

		expect(isPathEnabled('/', sections)).toBe(true);
		expect(isPathEnabled('/fi', sections)).toBe(true);
		expect(isPathEnabled('/contact', sections)).toBe(true);
		expect(isPathEnabled('/fi/contact', sections)).toBe(true);
		expect(isPathEnabled('/projects', sections)).toBe(false);
		expect(isPathEnabled('/fi/projects', sections)).toBe(false);
		expect(isPathEnabled('/stack', sections)).toBe(false);
		expect(isPathEnabled('/fi/stack', sections)).toBe(false);
	});
});
