import { describe, expect, it } from 'vitest';
import {
	brandColors,
	getTechIconSvg,
	isKnownTechIcon,
	listTechIcons,
	normalizeTechIconKey,
	resolveTechIcons
} from './tech-icons';

describe('tech icon catalog (simple-icons)', () => {
	it('lists all Simple Icons with official titles and memoizes the sorted catalog', async () => {
		const catalog = await listTechIcons();
		expect(catalog.length).toBeGreaterThan(3400);
		expect(await listTechIcons()).toBe(catalog);

		expect(catalog.find((entry) => entry.key === 'typescript')?.label).toBe('TypeScript');
		expect(catalog.find((entry) => entry.key === 'googlecloud')?.label).toBe('Google Cloud');
		expect(catalog.find((entry) => entry.key === 'turso')?.label).toBe('Turso');
		expect(catalog.find((entry) => entry.key === 'hono')?.label).toBe('Hono');
		expect(catalog.find((entry) => entry.key === 'firebase')?.label).toBe('Firebase');
		expect(catalog.find((entry) => entry.key === 'nextdotjs')).toEqual({
			key: 'nextdotjs',
			label: 'Next.js',
			dark: true
		});
		expect(catalog.find((entry) => entry.key === 'typescript')?.dark).toBeUndefined();
	});

	it('serves standalone brand-coloured SVGs and normalizes legacy Iconify/devicon keys', async () => {
		const reactSvg = await getTechIconSvg('react');
		expect(reactSvg).toMatch(/^<svg [^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
		expect(reactSvg?.toLowerCase()).toContain('fill="#61dafb"');

		// Canonical slugs and legacy logos/simple-icons/devicon keys all resolve
		expect(await getTechIconSvg('turso')).toContain('<path');
		expect(await getTechIconSvg('hono')).toContain('<path');
		expect(await getTechIconSvg('logos:typescript-icon')).toContain('#3178C6');
		expect(await getTechIconSvg('logos:google-cloud')).toContain('#4285F4');
		expect(await getTechIconSvg('simple-icons:turso')).toContain('#4FF8D2');
		expect(await getTechIconSvg('vitejs')).toContain('<path');
		expect(await getTechIconSvg('logos:nextjs-icon')).toContain('<path');

		expect(await getTechIconSvg('definitely-not-real')).toBeNull();
		expect(await getTechIconSvg('../package')).toBeNull();
		expect(await isKnownTechIcon('firebase')).toBe(true);
		expect(await isKnownTechIcon('logos:firebase-icon')).toBe(true);
		expect(await isKnownTechIcon('simple-icons:turso')).toBe(true);
		expect(await isKnownTechIcon('nope')).toBe(false);
		expect(await normalizeTechIconKey('logos:google-cloud')).toBe('googlecloud');
		expect(await normalizeTechIconKey('nodejs')).toBe('nodedotjs');
		expect(await normalizeTechIconKey('simple-icons:github')).toBe('github');
		expect(await normalizeTechIconKey('nope')).toBeNull();
	});

	it('resolves known keys to inline SVG paths with light/dark brand colours', async () => {
		const resolved = await resolveTechIcons([
			'typescript',
			'turso',
			'github',
			'logos:google-cloud',
			'nope',
			'typescript'
		]);
		expect(Object.keys(resolved).sort()).toEqual([
			'github',
			'logos:google-cloud',
			'turso',
			'typescript'
		]);
		expect(resolved.typescript?.path.length).toBeGreaterThan(20);
		expect(resolved.typescript?.lightColor).toBe('#3178c6');
		expect(resolved.typescript?.darkColor).toBe('#3178c6');
		expect(resolved.github?.lightColor).toBe('#181717');
		expect(resolved.github?.darkColor).toBe('#f0f1f3');
		expect(resolved.turso?.darkColor).toBe('#4ff8d2');
		expect(resolved.turso?.lightColor).not.toBe('#4ff8d2');
	});

	it('adjusts low-contrast brand colours per theme while preserving already-legible ones', () => {
		// Already legible on both white and obsidian
		expect(brandColors('3178C6')).toMatchObject({
			lightColor: '#3178c6',
			darkColor: '#3178c6',
			isDark: false
		});
		// Pure black lifts to crisp light ink on obsidian
		expect(brandColors('000000')).toMatchObject({
			lightColor: '#000000',
			darkColor: '#f0f1f3',
			isDark: true
		});
		// Dark chromatic colour (SQLite navy) lifts while keeping hue in dark mode
		const sqlite = brandColors('003B57');
		expect(sqlite.lightColor).toBe('#003b57');
		expect(sqlite.darkColor).not.toBe('#003b57');
		expect(sqlite.darkColor).not.toBe('#f0f1f3');
		expect(sqlite.isDark).toBe(true);
		// Pale mint (Turso) stays vibrant on obsidian and darkens cleanly on white
		const turso = brandColors('4FF8D2');
		expect(turso.darkColor).toBe('#4ff8d2');
		expect(turso.lightColor).not.toBe('#4ff8d2');
		expect(turso.isDark).toBe(false);
	});
});
