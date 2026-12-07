import type { Locale, LocalizedText } from '$lib/schemas/content';

export function pickLocale(text: LocalizedText, locale: Locale): string {
	return text[locale];
}

export function localePath(path: string, locale: Locale): string {
	const normalized = path.startsWith('/') ? path : `/${path}`;
	if (locale === 'fi') {
		return normalized === '/' ? '/fi' : `/fi${normalized}`;
	}
	return normalized;
}

export function switchLocalePath(pathname: string, targetLocale: Locale): string {
	const stripped = pathname === '/fi' ? '/' : pathname.replace(/^\/fi(?=\/)/, '') || '/';
	return localePath(stripped, targetLocale);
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
			overview: { title: 'Overview', hint: 'Intro & approach' },
			projects: { title: 'Projects & Images', hint: 'Selected work & gallery' },
			stack: { title: 'Tech Stack', hint: 'Tools & architecture notes' },
			contact: { title: 'Message', hint: 'Send a direct message' }
		},
		overview: {
			ctaProjects: 'Explore Projects & Images',
			ctaContact: 'Send a Message'
		},
		projects: {
			heading: 'Selected work & image showcase',
			expand: 'Expand',
			galleryHeading: 'Visual Gallery',
			galleryHint: 'Click any image to inspect',
			empty: 'No published projects yet.'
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
			privacySummary: 'Messages are private—readable only by me to reply to you, and never shared.',
			privacyLink: 'Privacy notice'
		},
		seo: {
			projectsPrefix: 'Projects & Visuals',
			stackPrefix: 'Tech Stack',
			contactPrefix: 'Message',
			privacyPrefix: 'Privacy Notice',
			licensesPrefix: 'Open-Source Licenses',
			projectsDescription: 'Selected web applications, integrations, and visual project showcase.',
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
			overview: { title: 'Yleiskatsaus', hint: 'Esittely & työtapa' },
			projects: { title: 'Projektit & kuvat', hint: 'Valikoidut työt & galleria' },
			stack: { title: 'Teknologiat', hint: 'Työkalut & perustelut' },
			contact: { title: 'Viesti', hint: 'Lähetä suora viesti' }
		},
		overview: {
			ctaProjects: 'Katso projektit & kuvat',
			ctaContact: 'Lähetä viesti'
		},
		projects: {
			heading: 'Valikoidut työt & kuvanäkymä',
			expand: 'Suurenna',
			galleryHeading: 'Kuvagalleria',
			galleryHint: 'Klikkaa kuvaa avataksesi suurennoksen',
			empty: 'Ei julkaistuja projekteja vielä.'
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
			privacySummary:
				'Viestit ovat yksityisiä — vain minä luen ne vastatakseni sinulle, eikä tietoja jaeta muille.',
			privacyLink: 'Tietosuojaseloste'
		},
		seo: {
			projectsPrefix: 'Projektit & kuvat',
			stackPrefix: 'Teknologiat',
			contactPrefix: 'Viesti',
			privacyPrefix: 'Tietosuojaseloste',
			licensesPrefix: 'Avoimen lähdekoodin lisenssit',
			projectsDescription: 'Valikoidut verkkosovellukset, integraatiot ja projektien kuvanäkymä.',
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
