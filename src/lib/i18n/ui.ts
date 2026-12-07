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
			contact: { title: 'Message', hint: 'Send email directly' }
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
			nameLabel: 'Your name',
			emailLabel: 'Your email',
			messageLabel: 'Message',
			messageHint: 'Delivered directly via server action—no third-party form trackers.',
			submit: 'Send Email',
			sending: 'Sending…',
			success: 'Message sent—thank you for reaching out.',
			routeNotePrefix: 'Direct email relay to'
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
			contact: { title: 'Viesti', hint: 'Lähetä sähköposti suoraan' }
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
			nameLabel: 'Nimesi',
			emailLabel: 'Sähköpostisi',
			messageLabel: 'Viesti',
			messageHint:
				'Lähetetään suoraan palvelimen kautta ilman kolmannen osapuolen lomakeseurantaa.',
			submit: 'Lähetä sähköposti',
			sending: 'Lähetetään…',
			success: 'Viesti lähetetty — kiitos yhteydenotosta.',
			routeNotePrefix: 'Suora sähköpostivälitys osoitteeseen'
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
