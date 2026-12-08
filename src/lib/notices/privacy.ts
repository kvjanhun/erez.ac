import type { Locale } from '$lib/schemas/content';

export interface PrivacyCopy {
	heading: string;
	lead: string;
	controllerTitle: string;
	messagesTitle: string;
	messagesDisabledNote: string;
	messagesParagraphs: readonly string[];
	rightsTitle: string;
	rightsContactPrefix: string;
	rightsContactSuffix: string;
	authorityPrefix: string;
	authorityName: string;
	authorityUrl: string;
	authoritySuffix: string;
	licensesLink: string;
}

export const PRIVACY_COPY: Record<Locale, PrivacyCopy> = {
	en: {
		heading: 'Privacy Notice',
		lead: 'This site uses no analytics or tracking cookies. Messages sent through the site are private and readable only by me.',
		controllerTitle: 'Controller',
		messagesTitle: 'Messages',
		messagesDisabledNote:
			'The message form is currently disabled. If you previously sent a message and want to access or delete it, email me below.',
		messagesParagraphs: [
			'When you send a message, the details you enter—your optional name, contact info, and message—are saved in the database so I can read and reply to you. Only your contact info and message are required. Processing is based on legitimate interest (GDPR Art. 6(1)(f)): responding to your inquiry and preventing spam.',
			'Messages are strictly private: only I, as the sole admin, can read or delete them, and they are never published or disclosed to anyone else. Your IP address is not saved with your message—it is only checked briefly to prevent spam. The site and database run on Google Cloud in the EU, which also keeps standard server access logs briefly for security.',
			'Messages are kept only as long as needed to handle your inquiry and are deleted on request or automatically after 12 months at latest.'
		],
		rightsTitle: 'Your rights',
		rightsContactPrefix: 'Under the GDPR, you can email ',
		rightsContactSuffix:
			' at any time to access, correct, or delete your message, or to restrict or object to how it is handled. Requests are answered within one month.',
		authorityPrefix:
			'You also have the right to lodge a complaint with a supervisory authority—in Finland, the ',
		authorityName: 'Office of the Data Protection Ombudsman (tietosuoja.fi)',
		authorityUrl: 'https://tietosuoja.fi/en/home',
		authoritySuffix: '.',
		licensesLink: 'Open-Source Licenses'
	},
	fi: {
		heading: 'Tietosuojaseloste',
		lead: 'Tällä sivustolla ei käytetä kävijäanalytiikkaa eikä seurantaevästeitä. Sivuston kautta lähetetyt viestit ovat yksityisiä ja vain minun luettavissani.',
		controllerTitle: 'Rekisterinpitäjä',
		messagesTitle: 'Viestit',
		messagesDisabledNote:
			'Viestilomake on tällä hetkellä pois käytöstä. Jos olet lähettänyt viestin aiemmin ja haluat tarkastaa tai poistaa sen, ota yhteyttä sähköpostitse.',
		messagesParagraphs: [
			'Kun lähetät viestin, antamasi tiedot — valinnainen nimi, yhteystieto ja viesti — tallennetaan tietokantaan, jotta voin lukea viestisi ja vastata siihen. Vain yhteystieto ja viesti ovat pakollisia. Käsittely perustuu oikeutettuun etuun (GDPR 6 art. 1 f): yhteydenottoosi vastaamiseen ja roskapostin estämiseen.',
			'Viestit ovat täysin yksityisiä: vain minä sivuston ainoana ylläpitäjänä voin lukea tai poistaa niitä, eikä niitä julkaista tai luovuteta kenellekään muulle. IP-osoitettasi ei tallenneta viestisi yhteyteen — sitä tarkistetaan vain hetkellisesti roskapostin estämiseksi. Sivusto ja tietokanta toimivat Google Cloudin EU-palvelimilla, jotka säilyttävät tavanomaisia palvelimen tietoturvalokeja lyhytaikaisesti.',
			'Viestejä säilytetään vain niin kauan kuin asian käsittely vaatii, ja ne poistetaan pyynnöstä tai automaattisesti viimeistään 12 kuukauden kuluttua.'
		],
		rightsTitle: 'Oikeutesi',
		rightsContactPrefix:
			'EU:n tietosuoja-asetuksen (GDPR) nojalla voit milloin tahansa pyytää sähköpostitse osoitteesta ',
		rightsContactSuffix:
			' pääsyä viestiisi, sen korjaamista tai poistamista taikka käsittelyn rajoittamista tai vastustamista. Pyyntöihin vastataan kuukauden kuluessa.',
		authorityPrefix: 'Sinulla on myös oikeus tehdä valitus valvontaviranomaiselle — Suomessa ',
		authorityName: 'Tietosuojavaltuutetun toimistolle (tietosuoja.fi)',
		authorityUrl: 'https://tietosuoja.fi/etusivu',
		authoritySuffix: '.',
		licensesLink: 'Avoimen lähdekoodin lisenssit'
	}
};
