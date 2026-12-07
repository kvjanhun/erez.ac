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
		switchLangLabel: 'FI — Switch to Finnish',
		switchLangText: 'FI',
		lightLabel: 'Light',
		darkLabel: 'Dark',
		switchToLight: 'Switch to Light mode',
		switchToDark: 'Switch to Dark mode',
		copiedEmail: 'Copied email address',
		copyEmailFailed: 'Could not copy email address',
		tabs: {
			overview: { title: 'Overview', hint: 'Intro & approach' },
			projects: { title: 'Projects & Images', hint: 'Selected work & gallery' },
			stack: { title: 'Tech Stack', hint: 'Tools & architecture notes' },
			contact: { title: 'Message', hint: 'Send a direct message' }
		},
		overview: {
			kicker: '01 / Overview',
			ctaProjects: 'Explore Projects & Images',
			ctaContact: 'Send a Message'
		},
		projects: {
			kicker: '02 / Projects & Visuals',
			heading: 'Selected work & image showcase',
			expand: 'Expand',
			galleryHeading: 'Visual Gallery',
			galleryHint: 'Click any image to inspect',
			empty: 'No published projects yet.'
		},
		stack: {
			kicker: '03 / Tech Stack',
			heading: 'Tools I reach for—and why'
		},
		contact: {
			kicker: '04 / Direct Message',
			heading: 'Reach me directly',
			nameLabel: 'Your name (optional)',
			contactLabel: 'How to reach you',
			contactHint: 'Email, @handle, or any preferred channel.',
			messageLabel: 'Message',
			messageHint: 'Up to 500 characters. Saved directly without third-party trackers.',
			submit: 'Send Message',
			verifying: 'Verifying…',
			sending: 'Sending…',
			success: 'Message sent—thank you for reaching out.',
			routeNotePrefix: 'Or email directly:',
			verifyFailed: 'Verification failed—please try submitting again.',
			rateLimited:
				'Too many messages sent recently (limit: 2 per 3 minutes). Please try again shortly.',
			saveFailed: 'Could not save your message right now. Please try emailing directly.'
		},
		seo: {
			projectsPrefix: 'Projects & Visuals',
			stackPrefix: 'Tech Stack',
			contactPrefix: 'Message',
			description:
				'Portfolio of Konsta Janhunen — full-stack and integration developer building lean web software, APIs, and independent products.'
		}
	},
	fi: {
		skipToContent: 'Siirry pääsisältöön',
		navLabel: 'Osiot',
		close: 'Sulje',
		switchLangLabel: 'EN — Vaihda englanniksi',
		switchLangText: 'EN',
		lightLabel: 'Vaalea',
		darkLabel: 'Tumma',
		switchToLight: 'Vaihda tilaan Vaalea',
		switchToDark: 'Vaihda tilaan Tumma',
		copiedEmail: 'Sähköpostiosoite kopioitu',
		copyEmailFailed: 'Sähköpostiosoitteen kopiointi epäonnistui',
		tabs: {
			overview: { title: 'Yleiskatsaus', hint: 'Esittely & työtapa' },
			projects: { title: 'Projektit & kuvat', hint: 'Valikoidut työt & galleria' },
			stack: { title: 'Teknologiat', hint: 'Työkalut & perustelut' },
			contact: { title: 'Viesti', hint: 'Lähetä suora viesti' }
		},
		overview: {
			kicker: '01 / Yleiskatsaus',
			ctaProjects: 'Katso projektit & kuvat',
			ctaContact: 'Lähetä viesti'
		},
		projects: {
			kicker: '02 / Projektit & kuvat',
			heading: 'Valikoidut työt & kuvanäkymä',
			expand: 'Suurenna',
			galleryHeading: 'Kuvagalleria',
			galleryHint: 'Klikkaa kuvaa avataksesi suurennoksen',
			empty: 'Ei julkaistuja projekteja vielä.'
		},
		stack: {
			kicker: '03 / Teknologiat',
			heading: 'Työkalut joihin luotan — ja miksi'
		},
		contact: {
			kicker: '04 / Suora viesti',
			heading: 'Ota yhteyttä suoraan',
			nameLabel: 'Nimesi (valinnainen)',
			contactLabel: 'Yhteystietosi',
			contactHint: 'Sähköposti, @nimimerkki tai muu haluamasi yhteystapa.',
			messageLabel: 'Viesti',
			messageHint:
				'Enintään 500 merkkiä. Tallennetaan suoraan ilman kolmannen osapuolen seurantaa.',
			submit: 'Lähetä viesti',
			verifying: 'Varmistetaan…',
			sending: 'Lähetetään…',
			success: 'Viesti lähetetty — kiitos yhteydenotosta.',
			routeNotePrefix: 'Tai lähetä sähköpostia:',
			verifyFailed: 'Varmistus epäonnistui — yritä lähettää uudelleen.',
			rateLimited:
				'Liian monta viestiä lyhyessä ajassa (raja: 2 viestiä / 3 min). Yritä hetken kuluttua uudelleen.',
			saveFailed: 'Viestin tallennus epäonnistui juuri nyt. Voit lähettää sähköpostia suoraan.'
		},
		seo: {
			projectsPrefix: 'Projektit & kuvat',
			stackPrefix: 'Teknologiat',
			contactPrefix: 'Viesti',
			description:
				'Konsta Janhusen portfolio — full-stack- ja integraatiokehittäjä. Selkeitä verkkopalveluita, rajapintoja ja itsenäisiä tuotteita.'
		}
	}
} as const;
