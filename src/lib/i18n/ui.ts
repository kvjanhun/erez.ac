import type { Locale, LocalizedText } from '$lib/schemas/content';

export function pickLocale(text: LocalizedText, locale: Locale): string {
	return text[locale];
}

export function stripLocalePrefix(pathname: string): string {
	const trimmed = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
	if (trimmed === '/fi') return '/';
	return trimmed.replace(/^\/fi(?=\/)/, '') || '/';
}

export function localePath(path: string, locale: Locale): string {
	const normalized = path.startsWith('/') ? path : `/${path}`;
	if (locale === 'fi') {
		return normalized === '/' ? '/fi' : `/fi${normalized}`;
	}
	return normalized;
}

export function switchLocalePath(pathname: string, targetLocale: Locale): string {
	return localePath(stripLocalePrefix(pathname), targetLocale);
}

export const UI_COPY = {
	en: {
		skipToContent: 'Skip to main content',
		navLabel: 'Sections',
		close: 'Close',
		switchLangLabel: 'EN FI — Switch to Finnish',
		darkModeLabel: 'Dark mode',
		copiedEmail: 'Copied email address',
		copyEmailFailed: 'Could not copy email address',
		footer: {
			privacy: 'Privacy',
			licenses: 'Licenses'
		},
		tabs: {
			overview: { title: 'Overview', hint: 'About my approach' },
			projects: { title: 'Projects', hint: 'Selected work of mine' },
			stack: { title: 'Tech Stack', hint: 'Tools & architecture notes' },
			contact: { title: 'Message me', hint: 'Send a private message' }
		},
		overview: {
			ctaProjects: 'Explore Projects',
			ctaContact: 'Send a Message'
		},
		projects: {
			expand: 'Expand',
			moreInGallery: 'more in lightbox',
			galleryHeading: 'Visual Gallery',
			galleryHint: 'Click any image to inspect',
			empty: 'No published projects yet.',
			stackLabel: 'Built with'
		},
		lightbox: {
			previous: 'Previous image',
			next: 'Next image',
			zoomIn: 'Zoom to original size',
			zoomOut: 'Fit to frame'
		},
		stack: {
			heading: 'Tools I reach for—and why'
		},
		contact: {
			heading: 'Reach me directly',
			nameLabel: 'Your name (optional)',
			contactLabel: 'How to reach you',
			contactHint: 'Email, @handle, or any preferred channel.',
			messageLabel: 'Message',
			messageHint: 'Up to 500 characters.',
			submit: 'Send Message',
			verifying: 'Verifying…',
			sending: 'Sending…',
			success: 'Message sent—thank you for reaching out.',
			verifyFailed: 'Verification failed—please try submitting again.',
			rateLimited:
				'Too many messages sent recently (limit: 2 per 3 minutes). Please try again shortly.',
			saveFailed: 'Could not save your message right now. Please try emailing directly.',
			sendFailed: 'Could not send your message right now. Please try again or email directly.',
			noscriptHint:
				'JavaScript is required for spam verification on this form. With JavaScript disabled, you can reach me directly by email using the address in the sidebar.',
			privacySummary: 'Messages are private and only readable by me.',
			privacyLink: 'Privacy notice',
			validation: {
				nameMax: 'Name must be 80 characters or fewer',
				contactMin: 'Please provide an email, @handle, or other way to reach you',
				contactMax: 'Contact info must be 120 characters or fewer',
				messageMin: 'Message must be at least 5 characters',
				messageMax: 'Message must be 500 characters or fewer'
			}
		},
		licenses: {
			heading: 'Open-Source Licenses',
			lead: 'This site is built with self-hosted open-source typography, icons, and software libraries. Copyright notices and complete license texts for distributed client assets and direct runtime dependencies are listed below.',
			textsHeading: 'Full license texts',
			textsHint: 'Expand any license below to read the verbatim terms.',
			spdxLabel: 'SPDX reference',
			privacyPrompt: 'Looking for how personal data is handled?',
			privacyLink: 'Read Privacy Notice'
		},
		seo: {
			projectsPrefix: 'Projects',
			stackPrefix: 'Tech Stack',
			contactPrefix: 'Message',
			privacyPrefix: 'Privacy Notice',
			licensesPrefix: 'Open-Source Licenses',
			projectsDescription: 'Selected web applications, integrations, and software projects.',
			projectsFeaturingPrefix: 'Featuring',
			stackDescription:
				'Tools, languages, cloud infrastructure, and architecture notes behind the work.',
			contactDescription:
				'Send a direct message regarding web engineering, integrations, or independent software.',
			privacyDescription:
				'How personal data is handled when browsing this site or sending a direct message.',
			licensesDescription:
				'Open-source typography, icons, and software license attributions used to build and serve this site.'
		},
		error: {
			notFoundTitle: 'Page not found',
			notFoundBody: 'This address does not exist or has been retired.',
			genericTitle: 'Something went wrong',
			genericBody: 'An unexpected error occurred while loading this page.',
			backHome: 'Back to overview',
			otherLocale: 'Suomenkielinen etusivu'
		}
	},
	fi: {
		skipToContent: 'Siirry pääsisältöön',
		navLabel: 'Osiot',
		close: 'Sulje',
		switchLangLabel: 'EN FI — Vaihda englanniksi',
		darkModeLabel: 'Tumma tila',
		copiedEmail: 'Sähköpostiosoite kopioitu',
		copyEmailFailed: 'Sähköpostiosoitteen kopiointi epäonnistui',
		footer: {
			privacy: 'Tietosuoja',
			licenses: 'Lisenssit'
		},
		tabs: {
			overview: { title: 'Yleiskatsaus', hint: 'Lyhyesti työtavoistani' },
			projects: { title: 'Projektit', hint: 'Esittelyssä valikoituja töitäni' },
			stack: { title: 'Teknologiat', hint: 'Työkalut & perustelut' },
			contact: { title: 'Lähetä viesti', hint: 'Ota yhteyttä yksityisesti' }
		},
		overview: {
			ctaProjects: 'Katso projektit',
			ctaContact: 'Lähetä viesti'
		},
		projects: {
			expand: 'Suurenna',
			moreInGallery: 'lisää suurennoksessa',
			galleryHeading: 'Kuvagalleria',
			galleryHint: 'Klikkaa kuvaa avataksesi suurennoksen',
			empty: 'Ei julkaistuja projekteja vielä.',
			stackLabel: 'Toteutettu näillä'
		},
		lightbox: {
			previous: 'Edellinen kuva',
			next: 'Seuraava kuva',
			zoomIn: 'Suurenna alkuperäiseen kokoon',
			zoomOut: 'Sovita kehykseen'
		},
		stack: {
			heading: 'Työkalut joihin luotan — ja miksi'
		},
		contact: {
			heading: 'Ota yhteyttä suoraan',
			nameLabel: 'Nimesi (valinnainen)',
			contactLabel: 'Yhteystietosi',
			contactHint: 'Sähköposti, @nimimerkki tai muu haluamasi yhteystapa.',
			messageLabel: 'Viesti',
			messageHint: 'Enintään 500 merkkiä.',
			submit: 'Lähetä viesti',
			verifying: 'Varmistetaan…',
			sending: 'Lähetetään…',
			success: 'Viesti lähetetty — kiitos yhteydenotosta.',
			verifyFailed: 'Varmistus epäonnistui — yritä lähettää uudelleen.',
			rateLimited:
				'Liian monta viestiä lyhyessä ajassa (raja: 2 viestiä / 3 min). Yritä hetken kuluttua uudelleen.',
			saveFailed: 'Viestin tallennus epäonnistui juuri nyt. Voit lähettää sähköpostia suoraan.',
			sendFailed:
				'Viestin lähetys epäonnistui juuri nyt. Yritä uudelleen tai lähetä sähköpostia suoraan.',
			noscriptHint:
				'Lomakkeen roskapostivarmistus vaatii JavaScriptin. Ilman JavaScriptiä voit lähettää sähköpostia suoraan sivupalkin osoitteeseen.',
			privacySummary: 'Viestit ovat yksityisiä ja vain minä voin lukea ne.',
			privacyLink: 'Tietosuojaseloste',
			validation: {
				nameMax: 'Nimi saa olla enintään 80 merkkiä pitkä',
				contactMin: 'Anna sähköpostiosoite, @nimimerkki tai muu yhteystapa',
				contactMax: 'Yhteystieto saa olla enintään 120 merkkiä pitkä',
				messageMin: 'Viestin on oltava vähintään 5 merkkiä pitkä',
				messageMax: 'Viesti saa olla enintään 500 merkkiä pitkä'
			}
		},
		licenses: {
			heading: 'Avoimen lähdekoodin lisenssit',
			lead: 'Tämä sivusto rakentuu itse isännöidyille avoimen lähdekoodin fonteille, ikoneille ja kirjastoille. Alla on lueteltu selaimeen toimitettujen resurssien ja suorien ajonaikaisten riippuvuuksien tekijänoikeustiedot sekä täydet lisenssitekstit.',
			textsHeading: 'Täydet lisenssitekstit',
			textsHint: 'Avaa alta haluamasi lisenssi lukeaksesi sen alkuperäiset ehdot (englanniksi).',
			spdxLabel: 'SPDX-viite',
			privacyPrompt: 'Etsitkö tietoja henkilötietojen käsittelystä?',
			privacyLink: 'Lue tietosuojaseloste'
		},
		seo: {
			projectsPrefix: 'Projektit',
			stackPrefix: 'Teknologiat',
			contactPrefix: 'Viesti',
			privacyPrefix: 'Tietosuojaseloste',
			licensesPrefix: 'Avoimen lähdekoodin lisenssit',
			projectsDescription: 'Valikoidut verkkosovellukset, integraatiot ja ohjelmistoprojektit.',
			projectsFeaturingPrefix: 'Mukana',
			stackDescription:
				'Työkalut, kielet, pilvi-infrastruktuuri ja arkkitehtuurivalintojen perustelut.',
			contactDescription:
				'Lähetä suora viesti verkkokehityksestä, integraatioista tai omista projekteista.',
			privacyDescription:
				'Miten henkilötietoja käsitellään sivustoa selatessa ja suoraa viestiä lähetettäessä.',
			licensesDescription:
				'Sivustolla käytettyjen fonttien, ikonien ja avoimen lähdekoodin kirjastojen lisenssitiedot.'
		},
		error: {
			notFoundTitle: 'Sivua ei löytynyt',
			notFoundBody: 'Tätä osoitetta ei ole olemassa tai se on poistunut käytöstä.',
			genericTitle: 'Jokin meni pieleen',
			genericBody: 'Sivun latauksessa tapahtui odottamaton virhe.',
			backHome: 'Takaisin yleiskatsaukseen',
			otherLocale: 'English overview'
		}
	}
} as const;
