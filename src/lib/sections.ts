import type { SectionVisibility } from '$lib/schemas/content';

export type ToggleableSection = keyof SectionVisibility;

export const TOGGLEABLE_SECTIONS: readonly ToggleableSection[] = [
	'projects',
	'stack',
	'contact'
] as const;

export function stripLocalePrefix(pathname: string): string {
	const trimmed = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
	if (trimmed === '/fi') return '/';
	return trimmed.replace(/^\/fi(?=\/)/, '') || '/';
}

export function getSectionForPath(pathname: string): ToggleableSection | null {
	const stripped = stripLocalePrefix(pathname);
	if (stripped === '/projects' || stripped.startsWith('/projects/')) return 'projects';
	if (stripped === '/stack' || stripped.startsWith('/stack/')) return 'stack';
	if (stripped === '/contact' || stripped.startsWith('/contact/')) return 'contact';
	return null;
}

export function isPathEnabled(pathname: string, sections: SectionVisibility): boolean {
	const section = getSectionForPath(pathname);
	return section === null ? true : sections[section];
}
