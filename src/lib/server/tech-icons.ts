import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

interface RawSimpleIcon {
	title: string;
	slug: string;
	hex: string;
}

export interface TechCatalogEntry {
	key: string;
	label: string;
	dark?: boolean;
}

export interface ResolvedTechIcon {
	path: string;
	lightColor: string;
	darkColor: string;
}

const KEY_PATTERN = /^(?:(?:logos|simple-icons|devicon):)?([a-z0-9_-]+)$/;

const LEGACY_ALIASES: Record<string, string> = {
	vitejs: 'vite',
	nextjs: 'nextdotjs',
	nodejs: 'nodedotjs',
	vuejs: 'vuedotjs',
	css3: 'css',
	biomejs: 'biome'
};

const require = createRequire(import.meta.url);
let dataPromise: Promise<{ bySlug: Map<string, RawSimpleIcon>; iconsDir: string }> | undefined;
let catalogPromise: Promise<TechCatalogEntry[]> | undefined;
const pathCache = new Map<string, Promise<string | null>>();

function loadIndex(): Promise<{ bySlug: Map<string, RawSimpleIcon>; iconsDir: string }> {
	if (!dataPromise) {
		dataPromise = (async () => {
			const jsonPath = require.resolve('simple-icons/icons.json');
			const iconsDir = join(dirname(jsonPath), '..', 'icons');
			const raw = JSON.parse(await readFile(jsonPath, 'utf8')) as RawSimpleIcon[];
			const bySlug = new Map<string, RawSimpleIcon>();
			for (const entry of raw) {
				bySlug.set(entry.slug, entry);
			}
			return { bySlug, iconsDir };
		})().catch((err) => {
			dataPromise = undefined;
			throw err;
		});
	}
	return dataPromise;
}

function resolveEntry(bySlug: Map<string, RawSimpleIcon>, key: string): RawSimpleIcon | null {
	const direct = bySlug.get(key);
	if (direct) return direct;
	const match = KEY_PATTERN.exec(key);
	if (!match?.[1]) return null;
	const compact = match[1].replace(/-icon$/, '').replace(/-/g, '');
	const slug = LEGACY_ALIASES[compact] ?? compact;
	return bySlug.get(slug) ?? null;
}

function hexToRgb(hex: string): [number, number, number] {
	const value = Number.parseInt(hex, 16);
	return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function relativeLuminance(r: number, g: number, b: number): number {
	const linear = (channel: number) => {
		const s = channel / 255;
		return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	};
	return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
	const rn = r / 255;
	const gn = g / 255;
	const bn = b / 255;
	const max = Math.max(rn, gn, bn);
	const min = Math.min(rn, gn, bn);
	const l = (max + min) / 2;
	if (max === min) return [0, 0, l];
	const d = max - min;
	const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
	let h = 0;
	if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
	else if (max === gn) h = ((bn - rn) / d + 2) / 6;
	else h = ((rn - gn) / d + 4) / 6;
	return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
	if (s === 0) {
		const v = Math.round(l * 255);
		return [v, v, v];
	}
	const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
	const p = 2 * l - q;
	const hue = (tRaw: number) => {
		let t = tRaw;
		if (t < 0) t += 1;
		if (t > 1) t -= 1;
		if (t < 1 / 6) return p + (q - p) * 6 * t;
		if (t < 1 / 2) return q;
		if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
		return p;
	};
	return [
		Math.round(hue(h + 1 / 3) * 255),
		Math.round(hue(h) * 255),
		Math.round(hue(h - 1 / 3) * 255)
	];
}

function rgbToHex(r: number, g: number, b: number): string {
	return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Derives theme-legible light/dark brand colours from a 6-char hex string, keeping
 * official colours intact whenever contrast already clears light (#fff) and dark (#13161a) cards.
 */
export function brandColors(hex: string): {
	lightColor: string;
	darkColor: string;
	isDark: boolean;
} {
	const [r, g, b] = hexToRgb(hex);
	const lum = relativeLuminance(r, g, b);
	const [h, s, l] = rgbToHsl(r, g, b);

	let lightColor = `#${hex.toLowerCase()}`;
	if (lum > 0.3) {
		if (s < 0.08) {
			lightColor = '#15181d';
		} else {
			let lo = 0;
			let hi = l;
			for (let i = 0; i < 16; i++) {
				const mid = (lo + hi) / 2;
				if (relativeLuminance(...hslToRgb(h, s, mid)) > 0.26) hi = mid;
				else lo = mid;
			}
			lightColor = rgbToHex(...hslToRgb(h, s, lo));
		}
	}

	const isDark = lum < 0.134;
	let darkColor = `#${hex.toLowerCase()}`;
	if (isDark) {
		if (s < 0.12) {
			darkColor = '#f0f1f3';
		} else {
			let lo = l;
			let hi = 0.92;
			for (let i = 0; i < 16; i++) {
				const mid = (lo + hi) / 2;
				if (relativeLuminance(...hslToRgb(h, s, mid)) < 0.18) lo = mid;
				else hi = mid;
			}
			darkColor = rgbToHex(...hslToRgb(h, s, hi));
		}
	}

	return { lightColor, darkColor, isDark };
}

function loadIconPath(iconsDir: string, slug: string): Promise<string | null> {
	let cached = pathCache.get(slug);
	if (!cached) {
		cached = readFile(join(iconsDir, `${slug}.svg`), 'utf8')
			.then((svg) => /<path\b[^>]*\bd="([^"]+)"/.exec(svg)?.[1] ?? null)
			.catch(() => {
				pathCache.delete(slug);
				return null;
			});
		pathCache.set(slug, cached);
	}
	return cached;
}

/** Every selectable Simple Icons technology with its official display name. */
export function listTechIcons(): Promise<TechCatalogEntry[]> {
	if (!catalogPromise) {
		catalogPromise = (async () => {
			const { bySlug } = await loadIndex();
			const entries: TechCatalogEntry[] = [];
			for (const icon of bySlug.values()) {
				const { isDark } = brandColors(icon.hex);
				entries.push({
					key: icon.slug,
					label: icon.title,
					...(isDark ? { dark: true } : {})
				});
			}
			return entries.sort((a, b) => a.label.localeCompare(b.label) || a.key.localeCompare(b.key));
		})().catch((err) => {
			catalogPromise = undefined;
			throw err;
		});
	}
	return catalogPromise;
}

/** Resolves a canonical or legacy icon key to its canonical Simple Icons slug, or null when unknown. */
export async function normalizeTechIconKey(key: string): Promise<string | null> {
	const { bySlug } = await loadIndex();
	return resolveEntry(bySlug, key)?.slug ?? null;
}

export async function isKnownTechIcon(key: string): Promise<boolean> {
	return (await normalizeTechIconKey(key)) !== null;
}

/** Standalone brand-coloured SVG document for a technology, or null when unknown. */
export async function getTechIconSvg(key: string): Promise<string | null> {
	const { bySlug, iconsDir } = await loadIndex();
	const entry = resolveEntry(bySlug, key);
	if (!entry) return null;
	const path = await loadIconPath(iconsDir, entry.slug);
	if (!path) return null;
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="128" height="128"><path fill="#${entry.hex}" d="${path}"/></svg>`;
}

/** Resolves known keys to inline SVG paths and theme-safe light/dark brand hover colours. */
export async function resolveTechIcons(
	keys: readonly string[]
): Promise<Record<string, ResolvedTechIcon>> {
	const { bySlug, iconsDir } = await loadIndex();
	const out: Record<string, ResolvedTechIcon> = {};
	const unique = [...new Set(keys)];
	await Promise.all(
		unique.map(async (key) => {
			const entry = resolveEntry(bySlug, key);
			if (!entry) return;
			const path = await loadIconPath(iconsDir, entry.slug);
			if (!path) return;
			const { lightColor, darkColor } = brandColors(entry.hex);
			out[key] = { path, lightColor, darkColor };
		})
	);
	return out;
}
