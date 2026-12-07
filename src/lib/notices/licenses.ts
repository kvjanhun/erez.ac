import { LICENSE_TEXTS, type LicenseId } from 'virtual:open-source-license-texts';
import type { LocalizedText } from '$lib/schemas/content';

export type { LicenseId };

export interface OpenSourcePackage {
	name: string;
	packageName: string;
	license: LicenseId;
	copyright: string;
	url: string;
	role: LocalizedText;
}

export interface OpenSourceGroup {
	id: 'assets' | 'client' | 'server';
	title: LocalizedText;
	summary: LocalizedText;
	packages: readonly OpenSourcePackage[];
}

export interface LicenseDocument {
	id: LicenseId;
	name: string;
	spdxUrl: string;
	text: string;
}

export const LICENSE_DOCUMENTS: readonly LicenseDocument[] = [
	{
		id: 'OFL-1.1',
		name: 'SIL Open Font License 1.1',
		spdxUrl: 'https://spdx.org/licenses/OFL-1.1.html',
		text: LICENSE_TEXTS['OFL-1.1']
	},
	{
		id: 'MIT',
		name: 'MIT License',
		spdxUrl: 'https://spdx.org/licenses/MIT.html',
		text: LICENSE_TEXTS.MIT
	},
	{
		id: 'ISC',
		name: 'ISC License',
		spdxUrl: 'https://spdx.org/licenses/ISC.html',
		text: LICENSE_TEXTS.ISC
	},
	{
		id: 'Apache-2.0',
		name: 'Apache License 2.0',
		spdxUrl: 'https://spdx.org/licenses/Apache-2.0.html',
		text: LICENSE_TEXTS['Apache-2.0']
	}
];

export const OPEN_SOURCE_GROUPS: readonly OpenSourceGroup[] = [
	{
		id: 'assets',
		title: {
			en: 'Typography & Icons',
			fi: 'Typografia & ikonit'
		},
		summary: {
			en: 'Self-hosted variable fonts and inline SVG icons delivered directly to your browser.',
			fi: 'Itse isännöidyt fontit ja sivulle upotetut SVG-ikonit, jotka toimitetaan suoraan selaimeen.'
		},
		packages: [
			{
				name: 'Sora',
				packageName: '@fontsource-variable/sora',
				license: 'OFL-1.1',
				copyright: 'Copyright 2019 The Sora Project Authors',
				url: 'https://github.com/sora-xor/sora-font',
				role: { en: 'Heading variable typeface', fi: 'Otsikoiden muuttuva kirjaintyyppi' }
			},
			{
				name: 'Plus Jakarta Sans',
				packageName: '@fontsource-variable/plus-jakarta-sans',
				license: 'OFL-1.1',
				copyright: 'Copyright 2020 The Plus Jakarta Sans Project Authors',
				url: 'https://github.com/tokotype/PlusJakartaSans',
				role: { en: 'Body variable typeface', fi: 'Leipätekstin muuttuva kirjaintyyppi' }
			},
			{
				name: 'JetBrains Mono',
				packageName: '@fontsource-variable/jetbrains-mono',
				license: 'OFL-1.1',
				copyright: 'Copyright 2020 The JetBrains Mono Project Authors',
				url: 'https://github.com/JetBrains/JetBrainsMono',
				role: { en: 'Monospace metadata typeface', fi: 'Tasalevyinen metatietofontti' }
			},
			{
				name: 'Hugeicons',
				packageName: '@iconify-json/hugeicons',
				license: 'MIT',
				copyright: 'Copyright (c) Hugeicons',
				url: 'https://icon-sets.iconify.design/hugeicons/',
				role: { en: 'Interface & brand icons', fi: 'Käyttöliittymä- ja brändi-ikonit' }
			}
		]
	},
	{
		id: 'client',
		title: {
			en: 'Browser Libraries',
			fi: 'Selainkirjastot'
		},
		summary: {
			en: 'Client-side runtime libraries bundled for interactive navigation, forms, and proof-of-work anti-spam.',
			fi: 'Selaimeen paketoidut kirjastot navigointia, lomakkeita ja roskapostisuojaa varten.'
		},
		packages: [
			{
				name: 'Svelte',
				packageName: 'svelte',
				license: 'MIT',
				copyright: 'Copyright (c) 2016–2026 Svelte Contributors',
				url: 'https://svelte.dev',
				role: {
					en: 'UI compiler & reactive runtime',
					fi: 'Käyttöliittymäkääntäjä ja ajonaikainen ydin'
				}
			},
			{
				name: 'SvelteKit',
				packageName: '@sveltejs/kit',
				license: 'MIT',
				copyright: 'Copyright (c) 2020 SvelteKit Contributors',
				url: 'https://svelte.dev/docs/kit',
				role: { en: 'Routing, SSR & hydration framework', fi: 'Reititys-, SSR- ja sovelluskehys' }
			},
			{
				name: 'sveltekit-superforms',
				packageName: 'sveltekit-superforms',
				license: 'MIT',
				copyright: 'Copyright (c) 2023 Andreas Söderlund',
				url: 'https://superforms.rocks',
				role: { en: 'Progressive form state & validation', fi: 'Lomakkeiden tila ja validointi' }
			},
			{
				name: 'ALTCHA',
				packageName: 'altcha-lib',
				license: 'MIT',
				copyright: 'Copyright (c) 2023–2026 Daniel Regeci',
				url: 'https://altcha.org',
				role: {
					en: 'Self-hosted proof-of-work verification',
					fi: 'Itse isännöity laskennallinen varmistus'
				}
			},
			{
				name: 'devalue',
				packageName: 'devalue',
				license: 'MIT',
				copyright: 'Copyright (c) 2018–2019 Rich Harris & contributors',
				url: 'https://github.com/sveltejs/devalue',
				role: { en: 'SSR payload serialization', fi: 'SSR-datan serialisointi' }
			},
			{
				name: 'clsx',
				packageName: 'clsx',
				license: 'MIT',
				copyright: 'Copyright (c) Luke Edwards',
				url: 'https://github.com/lukeed/clsx',
				role: { en: 'Class attribute helper', fi: 'CSS-luokkien yhdistelyapuohjelma' }
			},
			{
				name: 'esm-env',
				packageName: 'esm-env',
				license: 'MIT',
				copyright: 'Copyright 2022 Benjamin McCann',
				url: 'https://github.com/benmccann/esm-env',
				role: { en: 'Environment feature flags', fi: 'Ympäristötunnistus' }
			},
			{
				name: 'ts-deepmerge',
				packageName: 'ts-deepmerge',
				license: 'ISC',
				copyright: 'Copyright (c) Raice Hannay',
				url: 'https://github.com/voodoocreation/ts-deepmerge',
				role: { en: 'Nested form object merging', fi: 'Lomakeobjektien yhdistäminen' }
			},
			{
				name: 'memoize-weak',
				packageName: 'memoize-weak',
				license: 'ISC',
				copyright: 'Copyright (c) Tim Kendrick',
				url: 'https://github.com/timkendrick/memoize-weak',
				role: { en: 'WeakMap memoization helper', fi: 'Välimuistiapuohjelma' }
			}
		]
	},
	{
		id: 'server',
		title: {
			en: 'Server Runtime',
			fi: 'Palvelinkirjastot'
		},
		summary: {
			en: 'Direct server-side dependencies running on Node.js for rendering, storage, authentication, and validation.',
			fi: 'Suorat Node.js-palvelinriippuvuudet renderöintiin, tallennukseen, tunnistautumiseen ja validointiin.'
		},
		packages: [
			{
				name: '@sveltejs/adapter-node',
				packageName: '@sveltejs/adapter-node',
				license: 'MIT',
				copyright: 'Copyright (c) 2020 SvelteKit Contributors',
				url: 'https://svelte.dev/docs/kit/adapter-node',
				role: { en: 'Node.js HTTP server adapter', fi: 'Node.js-palvelinsovitin' }
			},
			{
				name: '@google-cloud/firestore',
				packageName: '@google-cloud/firestore',
				license: 'Apache-2.0',
				copyright: 'Copyright Google LLC',
				url: 'https://github.com/googleapis/nodejs-firestore',
				role: { en: 'Cloud Firestore document client', fi: 'Cloud Firestore -tietokantakirjasto' }
			},
			{
				name: '@google-cloud/storage',
				packageName: '@google-cloud/storage',
				license: 'Apache-2.0',
				copyright: 'Copyright Google LLC',
				url: 'https://github.com/googleapis/google-cloud-node',
				role: { en: 'Cloud Storage media client', fi: 'Cloud Storage -mediakirjasto' }
			},
			{
				name: 'file-type',
				packageName: 'file-type',
				license: 'MIT',
				copyright: 'Copyright (c) Sindre Sorhus',
				url: 'https://github.com/sindresorhus/file-type',
				role: { en: 'Upload magic-byte verification', fi: 'Tiedostotyyppien binääritarkistus' }
			},
			{
				name: 'oauth4webapi',
				packageName: 'oauth4webapi',
				license: 'MIT',
				copyright: 'Copyright (c) 2022 Filip Skokan',
				url: 'https://github.com/panva/oauth4webapi',
				role: { en: 'Admin OAuth 2.0 / PKCE client', fi: 'Ylläpidon OAuth 2.0 / PKCE -kirjasto' }
			},
			{
				name: 'Zod',
				packageName: 'zod',
				license: 'MIT',
				copyright: 'Copyright (c) 2025 Colin McDonnell',
				url: 'https://zod.dev',
				role: { en: 'Runtime schema validation', fi: 'Skeemavalidointi' }
			}
		]
	}
];

export const ALL_OPEN_SOURCE_PACKAGES: readonly OpenSourcePackage[] = OPEN_SOURCE_GROUPS.flatMap(
	(group) => group.packages
);
