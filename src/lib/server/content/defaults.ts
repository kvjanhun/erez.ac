import type { SiteContent } from '$lib/schemas/content';

const INITIAL_TIMESTAMP = '2026-12-06T20:00:00.000Z';

export function createDefaultContent(): SiteContent {
	return {
		profile: {
			name: 'Konsta Janhunen',
			domain: 'erez.ac',
			email: {
				en: 'hello@erez.ac',
				fi: 'hello@erez.ac'
			},
			githubUrl: 'https://github.com/erezac',
			linkedinUrl: 'https://www.linkedin.com',
			role: {
				en: 'Full-stack & integration developer',
				fi: 'Full-stack- & integraatiokehittäjä'
			},
			statement: {
				en: 'I build web applications, integrations, and independent software—designed to feel effortless to use and stay lean long after launch.',
				fi: 'Rakennan verkkosovelluksia, integraatioita ja itsenäisiä ohjelmistoja — sellaisia, joita on vaivatonta käyttää ja selkeää ylläpitää.'
			},
			introParagraphs: {
				en: [
					'My work spans from shaping crisp user interfaces down to APIs, data flows, and cloud deployments. I prefer pragmatic systems with small codebases, clean contracts, and zero unnecessary moving parts.',
					'Outside day-to-day integration and full-stack engineering, I build independent products like Sanakenno—handling everything from product feel to backend infrastructure and editorial tooling.'
				],
				fi: [
					'Työni kattaa koko kaaren huolitelluista käyttöliittymistä rajapintoihin, datavirtoihin ja pilviympäristöihin. Suosin pieniä, selkeitä koodipohjia ilman turhia liikkuvia osia.',
					'Päivittäisen full-stack- ja integraatiotyön ohella rakennan omia tuotteita kuten Sanakennoa — käyttöliittymästä taustajärjestelmiin ja ylläpitotyökaluihin.'
				]
			},
			highlights: [
				{
					id: 'fullstack',
					icon: 'layout',
					title: { en: 'Full-stack Web', fi: 'Full-stack Web' },
					description: {
						en: 'Fast server-rendered pages, accessible UI, and focused custom tooling.',
						fi: 'Nopeat palvelinrenderöidyt sivut, saavutettavat käyttöliittymät ja omat työkalut.'
					}
				},
				{
					id: 'integrations',
					icon: 'link',
					title: { en: 'Integrations & APIs', fi: 'Integraatiot & rajapinnat' },
					description: {
						en: 'Reliable bridges between services, structured pipelines, and automation.',
						fi: 'Luotettavat yhteydet järjestelmien välille, dataputket ja automaatio.'
					}
				}
			],
			sections: {
				projects: true,
				stack: true,
				contact: true
			},
			updatedAt: INITIAL_TIMESTAMP
		},
		projects: [
			{
				id: 'sanakenno',
				title: 'Sanakenno',
				url: 'https://sanakenno.fi',
				urlLabel: 'sanakenno.fi',
				summary: {
					en: 'Independent daily Finnish word puzzle built for mobile and desktop—with synced stats, archives, and custom LLM-assisted curation tooling behind the scenes.',
					fi: 'Itsenäinen päivittäinen suomenkielinen sanapeli mobiiliin ja työpöydälle — pilvisynkronoiduilla tilastoilla, arkistolla ja omilla ylläpitotyökaluilla.'
				},
				images: [],
				stack: [
					{ icon: 'logos:typescript-icon', name: 'TypeScript' },
					{ icon: 'logos:react', name: 'React' },
					{ icon: 'logos:firebase-icon', name: 'Firebase' },
					{ icon: 'logos:google-cloud', name: 'Google Cloud' }
				],
				sortOrder: 0,
				published: true,
				updatedAt: INITIAL_TIMESTAMP
			}
		],
		gallery: [],
		stack: [
			{
				id: 'interface',
				icon: 'monitor',
				category: { en: 'Interface', fi: 'Käyttöliittymä' },
				entries: [
					{
						name: 'SvelteKit & React',
						tag: 'TypeScript',
						note: {
							en: 'Server-rendered HTML for fast public pages; reactive interfaces strictly where interaction earns its keep.',
							fi: 'Palvelinrenderöity HTML nopeille julkisille sivuille; reaktiiviset käyttöliittymät sinne missä niistä on todellista hyötyä.'
						}
					},
					{
						name: 'Modern Native CSS',
						tag: 'Web Platform',
						note: {
							en: 'Cascade layers, semantic tokens, light-dark(), View Transitions, and native dialogs before reaching for framework bloat.',
							fi: 'Cascade-tasot, semanttiset tokenit, light-dark(), View Transitions ja natiivit dialogit ilman turhaa painolastia.'
						}
					}
				],
				sortOrder: 0,
				updatedAt: INITIAL_TIMESTAMP
			},
			{
				id: 'backend',
				icon: 'server',
				category: { en: 'Backend & APIs', fi: 'Tausta & API:t' },
				entries: [
					{
						name: 'Node.js, Hono & Python',
						tag: 'APIs · Integrations',
						note: {
							en: 'Clean HTTP contracts, schema validation at boundaries, webhooks, and dependable integration middleware.',
							fi: 'Selkeät HTTP-rajapinnat, skeemavalidointi rajapinnoissa, webhookit ja luotettavat integraatiot.'
						}
					}
				],
				sortOrder: 1,
				updatedAt: INITIAL_TIMESTAMP
			},
			{
				id: 'data-cloud',
				icon: 'database',
				category: { en: 'Data & Cloud', fi: 'Data & pilvi' },
				entries: [
					{
						name: 'GCP Cloud Run, Firestore & GCS',
						tag: 'Infrastructure',
						note: {
							en: 'Stateless containers, keyless IAM authentication, and zero-ops serverless storage matched to real workload scale.',
							fi: 'Tilattomat kontit, avaimeton IAM-tunnistautuminen ja ylläpitovapaa pilvitallennus oikeassa mittakaavassa.'
						}
					},
					{
						name: 'SQLite & Turso (libSQL)',
						tag: 'Relational',
						note: {
							en: 'Pragmatic embedded and edge SQL when relational constraints and fast reads matter.',
							fi: 'Käytännönläheinen SQL silloin kun relaatiot ja nopeat haut ratkaisevat.'
						}
					}
				],
				sortOrder: 2,
				updatedAt: INITIAL_TIMESTAMP
			},
			{
				id: 'delivery',
				icon: 'shield',
				category: { en: 'Delivery', fi: 'Julkaisu' },
				entries: [
					{
						name: 'GitHub Actions, Playwright & Biome',
						tag: 'CI / CD',
						note: {
							en: 'Strict static checks, automated browser and SEO verification, and keyless deploys directly to production on main.',
							fi: 'Tiukat staattiset tarkistukset, automaattinen selain- ja SEO-testaus sekä suora julkaisu tuotantoon main-haarasta.'
						}
					}
				],
				sortOrder: 3,
				updatedAt: INITIAL_TIMESTAMP
			}
		]
	};
}
