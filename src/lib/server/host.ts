import type { AppConfig } from '$lib/server/env';

export interface HostPolicy {
	redirectLocation: string | null;
	redirectStatus: 301 | 308;
	isNonCanonicalHost: boolean;
}

/**
 * Extracts and normalizes the incoming request hostname from `Host` (falling back
 * to `X-Forwarded-Host` only if `Host` is absent). Reading `Host` first prevents
 * client-spoofed `X-Forwarded-Host` headers on Cloud Run, where Google Frontend
 * validates and forwards the mapped domain in `Host`.
 */
export function extractRequestHostname(headers: Headers): string | null {
	const raw = headers.get('host') || headers.get('x-forwarded-host');
	if (!raw) return null;

	const first = raw.split(',')[0]?.trim().toLowerCase();
	if (!first) return null;

	let hostPart = first;
	if (hostPart.startsWith('[')) {
		const closingIdx = hostPart.indexOf(']');
		if (closingIdx !== -1) hostPart = hostPart.slice(0, closingIdx + 1);
	} else {
		const colonIdx = hostPart.indexOf(':');
		if (colonIdx !== -1) hostPart = hostPart.slice(0, colonIdx);
	}

	const normalized = hostPart.replace(/\.+$/, '');
	return normalized || null;
}

export function getCanonicalHostname(siteUrl: string): string | null {
	try {
		return new URL(siteUrl).hostname.toLowerCase().replace(/\.+$/, '') || null;
	} catch {
		return null;
	}
}

/**
 * Evaluates canonical-host rules for production requests when `PUBLIC_SITE_URL` is configured:
 * - Redirects `www.<canonical>` (except `/health`) to the canonical origin (`301` for GET/HEAD,
 *   `308` otherwise) so `ORIGIN` CSRF checks, OAuth PKCE cookies, and SEO stay on one origin.
 * - Flags any non-canonical host (e.g. default `*.run.app` Cloud Run URL) so responses carry
 *   `X-Robots-Tag: noindex, nofollow` and `/robots.txt` blocks crawling without breaking `/health`.
 */
export function evaluateHostPolicy(
	request: Pick<Request, 'headers' | 'method'>,
	url: URL,
	cfg: Pick<AppConfig, 'isProd' | 'hasConfiguredSiteUrl' | 'siteUrl'>
): HostPolicy {
	if (!cfg.isProd || !cfg.hasConfiguredSiteUrl) {
		return { redirectLocation: null, redirectStatus: 301, isNonCanonicalHost: false };
	}

	const canonicalHost = getCanonicalHostname(cfg.siteUrl);
	const requestHost = extractRequestHostname(request.headers);
	if (!canonicalHost || !requestHost || requestHost === canonicalHost) {
		return { redirectLocation: null, redirectStatus: 301, isNonCanonicalHost: false };
	}

	const isWwwAlias = !canonicalHost.startsWith('www.') && requestHost === `www.${canonicalHost}`;
	if (isWwwAlias && url.pathname !== '/health') {
		const redirectStatus: 301 | 308 =
			request.method === 'GET' || request.method === 'HEAD' ? 301 : 308;
		const targetBase = cfg.siteUrl.replace(/\/+$/, '');
		const normalizedPath = url.pathname.replace(/^\/+/, '/');
		return {
			redirectLocation: `${targetBase}${normalizedPath}${url.search}`,
			redirectStatus,
			isNonCanonicalHost: true
		};
	}

	return {
		redirectLocation: null,
		redirectStatus: 301,
		isNonCanonicalHost: true
	};
}

/**
 * Safely resolves the caller's IP address for rate limiting without letting an
 * `XFF_DEPTH` / missing-header mismatch (e.g. direct `*.run.app` hit when
 * `XFF_DEPTH=2` is set for an upstream CDN) crash public endpoints with 500.
 */
export function resolveClientIp(getClientAddress: () => string, headers: Headers): string {
	try {
		const ip = getClientAddress().trim();
		if (ip) return ip;
	} catch {
		// Fall back to rightmost X-Forwarded-For entry appended by Google Frontend
	}

	const xff = headers.get('x-forwarded-for');
	if (xff) {
		const parts = xff
			.split(',')
			.map((part) => part.trim())
			.filter(Boolean);
		const rightmost = parts.at(-1);
		if (rightmost) return rightmost;
	}

	return 'unknown';
}
