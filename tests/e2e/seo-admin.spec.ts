import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

function makeSolidPng(width: number, height: number, rgb: [number, number, number]): Buffer {
	const crcTable = new Uint32Array(256);
	for (let n = 0; n < 256; n++) {
		let c = n;
		for (let k = 0; k < 8; k++) {
			c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		}
		crcTable[n] = c >>> 0;
	}
	const crc32 = (buf: Buffer) => {
		let c = 0xffffffff;
		for (const byte of buf) {
			c = (crcTable[(c ^ byte) & 0xff] ?? 0) ^ (c >>> 8);
		}
		return (c ^ 0xffffffff) >>> 0;
	};
	const chunk = (type: string, data: Buffer) => {
		const typeBuf = Buffer.from(type, 'ascii');
		const len = Buffer.alloc(4);
		len.writeUInt32BE(data.length, 0);
		const crc = Buffer.alloc(4);
		crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
		return Buffer.concat([len, typeBuf, data, crc]);
	};
	const ihdr = Buffer.alloc(13);
	ihdr.writeUInt32BE(width, 0);
	ihdr.writeUInt32BE(height, 4);
	ihdr[8] = 8;
	ihdr[9] = 2;
	const row = Buffer.alloc(1 + width * 3);
	for (let x = 0; x < width; x++) {
		row[1 + x * 3] = rgb[0];
		row[1 + x * 3 + 1] = rgb[1];
		row[1 + x * 3 + 2] = rgb[2];
	}
	const raw = Buffer.concat(Array.from({ length: height }, () => row));
	return Buffer.concat([
		Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
		chunk('IHDR', ihdr),
		chunk('IDAT', deflateSync(raw)),
		chunk('IEND', Buffer.alloc(0))
	]);
}

test('SEO endpoints, per-route metadata, Open Graph, page-scoped JSON-LD, and semantic headings are valid', async ({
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
	expect(robotsText).toContain('Disallow: /api/');
	expect(robotsText).toContain('Sitemap:');

	const sitemap = await request.get('/sitemap.xml');
	expect(sitemap.ok()).toBe(true);
	const xml = await sitemap.text();
	expect(xml).toContain('<urlset');
	expect(xml).toContain('<lastmod>');
	expect(xml).toContain('/fi/projects');

	// Favicon fallbacks and OG social card resolve cleanly
	for (const asset of [
		'/favicon.ico',
		'/favicon.svg',
		'/favicon-96x96.png',
		'/apple-touch-icon.png',
		'/og-image.png'
	]) {
		const assetResp = await request.get(asset);
		expect(assetResp.ok(), `expected 200 OK on ${asset}`).toBe(true);
	}

	// Verify unique meta descriptions, single title/description tags, OG/Twitter tags, and expected h1 per route
	const descriptions = new Set<string>();
	const routes = [
		{
			path: '/',
			expectedLd: '"@type":"ProfilePage"',
			expectedTitle: 'Konsta Janhunen — Full-stack & integration developer',
			expectedH1: 'Konsta Janhunen'
		},
		{
			path: '/projects',
			expectedLd: '"@type":"CollectionPage"',
			expectedTitle: 'Projects — Konsta Janhunen',
			expectedH1: 'Projects'
		},
		{
			path: '/stack',
			expectedLd: '"@type":"WebPage"',
			expectedTitle: 'Tech Stack — Konsta Janhunen',
			expectedH1: /Tools I reach for/i
		},
		{
			path: '/contact',
			expectedLd: '"@type":"ContactPage"',
			expectedTitle: 'Message — Konsta Janhunen',
			expectedH1: /Reach me directly/i
		},
		{
			path: '/privacy',
			expectedLd: '"@type":"WebPage"',
			expectedTitle: 'Privacy Notice — Konsta Janhunen',
			expectedH1: 'Privacy Notice'
		},
		{
			path: '/licenses',
			expectedLd: '"@type":"WebPage"',
			expectedTitle: 'Open-Source Licenses — Konsta Janhunen',
			expectedH1: 'Open-Source Licenses'
		}
	];

	for (const r of routes) {
		await page.goto(r.path);
		await expect(page.locator('head title')).toHaveCount(1);
		await expect(page).toHaveTitle(r.expectedTitle);
		await expect(page.locator('meta[name="description"]')).toHaveCount(1);
		if (r.expectedH1 === null) {
			await expect(page.locator('h1')).toHaveCount(0);
		} else {
			await expect(page.locator('h1')).toHaveCount(1);
			await expect(page.locator('h1')).toHaveText(r.expectedH1);
		}

		const desc = await page.locator('meta[name="description"]').getAttribute('content');
		expect(desc).toBeTruthy();
		if (desc) descriptions.add(desc);

		await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute(
			'content',
			'Konsta Janhunen'
		);
		await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'en_US');
		await expect(page.locator('meta[property="og:locale:alternate"]')).toHaveAttribute(
			'content',
			'fi_FI'
		);
		await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
			'content',
			/\/og-image\.png$/
		);
		await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
			'content',
			'summary_large_image'
		);

		const ldJson = await page.locator('script[type="application/ld+json"]').textContent();
		expect(ldJson).toContain('"@type":"Person"');
		expect(ldJson).toContain('Konsta Janhunen');
		expect(ldJson).toContain(r.expectedLd);
		if (r.path === '/projects') {
			expect(ldJson).toContain('"@type":"SoftwareApplication"');
		} else {
			expect(ldJson).not.toContain('SoftwareApplication');
		}
	}

	expect(descriptions.size).toBe(routes.length);

	// Verify social rel="me noopener" and language switch hreflang="fi" rel="alternate"
	await page.goto('/');
	await expect(page.getByRole('link', { name: 'GitHub' })).toHaveAttribute('rel', 'me noopener');
	const langLink = page.getByRole('link', { name: /Switch to Finnish/i });
	await expect(langLink).toHaveAttribute('hreflang', 'fi');
	await expect(langLink).toHaveAttribute('rel', 'alternate');

	// Finnish locale updates og:locale and serves self-hosted fonts with zero Google Fonts requests
	await page.goto('/fi');
	await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'fi_FI');
	await expect(page.locator('link[href*="fonts.googleapis.com"]')).toHaveCount(0);
});

test('custom 404 error page is branded, bilingual, noindex, and passes WCAG A/AA without overflow', async ({
	page
}) => {
	const cases = [
		{ path: '/retired-legacy-route', lang: 'en', heading: 'Page not found', homeHref: '/' },
		{ path: '/fi/vanha-sivu', lang: 'fi', heading: 'Sivua ei löytynyt', homeHref: '/fi' }
	];

	for (const tc of cases) {
		const resp = await page.goto(tc.path);
		expect(resp?.status()).toBe(404);
		await expect(page.locator('html')).toHaveAttribute('lang', tc.lang);
		await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
		await expect(page.getByRole('heading', { level: 1, name: tc.heading })).toBeVisible();
		await expect(page.locator('.error-path')).toHaveText(tc.path);

		for (const viewport of [
			{ width: 1280, height: 800 },
			{ width: 390, height: 844 }
		]) {
			await page.setViewportSize(viewport);
			for (const colorScheme of ['light', 'dark'] as const) {
				await page.emulateMedia({ colorScheme });
				const axe = await new AxeBuilder({ page })
					.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
					.analyze();
				expect(
					axe.violations,
					`Axe violations on 404 ${tc.path} (${viewport.width}px ${colorScheme})`
				).toEqual([]);
				const overflow = await page.evaluate(
					() => document.documentElement.scrollWidth - document.documentElement.clientWidth
				);
				expect(overflow).toBeLessThanOrEqual(0);
			}
		}

		// Primary action returns cleanly to the matching locale overview
		await page.setViewportSize({ width: 1280, height: 800 });
		await page.locator('.error-actions a.btn-solid').click();
		await expect(page).toHaveURL(new RegExp(`${tc.homeHref === '/' ? '/$' : '/fi$'}`));
	}
});

test('unauthenticated /admin and /admin/messages redirect to login, block indexing, reject spoofed ?error=, and hide admin metadata', async ({
	page,
	request
}) => {
	const resp = await page.goto('/admin');
	expect(page.url()).toContain('/admin/login');
	expect(resp?.headers()['x-robots-tag']).toContain('noindex');
	await expect(page.locator('body')).not.toContainText('hello@erez.ac');

	// Arbitrary and prototype-key ?error= query parameters must not be reflected or cause 500s
	await page.goto('/admin/login?error=Account+suspended+visit+evil.example');
	await expect(page.locator('body')).not.toContainText('evil.example');
	await expect(page.getByRole('alert')).toHaveCount(0);

	const protoErrResp = await page.goto('/admin/login?error=toString');
	expect(protoErrResp?.status()).toBe(200);
	await expect(page.getByRole('alert')).toHaveCount(0);

	// Known OAuth error codes still render the expected static message
	await page.goto('/admin/login?error=unauthorized');
	await expect(page.getByRole('alert')).toContainText(/not authorized/i);

	// Unauthenticated /admin/login must not leak internal storage/media driver metadata
	const loginData = await (await request.get('/admin/login/__data.json')).text();
	expect(loginData).not.toContain('storageDriver');
	expect(loginData).not.toContain('mediaDriver');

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

	// Attempting to create a project with an existing slug must fail with 409 instead of overwriting
	await page.getByLabel('Slug ID (lowercase)').fill('sanakenno');
	await page.locator('#new-title').fill('Attempted Overwrite');
	await page.locator('#new-en').fill('Should be rejected');
	await page.locator('#new-fi').fill('Pitäisi estää');
	await page.getByRole('button', { name: 'Create Project' }).click();
	await expect(page.getByRole('alert')).toContainText(/already exists/i);

	await page.getByLabel('Slug ID (lowercase)').fill('private-draft');
	await page.locator('#new-title').fill('Unpublished Secret Project');
	await page.locator('#new-en').fill('Top secret EN description');
	await page.locator('#new-fi').fill('Salainen FI kuvaus');
	await page.getByLabel('Published immediately').uncheck();
	await page.getByRole('button', { name: 'Create Project' }).click();
	await expect(page.getByRole('status')).toContainText(/Unpublished Secret Project/i);

	// Creating a project resets the create form without flagging empty required inputs as :user-invalid
	const newProjectInvalid = await page.evaluate(() =>
		['#new-id', '#new-title', '#new-en', '#new-fi'].some((sel) =>
			Boolean(document.querySelector(sel)?.matches(':user-invalid'))
		)
	);
	expect(newProjectInvalid).toBe(false);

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

	// Honeypot submission returns HTTP 200 silently without saving or revealing the trap
	const honeypotResp = await request.post('/contact', {
		headers: {
			accept: 'text/html',
			origin: 'http://127.0.0.1:4173',
			'sec-fetch-site': 'same-origin'
		},
		form: {
			contact: 'bot@example.com',
			message: 'Automated bot payload',
			website: 'https://spam.invalid'
		}
	});
	expect(honeypotResp.status()).toBe(200);
	expect(await honeypotResp.text()).not.toContain('at most 0');

	// Finnish validation error on /fi/contact renders in Finnish (not English)
	const fiInvalidResp = await request.post('/fi/contact', {
		headers: {
			accept: 'text/html',
			origin: 'http://127.0.0.1:4173',
			'sec-fetch-site': 'same-origin'
		},
		form: { contact: 'a', message: 'hi' }
	});
	expect(fiInvalidResp.status()).toBe(400);
	expect(await fiInvalidResp.text()).toContain('vähintään 5 merkkiä');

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

	// English contact form also clears :user-invalid borders after successful submit
	const enPostSubmitInvalid = await page.evaluate(() =>
		['#contact-reply-channel', '#contact-message-body'].some((sel) =>
			Boolean(document.querySelector(sel)?.matches(':user-invalid'))
		)
	);
	expect(enPostSubmitInvalid).toBe(false);

	// Private contact messages must NEVER leak in public SvelteKit data payloads
	const contactData = await (await request.get('/contact/__data.json')).text();
	expect(contactData).not.toContain('ada@example.com');
	expect(contactData).not.toContain('window.__xssFired');

	// 3rd browser submission within 3m must hit the 2-messages-per-3-min rate limit and clear the prior success banner
	await page.getByLabel(/How to reach you/i).fill('@third_attempt');
	await page.getByLabel(/^Message/i).fill('Third message within three minutes');
	await page.getByRole('button', { name: /Send Message/i }).click();
	await expect(page.getByRole('alert')).toContainText(/2 per 3 minutes/i);
	await expect(page.getByRole('status')).toHaveCount(0);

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

	// Populated /admin/messages compact expandable list passes WCAG A/AA without overflow across viewports & themes
	for (const viewport of [
		{ width: 1280, height: 800 },
		{ width: 390, height: 844 }
	]) {
		await page.setViewportSize(viewport);
		for (const colorScheme of ['light', 'dark'] as const) {
			await page.emulateMedia({ colorScheme });
			const axe = await new AxeBuilder({ page })
				.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
				.analyze();
			expect(
				axe.violations,
				`Axe violations on populated /admin/messages (${viewport.width}px ${colorScheme})`
			).toEqual([]);
			const overflow = await page.evaluate(
				() => document.documentElement.scrollWidth - document.documentElement.clientWidth
			);
			expect(
				overflow,
				`Overflow on /admin/messages (${viewport.width}px ${colorScheme})`
			).toBeLessThanOrEqual(0);
		}
	}
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.emulateMedia({ colorScheme: 'light' });

	// Both messages start collapsed in the compact ledger
	const rows = page.locator('li.msg-row');
	await expect(rows).toHaveCount(2);
	await expect(page.locator('details.msg-disclosure[open]')).toHaveCount(0);

	// Checkbox is vertically centered with the summary row and shares its hover background
	const firstRow = rows.first();
	const firstSummary = firstRow.locator('summary.msg-summary');
	const firstSelectCell = firstRow.locator('.row-select');
	const firstCheckbox = firstSelectCell.locator('input[type="checkbox"]');
	const firstChevron = firstSummary.locator('.disclosure-chevron');

	const collapsedBoxes = {
		row: await firstRow.boundingBox(),
		select: await firstSelectCell.boundingBox(),
		summary: await firstSummary.boundingBox(),
		checkbox: await firstCheckbox.boundingBox(),
		chevron: await firstChevron.boundingBox()
	};
	expect(
		collapsedBoxes.row &&
			collapsedBoxes.select &&
			collapsedBoxes.summary &&
			collapsedBoxes.checkbox &&
			collapsedBoxes.chevron
	).toBeTruthy();
	if (
		collapsedBoxes.row &&
		collapsedBoxes.select &&
		collapsedBoxes.summary &&
		collapsedBoxes.checkbox &&
		collapsedBoxes.chevron
	) {
		expect(Math.abs(collapsedBoxes.select.x - collapsedBoxes.row.x)).toBeLessThanOrEqual(0.5);
		expect(
			Math.abs(collapsedBoxes.select.height - collapsedBoxes.summary.height)
		).toBeLessThanOrEqual(1);
		const checkboxCenterY = collapsedBoxes.checkbox.y + collapsedBoxes.checkbox.height / 2;
		const chevronCenterY = collapsedBoxes.chevron.y + collapsedBoxes.chevron.height / 2;
		expect(Math.abs(checkboxCenterY - chevronCenterY)).toBeLessThanOrEqual(1);
	}

	await firstSummary.hover();
	await expect(firstSelectCell).toHaveCSS('background-color', 'rgba(21, 24, 29, 0.06)');
	await expect(firstSummary).toHaveCSS('background-color', 'rgba(21, 24, 29, 0.06)');

	// Retention indicator is visible; messages older than 1 year are auto-deleted while Last N days narrows within the year
	await expect(page.getByText('Auto-deleted after 1 year')).toBeVisible();
	const daysInput = page.getByLabel('Last N days');
	await expect(daysInput).toHaveValue('');
	await expect(daysInput).toHaveAttribute('max', '365');

	const storePath = 'data/playwright-test.json';
	const storeJson = JSON.parse(readFileSync(storePath, 'utf8'));
	const nowMs = Date.now();
	storeJson.messages.push(
		{
			id: 'msg-10d',
			name: 'Ten Days Ago',
			contact: 'tendays@example.com',
			contactType: 'email',
			message: 'Sent ten days ago within the one-year retention window.',
			locale: 'en',
			read: true,
			createdAt: new Date(nowMs - 10 * 86_400_000).toISOString()
		},
		{
			id: 'msg-400d',
			name: 'Over One Year',
			contact: 'archived@example.com',
			contactType: 'email',
			message: 'Sent 400 days ago — should be automatically deleted.',
			locale: 'en',
			read: true,
			createdAt: new Date(nowMs - 400 * 86_400_000).toISOString()
		}
	);
	writeFileSync(storePath, `${JSON.stringify(storeJson, null, 2)}\n`, 'utf8');
	await page.reload();

	// Loading /admin/messages automatically deletes the 400-day-old message both from UI and persistent storage
	await expect(rows).toHaveCount(3);
	await expect(page.locator('li.msg-row', { hasText: 'Over One Year' })).toHaveCount(0);
	await expect(page.locator('li.msg-row', { hasText: 'Ten Days Ago' })).toHaveCount(1);
	const persistedAfterReload = JSON.parse(readFileSync(storePath, 'utf8')) as {
		messages: Array<{ id: string }>;
	};
	expect(persistedAfterReload.messages.some((m) => m.id === 'msg-400d')).toBe(false);
	expect(persistedAfterReload.messages.some((m) => m.id === 'msg-10d')).toBe(true);

	// Last 7 days excludes the 10-day-old message; Clear filters restores all 3 retained messages
	await daysInput.fill('7');
	await expect(rows).toHaveCount(2);
	await expect(page.getByText('Showing 2 of 3')).toBeVisible();
	await expect(page.locator('li.msg-row', { hasText: 'Ten Days Ago' })).toHaveCount(0);

	await page.getByRole('button', { name: /Clear filters/i }).click();
	await expect(daysInput).toHaveValue('');
	await expect(rows).toHaveCount(3);

	// Delete the seeded 10-day test message so subsequent checks run cleanly on the 2 real submissions
	await page
		.locator('li.msg-row', { hasText: 'Ten Days Ago' })
		.locator('input[type="checkbox"]')
		.check();
	await page.getByRole('button', { name: 'Delete selected' }).click();
	await page.locator('dialog[open]').getByRole('button', { name: 'Delete selected' }).click();
	await expect(page.getByRole('status')).toContainText(/Deleted 1 message/i);
	await expect(rows).toHaveCount(2);

	// Filterable search narrows by query, type, and locale cleanly and resets via Clear filters
	await page.getByLabel('Search').fill('Ada');
	await expect(rows).toHaveCount(1);
	await expect(rows.first()).toContainText('Ada Lovelace');
	await page.getByRole('button', { name: /Clear filters/i }).click();
	await expect(rows).toHaveCount(2);

	await page.getByLabel('Type').selectOption('email');
	await expect(rows).toHaveCount(1);
	await page.getByLabel('Locale').selectOption('fi');
	await expect(rows).toHaveCount(0);
	await expect(page.getByText(/No messages match/i)).toBeVisible();
	await page
		.getByRole('button', { name: /Clear filters/i })
		.first()
		.click();
	await expect(rows).toHaveCount(2);

	// Expand Ada's row via summary to verify XSS-safe body, mailto link, and per-message read toggle
	const adaRow = page.locator('li.msg-row', { hasText: 'Ada Lovelace' });
	await adaRow.locator('summary.msg-summary').click();
	await expect(adaRow.locator('details.msg-disclosure')).toHaveAttribute('open', '');
	await expect(adaRow).toContainText(xssPayload);
	await expect(adaRow.getByRole('link', { name: /Reply via Email/i })).toHaveAttribute(
		'href',
		/^mailto:ada@example\.com\?subject=Re%3A%20erez\.ac$/
	);

	// Expanded row also passes WCAG A/AA in both themes
	for (const colorScheme of ['light', 'dark'] as const) {
		await page.emulateMedia({ colorScheme });
		const axe = await new AxeBuilder({ page })
			.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
			.analyze();
		expect(axe.violations, `Axe violations on expanded /admin/messages (${colorScheme})`).toEqual(
			[]
		);
	}
	await page.emulateMedia({ colorScheme: 'light' });

	// Expanding Ada's unread row auto-marks it read while keeping the disclosure open
	await expect(adaRow.getByRole('button', { name: /Mark unread/i })).toBeVisible();
	await expect(adaRow.locator('details.msg-disclosure')).toHaveAttribute('open', '');
	await expect(adaRow.locator('.pill-unread')).toHaveCount(0);

	// Status filter separates read vs unread messages
	await page.getByLabel('Status').selectOption('unread');
	await expect(rows).toHaveCount(1);
	await expect(rows.first()).toContainText('@playwright_sender');
	await page.getByLabel('Status').selectOption('read');
	await expect(rows).toHaveCount(1);
	await expect(rows.first()).toContainText('Ada Lovelace');
	await page.getByRole('button', { name: /Clear filters/i }).click();
	await expect(rows).toHaveCount(2);

	// Mass operations default to "Mark all as read" and "Delete all" with 0 messages selected
	await expect(page.getByRole('button', { name: 'Mark all as read' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Delete all' })).toBeVisible();

	// Selecting a message switches mass actions to "Mark selected as read" and "Delete selected"
	const senderRow = page.locator('li.msg-row', { hasText: '@playwright_sender' });
	await senderRow.locator('input[type="checkbox"]').check();
	await expect(page.getByText('1 selected')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Mark selected as read' })).toBeEnabled();
	await expect(page.getByRole('button', { name: 'Delete selected' })).toBeEnabled();

	// Failed bulk mark-read preserves the user's checkbox selection
	await page.route('**/admin/messages?/bulkMarkRead*', async (route) => {
		await route.fulfill({
			status: 400,
			contentType: 'application/json',
			body: JSON.stringify({
				type: 'failure',
				status: 400,
				data: JSON.stringify([{ error: 1 }, 'Temporary bulk update error.'])
			})
		});
	});
	await page.getByRole('button', { name: 'Mark selected as read' }).click();
	await expect(page.getByRole('alert')).toContainText(/Temporary bulk update error/i);
	await expect(senderRow.locator('input[type="checkbox"]')).toBeChecked();
	await expect(page.getByText('1 selected')).toBeVisible();
	await page.unroute('**/admin/messages?/bulkMarkRead*');

	// Mark selected as read updates only the selected message and clears selection
	await page.getByRole('button', { name: 'Mark selected as read' }).click();
	await expect(page.getByRole('status')).toContainText(/Marked 1 message as read/i);
	await expect(page.getByRole('button', { name: 'Mark all as read' })).toBeDisabled();
	await expect(page.getByRole('button', { name: 'Mark all as unread' })).toBeEnabled();

	// Bulk mark unread marks all read messages unread, then "Mark all as read" marks them back read
	await page.getByRole('button', { name: 'Mark all as unread' }).click();
	await expect(page.getByRole('status')).toContainText(/Marked 2 messages as unread/i);
	await expect(page.getByRole('button', { name: 'Mark all as unread' })).toBeDisabled();
	await expect(page.getByRole('button', { name: 'Mark all as read' })).toBeEnabled();
	await page.getByRole('button', { name: 'Mark all as read' }).click();
	await expect(page.getByRole('status')).toContainText(/Marked 2 messages as read/i);

	// Manual "Mark unread" inside an already-open disclosure works without auto-read reverting it
	await adaRow.locator('summary.msg-summary').click();
	await adaRow.getByRole('button', { name: /Mark unread/i }).click();
	await expect(page.getByRole('status')).toContainText(/Marked message as unread/i);
	await expect(adaRow.getByRole('button', { name: /Mark read/i })).toBeVisible();
	await page.getByRole('button', { name: 'Mark all as read' }).click();
	await expect(page.getByRole('status')).toContainText(/Marked 1 message as read/i);

	// Delete selected asks for confirmation (cancel preserves, confirm deletes only selected)
	await adaRow.locator('input[type="checkbox"]').check();
	await page.getByRole('button', { name: 'Delete selected' }).click();
	await expect(page.locator('dialog[open]')).toContainText(/Delete 1 selected message/i);
	await page.locator('dialog[open]').getByRole('button', { name: 'Cancel' }).click();
	await expect(rows).toHaveCount(2);

	await page.getByRole('button', { name: 'Delete selected' }).click();
	await page.locator('dialog[open]').getByRole('button', { name: 'Delete selected' }).click();
	await expect(page.getByRole('status')).toContainText(/Deleted 1 message/i);
	await expect(page.locator('li.msg-row', { hasText: 'Ada Lovelace' })).toHaveCount(0);
	await expect(rows).toHaveCount(1);

	// Delete all asks for confirmation and empties the inbox cleanly
	await page.getByRole('button', { name: 'Delete all' }).click();
	await expect(page.locator('dialog[open]')).toContainText(/Delete all 1 message/i);
	await page.locator('dialog[open]').getByRole('button', { name: 'Delete all' }).click();
	await expect(page.getByRole('status')).toContainText(/Deleted 1 message/i);
	await expect(page.getByText(/No contact messages yet/i)).toBeVisible();
});

test('CMS section visibility toggles hide links, return 404 on disabled routes/APIs, and update sitemap', async ({
	page,
	request
}) => {
	await page.goto('/admin/login');
	await page.getByRole('button', { name: /Local Dev Sign-In/i }).click();
	await expect(page).toHaveURL(/\/admin$/);

	// Hide Projects & Images and Tech Stack while keeping Overview and Message visible
	const projectsSwitch = page.getByRole('switch', { name: /Projects & Images/i });
	const stackSwitch = page.getByRole('switch', { name: /Tech Stack/i });
	const contactSwitch = page.getByRole('switch', { name: /Message/i });

	await expect(projectsSwitch).toBeChecked();
	await expect(stackSwitch).toBeChecked();
	await expect(contactSwitch).toBeChecked();

	await projectsSwitch.click();
	await expect(page.getByRole('status')).toContainText(/hidden: Projects & Images/i);
	await stackSwitch.click();
	await expect(page.getByRole('status')).toContainText(/hidden: Projects & Images, Tech Stack/i);

	// Admin bar flags hidden sections, while admin sub-pages remain editable with a hidden notice
	await expect(page.locator('.bar-nav a[href="/admin/projects"]')).toContainText('Hidden');
	await expect(page.locator('.bar-nav a[href="/admin/gallery"]')).toContainText('Hidden');
	await expect(page.locator('.bar-nav a[href="/admin/stack"]')).toContainText('Hidden');
	await expect(page.locator('.bar-nav a[href="/admin/messages"]')).not.toContainText('Hidden');

	// Verify /admin passes WCAG A/AA in light and dark modes with switches in mixed states
	for (const colorScheme of ['light', 'dark'] as const) {
		await page.emulateMedia({ colorScheme });
		const axe = await new AxeBuilder({ page })
			.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
			.analyze();
		expect(axe.violations, `Axe violations on /admin (${colorScheme})`).toEqual([]);
	}

	await page.goto('/admin/projects');
	await expect(page.getByRole('note')).toContainText(/currently hidden/i);
	await page.goto('/admin/gallery');
	await expect(page.getByRole('note')).toContainText(/currently hidden/i);
	await page.goto('/admin/stack');
	await expect(page.getByRole('note')).toContainText(/currently hidden/i);

	// Public EN and FI overview pages drop disabled left-pane links, dead CTAs, and hidden data
	await page.goto('/');
	const nav = page.locator('.left-anchor nav');
	await expect(nav.getByRole('link', { name: /Overview/i })).toBeVisible();
	await expect(nav.getByRole('link', { name: /Message me/i })).toBeVisible();
	await expect(nav.getByRole('link', { name: /Projects/i })).toHaveCount(0);
	await expect(nav.getByRole('link', { name: /Tech Stack/i })).toHaveCount(0);
	await expect(page.locator('.quick-jump a[href="/projects"]')).toHaveCount(0);
	await expect(page.locator('.quick-jump a[href="/contact"]')).toBeVisible();

	const ldJson = await page.locator('script[type="application/ld+json"]').textContent();
	expect(ldJson).not.toContain('SoftwareApplication');
	expect(ldJson).not.toContain('Sanakenno');
	expect(ldJson).not.toContain('knowsAbout');
	expect(ldJson).not.toContain('SvelteKit & React');

	const homeData = await (await request.get('/__data.json')).text();
	expect(homeData).not.toContain('SvelteKit & React');
	expect(homeData).not.toContain('sanakenno.fi');

	await page.goto('/fi');
	await expect(nav.getByRole('link', { name: /Yleiskatsaus/i })).toBeVisible();
	await expect(nav.getByRole('link', { name: /Lähetä viesti/i })).toBeVisible();
	await expect(nav.getByRole('link', { name: /Projektit/i })).toHaveCount(0);
	await expect(nav.getByRole('link', { name: /Teknologiat/i })).toHaveCount(0);

	// Disabled routes return HTTP 404 across EN, FI, and __data.json while /contact stays 200
	for (const hiddenPath of [
		'/projects',
		'/fi/projects',
		'/projects/__data.json',
		'/stack',
		'/fi/stack',
		'/stack/__data.json'
	]) {
		const resp = await request.get(hiddenPath);
		expect(resp.status(), `expected 404 on ${hiddenPath}`).toBe(404);
	}
	expect((await request.get('/contact')).status()).toBe(200);
	expect((await request.get('/fi/contact')).status()).toBe(200);

	const partialSitemap = await (await request.get('/sitemap.xml')).text();
	expect(partialSitemap).toContain('/contact');
	expect(partialSitemap).not.toContain('/projects');
	expect(partialSitemap).not.toContain('/stack');

	// Emergency shutoff of /contact directly from /admin/messages inbox
	await page.goto('/admin/messages');
	const inboxContactSwitch = page.getByRole('switch', { name: /Public \/contact page/i });
	await expect(inboxContactSwitch).toBeChecked();
	await inboxContactSwitch.click();
	await expect(page.getByRole('status')).toContainText(/Public \/contact page hidden/i);

	// Disabled /contact blocks GET, __data.json, POST (EN & FI), and /api/altcha with 404
	for (const hiddenContactPath of [
		'/contact',
		'/fi/contact',
		'/contact/__data.json',
		'/fi/contact/__data.json',
		'/api/altcha'
	]) {
		expect(
			(await request.get(hiddenContactPath)).status(),
			`expected 404 on ${hiddenContactPath}`
		).toBe(404);
	}
	for (const contactPostPath of ['/contact', '/fi/contact']) {
		const disabledPost = await request.post(contactPostPath, {
			headers: {
				accept: 'text/html',
				origin: 'http://127.0.0.1:4173',
				'sec-fetch-site': 'same-origin'
			},
			form: { contact: 'spam@example.com', message: 'Should fail with 404' }
		});
		expect(disabledPost.status(), `expected 404 on POST ${contactPostPath}`).toBe(404);
	}

	const overviewOnlySitemap = await (await request.get('/sitemap.xml')).text();
	expect(overviewOnlySitemap).not.toContain('/contact');
	expect(overviewOnlySitemap).not.toContain('/projects');
	expect(overviewOnlySitemap).not.toContain('/stack');
	expect(overviewOnlySitemap).toContain('/privacy');
	expect(overviewOnlySitemap).toContain('/licenses');

	// /privacy stays available when /contact is disabled and notes that the form is currently disabled
	await page.goto('/privacy');
	await expect(page.locator('main')).toContainText(/currently disabled/i);

	// Overview-only layout stays clean and accessible on mobile & desktop, keeping Privacy & Licenses visible
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/');
	await expect(nav.getByRole('link')).toHaveCount(1);
	await expect(page.locator('.quick-jump')).toHaveCount(0);
	const overviewMeta = page.locator('main .overview-meta');
	await expect(overviewMeta.getByRole('link', { name: 'Privacy' })).toBeVisible();
	await expect(overviewMeta.getByRole('link', { name: 'Licenses' })).toBeVisible();
	const mobileAxe = await new AxeBuilder({ page })
		.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
		.analyze();
	expect(mobileAxe.violations).toEqual([]);
	const mobileOverflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth
	);
	expect(mobileOverflow).toBeLessThanOrEqual(0);

	// Re-enable all sections and confirm full restoration
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto('/admin/messages');
	await page.getByRole('switch', { name: /Public \/contact page/i }).click();
	await expect(page.getByRole('status')).toContainText(/Public \/contact page enabled/i);

	await page.goto('/admin');
	await page.getByRole('switch', { name: /Projects & Images/i }).click();
	await expect(page.getByRole('status')).toContainText(/hidden: Tech Stack/i);
	await page.getByRole('switch', { name: /Tech Stack/i }).click();
	await expect(page.getByRole('status')).toContainText(/All public sections are visible/i);

	expect((await request.get('/projects')).status()).toBe(200);
	expect((await request.get('/stack')).status()).toBe(200);
	expect((await request.get('/contact')).status()).toBe(200);
	expect((await request.get('/api/altcha')).status()).toBe(200);
	const restoredSitemap = await (await request.get('/sitemap.xml')).text();
	expect(restoredSitemap).toContain('/fi/projects');
	expect(restoredSitemap).toContain('/fi/stack');
	expect(restoredSitemap).toContain('/fi/contact');
});

test('overview highlight edits and additions persist across reload without touching other profile fields', async ({
	page
}) => {
	await page.goto('/admin/login');
	await page.getByRole('button', { name: /Local Dev Sign-In/i }).click();
	await expect(page).toHaveURL(/\/admin$/);

	// Overview highlight descriptions render as 2-row textareas
	await expect(page.locator('textarea#hl-den-0')).toHaveAttribute('rows', '2');
	await expect(page.locator('textarea#hl-dfi-0')).toHaveAttribute('rows', '2');

	// Edit ONLY existing highlight fields (no other top-level profile inputs modified)
	await page.locator('#hl-icon-0').selectOption('server');
	await page.locator('#hl-ten-0').fill('Updated Web Systems');
	await page.locator('#hl-tfi-0').fill('Päivitetyt web-järjestelmät');
	await page.locator('#hl-den-0').fill('Lean SSR apps with zero stale form state.');
	await page.locator('#hl-dfi-0').fill('Kevyet SSR-sovellukset ilman vanhentunutta lomaketilaa.');

	await page.getByRole('button', { name: /Publish Profile Changes/i }).click();
	await expect(page.getByRole('status')).toContainText(/Saved to store/i);

	// Reload /admin to verify persisted values survived the round-trip
	await page.reload();
	await expect(page.locator('#hl-icon-0')).toHaveValue('server');
	await expect(page.locator('#hl-ten-0')).toHaveValue('Updated Web Systems');
	await expect(page.locator('#hl-tfi-0')).toHaveValue('Päivitetyt web-järjestelmät');
	await expect(page.locator('#hl-den-0')).toHaveValue('Lean SSR apps with zero stale form state.');
	await expect(page.locator('#hl-dfi-0')).toHaveValue(
		'Kevyet SSR-sovellukset ilman vanhentunutta lomaketilaa.'
	);

	// Verify updated highlight renders on public EN and FI overview pages
	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'Updated Web Systems' })).toBeVisible();
	await expect(page.getByText('Lean SSR apps with zero stale form state.')).toBeVisible();

	await page.goto('/fi');
	await expect(page.getByRole('heading', { name: 'Päivitetyt web-järjestelmät' })).toBeVisible();
	await expect(
		page.getByText('Kevyet SSR-sovellukset ilman vanhentunutta lomaketilaa.')
	).toBeVisible();

	// Add a new highlight and fill ONLY its inputs, then publish and reload
	await page.goto('/admin');
	await page.getByRole('button', { name: /Add Highlight/i }).click();
	await page.locator('#hl-id-2').fill('cloud-ops');
	await page.locator('#hl-icon-2').selectOption('shield');
	await page.locator('#hl-ten-2').fill('Cloud Delivery');
	await page.locator('#hl-tfi-2').fill('Pilvijulkaisu');
	await page.locator('#hl-den-2').fill('Keyless Cloud Run pipelines.');
	await page.locator('#hl-dfi-2').fill('Avaimettomat Cloud Run -putket.');

	await page.getByRole('button', { name: /Publish Profile Changes/i }).click();
	await expect(page.getByRole('status')).toContainText(/Saved to store/i);

	await page.reload();
	await expect(page.locator('#hl-id-2')).toHaveValue('cloud-ops');
	await expect(page.locator('#hl-ten-2')).toHaveValue('Cloud Delivery');

	// Duplicate highlight key surfaces a clear validation error banner without stale success banner
	await page.locator('#hl-id-2').fill('fullstack');
	await page.getByRole('button', { name: /Publish Profile Changes/i }).click();
	await expect(page.getByRole('alert')).toContainText(/unique key/i);
	await expect(page.getByRole('status')).toHaveCount(0);
});

test('rapid section visibility toggles during delayed invalidateAll do not snap back or undo prior toggles', async ({
	page
}) => {
	await page.goto('/admin/login');
	await page.getByRole('button', { name: /Local Dev Sign-In/i }).click();
	await expect(page).toHaveURL(/\/admin$/);

	const projectsSwitch = page.getByRole('switch', { name: /Projects & Images/i });
	const stackSwitch = page.getByRole('switch', { name: /Tech Stack/i });

	// Hold the first /admin/__data.json refresh open so we can toggle a second switch mid-update()
	let firstInvalidateHit!: () => void;
	const firstInvalidateStarted = new Promise<void>((resolve) => {
		firstInvalidateHit = resolve;
	});
	let releaseFirstInvalidate!: () => void;
	const firstInvalidateRelease = new Promise<void>((resolve) => {
		releaseFirstInvalidate = resolve;
	});
	let interceptedFirst = false;

	await page.route('**/admin/__data.json*', async (route) => {
		if (!interceptedFirst) {
			interceptedFirst = true;
			firstInvalidateHit();
			await firstInvalidateRelease;
		}
		await route.continue();
	});

	await projectsSwitch.click();
	await firstInvalidateStarted;

	// While update() is still in flight, Projects must remain unchecked (no snap-back)
	await expect(projectsSwitch).not.toBeChecked();

	// Toggle Tech Stack mid-invalidateAll(), then release the held refresh
	await stackSwitch.click();
	await expect(stackSwitch).not.toBeChecked();
	releaseFirstInvalidate();

	await expect(page.getByRole('status')).toContainText(/hidden: Projects & Images, Tech Stack/i);
	await page.unroute('**/admin/__data.json*');

	// Reload /admin to verify BOTH toggles persisted cleanly on the server
	await page.reload();
	await expect(projectsSwitch).not.toBeChecked();
	await expect(stackSwitch).not.toBeChecked();

	// Restore sections to visible for clean state
	await projectsSwitch.click();
	await expect(page.getByRole('status')).toContainText(/hidden: Tech Stack/i);
	await stackSwitch.click();
	await expect(page.getByRole('status')).toContainText(/All public sections are visible/i);
});

test('stack layer nested entry edits persist and duplicate entry names surface an alert banner', async ({
	page
}) => {
	await page.goto('/admin/login');
	await page.getByRole('button', { name: /Local Dev Sign-In/i }).click();
	await expect(page).toHaveURL(/\/admin$/);

	await page.goto('/admin/stack');

	// Edit ONLY a nested stack entry field without touching top-level category/icon/order
	await page.locator('#interface-note-en-0').fill('Updated SSR framework note.');
	await page
		.locator('article.card')
		.first()
		.getByRole('button', { name: /Save Layer/i })
		.click();
	await expect(page.getByRole('status')).toContainText(/Saved stack group/i);

	await page.reload();
	await expect(page.locator('#interface-note-en-0')).toHaveValue('Updated SSR framework note.');

	// Duplicate entry name (case-insensitive) surfaces a validation error banner without stale success banner
	const existingName = await page.locator('#interface-name-0').inputValue();
	await page.locator('#interface-name-1').fill(existingName.toLowerCase());
	await page
		.locator('article.card')
		.first()
		.getByRole('button', { name: /Save Layer/i })
		.click();
	await expect(page.getByRole('alert')).toContainText(/unique name/i);
	await expect(page.getByRole('status')).toHaveCount(0);

	// Duplicate stack layer slug must fail with 409 instead of overwriting existing layer
	await page.locator('#new-stack-group-id').fill('interface');
	await page.locator('#new-stack-group-cat-en').fill('Overwrite Attempt');
	await page.locator('#new-stack-group-cat-fi').fill('Ylikirjoitus');
	await page.locator('#new-stack-group-name-0').fill('Tool');
	await page.locator('#new-stack-group-tag-0').fill('Tag');
	await page.locator('#new-stack-group-note-en-0').fill('Note');
	await page.locator('#new-stack-group-note-fi-0').fill('Muistiinpano');
	await page.getByRole('button', { name: /Create Layer/i }).click();
	await expect(page.getByRole('alert')).toContainText(/already exists/i);

	// Creating a new stack layer resets the create form without triggering :user-invalid borders
	await page.locator('#new-stack-group-id').fill('observability-test');
	await page.locator('#new-stack-group-cat-en').fill('Observability');
	await page.locator('#new-stack-group-cat-fi').fill('Havainnoitavuus');
	await page.locator('#new-stack-group-name-0').fill('OpenTelemetry');
	await page.locator('#new-stack-group-tag-0').fill('Tracing');
	await page.locator('#new-stack-group-note-en-0').fill('Structured telemetry.');
	await page.locator('#new-stack-group-note-fi-0').fill('Rakenteinen telemetria.');
	await page.getByRole('button', { name: /Create Layer/i }).click();
	await expect(page.getByRole('status')).toContainText(/Observability/i);

	const newStackInvalid = await page.evaluate(() =>
		[
			'#new-stack-group-id',
			'#new-stack-group-cat-en',
			'#new-stack-group-cat-fi',
			'#new-stack-group-name-0',
			'#new-stack-group-tag-0',
			'#new-stack-group-note-en-0',
			'#new-stack-group-note-fi-0'
		].some((sel) => Boolean(document.querySelector(sel)?.matches(':user-invalid')))
	);
	expect(newStackInvalid).toBe(false);
	await expect(page.locator('#new-stack-group-id')).toHaveValue('');

	// Editing the new layer and deleting it uses the updated title in the centered confirmation dialog
	// and replaces the previous save banner with the delete confirmation banner
	const obsCard = page.locator('article.card', { has: page.locator('#observability-test-cat-en') });
	await obsCard.locator('#observability-test-cat-en').fill('Observability Renamed');
	await obsCard.getByRole('button', { name: /Save Layer/i }).click();
	await expect(page.getByRole('status')).toContainText(/Observability Renamed/i);

	await obsCard.getByRole('button', { name: /Delete layer/i }).click();
	const confirmDialog = page.locator('dialog[open]');
	await expect(confirmDialog).toContainText('Delete "Observability Renamed" layer?');
	const dialogBox = await confirmDialog.boundingBox();
	expect(dialogBox).not.toBeNull();
	if (dialogBox) {
		expect(dialogBox.x).toBeGreaterThan(50);
		expect(dialogBox.y).toBeGreaterThan(50);
	}
	await confirmDialog.getByRole('button', { name: 'Delete' }).click();
	await expect(page.getByRole('status')).toContainText(/Deleted stack group "observability-test"/i);
});

test('project image alt text and captions can be updated after upload and reflect live in EN/FI', async ({
	page
}) => {
	const tinyPng = Buffer.from(
		'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
		'base64'
	);

	await page.goto('/admin/login');
	await page.getByRole('button', { name: /Local Dev Sign-In/i }).click();
	await expect(page).toHaveURL(/\/admin$/);

	await page.goto('/admin/projects');
	const sanakennoCard = page.locator('article.card', { hasText: 'Sanakenno' }).first();

	// Upload a screenshot with initial EN/FI alt text and caption
	await sanakennoCard.locator('#img-file-sanakenno').setInputFiles({
		name: 'sanakenno-board.png',
		mimeType: 'image/png',
		buffer: tinyPng
	});
	await sanakennoCard.locator('#alt-en-sanakenno').fill('Initial EN alt');
	await sanakennoCard.locator('#alt-fi-sanakenno').fill('Alkuperäinen FI alt');
	await sanakennoCard.locator('#cap-en-sanakenno').fill('Initial EN caption');
	await sanakennoCard.locator('#cap-fi-sanakenno').fill('Alkuperäinen FI kuvateksti');
	await sanakennoCard.getByRole('button', { name: /Upload Image/i }).click();
	await expect(page.getByRole('status')).toContainText(/Uploaded image/i);

	const imgCard = sanakennoCard.locator('.img-card').first();
	await expect(imgCard).toBeVisible();
	await expect(imgCard.locator('input[name="altEn"]')).toHaveValue('Initial EN alt');
	await expect(imgCard.locator('input[name="altFi"]')).toHaveValue('Alkuperäinen FI alt');
	await expect(imgCard.locator('input[name="captionEn"]')).toHaveValue('Initial EN caption');
	await expect(imgCard.locator('input[name="captionFi"]')).toHaveValue(
		'Alkuperäinen FI kuvateksti'
	);

	// Update alt text and caption after upload and verify persistence across reload
	await imgCard.locator('input[name="altEn"]').fill('Updated EN alt');
	await imgCard.locator('input[name="altFi"]').fill('Päivitetty FI alt');
	await imgCard.locator('input[name="captionEn"]').fill('Updated EN caption');
	await imgCard.locator('input[name="captionFi"]').fill('Päivitetty FI kuvateksti');
	await imgCard.getByRole('button', { name: /Save Image/i }).click();
	await expect(page.getByRole('status')).toContainText(/Updated image details/i);

	await page.reload();
	const reloadedImgCard = page
		.locator('article.card', { hasText: 'Sanakenno' })
		.first()
		.locator('.img-card')
		.first();
	await expect(reloadedImgCard.locator('input[name="altEn"]')).toHaveValue('Updated EN alt');
	await expect(reloadedImgCard.locator('input[name="altFi"]')).toHaveValue('Päivitetty FI alt');
	await expect(reloadedImgCard.locator('input[name="captionEn"]')).toHaveValue(
		'Updated EN caption'
	);
	await expect(reloadedImgCard.locator('input[name="captionFi"]')).toHaveValue(
		'Päivitetty FI kuvateksti'
	);

	// Verify WCAG A/AA and zero horizontal overflow on /admin/projects with populated image editor
	for (const viewport of [
		{ width: 1280, height: 800 },
		{ width: 390, height: 844 }
	]) {
		await page.setViewportSize(viewport);
		for (const colorScheme of ['light', 'dark'] as const) {
			await page.emulateMedia({ colorScheme });
			const axe = await new AxeBuilder({ page })
				.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
				.analyze();
			expect(
				axe.violations,
				`Axe violations on /admin/projects image editor (${viewport.width}px ${colorScheme})`
			).toEqual([]);
			const overflow = await page.evaluate(
				() => document.documentElement.scrollWidth - document.documentElement.clientWidth
			);
			expect(overflow).toBeLessThanOrEqual(0);
		}
	}
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.emulateMedia({ colorScheme: 'light' });

	// Verify updated alt text, real image loading (HTTP 200 + naturalWidth > 0), and centered lightbox
	await page.goto('/projects');
	const enPhoto = page.locator('img.project-photo').first();
	await expect(enPhoto).toHaveAttribute('alt', 'Updated EN alt');
	const loadedWidth = await enPhoto.evaluate((img: HTMLImageElement) => img.naturalWidth);
	expect(loadedWidth).toBeGreaterThan(0);

	await page.locator('button.media-trigger').first().click();
	const lightbox = page.locator('dialog[open]');
	await expect(lightbox).toContainText('Updated EN caption');
	const lightboxBox = await lightbox.boundingBox();
	expect(lightboxBox).not.toBeNull();
	if (lightboxBox) {
		expect(lightboxBox.x).toBeGreaterThan(50);
		expect(lightboxBox.y).toBeGreaterThan(50);
	}

	await page.goto('/fi/projects');
	const fiPhoto = page.locator('img.project-photo').first();
	await expect(fiPhoto).toHaveAttribute('alt', 'Päivitetty FI alt');
	await page.locator('button.media-trigger').first().click();
	await expect(page.locator('dialog[open]')).toContainText('Päivitetty FI kuvateksti');

	// Clean up uploaded test image via Remove + ConfirmDialog
	await page.goto('/admin/projects');
	await page
		.locator('article.card', { hasText: 'Sanakenno' })
		.first()
		.locator('.img-card')
		.first()
		.getByRole('button', { name: /Remove/i })
		.click();
	await page.locator('dialog[open]').getByRole('button', { name: 'Delete' }).click();
	await expect(page.getByRole('status')).toContainText(/Removed project image/i);

	// Verify /admin/gallery upload, inline edit, and delete banner replacement
	await page.goto('/admin/gallery');
	await page.locator('#g-file').setInputFiles({
		name: 'desk.png',
		mimeType: 'image/png',
		buffer: tinyPng
	});
	await page.locator('#g-title-en').fill('Studio Desk');
	await page.locator('#g-title-fi').fill('Työpöytä');
	await page.getByRole('button', { name: /Upload Photo/i }).click();
	await expect(page.getByRole('status')).toContainText(/Added "Studio Desk"/i);

	const photoCard = page.locator('article.photo-card').first();
	await photoCard.locator('input[name="titleEn"]').fill('Updated Desk');
	await photoCard.getByRole('button', { name: /Save Photo/i }).click();
	await expect(page.getByRole('status')).toContainText(/Updated "Updated Desk"/i);

	// Gallery tile accessible name announces title once (not duplicated by overlay caption)
	await page.goto('/projects');
	await expect(
		page.getByRole('button', { name: 'Updated Desk — Expand', exact: true })
	).toBeVisible();

	await page.goto('/admin/gallery');
	const photoCardAfter = page.locator('article.photo-card').first();
	await photoCardAfter.getByRole('button', { name: /Delete/i }).click();
	await expect(page.locator('dialog[open]')).toContainText('Delete "Updated Desk"?');
	await page.locator('dialog[open]').getByRole('button', { name: 'Delete' }).click();
	await expect(page.getByRole('status')).toContainText(/Removed gallery photo/i);
});

test('left-pane navigation shows fresh CMS edits immediately without stale cached text', async ({
	browser
}) => {
	const context = await browser.newContext();
	const publicPage = await context.newPage();
	const adminPage = await context.newPage();

	// Warm client-side __data.json requests across sections in the same browser context
	await publicPage.goto('/');
	const leftNav = publicPage.locator('.left-anchor');
	await leftNav.getByRole('link', { name: /Projects/i }).click();
	await expect(publicPage).toHaveURL(/\/projects$/);
	await leftNav.getByRole('link', { name: /Overview/i }).click();
	await expect(publicPage).toHaveURL(/\/$/);
	await leftNav.getByRole('link', { name: /Projects/i }).click();
	await expect(publicPage).toHaveURL(/\/projects$/);

	// Sign in and edit the lead statement in /admin
	await adminPage.goto('/admin/login');
	await adminPage.getByRole('button', { name: /Local Dev Sign-In/i }).click();
	await expect(adminPage).toHaveURL(/\/admin$/);
	const statementField = adminPage.locator('#statementEn');
	const originalStatement = await statementField.inputValue();
	const updatedStatement = 'Fresh live statement verified without stale cache.';

	try {
		await statementField.fill(updatedStatement);
		await adminPage.getByRole('button', { name: /Publish Profile Changes/i }).click();
		await expect(adminPage.getByRole('status')).toContainText(/Saved to store/i);

		// Navigate back to Overview via the left pane link without reloading
		await leftNav.getByRole('link', { name: /Overview/i }).click();
		await expect(publicPage).toHaveURL(/\/$/);
		await expect(publicPage.locator('.intro-statement')).toHaveText(updatedStatement);
	} finally {
		await adminPage.goto('/admin');
		await adminPage.locator('#statementEn').fill(originalStatement);
		await adminPage.getByRole('button', { name: /Publish Profile Changes/i }).click();
		await expect(adminPage.getByRole('status')).toContainText(/Saved to store/i);
		await context.close();
	}
});

test('admin can pick tech stack logos from the full catalog and they publish with editable names', async ({
	page
}) => {
	await page.goto('/admin/login');
	await page.getByRole('button', { name: /Local Dev Sign-In/i }).click();
	await page.goto('/admin/projects');
	const card = page.locator('article.card', { hasText: 'Sanakenno' }).first();
	const editor = card.locator('fieldset.tech-editor');
	await expect(editor.locator('.tech-selected li')).toHaveCount(4);

	let addedSvelte = false;
	try {
		// Search the catalog and add Svelte (unique Simple Icons entry)
		await editor.getByLabel('Add technology').fill('svelte');
		const svelteBtn = editor.getByRole('button', { name: 'Svelte', exact: true });
		await expect(svelteBtn).toHaveCount(1);
		await svelteBtn.click();
		await expect(editor.locator('.tech-selected li')).toHaveCount(5);
		await editor.getByLabel('Display name for svelte').fill('Svelte 5');
		await card.getByRole('button', { name: 'Save Project' }).click();
		await expect(page.getByRole('status')).toContainText(/saved/i);
		addedSvelte = true;

		await page.goto('/projects');
		const svelteBadge = page.getByRole('img', { name: 'Svelte 5' });
		await expect(svelteBadge).toBeVisible();
		await expect(svelteBadge.locator('svg path')).toHaveAttribute('d', /.+/);

		// Unknown icon keys are rejected server-side on both saveProject and createProject
		const origin = new URL(page.url()).origin;
		const badSave = await page.request.post('/admin/projects?/saveProject', {
			headers: { origin },
			form: {
				id: 'sanakenno',
				title: 'Sanakenno',
				summaryEn: 'EN',
				summaryFi: 'FI',
				sortOrder: '0',
				published: 'on',
				techIcon: 'notarealicon',
				techName: 'Nope'
			}
		});
		expect(await badSave.text()).toContain('Unknown technology icon');

		const badCreate = await page.request.post('/admin/projects?/createProject', {
			headers: { origin },
			form: {
				id: 'invalid-tech-project',
				title: 'Invalid Tech',
				summaryEn: 'EN',
				summaryFi: 'FI',
				sortOrder: '9',
				published: 'on',
				techIcon: 'notarealicon',
				techName: 'Nope'
			}
		});
		expect(await badCreate.text()).toContain('Unknown technology icon');
	} finally {
		if (addedSvelte) {
			await page.goto('/admin/projects');
			const restoreCard = page.locator('article.card', { hasText: 'Sanakenno' }).first();
			const removeBtn = restoreCard.getByRole('button', { name: 'Remove Svelte 5' });
			if ((await removeBtn.count()) > 0) {
				await removeBtn.click();
				await restoreCard.getByRole('button', { name: 'Save Project' }).click();
				await expect(page.getByRole('status')).toContainText(/saved/i);
			}
		}
	}

	await page.goto('/projects');
	await expect(page.locator('.tech-stack .tech')).toHaveCount(4);
});

test('unsaved admin edits survive sibling refreshes on /admin, /admin/projects, and /admin/stack', async ({
	page
}) => {
	const tinyPng = Buffer.from(
		'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
		'base64'
	);

	await page.goto('/admin/login');
	await page.getByRole('button', { name: /Local Dev Sign-In/i }).click();
	await expect(page).toHaveURL(/\/admin$/);

	// 1. /admin: unsaved profile & highlight edits survive toggling section visibility
	const stackSwitch = page.getByRole('switch', { name: /Tech Stack/i });
	await page.locator('#statementEn').fill('Unsaved statement draft');
	await page.locator('#hl-ten-0').fill('Unsaved highlight title');
	try {
		await stackSwitch.click();
		await expect(page.getByRole('status')).toContainText(/hidden: Tech Stack/i);
		await expect(page.locator('#statementEn')).toHaveValue('Unsaved statement draft');
		await expect(page.locator('#hl-ten-0')).toHaveValue('Unsaved highlight title');
	} finally {
		if (!(await stackSwitch.isChecked())) {
			await stackSwitch.click();
			await expect(page.getByRole('status')).toContainText(/All public sections are visible/i);
		}
	}

	// 2. /admin/projects: unsaved project title/summary survive uploading & reordering images
	await page.goto('/admin/projects');
	const card = page.locator('article.card', { hasText: 'Sanakenno' }).first();
	await card.locator('#title-sanakenno').fill('Unsaved Sanakenno Title');
	await card.locator('#sum-en-sanakenno').fill('Unsaved English summary draft');

	try {
		for (const label of ['Draft Shot A', 'Draft Shot B']) {
			const before = await card.locator('.img-card').count();
			await card.locator('#img-file-sanakenno').setInputFiles({
				name: `${label.toLowerCase().replace(/\s+/g, '-')}.png`,
				mimeType: 'image/png',
				buffer: tinyPng
			});
			await card.locator('#alt-en-sanakenno').fill(label);
			await card.locator('#alt-fi-sanakenno').fill(label);
			await card.locator('#cap-en-sanakenno').fill(label);
			await card.locator('#cap-fi-sanakenno').fill(label);
			await card.getByRole('button', { name: /Upload Image/i }).click();
			await expect(card.locator('.img-card')).toHaveCount(before + 1);
		}

		await expect(card.locator('#title-sanakenno')).toHaveValue('Unsaved Sanakenno Title');
		await expect(card.locator('#sum-en-sanakenno')).toHaveValue('Unsaved English summary draft');

		await card.locator('.img-card').nth(1).locator('button[data-move="up"]').click();
		await expect(page.getByRole('status')).toContainText(/Reordered images/i);
		await expect(card.locator('#title-sanakenno')).toHaveValue('Unsaved Sanakenno Title');
		await expect(card.locator('#sum-en-sanakenno')).toHaveValue('Unsaved English summary draft');
	} finally {
		let remaining = await card.locator('.img-card').count();
		while (remaining > 0) {
			await card
				.locator('.img-card')
				.first()
				.getByRole('button', { name: /Remove/i })
				.click();
			await page.locator('dialog[open]').getByRole('button', { name: 'Delete' }).click();
			await expect(card.locator('.img-card')).toHaveCount(remaining - 1);
			remaining -= 1;
		}
	}

	// 3. /admin/stack: saving layer 1 preserves unsaved edits in layer 2
	await page.goto('/admin/stack');
	const cards = page.locator('article.card');
	const secondCatInput = cards.nth(1).locator('input[name="categoryEn"]');
	await secondCatInput.fill('Unsaved Second Layer');
	await cards
		.nth(0)
		.getByRole('button', { name: /Save Layer/i })
		.click();
	await expect(page.getByRole('status')).toContainText(/Saved stack group/i);
	await expect(secondCatInput).toHaveValue('Unsaved Second Layer');
});

test('/admin/messages handles 500 and 403 action errors inline without losing filters or selections', async ({
	page
}) => {
	await page.goto('/admin/login');
	await page.getByRole('button', { name: /Local Dev Sign-In/i }).click();
	await expect(page).toHaveURL(/\/admin$/);

	const dataFile = 'data/playwright-test.json';
	const beforeJson = readFileSync(dataFile, 'utf8');
	const parsed = JSON.parse(beforeJson) as { messages?: Record<string, unknown>[] };
	const nowIso = new Date().toISOString();
	parsed.messages = [
		...(parsed.messages ?? []),
		{
			id: 'msg-err-test-1',
			name: 'Grace Hopper',
			contact: 'grace@example.com',
			contactType: 'email',
			message: 'Testing resilient error handling in admin inbox.',
			locale: 'en',
			createdAt: nowIso,
			read: false
		}
	];
	writeFileSync(dataFile, JSON.stringify(parsed, null, 2));

	try {
		await page.goto('/admin/messages');

		await page.locator('#msg-search').fill('Grace');
		await page.locator('#select-msg-msg-err-test-1').check();
		await expect(page.locator('#select-msg-msg-err-test-1')).toBeChecked();

		// Simulate 403 CSRF JSON error on bulkMarkRead
		await page.route('**/admin/messages?/bulkMarkRead*', async (route) => {
			await route.fulfill({
				status: 403,
				contentType: 'application/json',
				body: JSON.stringify({ message: 'Cross-site POST form submissions are forbidden' })
			});
		});
		await page.getByRole('button', { name: /Mark selected as read/i }).click();
		await expect(page.getByRole('alert')).toContainText(/Cross-site POST form submissions/i);
		await expect(page.locator('#msg-search')).toHaveValue('Grace');
		await expect(page.locator('#select-msg-msg-err-test-1')).toBeChecked();
		await page.unroute('**/admin/messages?/bulkMarkRead*');

		// Simulate 500 server error when expanding an unread row triggers auto-read
		await page.route('**/admin/messages?/toggleRead*', async (route) => {
			await route.fulfill({
				status: 500,
				contentType: 'application/json',
				body: JSON.stringify({ type: 'error', status: 500, error: { message: 'Temporary outage' } })
			});
		});
		await page.locator('summary.msg-summary', { hasText: 'Grace Hopper' }).click();
		await expect(page.getByRole('alert')).toContainText(/Temporary outage/i);
		await expect(page.locator('#msg-search')).toHaveValue('Grace');
		await expect(page.locator('#select-msg-msg-err-test-1')).toBeChecked();
		await page.unroute('**/admin/messages?/toggleRead*');
	} finally {
		writeFileSync(dataFile, beforeJson);
	}
});

test('/admin top-bar theme toggle switches light and dark cleanly with zero Axe violations', async ({
	page
}) => {
	await page.emulateMedia({ colorScheme: 'light' });
	await page.goto('/admin/login');
	await page.getByRole('button', { name: /Local Dev Sign-In/i }).click();
	await expect(page).toHaveURL(/\/admin$/);

	const themeSwitch = page.locator('header.admin-bar').getByRole('switch', {
		name: /Toggle color theme/i
	});
	await expect(themeSwitch).toBeVisible();
	await expect(themeSwitch).toHaveAttribute('aria-checked', 'false');

	await themeSwitch.click();
	await expect(themeSwitch).toHaveAttribute('aria-checked', 'true');
	const metaDark = await page.locator('meta[name="color-scheme"]').getAttribute('content');
	expect(metaDark).toBe('dark');

	const axeDark = await new AxeBuilder({ page })
		.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
		.analyze();
	expect(axeDark.violations).toEqual([]);

	await themeSwitch.click();
	await expect(themeSwitch).toHaveAttribute('aria-checked', 'false');
	const metaBack = await page.locator('meta[name="color-scheme"]').getAttribute('content');
	expect(metaBack).toBe('light dark');

	const axeLight = await new AxeBuilder({ page })
		.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
		.analyze();
	expect(axeLight.violations).toEqual([]);
});

test('admin can attach and reorder tech stack on project creation, reorder cards and nested lists, and optimize or keep raw image uploads', async ({
	page
}) => {
	await page.goto('/admin/login');
	await page.getByRole('button', { name: /Local Dev Sign-In/i }).click();
	await expect(page).toHaveURL(/\/admin$/);

	// 1. F2 nested highlights reorder on /admin
	const firstHlTitleBefore = await page.locator('#hl-ten-0').inputValue();
	const secondHlTitleBefore = await page.locator('#hl-ten-1').inputValue();
	try {
		await page.getByRole('button', { name: 'Move highlight 2 up' }).click();
		await expect(page.locator('#hl-ten-0')).toHaveValue(secondHlTitleBefore);
		await expect(page.locator('#hl-ten-1')).toHaveValue(firstHlTitleBefore);
		await page.getByRole('button', { name: /Publish Profile Changes/i }).click();
		await expect(page.getByRole('status')).toContainText(/Saved to store/i);
		await page.reload();
		await expect(page.locator('#hl-ten-0')).toHaveValue(secondHlTitleBefore);
	} finally {
		if ((await page.locator('#hl-ten-0').inputValue()) !== firstHlTitleBefore) {
			await page.getByRole('button', { name: 'Move highlight 2 up' }).click();
			await page.getByRole('button', { name: /Publish Profile Changes/i }).click();
			await expect(page.getByRole('status')).toContainText(/Saved to store/i);
		}
	}

	// 2. F1 create project with tech stack + reorder selected tech + F2 moveProject
	await page.goto('/admin/projects');
	const createCard = page.locator('article.card', { hasText: 'Add New Project' });
	const createTech = createCard.locator('fieldset.tech-editor');

	try {
		await createCard.locator('#new-id').fill('plan4-demo');
		await createCard.locator('#new-title').fill('Plan 4 Demo');
		await createCard.locator('#new-en').fill('Demo project created with ordered tech stack.');
		await createCard.locator('#new-fi').fill('Demoprojekti järjestetyllä teknologiastackilla.');

		for (const techName of ['Docker', 'Svelte']) {
			await createTech.getByRole('searchbox', { name: /Add technology/i }).fill(techName);
			await createTech
				.locator('.tech-results')
				.getByRole('button', { name: techName, exact: true })
				.first()
				.click();
		}
		await expect(createTech.locator('.tech-selected li')).toHaveCount(2);
		// Move Svelte above Docker before creating
		await createTech.getByRole('button', { name: 'Move Svelte up' }).click();
		const selectedNames = await createTech
			.locator('.tech-selected input[name="techName"]')
			.evaluateAll((els) => els.map((el) => (el as HTMLInputElement).value));
		expect(selectedNames).toEqual(['Svelte', 'Docker']);

		await createCard.getByRole('button', { name: 'Create Project' }).click();
		await expect(page.getByRole('status')).toContainText(/Project "Plan 4 Demo" created/i);
		// Create form tech stack resets cleanly
		await expect(createTech.locator('.tech-selected li')).toHaveCount(0);

		// Move "Plan 4 Demo" to position #1 (above Sanakenno and any existing draft projects)
		const demoCard = page.locator('article.card', { hasText: 'Plan 4 Demo' }).first();
		const posBadge = demoCard.locator('.card-pos');
		let pos = Number((await posBadge.textContent())?.replace('#', '') ?? '1');
		while (pos > 1) {
			await demoCard.getByRole('button', { name: 'Move Plan 4 Demo up' }).click();
			pos -= 1;
			await expect(posBadge).toHaveText(`#${pos}`);
		}
		await expect(page.getByRole('status')).toContainText(/Reordered project "Plan 4 Demo"/i);

		await page.goto('/projects');
		const headings = await page
			.locator('article.showcase-card h2')
			.evaluateAll((els) => els.map((el) => el.textContent?.trim()));
		expect(headings[0]).toBe('Plan 4 Demo');
		const demoTechLabels = await page
			.locator('article.showcase-card')
			.first()
			.locator('ul.tech-stack .tech')
			.evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')));
		expect(demoTechLabels).toEqual(['Svelte', 'Docker']);

		// 3. F3 client-side WebP optimization (oversized 2600x1300 PNG -> WebP <= 2400px) & opt-out raw PNG
		await page.goto('/admin/projects');
		const demoCardAgain = page.locator('article.card', { hasText: 'Plan 4 Demo' }).first();
		const bigPng = makeSolidPng(2600, 1300, [42, 92, 140]);

		await demoCardAgain.locator('#img-file-plan4-demo').setInputFiles({
			name: 'oversized-hero.png',
			mimeType: 'image/png',
			buffer: bigPng
		});
		await demoCardAgain.locator('#alt-en-plan4-demo').fill('Optimized WebP');
		await demoCardAgain.locator('#alt-fi-plan4-demo').fill('Optimoitu WebP');
		await demoCardAgain.locator('#cap-en-plan4-demo').fill('Optimized WebP');
		await demoCardAgain.locator('#cap-fi-plan4-demo').fill('Optimoitu WebP');
		await demoCardAgain.getByRole('button', { name: /Upload Image/i }).click();
		await expect(demoCardAgain.locator('.img-card')).toHaveCount(1);

		const webpSrc = await demoCardAgain
			.locator('.img-card')
			.first()
			.locator('img')
			.getAttribute('src');
		expect(webpSrc).toMatch(/\.webp$/);
		const naturalWidth = await demoCardAgain
			.locator('.img-card')
			.first()
			.locator('img')
			.evaluate((img: HTMLImageElement) => img.naturalWidth);
		expect(naturalWidth).toBeLessThanOrEqual(2400);
		expect(naturalWidth).toBe(2400);

		// Uncheck optimization and upload a raw PNG -> keeps .png extension
		const optCheckbox = demoCardAgain.getByLabel(/Optimize before upload/i);
		await expect(optCheckbox).toBeChecked();
		await optCheckbox.uncheck();
		await demoCardAgain.locator('#img-file-plan4-demo').setInputFiles({
			name: 'raw-shot.png',
			mimeType: 'image/png',
			buffer: makeSolidPng(400, 250, [180, 60, 40])
		});
		await demoCardAgain.locator('#alt-en-plan4-demo').fill('Raw PNG');
		await demoCardAgain.locator('#alt-fi-plan4-demo').fill('Raaka PNG');
		await demoCardAgain.locator('#cap-en-plan4-demo').fill('Raw PNG');
		await demoCardAgain.locator('#cap-fi-plan4-demo').fill('Raaka PNG');
		await demoCardAgain.getByRole('button', { name: /Upload Image/i }).click();
		await expect(demoCardAgain.locator('.img-card')).toHaveCount(2);

		const rawSrc = await demoCardAgain
			.locator('.img-card')
			.nth(1)
			.locator('img')
			.getAttribute('src');
		expect(rawSrc).toMatch(/\.png$/);
	} finally {
		await page.goto('/admin/projects');
		const cleanupCard = page.locator('article.card', { hasText: 'Plan 4 Demo' });
		if ((await cleanupCard.count()) > 0) {
			await cleanupCard
				.first()
				.getByRole('button', { name: /Delete project/i })
				.click();
			await page.locator('dialog[open]').getByRole('button', { name: 'Delete' }).click();
			await expect(page.getByRole('status')).toContainText(/Deleted project "plan4-demo"/i);
		}
	}

	// 4. F2 stack layer & nested entry reordering on /admin/stack
	await page.goto('/admin/stack');
	const stackCards = page.locator('article.card');
	const firstLayerCat = await stackCards.nth(0).locator('input[name="categoryEn"]').inputValue();
	const secondLayerCat = await stackCards.nth(1).locator('input[name="categoryEn"]').inputValue();
	try {
		await stackCards
			.nth(1)
			.getByRole('button', { name: `Move ${secondLayerCat} up` })
			.click();
		await expect(page.getByRole('status')).toContainText(
			new RegExp(`Reordered stack group "${secondLayerCat}"`, 'i')
		);
		await expect(stackCards.nth(0).locator('input[name="categoryEn"]')).toHaveValue(secondLayerCat);

		// Nested entry reorder inside a multi-entry layer ("Interface")
		const multiEntryCard = page.locator('article.card', { hasText: '(interface)' });
		const entry0Before = await multiEntryCard
			.locator('fieldset .sub-card')
			.nth(0)
			.locator('input')
			.first()
			.inputValue();
		const entry1Before = await multiEntryCard
			.locator('fieldset .sub-card')
			.nth(1)
			.locator('input')
			.first()
			.inputValue();
		await multiEntryCard.getByRole('button', { name: 'Move entry 2 up' }).click();
		await expect(
			multiEntryCard.locator('fieldset .sub-card').nth(0).locator('input').first()
		).toHaveValue(entry1Before);
		// Restore nested entry back before restoring layer order
		await multiEntryCard.getByRole('button', { name: 'Move entry 2 up' }).click();
		await expect(
			multiEntryCard.locator('fieldset .sub-card').nth(0).locator('input').first()
		).toHaveValue(entry0Before);
	} finally {
		const currentFirst = await stackCards.nth(0).locator('input[name="categoryEn"]').inputValue();
		if (currentFirst !== firstLayerCat) {
			await stackCards
				.nth(1)
				.getByRole('button', { name: `Move ${firstLayerCat} up` })
				.click();
			await expect(page.getByRole('status')).toContainText(/Reordered stack group/i);
		}
	}

	// 5. F2 gallery photo reordering on /admin/gallery
	await page.goto('/admin/gallery');
	try {
		for (const label of ['Photo Alpha', 'Photo Beta']) {
			const before = await page.locator('article.photo-card').count();
			await page.locator('#g-file').setInputFiles({
				name: `${label.toLowerCase().replace(/\s+/g, '-')}.png`,
				mimeType: 'image/png',
				buffer: makeSolidPng(300, 200, [50, 120, 90])
			});
			await page.locator('#g-title-en').fill(label);
			await page.locator('#g-title-fi').fill(label);
			await page.getByRole('button', { name: /Upload Photo/i }).click();
			await expect(page.locator('article.photo-card')).toHaveCount(before + 1);
		}

		const betaCard = page.locator('article.photo-card', { hasText: 'Photo Beta' }).first();
		await betaCard.getByRole('button', { name: 'Move Photo Beta up' }).click();
		await expect(page.getByRole('status')).toContainText(/Reordered "Photo Beta"/i);
		await expect(page.locator('article.photo-card').first()).toContainText('Photo Beta');
	} finally {
		await page.goto('/admin/gallery');
		let remaining = await page.locator('article.photo-card').count();
		while (remaining > 0) {
			await page
				.locator('article.photo-card')
				.first()
				.getByRole('button', { name: /^Delete$/i })
				.click();
			await page.locator('dialog[open]').getByRole('button', { name: 'Delete' }).click();
			await expect(page.locator('article.photo-card')).toHaveCount(remaining - 1);
			remaining -= 1;
		}
	}
});
