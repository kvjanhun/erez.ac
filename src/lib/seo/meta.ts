import { localePath } from '$lib/i18n/ui';
import type { Locale } from '$lib/schemas/content';

export interface SeoLinks {
	canonical: string;
	en: string;
	fi: string;
}

export function buildSeoLinks(siteUrl: string, routePath: string, locale: Locale): SeoLinks {
	const base = siteUrl.replace(/\/+$/, '');
	const enPath = localePath(routePath, 'en');
	const fiPath = localePath(routePath, 'fi');

	return {
		canonical: `${base}${locale === 'fi' ? fiPath : enPath}`,
		en: `${base}${enPath}`,
		fi: `${base}${fiPath}`
	};
}
