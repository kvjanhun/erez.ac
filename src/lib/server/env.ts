import { env as privateEnv } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';

export const MIN_SESSION_SECRET_LENGTH = 32;

let warnedShortProdSecret = false;

export interface AppConfig {
	siteUrl: string;
	hasConfiguredSiteUrl: boolean;
	noindexSite: boolean;
	isProd: boolean;
	storageDriver: 'local' | 'firestore';
	localDataPath: string | undefined;
	mediaDriver: 'local' | 'gcs';
	gcpProjectId: string | undefined;
	gcsMediaBucket: string | undefined;
	gcsMediaPublicBaseUrl: string | undefined;
	adminEmail: string;
	googleClientId: string | undefined;
	googleClientSecret: string | undefined;
	sessionSecret: string;
	devAuthBypass: boolean;
	telegramBotToken: string | undefined;
	telegramChatId: string | undefined;
	indexNowKey: string | undefined;
}

export function resolveSiteUrl(requestOrigin?: string): string {
	const configured = publicEnv.PUBLIC_SITE_URL?.trim();
	if (configured) return configured.replace(/\/+$/, '');
	if (requestOrigin?.trim()) return requestOrigin.trim().replace(/\/+$/, '');
	return 'https://erez.ac';
}

export function getConfig(): AppConfig {
	const isProd = process.env.NODE_ENV === 'production';
	const storageDriver = privateEnv.STORAGE_DRIVER === 'firestore' ? 'firestore' : 'local';
	const mediaDriver = privateEnv.MEDIA_DRIVER === 'gcs' ? 'gcs' : 'local';
	const hasConfiguredSiteUrl = Boolean(publicEnv.PUBLIC_SITE_URL?.trim());

	const configuredSecret = privateEnv.SESSION_SECRET?.trim();
	const sessionSecret =
		configuredSecret || (isProd ? '' : 'dev-only-insecure-session-secret-change-in-prod-32');

	if (isProd && sessionSecret.length < MIN_SESSION_SECRET_LENGTH && !warnedShortProdSecret) {
		warnedShortProdSecret = true;
		console.error(
			`[env] SESSION_SECRET must be at least ${MIN_SESSION_SECRET_LENGTH} characters in production.`
		);
	}

	return {
		siteUrl: resolveSiteUrl(),
		hasConfiguredSiteUrl,
		noindexSite: privateEnv.NOINDEX_SITE === 'true',
		isProd,
		storageDriver,
		localDataPath: privateEnv.LOCAL_DATA_PATH || undefined,
		mediaDriver,
		gcpProjectId: privateEnv.GCP_PROJECT_ID || undefined,
		gcsMediaBucket: privateEnv.GCS_MEDIA_BUCKET || undefined,
		gcsMediaPublicBaseUrl: privateEnv.GCS_MEDIA_PUBLIC_BASE_URL?.replace(/\/+$/, '') || undefined,
		adminEmail: (privateEnv.ADMIN_EMAIL || 'hello@erez.ac').trim().toLowerCase(),
		googleClientId: privateEnv.GOOGLE_OAUTH_CLIENT_ID || undefined,
		googleClientSecret: privateEnv.GOOGLE_OAUTH_CLIENT_SECRET || undefined,
		sessionSecret,
		// Strictly disabled in production regardless of env var
		devAuthBypass: !isProd && privateEnv.DEV_AUTH_BYPASS === 'true',
		telegramBotToken: privateEnv.TELEGRAM_BOT_TOKEN?.trim() || undefined,
		telegramChatId: privateEnv.TELEGRAM_CHAT_ID?.trim() || undefined,
		indexNowKey: privateEnv.INDEXNOW_KEY || undefined
	};
}
