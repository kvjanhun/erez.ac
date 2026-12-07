import { env as privateEnv } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';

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
	resendApiKey: string | undefined;
	contactFromEmail: string;
	contactToEmail: string;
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

	const sessionSecret =
		privateEnv.SESSION_SECRET ??
		(isProd ? '' : 'dev-only-insecure-session-secret-change-in-prod-32');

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
		resendApiKey: privateEnv.RESEND_API_KEY || undefined,
		contactFromEmail: privateEnv.CONTACT_FROM_EMAIL || 'noreply@erez.ac',
		contactToEmail: privateEnv.CONTACT_TO_EMAIL || 'hello@erez.ac',
		indexNowKey: privateEnv.INDEXNOW_KEY || undefined
	};
}
