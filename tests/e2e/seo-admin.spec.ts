import { expect, test } from '@playwright/test';

test('SEO endpoints (/sitemap.xml, /robots.txt, /health, JSON-LD) are valid', async ({
	request,
	page
}) => {
	const health = await request.get('/health');
	expect(health.ok()).toBe(true);
	expect(await health.json()).toEqual({ ok: true });

	const robots = await request.get('/robots.txt');
	expect(robots.ok()).toBe(true);
	const robotsText = await robots.text();
	expect(robotsText).toContain('Disallow: /admin');
	expect(robotsText).toContain('Sitemap:');

	const sitemap = await request.get('/sitemap.xml');
	expect(sitemap.ok()).toBe(true);
	const xml = await sitemap.text();
	expect(xml).toContain('<urlset');
	expect(xml).toContain('<lastmod>');
	expect(xml).toContain('/fi/projects');

	await page.goto('/');
	const ldJson = await page.locator('script[type="application/ld+json"]').textContent();
	expect(ldJson).toContain('"@type":"Person"');
	expect(ldJson).toContain('Konsta Janhunen');
});

test('unauthenticated /admin redirects to login, blocks indexing, and hides admin email', async ({
	page
}) => {
	const resp = await page.goto('/admin');
	expect(page.url()).toContain('/admin/login');
	expect(resp?.headers()['x-robots-tag']).toContain('noindex');
	await expect(page.locator('body')).not.toContainText('hello@erez.ac');
});

test('admin dev login can edit profile, preserve urlLabel, and keep drafts out of public payloads', async ({
	page,
	request
}) => {
	const beforeXml = await (await request.get('/sitemap.xml')).text();

	await page.goto('/admin/login');
	await page.getByRole('button', { name: /Local Dev Sign-In/i }).click();
	await expect(page).toHaveURL(/\/admin$/);

	// Update localized Finnish email & publish to verify live SSR + sitemap lastmod bump
	await page.getByLabel('Public Email (FI)').fill('moi@erez.ac');
	await page.getByRole('button', { name: /Publish Profile Changes/i }).click();
	await expect(page.getByRole('status')).toContainText(/sitemap\.xml lastmod updated/i);

	const afterXml = await (await request.get('/sitemap.xml')).text();
	expect(afterXml).not.toBe(beforeXml);

	// Verify localized emails differ cleanly across EN and FI routes
	await page.goto('/fi/contact');
	await expect(page.getByText('moi@erez.ac').first()).toBeVisible();
	await page.goto('/contact');
	await expect(page.getByText('hello@erez.ac').first()).toBeVisible();

	// Verify saving an existing project preserves urlLabel and draft projects do not leak publicly
	await page.goto('/admin/projects');
	await page.locator('article.card').first().getByRole('button', { name: 'Save Project' }).click();
	await expect(page.getByRole('status')).toContainText(/saved/i);

	await page.getByLabel('Slug ID (lowercase)').fill('private-draft');
	await page.locator('#new-title').fill('Unpublished Secret Project');
	await page.locator('#new-en').fill('Top secret EN description');
	await page.locator('#new-fi').fill('Salainen FI kuvaus');
	await page.getByLabel('Published immediately').uncheck();
	await page.getByRole('button', { name: 'Create Project' }).click();
	await expect(page.getByRole('status')).toContainText(/Unpublished Secret Project/i);

	// Public HTML and SvelteKit data payload must not contain the unpublished draft
	const publicDataResp = await request.get('/projects/__data.json');
	expect(publicDataResp.ok()).toBe(true);
	const publicDataText = await publicDataResp.text();
	expect(publicDataText).not.toContain('Unpublished Secret Project');
	expect(publicDataText).not.toContain('private-draft');

	await page.goto('/projects');
	await expect(page.getByRole('link', { name: 'sanakenno.fi' })).toBeVisible();
	await expect(page.locator('body')).not.toContainText('Unpublished Secret Project');
});
