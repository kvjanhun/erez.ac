import { getConfig } from '$lib/server/env';

/**
 * Notifies IndexNow-participating search engines (Bing, Copilot, Yandex, etc.)
 * whenever content changes in /admin. Google crawls updated <lastmod> values via /sitemap.xml.
 */
export async function notifySearchEngines(paths: string[]): Promise<void> {
	const cfg = getConfig();
	if (!cfg.indexNowKey || !cfg.isProd || cfg.noindexSite || !cfg.hasConfiguredSiteUrl) return;

	const host = new URL(cfg.siteUrl).host;
	const urlList = paths.flatMap((p) => {
		const normalized = p.startsWith('/') ? p : `/${p}`;
		const enUrl = `${cfg.siteUrl}${normalized}`;
		const fiUrl = `${cfg.siteUrl}${normalized === '/' ? '/fi' : `/fi${normalized}`}`;
		return [enUrl, fiUrl];
	});

	try {
		const resp = await fetch('https://api.indexnow.org/indexnow', {
			method: 'POST',
			headers: { 'content-type': 'application/json; charset=utf-8' },
			signal: AbortSignal.timeout(2500),
			body: JSON.stringify({
				host,
				key: cfg.indexNowKey,
				keyLocation: `${cfg.siteUrl}/${cfg.indexNowKey}.txt`,
				urlList
			})
		});
		if (!resp.ok) {
			console.warn('[seo:indexnow] non-2xx response:', resp.status);
		}
	} catch (err) {
		console.warn('[seo:indexnow] ping failed:', err);
	}
}
