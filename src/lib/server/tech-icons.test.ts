import { describe, expect, it } from 'vitest';
import {
	getTechIconSvg,
	isDarkGlyph,
	isKnownTechIcon,
	listTechIcons,
	resolveTechIcons
} from './tech-icons';

describe('tech icon catalog', () => {
	it('lists logos and simple-icons fallback with readable labels', async () => {
		const catalog = await listTechIcons();
		expect(catalog.length).toBeGreaterThan(3000);
		expect(catalog.some((entry) => entry.key.startsWith('logos:'))).toBe(true);
		expect(catalog.some((entry) => entry.key.startsWith('simple-icons:'))).toBe(true);
		expect(catalog.find((entry) => entry.key === 'logos:typescript-icon')?.label).toBe(
			'TypeScript'
		);
		expect(catalog.find((entry) => entry.key === 'logos:google-cloud')?.label).toBe('Google Cloud');
		expect(catalog.find((entry) => entry.key === 'simple-icons:turso')?.label).toBe('Turso');
	});

	it('serves standalone SVGs for logos, simple-icons, and legacy devicon keys', async () => {
		const svg = await getTechIconSvg('logos:react');
		expect(svg).toMatch(/^<svg [^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
		expect(svg?.toLowerCase()).toContain('#00d8ff');
		expect(await getTechIconSvg('simple-icons:turso')).toContain('<svg');
		expect(await getTechIconSvg('react')).toContain('<svg');
		expect(await getTechIconSvg('definitely-not-real')).toBeNull();
		expect(await getTechIconSvg('../package')).toBeNull();
		expect(await isKnownTechIcon('logos:firebase-icon')).toBe(true);
		expect(await isKnownTechIcon('simple-icons:turso')).toBe(true);
		expect(await isKnownTechIcon('nope')).toBe(false);
	});

	it('resolves known keys only and flags near-black glyphs for dark mode', async () => {
		const resolved = await resolveTechIcons([
			'logos:react',
			'simple-icons:turso',
			'nope',
			'logos:react'
		]);
		expect(Object.keys(resolved).sort()).toEqual(['logos:react', 'simple-icons:turso']);
		expect(resolved['logos:react']?.dark).toBe(false);
		expect(resolved['simple-icons:turso']?.dark).toBe(true);
	});

	it('treats unfilled and near-black glyph bodies as dark, coloured ones as light', () => {
		expect(isDarkGlyph('<path d="M0 0"/>')).toBe(true);
		expect(isDarkGlyph('<path fill="#000" d="M0 0"/><path fill="#fff" d="M1 1"/>')).toBe(true);
		expect(isDarkGlyph('<path fill="#f0a030" d="M0 0"/>')).toBe(false);
	});
});
