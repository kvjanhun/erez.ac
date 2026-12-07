import AxeBuilder from '@axe-core/playwright';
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

test('unauthenticated /admin and /admin/messages redirect to login, block indexing, and hide admin email', async ({
	page
}) => {
	const resp = await page.goto('/admin');
	expect(page.url()).toContain('/admin/login');
	expect(resp?.headers()['x-robots-tag']).toContain('noindex');
	await expect(page.locator('body')).not.toContainText('hello@erez.ac');

	await page.goto('/admin/messages');
	expect(page.url()).toContain('/admin/login');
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

test('contact submissions save to /admin/messages safely, stay private, and enforce CSRF, ALTCHA, and 2-per-3m rate limit', async ({
	page,
	request
}) => {
	const xssPayload = 'Testing <script>window.__xssFired=true</script> safe rendering';

	// Cross-site / missing-Origin POST must be blocked by CSRF protection (403)
	const csrfMissingOrigin = await request.post('/contact', {
		headers: { accept: 'text/html' },
		form: { contact: 'bot@example.com', message: 'Automated CSRF attempt' }
	});
	expect(csrfMissingOrigin.status()).toBe(403);

	const csrfCrossSite = await request.post('/contact', {
		headers: {
			accept: 'text/html',
			origin: 'http://127.0.0.1:4173',
			'sec-fetch-site': 'cross-site'
		},
		form: { contact: 'bot@example.com', message: 'Automated cross-site attempt' }
	});
	expect(csrfCrossSite.status()).toBe(403);

	const crossSiteChallenge = await request.get('/api/altcha', {
		headers: { 'sec-fetch-site': 'cross-site' }
	});
	expect(crossSiteChallenge.status()).toBe(403);

	// Same-origin POST without a valid ALTCHA solution must be rejected (400) without burning a rate-limit slot
	const unverifiedResp = await request.post('/contact', {
		headers: {
			accept: 'text/html',
			origin: 'http://127.0.0.1:4173',
			'sec-fetch-site': 'same-origin'
		},
		form: { contact: 'bot@example.com', message: 'Automated bot spam attempt' }
	});
	expect(unverifiedResp.status()).toBe(400);

	// 2nd valid submission within 3m (1st ran in public.spec.ts): verifies email sniffing + XSS safety
	await page.goto('/contact');
	await page.getByLabel(/Your name/i).fill('Ada Lovelace');
	await page.getByLabel(/How to reach you/i).fill('ada@example.com');
	await page.getByLabel(/^Message/i).fill(xssPayload);
	await page.getByRole('button', { name: /Send Message/i }).click();
	await expect(page.getByRole('status')).toContainText(/Message sent/i);

	// Private contact messages must NEVER leak in public SvelteKit data payloads
	const contactData = await (await request.get('/contact/__data.json')).text();
	expect(contactData).not.toContain('ada@example.com');
	expect(contactData).not.toContain('window.__xssFired');

	// 3rd browser submission within 3m must hit the 2-messages-per-3-min rate limit
	await page.getByLabel(/How to reach you/i).fill('@third_attempt');
	await page.getByLabel(/^Message/i).fill('Third message within three minutes');
	await page.getByRole('button', { name: /Send Message/i }).click();
	await expect(page.getByRole('alert')).toContainText(/2 per 3 minutes/i);

	// Verify /admin/messages inbox displays messages safely without executing script tags
	await page.goto('/admin/login');
	await page.getByRole('button', { name: /Local Dev Sign-In/i }).click();
	await expect(page).toHaveURL(/\/admin$/);

	await page.getByRole('link', { name: /Messages/i }).click();
	await expect(page).toHaveURL(/\/admin\/messages$/);

	const xssFired = await page.evaluate(() =>
		Boolean((window as { __xssFired?: boolean }).__xssFired)
	);
	expect(xssFired).toBe(false);

	// Populated /admin/messages cards must also pass WCAG A/AA in light and dark themes
	for (const colorScheme of ['light', 'dark'] as const) {
		await page.emulateMedia({ colorScheme });
		const axe = await new AxeBuilder({ page })
			.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
			.analyze();
		expect(axe.violations, `Axe violations on populated /admin/messages (${colorScheme})`).toEqual(
			[]
		);
	}

	const adaCard = page.locator('article.msg-card', { hasText: 'Ada Lovelace' });
	await expect(adaCard).toBeVisible();
	await expect(adaCard).toContainText(xssPayload);
	await expect(adaCard.getByRole('link', { name: /Reply via Email/i })).toHaveAttribute(
		'href',
		/^mailto:ada%40example\.com/
	);

	// Mark read toggles cleanly
	await adaCard.getByRole('button', { name: /Mark read/i }).click();
	await expect(page.getByRole('status')).toContainText(/Marked message as read/i);
	await expect(adaCard.getByRole('button', { name: /Mark unread/i })).toBeVisible();

	// Delete works via ConfirmDialog
	await adaCard.getByRole('button', { name: /Delete/i }).click();
	await page
		.locator('dialog[open]')
		.getByRole('button', { name: /Delete/i })
		.click();
	await expect(page.getByRole('status')).toContainText(/Message deleted/i);
	await expect(page.locator('article.msg-card', { hasText: 'Ada Lovelace' })).toHaveCount(0);
});
