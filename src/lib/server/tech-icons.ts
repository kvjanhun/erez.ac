import { techLabel } from '$lib/tech-labels';
import { getIconData, iconToSVG } from '@iconify/utils';

type IconSet = Parameters<typeof getIconData>[0];
type SetName = 'logos' | 'simple-icons' | 'devicon';

const setPromises: Partial<Record<SetName, Promise<IconSet>>> = {};

/** Lazily loads each Iconify JSON set so unused sets cost zero memory. */
function loadSet(name: SetName): Promise<IconSet> {
	if (!setPromises[name]) {
		if (name === 'logos') {
			setPromises[name] = import('@iconify-json/logos/icons.json').then(
				(m) => m.default as IconSet
			);
		} else if (name === 'simple-icons') {
			setPromises[name] = import('@iconify-json/simple-icons/icons.json').then(
				(m) => m.default as IconSet
			);
		} else {
			setPromises[name] = import('@iconify-json/devicon/icons.json').then(
				(m) => m.default as IconSet
			);
		}
	}
	return setPromises[name];
}

const KEY_PATTERN = /^(?:(logos|simple-icons|devicon):)?([a-z0-9-]+)$/;

export interface TechCatalogEntry {
	key: string;
	label: string;
}

function parseKey(key: string): { set: SetName; name: string } | null {
	const match = KEY_PATTERN.exec(key);
	if (!match?.[2]) return null;
	const set = (match[1] as SetName | undefined) ?? 'devicon';
	return { set, name: match[2] };
}

/**
 * Every selectable technology: all `logos` (full-colour) plus `simple-icons` (monochrome)
 * for tools not already covered by `logos`.
 */
export async function listTechIcons(): Promise<TechCatalogEntry[]> {
	const [logosSet, simpleSet] = await Promise.all([loadSet('logos'), loadSet('simple-icons')]);
	const entries: TechCatalogEntry[] = [];
	const covered = new Set<string>();

	for (const name of Object.keys(logosSet.icons)) {
		if (!/^[a-z0-9-]+$/.test(name)) continue;
		const base = name.replace(/-icon$/, '').replace(/-/g, '');
		covered.add(base);
		entries.push({ key: `logos:${name}`, label: techLabel(name) });
	}

	for (const name of Object.keys(simpleSet.icons)) {
		if (!/^[a-z0-9-]+$/.test(name)) continue;
		const base = name.replace(/-/g, '');
		if (covered.has(base)) continue;
		entries.push({ key: `simple-icons:${name}`, label: techLabel(name) });
	}

	return entries.sort((a, b) => a.label.localeCompare(b.label) || a.key.localeCompare(b.key));
}

export async function isKnownTechIcon(key: string): Promise<boolean> {
	const parsed = parseKey(key);
	if (!parsed) return false;
	const set = await loadSet(parsed.set);
	return Object.hasOwn(set.icons, parsed.name);
}

/** Standalone SVG document for a technology, or null when unknown. */
export async function getTechIconSvg(key: string): Promise<string | null> {
	const parsed = parseKey(key);
	if (!parsed) return null;
	const data = getIconData(await loadSet(parsed.set), parsed.name);
	if (!data) return null;
	const { attributes, body } = iconToSVG(data, { height: '128' });
	const attrs = Object.entries({ xmlns: 'http://www.w3.org/2000/svg', ...attributes })
		.map(([name, value]) => `${name}="${value}"`)
		.join(' ');
	return `<svg ${attrs}>${body}</svg>`;
}

function luminance(hex: string): number {
	const full = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join('') : hex.slice(1);
	const channel = (offset: number) => Number.parseInt(full.slice(offset, offset + 2), 16) / 255;
	return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
}

/** True when a glyph is dominantly dark (e.g. GitHub, Next.js, simple-icons) and vanishes on dark surfaces. */
export function isDarkGlyph(body: string): boolean {
	const fills = [...body.matchAll(/(?:fill|stroke)="(#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6})"/g)]
		.flatMap((m) => (m[1] ? [luminance(m[1])] : []))
		.filter((l) => l < 0.9);
	if (fills.length === 0) return !/url\(/.test(body);
	return fills.reduce((sum, l) => sum + l, 0) / fills.length < 0.3;
}

/** Subset of `keys` that exist, with a dark-glyph flag for theme-aware monochrome rendering. */
export async function resolveTechIcons(
	keys: readonly string[]
): Promise<Record<string, { dark: boolean }>> {
	const out: Record<string, { dark: boolean }> = {};
	for (const key of new Set(keys)) {
		const parsed = parseKey(key);
		if (!parsed) continue;
		const data = getIconData(await loadSet(parsed.set), parsed.name);
		if (data) out[key] = { dark: isDarkGlyph(data.body) };
	}
	return out;
}
