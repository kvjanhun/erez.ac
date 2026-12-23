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
	ihdr[8] = 8; // bit depth
	ihdr[9] = 2; // RGB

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

test('public 1:3 / 2:3 folio renders cleanly across all views and EN/FI locales', async ({
	page
}) => {
	const errors: string[] = [];
	page.on('pageerror', (err) => errors.push(err.message));

	const docResp = await page.goto('/');
	expect(docResp?.headers()['content-security-policy']).toContain("frame-ancestors 'none'");
	expect(docResp?.headers()['x-frame-options']).toBe('DENY');
	await expect(page.locator('html')).toHaveAttribute('lang', 'en');
	await expect(page.getByRole('heading', { level: 1, name: 'Konsta Janhunen' })).toBeVisible();
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/$/);
	await expect(page.locator('link[rel="alternate"][hreflang="fi"]')).toHaveAttribute(
		'href',
		/\/fi$/
	);

	// Domain link keeps full text and colors the dot with the bright accent token
	const domainTag = page.locator('.left-anchor .domain-tag');
	await expect(domainTag).toHaveText('erez.ac');
	const domainDot = domainTag.locator('.domain-dot');
	await expect(domainDot).toHaveText('.');
	const dotColors = await domainDot.evaluate((el) => {
		const parent = el.parentElement;
		const probe = document.createElement('span');
		probe.style.color = 'var(--accent)';
		document.body.appendChild(probe);
		const accentColor = getComputedStyle(probe).color;
		probe.remove();
		return {
			dotColor: getComputedStyle(el).color,
			parentColor: parent ? getComputedStyle(parent).color : '',
			accentColor
		};
	});
	expect(dotColors.dotColor).toBe(dotColors.accentColor);
	expect(dotColors.dotColor).not.toBe(dotColors.parentColor);

	// Verify EN left-panel chapter titles, subtitles, and CodeXmlIcon on Projects
	const enOverviewLink = page.locator('.left-anchor a[href="/"].chapter-card');
	await expect(enOverviewLink.locator('.chapter-title')).toHaveText('Overview');
	await expect(enOverviewLink.locator('.chapter-hint')).toHaveText('About my approach');

	const enProjectsLink = page.locator('.left-anchor a[href="/projects"].chapter-card');
	await expect(enProjectsLink.locator('.chapter-title')).toHaveText('Projects');
	await expect(enProjectsLink.locator('.chapter-hint')).toHaveText('Selected work of mine');
	await expect(enProjectsLink.locator('.chapter-icon svg path[opacity=".5"]')).toHaveCount(1);

	const enContactLink = page.locator('.left-anchor a[href="/contact"].chapter-card');
	await expect(enContactLink.locator('.chapter-title')).toHaveText('Message me');
	await expect(enContactLink.locator('.chapter-hint')).toHaveText('Send a private message');
	await expect(page.locator('.quick-jump a[href="/projects"]')).toContainText('Explore Projects');

	// Navigate via integrated left-panel chapter selectors
	await enProjectsLink.click();
	await expect(page).toHaveURL(/\/projects$/);
	await expect(page).toHaveTitle('Projects — Konsta Janhunen');
	await expect(page.locator('main h1.visually-hidden')).toHaveText('Projects');
	await expect(page.getByRole('heading', { name: 'Sanakenno' })).toBeVisible();

	await page.getByRole('link', { name: /Tech Stack/i }).click();
	await expect(page).toHaveURL(/\/stack$/);
	await expect(page.getByText('SvelteKit & React')).toBeVisible();

	// Bilingual switch to Finnish preserves current section and updates left-panel chapter copy
	await page.getByRole('link', { name: /Switch to Finnish/i }).click();
	await expect(page).toHaveURL(/\/fi\/stack$/);
	await expect(page.locator('html')).toHaveAttribute('lang', 'fi');
	await expect(page.getByRole('heading', { name: /Työkalut joihin luotan/i })).toBeVisible();

	const fiOverviewLink = page.locator('.left-anchor a[href="/fi"].chapter-card');
	await expect(fiOverviewLink.locator('.chapter-title')).toHaveText('Yleiskatsaus');
	await expect(fiOverviewLink.locator('.chapter-hint')).toHaveText('Lyhyesti työtavoistani');

	const fiProjectsLink = page.locator('.left-anchor a[href="/fi/projects"].chapter-card');
	await expect(fiProjectsLink.locator('.chapter-title')).toHaveText('Projektit');
	await expect(fiProjectsLink.locator('.chapter-hint')).toHaveText(
		'Esittelyssä valikoituja töitäni'
	);

	const fiContactLink = page.locator('.left-anchor a[href="/fi/contact"].chapter-card');
	await expect(fiContactLink.locator('.chapter-title')).toHaveText('Lähetä viesti');
	await expect(fiContactLink.locator('.chapter-hint')).toHaveText('Ota yhteyttä yksityisesti');

	// Theme light switch updates <meta name="color-scheme">
	const metaBefore = await page.locator('meta[name="color-scheme"]').getAttribute('content');
	const themeSwitch = page.getByRole('switch', { name: /Tumma tila/i });
	await themeSwitch.click();
	const metaAfter = await page.locator('meta[name="color-scheme"]').getAttribute('content');
	expect(metaAfter).not.toBe(metaBefore);

	// Contact form submits cleanly via headless ALTCHA + server action and blocks password-manager login prompts
	await fiContactLink.click();
	await expect(page).toHaveURL(/\/fi\/contact$/);
	await expect(page).toHaveTitle('Viesti — Konsta Janhunen');
	await expect(page.locator('main .privacy-note')).toContainText(
		'Viestit ovat yksityisiä ja vain minä voin lukea ne.'
	);
	await expect(page.getByText('hello@erez.ac').first()).toBeVisible();
	await expect(page.locator('main')).not.toContainText('hello@erez.ac');
	await expect(page.locator('#msg-hint')).toHaveText('Enintään 500 merkkiä.');
	await expect(page.getByLabel(/Yhteystietosi/)).toHaveAttribute('data-1p-ignore', '');
	await expect(page.locator('#msg-counter')).toHaveText('0 / 500');
	// Name is optional; contact accepts @handle without strict email validation
	await page.getByLabel(/Yhteystietosi/).fill('@playwright_sender');
	await page.getByLabel(/Viesti/).fill('Hello from Playwright end-to-end verification!');
	await expect(page.locator('#msg-counter')).toHaveText('46 / 500');
	await page.getByRole('button', { name: /Lähetä viesti/i }).click();
	await expect(page.getByRole('status')).toContainText(/Viesti lähetetty/i);

	// Successful submit resets native form interaction state so empty required fields do not show red :user-invalid borders
	const nameInput = page.locator('#contact-sender-name');
	const contactInput = page.locator('#contact-reply-channel');
	const messageInput = page.locator('#contact-message-body');
	await expect(contactInput).toHaveValue('');
	await expect(messageInput).toHaveValue('');
	await expect(page.locator('#msg-counter')).toHaveText('0 / 500');
	await expect(contactInput).toHaveAttribute('aria-invalid', 'false');
	await expect(messageInput).toHaveAttribute('aria-invalid', 'false');

	const postSubmitState = await page.evaluate(() => {
		const nameEl = document.querySelector<HTMLInputElement>('#contact-sender-name');
		const contactEl = document.querySelector<HTMLInputElement>('#contact-reply-channel');
		const messageEl = document.querySelector<HTMLTextAreaElement>('#contact-message-body');
		if (!nameEl || !contactEl || !messageEl) return null;
		return {
			contactUserInvalid: contactEl.matches(':user-invalid'),
			messageUserInvalid: messageEl.matches(':user-invalid'),
			nameBorder: getComputedStyle(nameEl).borderTopColor,
			contactBorder: getComputedStyle(contactEl).borderTopColor,
			messageBorder: getComputedStyle(messageEl).borderTopColor
		};
	});
	expect(postSubmitState).not.toBeNull();
	expect(postSubmitState?.contactUserInvalid).toBe(false);
	expect(postSubmitState?.messageUserInvalid).toBe(false);
	expect(postSubmitState?.contactBorder).toBe(postSubmitState?.nameBorder);
	expect(postSubmitState?.messageBorder).toBe(postSubmitState?.nameBorder);

	// Focusing and blurring a reset required field without editing must keep it neutral
	await contactInput.focus();
	await contactInput.blur();
	expect(await contactInput.evaluate((el) => el.matches(':user-invalid'))).toBe(false);

	// Attempting to submit again while empty must still flag required fields via :user-invalid
	await page.getByRole('button', { name: /Lähetä viesti/i }).click();
	const emptySubmitState = await page.evaluate(() => {
		const nameEl = document.querySelector<HTMLInputElement>('#contact-sender-name');
		const contactEl = document.querySelector<HTMLInputElement>('#contact-reply-channel');
		const messageEl = document.querySelector<HTMLTextAreaElement>('#contact-message-body');
		if (!nameEl || !contactEl || !messageEl) return null;
		return {
			contactUserInvalid: contactEl.matches(':user-invalid'),
			messageUserInvalid: messageEl.matches(':user-invalid'),
			nameBorder: getComputedStyle(nameEl).borderTopColor,
			contactBorder: getComputedStyle(contactEl).borderTopColor,
			messageBorder: getComputedStyle(messageEl).borderTopColor
		};
	});
	expect(emptySubmitState?.contactUserInvalid).toBe(true);
	expect(emptySubmitState?.messageUserInvalid).toBe(true);
	expect(emptySubmitState?.contactBorder).not.toBe(emptySubmitState?.nameBorder);
	expect(emptySubmitState?.messageBorder).not.toBe(emptySubmitState?.nameBorder);

	expect(errors).toEqual([]);
});

test('light-switch toggles match in style, follow system theme by default, and left footer has no divider', async ({
	page
}) => {
	// Dark system preference is picked up by default
	await page.emulateMedia({ colorScheme: 'dark' });
	await page.goto('/');
	await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'light dark');

	const langSwitch = page.getByRole('link', { name: /Switch to Finnish/i });
	const themeSwitch = page.getByRole('switch', { name: 'Dark mode' });
	await expect(themeSwitch).toHaveAttribute('aria-checked', 'true');

	// Both switches share identical light-switch geometry
	const langBox = await langSwitch.boundingBox();
	const themeBox = await themeSwitch.boundingBox();
	expect(langBox).not.toBeNull();
	expect(themeBox).not.toBeNull();
	if (langBox && themeBox) {
		expect(Math.abs(langBox.height - themeBox.height)).toBeLessThanOrEqual(1);
		expect(Math.abs(langBox.width - themeBox.width)).toBeLessThanOrEqual(2);
	}

	// Flipping dark -> light pins explicit light override; flipping back restores system default
	await themeSwitch.click();
	await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'light');
	await expect(themeSwitch).toHaveAttribute('aria-checked', 'false');

	await themeSwitch.click();
	await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'light dark');
	await expect(themeSwitch).toHaveAttribute('aria-checked', 'true');

	// Light system preference is picked up by default
	await page.emulateMedia({ colorScheme: 'light' });
	await page.reload();
	await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'light dark');
	await expect(themeSwitch).toHaveAttribute('aria-checked', 'false');

	// No divider line above bottom links on left pane
	const footerBorderTop = await page
		.locator('.slab-footer')
		.evaluate((el) => getComputedStyle(el).borderTopWidth);
	expect(footerBorderTop).toBe('0px');

	// Left-pane chapter selection links match resting borderless style of footer links
	const inactiveChapterBorder = await page
		.locator('.chapter-card:not([aria-current="page"])')
		.first()
		.evaluate((el) => getComputedStyle(el).borderTopColor);
	expect(inactiveChapterBorder).toBe('rgba(0, 0, 0, 0)');

	// Light switches keep a muted dark thumb and apply accent color to active text/icon
	const thumbBg = await langSwitch
		.locator('.switch-thumb')
		.evaluate((el) => getComputedStyle(el).backgroundColor);
	const activeOptColor = await langSwitch
		.locator('.switch-opt-start')
		.evaluate((el) => getComputedStyle(el).color);
	expect(thumbBg).toBe('rgb(30, 36, 44)');
	expect(activeOptColor).toBe('rgb(235, 111, 71)');
});

test('copied email toast matches theme, appears near copy button, and passes WCAG A/AA', async ({
	page,
	context
}) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);

	const cases = [
		{
			name: 'desktop light',
			viewport: { width: 1280, height: 800 },
			colorScheme: 'light' as const
		},
		{ name: 'desktop dark', viewport: { width: 1280, height: 800 }, colorScheme: 'dark' as const },
		{ name: 'mobile light', viewport: { width: 390, height: 844 }, colorScheme: 'light' as const },
		{ name: 'mobile dark', viewport: { width: 390, height: 844 }, colorScheme: 'dark' as const }
	];

	for (const tc of cases) {
		await page.setViewportSize(tc.viewport);
		await page.emulateMedia({ colorScheme: tc.colorScheme });
		await page.goto('/');

		const copyBtn = page.locator('.copy-email-btn');
		await copyBtn.click();

		const toast = page.locator('.copy-toast');
		await expect(toast).toBeVisible();
		await expect(toast).toContainText('Copied email address');

		// Toast uses active theme surface color rather than dark slab color in light mode
		const toastBg = await toast.evaluate((el) => getComputedStyle(el).backgroundColor);
		const expectedBg = tc.colorScheme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(19, 22, 26)';
		expect(toastBg, `toast background in ${tc.name}`).toBe(expectedBg);

		// Toast sits directly above / near the copy button and stays inside the viewport
		const btnBox = await copyBtn.boundingBox();
		const toastBox = await toast.boundingBox();
		expect(btnBox).not.toBeNull();
		expect(toastBox).not.toBeNull();
		if (btnBox && toastBox) {
			const verticalGap = btnBox.y - (toastBox.y + toastBox.height);
			expect(verticalGap, `toast vertical gap in ${tc.name}`).toBeGreaterThanOrEqual(0);
			expect(verticalGap, `toast vertical gap in ${tc.name}`).toBeLessThanOrEqual(24);
			expect(toastBox.x, `toast left bound in ${tc.name}`).toBeGreaterThanOrEqual(0);
			expect(toastBox.x + toastBox.width, `toast right bound in ${tc.name}`).toBeLessThanOrEqual(
				tc.viewport.width
			);
			const horizontalDistance = Math.abs(
				toastBox.x + toastBox.width / 2 - (btnBox.x + btnBox.width / 2)
			);
			expect(horizontalDistance, `toast horizontal proximity in ${tc.name}`).toBeLessThanOrEqual(
				140
			);
		}

		// Accessible contrast & semantics once toast fade-in settles
		await expect(toast).toHaveCSS('opacity', '1');
		const axe = await new AxeBuilder({ page })
			.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
			.analyze();
		expect(axe.violations, `Axe violations with copy toast open (${tc.name})`).toEqual([]);
	}
});

test('contact form removes email boxes/third-party text and places char counter on the lower hint row', async ({
	page
}) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto('/contact');

	const main = page.locator('main');
	await expect(main).not.toContainText('hello@erez.ac');
	await expect(main).not.toContainText(/Or email directly/i);
	await expect(main).not.toContainText(/third-party/i);
	await expect(page.locator('#msg-hint')).toHaveText('Up to 500 characters.');

	const labelBox = await page.locator('label[for="contact-message-body"]').boundingBox();
	const hintBox = await page.locator('#msg-hint').boundingBox();
	const counterBox = await page.locator('#msg-counter').boundingBox();
	const textareaBox = await page.locator('#contact-message-body').boundingBox();

	expect(labelBox && hintBox && counterBox && textareaBox).toBeTruthy();
	if (labelBox && hintBox && counterBox && textareaBox) {
		// Counter aligns horizontally on the lower hint row (below Message label, above textarea)
		expect(counterBox.y).toBeGreaterThan(labelBox.y + labelBox.height - 2);
		expect(Math.abs(counterBox.y - hintBox.y)).toBeLessThanOrEqual(10);
		expect(counterBox.y + counterBox.height).toBeLessThanOrEqual(textareaBox.y);
		expect(counterBox.x).toBeGreaterThan(hintBox.x);
	}
});

test('contact form handles unexpected 403/server errors cleanly without unhandled rejections or stuck submit state', async ({
	page
}) => {
	const pageErrors: string[] = [];
	page.on('pageerror', (err) => pageErrors.push(err.message));

	const submittedAltchaPayloads: string[] = [];
	await page.route('**/contact', async (route) => {
		if (route.request().method() !== 'POST') {
			await route.continue();
			return;
		}
		const body = new URLSearchParams(route.request().postData() ?? '');
		submittedAltchaPayloads.push(body.get('altcha') ?? '');
		await route.fulfill({
			status: 403,
			contentType: 'application/json',
			body: JSON.stringify({ message: 'Cross-site POST form submissions are forbidden' })
		});
	});

	await page.goto('/contact');
	await page.getByLabel(/How to reach you/i).fill('visitor@example.com');
	await page.getByLabel(/^Message/i).fill('Checking error resilience when origin mismatches.');

	const submitBtn = page.getByRole('button', { name: /Send Message/i });
	await submitBtn.click();

	await expect(page.getByRole('alert')).toContainText(/Could not send your message right now/i);
	await expect(submitBtn).toBeEnabled();
	await expect(page.getByLabel(/How to reach you/i)).toHaveValue('visitor@example.com');
	await expect(page.getByLabel(/^Message/i)).toHaveValue(
		'Checking error resilience when origin mismatches.'
	);

	// Retrying solves a fresh ALTCHA challenge instead of reusing a stale payload
	await submitBtn.click();
	await expect(page.getByRole('alert')).toContainText(/Could not send your message right now/i);
	await expect(submitBtn).toBeEnabled();
	expect(submittedAltchaPayloads).toHaveLength(2);
	expect(submittedAltchaPayloads[0]).toBeTruthy();
	expect(submittedAltchaPayloads[1]).toBeTruthy();
	expect(submittedAltchaPayloads[1]).not.toBe(submittedAltchaPayloads[0]);

	// Switching to Finnish via client-side locale toggle clears the stale English alert cleanly
	await page.getByRole('link', { name: /Switch to Finnish/i }).click();
	await expect(page).toHaveURL(/\/fi\/contact$/);
	await expect(page.getByRole('alert')).toHaveCount(0);
	await page.getByLabel(/Yhteystietosi/).fill('@fi_visitor');
	await page.getByLabel(/Viesti/).fill('Testataan virhetilanteen käsittelyä.');
	await page.getByRole('button', { name: /Lähetä viesti/i }).click();
	await expect(page.getByRole('alert')).toContainText(/Viestin lähetys epäonnistui juuri nyt/i);
	await expect(page.getByRole('button', { name: /Lähetä viesti/i })).toBeEnabled();

	expect(pageErrors).toEqual([]);
});

test('all right-pane views and admin panel share a uniform surface language in light and dark modes', async ({
	page
}) => {
	await page.setViewportSize({ width: 1280, height: 800 });

	const routes = [
		{ path: '/', card: '.highlight-strip', recessed: null },
		{ path: '/projects', card: '.showcase-card', recessed: '.fallback-plate' },
		{ path: '/stack', card: '.stack-ledger', recessed: null },
		{ path: '/contact', card: '.msg-shell', recessed: '#contact-message-body' },
		{ path: '/privacy', card: '.notice-ledger', recessed: null },
		{ path: '/licenses', card: '.license-ledger', recessed: '.license-badge' }
	];

	for (const colorScheme of ['light', 'dark'] as const) {
		await page.emulateMedia({ colorScheme });
		const expectedSurface = colorScheme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(19, 22, 26)';
		const expectedRecessed = colorScheme === 'light' ? 'rgb(244, 240, 232)' : 'rgb(13, 15, 18)';

		for (const r of routes) {
			await page.goto(r.path);
			const cardStyle = await page
				.locator(r.card)
				.first()
				.evaluate((el) => {
					const s = getComputedStyle(el);
					return { bg: s.backgroundColor, radius: s.borderRadius, borderWidth: s.borderTopWidth };
				});
			expect(cardStyle, `card surface on ${r.path} (${colorScheme})`).toEqual({
				bg: expectedSurface,
				radius: '12px',
				borderWidth: '1px'
			});

			if (r.recessed) {
				const recBg = await page
					.locator(r.recessed)
					.first()
					.evaluate((el) => getComputedStyle(el).backgroundColor);
				expect(recBg, `recessed surface on ${r.path} (${colorScheme})`).toBe(expectedRecessed);
			}
		}

		// Admin login & studio cards use the same unified surface tokens
		await page.goto('/admin/login');
		const loginCardBg = await page
			.locator('.login-card')
			.evaluate((el) => getComputedStyle(el).backgroundColor);
		expect(loginCardBg, `admin login card (${colorScheme})`).toBe(expectedSurface);
	}

	await page.emulateMedia({ colorScheme: 'light' });
	await page.goto('/admin/login');
	await page.getByRole('button', { name: /Local Dev Sign-In/i }).click();
	await expect(page).toHaveURL(/\/admin$/);

	for (const colorScheme of ['light', 'dark'] as const) {
		await page.emulateMedia({ colorScheme });
		const expectedSurface = colorScheme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(19, 22, 26)';
		const expectedRecessed = colorScheme === 'light' ? 'rgb(244, 240, 232)' : 'rgb(13, 15, 18)';

		const adminCardBg = await page
			.locator('.admin-shell .card')
			.first()
			.evaluate((el) => getComputedStyle(el).backgroundColor);
		const adminInputBg = await page
			.locator('.admin-shell #name')
			.evaluate((el) => getComputedStyle(el).backgroundColor);
		expect(adminCardBg, `admin card (${colorScheme})`).toBe(expectedSurface);
		expect(adminInputBg, `admin input (${colorScheme})`).toBe(expectedRecessed);
	}
});

test('privacy notice and open-source licenses pages work bilingually and link from overview and contact', async ({
	page
}) => {
	// Overview right pane exposes Privacy & Licenses (no dot separator) while left footer stays clean single-row
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto('/');
	await expect(page.locator('.left-anchor')).not.toContainText(/Privacy|Licenses/);
	const overviewMeta = page.locator('main .overview-meta');
	await expect(overviewMeta).not.toContainText('·');
	await expect(overviewMeta.getByRole('link', { name: 'Privacy' })).toHaveAttribute(
		'href',
		'/privacy'
	);
	await expect(overviewMeta.getByRole('link', { name: 'Licenses' })).toHaveAttribute(
		'href',
		'/licenses'
	);

	// Desktop: sits on the right side of the quick-jump CTA links, bottom-aligned; Mobile: wraps below them
	const desktopPlacement = await page.evaluate(() => {
		const jump = document.querySelector<HTMLElement>('.quick-jump')?.getBoundingClientRect();
		const meta = document.querySelector<HTMLElement>('.overview-meta')?.getBoundingClientRect();
		if (!jump || !meta) return null;
		return {
			toTheRight: meta.left >= jump.right,
			bottomAligned: Math.abs(meta.bottom - jump.bottom) <= 1
		};
	});
	expect(desktopPlacement).toEqual({ toTheRight: true, bottomAligned: true });

	await page.setViewportSize({ width: 390, height: 844 });
	const mobilePlacement = await page.evaluate(() => {
		const jump = document.querySelector<HTMLElement>('.quick-jump')?.getBoundingClientRect();
		const meta = document.querySelector<HTMLElement>('.overview-meta')?.getBoundingClientRect();
		if (!jump || !meta) return null;
		return { below: meta.top >= jump.bottom };
	});
	expect(mobilePlacement).toEqual({ below: true });
	await page.setViewportSize({ width: 1280, height: 800 });

	// Contact right pane shows updated privacy text and links only to Privacy notice (not Licenses)
	await page.goto('/contact');
	await expect(page.locator('main .privacy-note')).toContainText(
		'Messages are private and only readable by me.'
	);
	const privacyLink = page.locator('main').getByRole('link', { name: 'Privacy notice' });
	await expect(privacyLink).toHaveAttribute('href', '/privacy');
	await expect(page.locator('main').getByRole('link', { name: /Licenses/i })).toHaveCount(0);
	await privacyLink.click();

	await expect(page).toHaveURL(/\/privacy$/);
	await expect(page.getByRole('heading', { level: 1, name: 'Privacy Notice' })).toBeVisible();
	await expect(page.locator('main')).toContainText(/legitimate interest/i);
	await expect(page.locator('main')).toContainText(/sole admin/i);
	await expect(page.locator('main')).toContainText(/Google Cloud in the EU/i);
	await expect(page.locator('main')).toContainText(/12 months/i);
	await expect(page.locator('main')).toContainText(/tietosuoja\.fi/i);

	// Language switch preserves /privacy -> /fi/privacy
	await page.getByRole('link', { name: /Switch to Finnish/i }).click();
	await expect(page).toHaveURL(/\/fi\/privacy$/);
	await expect(page.getByRole('heading', { level: 1, name: 'Tietosuojaseloste' })).toBeVisible();
	await expect(page.locator('main')).toContainText(/oikeutettuun etuun/i);
	await expect(page.locator('main')).toContainText(/ainoana ylläpitäjänä/i);
	await expect(page.locator('main')).toContainText(/12 kuukauden/i);

	// Finnish overview right pane links to /fi/licenses, which switches cleanly to /licenses
	await page.goto('/fi');
	await page.locator('main .overview-meta').getByRole('link', { name: 'Lisenssit' }).click();
	await expect(page).toHaveURL(/\/fi\/licenses$/);
	await expect(
		page.getByRole('heading', { level: 1, name: 'Avoimen lähdekoodin lisenssit' })
	).toBeVisible();

	await page.getByRole('link', { name: /Vaihda englanniksi/i }).click();
	await expect(page).toHaveURL(/\/licenses$/);
	await expect(page.getByRole('heading', { level: 1, name: 'Open-Source Licenses' })).toBeVisible();
	await expect(page.locator('main')).toContainText('Sora');
	await expect(page.locator('main')).toContainText('Plus Jakarta Sans');
	await expect(page.locator('main')).toContainText('JetBrains Mono');
	await expect(page.locator('main')).toContainText('Hugeicons');
	await expect(page.locator('main')).toContainText('Solar Icons');
	await expect(page.locator('main')).toContainText('Simple Icons');
	await expect(page.locator('main')).toContainText('ALTCHA');
	await expect(page.locator('main')).toContainText('@google-cloud/firestore');

	// Clicking an OFL-1.1 license badge expands the verbatim SIL OFL-1.1 license text
	const oflDetails = page.locator('#license-OFL-1\\.1');
	await expect(oflDetails).not.toHaveAttribute('open', '');
	await page.locator('.license-badge', { hasText: 'OFL-1.1' }).first().click();
	await expect(oflDetails).toHaveAttribute('open', '');
	await expect(oflDetails.locator('pre')).toContainText('SIL OPEN FONT LICENSE Version 1.1');

	// Direct hash deep-linking opens the matching license disclosure automatically
	await page.goto('/licenses#license-MIT');
	await expect(page.locator('#license-MIT')).toHaveAttribute('open', '');
});

test('left-pane section navigation never caches stale __data.json and anchors stage view transitions', async ({
	page
}) => {
	const dataCacheHeaders: Array<{ url: string; cacheControl: string | null }> = [];
	page.on('response', (response) => {
		if (response.url().includes('__data.json')) {
			dataCacheHeaders.push({
				url: response.url(),
				cacheControl: response.headers()['cache-control'] ?? null
			});
		}
	});

	const docResponse = await page.goto('/');
	expect(docResponse?.headers()['cache-control']).toBe('public, max-age=0, must-revalidate');

	const transitionTargets = await page.evaluate(() => {
		const rightStage = document.querySelector<HTMLElement>('.right-stage');
		const stageInner = document.querySelector<HTMLElement>('.stage-inner');
		return {
			rightStageName: rightStage ? getComputedStyle(rightStage).viewTransitionName : null,
			stageInnerName: stageInner ? getComputedStyle(stageInner).viewTransitionName : null
		};
	});
	expect(transitionTargets).toEqual({
		rightStageName: 'stage-pane',
		stageInnerName: 'none'
	});

	const leftNav = page.locator('.left-anchor');
	await leftNav.getByRole('link', { name: /Projects/i }).click();
	await expect(page).toHaveURL(/\/projects$/);
	await leftNav.getByRole('link', { name: /Message me/i }).click();
	await expect(page).toHaveURL(/\/contact$/);
	await leftNav.getByRole('link', { name: /Overview/i }).click();
	await expect(page).toHaveURL(/\/$/);

	expect(dataCacheHeaders.length).toBeGreaterThanOrEqual(3);
	for (const entry of dataCacheHeaders) {
		expect(entry.cacheControl, `expected no-store for ${entry.url}`).toBe('private, no-store');
	}
});

test('project tech stack shows instant unclipped name tooltips and colours icons on hover', async ({
	page
}) => {
	await page.goto('/projects');
	const card = page.locator('.showcase-card').first();
	await expect(card).toHaveCSS('overflow', 'visible');

	const techs = card.locator('.tech-stack .tech');
	await expect(techs).toHaveCount(4);
	await expect(page.getByRole('list', { name: 'Built with' })).toBeVisible();

	// Every icon renders inline SVG monochrome at rest
	for (const tech of await techs.all()) {
		await expect(tech.locator('svg path')).toHaveAttribute('d', /.+/);
	}
	const restColor = await techs.first().evaluate((el) => getComputedStyle(el).color);

	// First icon tooltip aligns flush-left so it never clips outside the card
	const firstTech = techs.first();
	await firstTech.hover();
	const firstTooltip = await firstTech.evaluate((el) => {
		const style = getComputedStyle(el, '::after');
		return { left: style.left, visibility: style.visibility };
	});
	expect(firstTooltip).toEqual({ left: '0px', visibility: 'visible' });

	// Hover reveals the tech name immediately and switches to its brand colour
	const react = page.getByRole('img', { name: 'React' });
	await react.hover();
	const tooltip = await react.evaluate((el) => {
		const style = getComputedStyle(el, '::after');
		return { content: style.content, visibility: style.visibility };
	});
	expect(tooltip).toEqual({ content: '"React"', visibility: 'visible' });
	await expect(react).not.toHaveCSS('color', restColor);

	// Keyboard focus shows the same tooltip, and Escape dismisses it
	const firebase = page.getByRole('img', { name: 'Firebase' });
	await firebase.focus();
	expect(await firebase.evaluate((el) => getComputedStyle(el, '::after').visibility)).toBe(
		'visible'
	);
	await page.keyboard.press('Escape');
	expect(await firebase.evaluate((el) => getComputedStyle(el, '::after').visibility)).toBe(
		'hidden'
	);

	// Finnish label
	await page.goto('/fi/projects');
	await expect(page.getByRole('list', { name: 'Toteutettu näillä' })).toBeVisible();

	// Canonical slugs and legacy keys serve SVG; unknown icon keys 404
	expect((await page.request.get('/tech-icons/react.svg')).headers()['content-type']).toContain(
		'image/svg+xml'
	);
	expect((await page.request.get('/tech-icons/turso.svg')).headers()['content-type']).toContain(
		'image/svg+xml'
	);
	expect(
		(await page.request.get('/tech-icons/logos:google-cloud.svg')).headers()['content-type']
	).toContain('image/svg+xml');
	expect((await page.request.get('/tech-icons/not-a-real-icon.svg')).status()).toBe(404);

	// Safari apple-touch-icon-precomposed.png resolves cleanly with identical PNG bytes
	const [touchIcon, precomposedIcon] = await Promise.all([
		page.request.get('/apple-touch-icon.png'),
		page.request.get('/apple-touch-icon-precomposed.png')
	]);
	expect(precomposedIcon.status()).toBe(200);
	expect(precomposedIcon.headers()['content-type']).toContain('image/png');
	expect((await precomposedIcon.body()).equals(await touchIcon.body())).toBe(true);
});

test('footer social links stay monochrome on hover while left-pane nav icons colour on hover and focus', async ({
	page
}) => {
	// Publish a LinkedIn profile URL so both social pills render, then restore in finally
	await page.goto('/admin/login');
	await page.getByRole('button', { name: /Local Dev Sign-In/i }).click();
	await page.goto('/admin');
	const original = await page.locator('#linkedinUrl').inputValue();
	const publish = async (url: string) => {
		await page.goto('/admin');
		await page.locator('#linkedinUrl').fill(url);
		await page.getByRole('button', { name: 'Publish Profile Changes' }).click();
		await expect(page.getByRole('status').first()).toBeVisible();
	};
	await publish('https://www.linkedin.com/in/erezac');

	try {
		await page.goto('/');

		const tokens = await page.evaluate(() => {
			const resolve = (expr: string) => {
				const probe = document.createElement('span');
				probe.style.color = expr;
				document.body.appendChild(probe);
				const color = getComputedStyle(probe).color;
				probe.remove();
				return color;
			};
			return {
				accent: resolve('var(--accent)'),
				slabInk: resolve('var(--slab-ink)'),
				slabMuted: resolve('var(--slab-muted)')
			};
		});

		// GitHub and LinkedIn keep a single monochrome icon and brighten only to --slab-ink on hover
		for (const label of ['GitHub', 'LinkedIn']) {
			const pill = page.locator('.social-pill', { hasText: label });
			await expect(pill.locator('svg')).toHaveCount(1);
			await expect(pill.locator('.brand-color')).toHaveCount(0);
			await pill.hover();
			await expect(pill).toHaveCSS('color', tokens.slabInk);
			await expect(pill.locator('svg')).toHaveCSS('color', tokens.slabInk);
		}

		// Left-pane nav links: active icon is two-colour, inactive icons start monochrome and bloom into two-colour on hover/focus
		const activeIcon = page.locator('.chapter-card[aria-current="page"] .chapter-icon');
		await expect(activeIcon).toHaveCSS('color', tokens.slabInk);
		await expect(activeIcon.locator('[opacity]').first()).toHaveCSS('fill', tokens.accent);

		const projectsLink = page.locator('.chapter-card', { hasText: 'Projects' });
		const projectsIcon = projectsLink.locator('.chapter-icon');
		const projectsSecondary = projectsIcon.locator('[opacity]').first();
		await expect(projectsIcon).toHaveCSS('color', tokens.slabMuted);
		await expect(projectsSecondary).toHaveCSS('fill', tokens.slabMuted);

		// Secondary duotone layer uses an explicit CSS fill at rest (not currentColor) so hover-out
		// interpolates directly from --accent to --slab-muted without flashing bright --slab-ink in Safari
		const whileIconInk = await projectsIcon.evaluate((icon) => {
			const prevColor = icon.style.color;
			const prevTransition = icon.style.transition;
			icon.style.transition = 'none';
			icon.style.color = 'var(--slab-ink)';
			try {
				const secondary = icon.querySelector('[opacity]');
				return {
					iconColor: getComputedStyle(icon).color,
					secondaryFill: secondary ? getComputedStyle(secondary).fill : null
				};
			} finally {
				icon.style.color = prevColor;
				icon.style.transition = prevTransition;
			}
		});
		expect(whileIconInk).toEqual({
			iconColor: tokens.slabInk,
			secondaryFill: tokens.slabMuted
		});

		await projectsLink.hover();
		await expect(projectsIcon).toHaveCSS('color', tokens.slabInk);
		await expect(projectsSecondary).toHaveCSS('fill', tokens.accent);

		// Move pointer away and verify keyboard focus also activates the two-colour split
		await page.locator('.domain-tag').hover();
		await expect(projectsIcon).toHaveCSS('color', tokens.slabMuted);
		await expect(projectsSecondary).toHaveCSS('fill', tokens.slabMuted);
		await projectsLink.focus();
		await expect(projectsIcon).toHaveCSS('color', tokens.slabInk);
		await expect(projectsSecondary).toHaveCSS('fill', tokens.accent);
	} finally {
		await publish(original);
	}
});

test('project image gallery shows truncated captions with expand icon, cycles images, zooms to 1:1 original size, and stays accessible across desktop and mobile', async ({
	page
}) => {
	const firstPng = makeSolidPng(1600, 1000, [34, 48, 66]);
	const secondPng = makeSolidPng(1400, 900, [184, 63, 26]);

	await page.goto('/admin/login');
	await page.getByRole('button', { name: /Local Dev Sign-In/i }).click();
	await expect(page).toHaveURL(/\/admin$/);

	await page.goto('/admin/projects');
	const sanakennoCard = page.locator('article.card', { hasText: 'Sanakenno' }).first();

	const uploadShot = async (shot: {
		name: string;
		buffer: Buffer;
		altEn: string;
		altFi: string;
		capEn: string;
		capFi: string;
	}) => {
		const before = await sanakennoCard.locator('.img-card').count();
		await sanakennoCard.locator('#img-file-sanakenno').setInputFiles({
			name: shot.name,
			mimeType: 'image/png',
			buffer: shot.buffer
		});
		await sanakennoCard.locator('#alt-en-sanakenno').fill(shot.altEn);
		await sanakennoCard.locator('#alt-fi-sanakenno').fill(shot.altFi);
		await sanakennoCard.locator('#cap-en-sanakenno').fill(shot.capEn);
		await sanakennoCard.locator('#cap-fi-sanakenno').fill(shot.capFi);
		await sanakennoCard.getByRole('button', { name: /Upload Image/i }).click();
		await expect(sanakennoCard.locator('.img-card')).toHaveCount(before + 1);
	};

	await uploadShot({
		name: 'shot-one.png',
		buffer: firstPng,
		altEn: 'Daily puzzle board overview',
		altFi: 'Päivittäinen pelilauta',
		capEn:
			'Daily puzzle board with synced streak progress, keyboard support, and clean responsive layout across screens',
		capFi:
			'Päivittäinen pelilauta synkronoiduilla putkilla, näppäimistötuella ja responsiivisella asettelulla'
	});

	await uploadShot({
		name: 'shot-two.png',
		buffer: secondPng,
		altEn: 'Archive calendar and word statistics',
		altFi: 'Arkistokalenteri ja sanastotilastot',
		capEn: 'Archive view showing past puzzles and word completion stats',
		capFi: 'Arkistonäkymä aiemmista peleistä ja tilastoista'
	});

	try {
		await page.setViewportSize({ width: 1280, height: 800 });
		await page.emulateMedia({ colorScheme: 'light' });
		await page.goto('/projects');

		// Thumbnails show truncated caption beginning + expand symbol instead of visible "Expand" text
		const triggers = page.locator('button.media-trigger');
		await expect(triggers).toHaveCount(2);
		// First project card's lead image boosts LCP priority and avoids loading="lazy"
		const leadImg = triggers.first().locator('img.project-photo');
		await expect(leadImg).toHaveAttribute('fetchpriority', 'high');
		await expect(leadImg).not.toHaveAttribute('loading', 'lazy');
		await expect(page.locator('.zoom-chip')).toHaveCount(0);
		await expect(triggers.first().locator('.media-caption')).toContainText(
			'Daily puzzle board with synced streak progress'
		);
		await expect(triggers.first().locator('.media-caption')).toHaveCSS('text-overflow', 'ellipsis');
		await expect(triggers.first().locator('.media-expand svg')).toHaveCount(1);

		// Hover highlights the expand icon badge with the accent token
		const accentColor = await page.evaluate(() => {
			const probe = document.createElement('span');
			probe.style.color = 'var(--accent)';
			document.body.appendChild(probe);
			const c = getComputedStyle(probe).color;
			probe.remove();
			return c;
		});
		await triggers.first().hover();
		await expect(triggers.first().locator('.media-expand')).toHaveCSS(
			'background-color',
			accentColor
		);

		// Open expanded gallery lightbox on image 1
		await triggers.first().click();
		const dialog = page.locator('dialog.lightbox[open]');
		await expect(dialog).toBeVisible();
		await expect(dialog.locator('.lb-counter')).toHaveText('1 / 2');
		await expect(dialog.locator('.lb-cap')).toContainText('Daily puzzle board with synced streak');

		// Cycle forward and backward via buttons and keyboard arrows
		await dialog.getByRole('button', { name: 'Next image' }).click();
		await expect(dialog.locator('.lb-counter')).toHaveText('2 / 2');
		await expect(dialog.locator('.lb-cap')).toContainText('Archive view showing past puzzles');

		// Wraps forward from last to first
		await dialog.getByRole('button', { name: 'Next image' }).click();
		await expect(dialog.locator('.lb-counter')).toHaveText('1 / 2');

		// Wraps backward via Previous button and returns via ArrowRight
		await dialog.getByRole('button', { name: 'Previous image' }).click();
		await expect(dialog.locator('.lb-counter')).toHaveText('2 / 2');
		await page.keyboard.press('ArrowRight');
		await expect(dialog.locator('.lb-counter')).toHaveText('1 / 2');

		// Clicking the expanded image toggles zoom to original 1:1 size (1600px) and back to frame size
		const imgBtn = dialog.locator('button.lb-img-btn');
		const lbImg = dialog.locator('img.lb-img');
		const viewport = dialog.locator('.lb-viewport');
		await expect(imgBtn).toBeEnabled();
		await expect(imgBtn).toHaveAttribute('aria-pressed', 'false');

		const fitMetrics = await lbImg.evaluate((img: HTMLImageElement) => ({
			width: Math.round(img.getBoundingClientRect().width),
			naturalWidth: img.naturalWidth
		}));
		expect(fitMetrics.naturalWidth).toBe(1600);
		expect(fitMetrics.width).toBeLessThan(1600);

		await imgBtn.click();
		await expect(imgBtn).toHaveAttribute('aria-pressed', 'true');
		const zoomedMetrics = await viewport.evaluate((vp) => {
			const img = vp.querySelector<HTMLImageElement>('img.lb-img');
			return {
				imgWidth: img ? Math.round(img.getBoundingClientRect().width) : 0,
				scrollWidth: vp.scrollWidth,
				clientWidth: vp.clientWidth
			};
		});
		expect(zoomedMetrics.imgWidth).toBe(1600);
		expect(zoomedMetrics.scrollWidth).toBeGreaterThan(zoomedMetrics.clientWidth);

		// Another click returns the image cleanly to frame size
		await imgBtn.click();
		await expect(imgBtn).toHaveAttribute('aria-pressed', 'false');
		const returnedMetrics = await viewport.evaluate((vp) => {
			const img = vp.querySelector<HTMLImageElement>('img.lb-img');
			return {
				imgWidth: img ? Math.round(img.getBoundingClientRect().width) : 0,
				clientWidth: vp.clientWidth
			};
		});
		expect(returnedMetrics.imgWidth).toBeLessThanOrEqual(returnedMetrics.clientWidth);

		// Verify WCAG A/AA and responsive layout on desktop & mobile in light and dark modes
		for (const tc of [
			{ name: 'desktop light', viewport: { width: 1280, height: 800 }, scheme: 'light' as const },
			{ name: 'desktop dark', viewport: { width: 1280, height: 800 }, scheme: 'dark' as const },
			{ name: 'mobile light', viewport: { width: 390, height: 844 }, scheme: 'light' as const },
			{ name: 'mobile dark', viewport: { width: 390, height: 844 }, scheme: 'dark' as const }
		]) {
			await page.setViewportSize(tc.viewport);
			await page.emulateMedia({ colorScheme: tc.scheme });

			const box = await dialog.boundingBox();
			expect(box, `dialog visible in ${tc.name}`).not.toBeNull();
			if (box) {
				expect(box.x, `dialog left in ${tc.name}`).toBeGreaterThanOrEqual(0);
				expect(box.x + box.width, `dialog right in ${tc.name}`).toBeLessThanOrEqual(
					tc.viewport.width + 1
				);
			}

			if (tc.viewport.width <= 420) {
				// On mobile, prev/next buttons sit below the image viewport without overlapping it
				const vpBox = await viewport.boundingBox();
				const nextBox = await dialog.getByRole('button', { name: 'Next image' }).boundingBox();
				expect(vpBox && nextBox).toBeTruthy();
				if (vpBox && nextBox) {
					expect(nextBox.y).toBeGreaterThanOrEqual(vpBox.y + vpBox.height - 2);
				}

				// Click-to-zoom also expands to 1600px original size and toggles back on mobile
				await imgBtn.click();
				await expect(imgBtn).toHaveAttribute('aria-pressed', 'true');
				const mobileZoomedWidth = await lbImg.evaluate((img) =>
					Math.round(img.getBoundingClientRect().width)
				);
				expect(mobileZoomedWidth).toBe(1600);
				await imgBtn.click();
				await expect(imgBtn).toHaveAttribute('aria-pressed', 'false');
			}

			const pageOverflow = await page.evaluate(
				() => document.documentElement.scrollWidth - document.documentElement.clientWidth
			);
			expect(pageOverflow, `page overflow in ${tc.name}`).toBeLessThanOrEqual(0);

			const axe = await new AxeBuilder({ page })
				.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
				.analyze();
			expect(axe.violations, `Axe violations on gallery lightbox (${tc.name})`).toEqual([]);
		}

		// On large desktop viewports the lightbox scales generously with the viewport (no cramped max-width cap)
		await page.setViewportSize({ width: 1920, height: 1080 });
		await page.emulateMedia({ colorScheme: 'dark' });
		const largeBox = await dialog.boundingBox();
		expect(largeBox).not.toBeNull();
		if (largeBox) {
			expect(largeBox.width).toBeGreaterThan(1700);
			expect(largeBox.height).toBeGreaterThan(900);
		}

		// Closing the lightbox in dark mode never leaves a browser focus outline stripe on <main tabindex="-1">
		await dialog.getByRole('button', { name: 'Close' }).click();
		await expect(dialog).toHaveCount(0);
		const stageOutline = await page.locator('main.right-stage').evaluate((el) => {
			el.focus();
			const s = getComputedStyle(el);
			return { style: s.outlineStyle, width: s.outlineWidth };
		});
		expect(stageOutline).toEqual({ style: 'none', width: '0px' });

		// Verify Finnish copy on /fi/projects
		await page.setViewportSize({ width: 1280, height: 800 });
		await page.emulateMedia({ colorScheme: 'light' });

		await page.goto('/fi/projects');
		await expect(
			page.locator('button.media-trigger').first().locator('.media-caption')
		).toContainText('Päivittäinen pelilauta');
		await page.locator('button.media-trigger').first().click();
		await expect(dialog.getByRole('button', { name: 'Seuraava kuva' })).toBeVisible();
		await expect(dialog.getByRole('button', { name: 'Edellinen kuva' })).toBeVisible();
		await expect(
			dialog.getByRole('button', { name: 'Suurenna alkuperäiseen kokoon', exact: true })
		).toBeVisible();
	} finally {
		await page.goto('/admin/projects');
		const card = page.locator('article.card', { hasText: 'Sanakenno' }).first();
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
});

test('project cards always show at most 3 images side-by-side or stacked, and admin can reorder via buttons and drag-and-drop', async ({
	page
}) => {
	const shots = [
		{
			name: 'reorder-1.png',
			buffer: makeSolidPng(800, 500, [34, 48, 66]),
			altEn: 'Shot One',
			altFi: 'Kuva Yksi',
			capEn: 'Caption One',
			capFi: 'Kuvateksti Yksi'
		},
		{
			name: 'reorder-2.png',
			buffer: makeSolidPng(800, 500, [184, 63, 26]),
			altEn: 'Shot Two',
			altFi: 'Kuva Kaksi',
			capEn: 'Caption Two',
			capFi: 'Kuvateksti Kaksi'
		},
		{
			name: 'reorder-3.png',
			buffer: makeSolidPng(800, 500, [27, 107, 70]),
			altEn: 'Shot Three',
			altFi: 'Kuva Kolme',
			capEn: 'Caption Three',
			capFi: 'Kuvateksti Kolme'
		},
		{
			name: 'reorder-4.png',
			buffer: makeSolidPng(800, 500, [110, 82, 160]),
			altEn: 'Shot Four',
			altFi: 'Kuva Neljä',
			capEn: 'Caption Four',
			capFi: 'Kuvateksti Neljä'
		}
	];

	const readAdminAltOrder = async (card: import('@playwright/test').Locator) =>
		card
			.locator('.img-card input[name="altEn"]')
			.evaluateAll((els) => els.map((el) => (el as HTMLInputElement).value));

	await page.goto('/admin/login');
	await page.getByRole('button', { name: /Local Dev Sign-In/i }).click();
	await expect(page).toHaveURL(/\/admin$/);

	await page.goto('/admin/projects');
	const sanakennoCard = page.locator('article.card', { hasText: 'Sanakenno' }).first();

	for (const shot of shots) {
		const before = await sanakennoCard.locator('.img-card').count();
		await sanakennoCard.locator('#img-file-sanakenno').setInputFiles({
			name: shot.name,
			mimeType: 'image/png',
			buffer: shot.buffer
		});
		await sanakennoCard.locator('#alt-en-sanakenno').fill(shot.altEn);
		await sanakennoCard.locator('#alt-fi-sanakenno').fill(shot.altFi);
		await sanakennoCard.locator('#cap-en-sanakenno').fill(shot.capEn);
		await sanakennoCard.locator('#cap-fi-sanakenno').fill(shot.capFi);
		await sanakennoCard.getByRole('button', { name: /Upload Image/i }).click();
		await expect(sanakennoCard.locator('.img-card')).toHaveCount(before + 1);
	}

	try {
		const imgCards = sanakennoCard.locator('.img-card');
		await expect(imgCards).toHaveCount(4);
		await expect(imgCards.nth(0).locator('.img-pos')).toHaveText('#1');
		await expect(imgCards.nth(3).locator('.img-pos')).toHaveText('#4');
		await expect(imgCards.nth(0).locator('button[data-move="up"]')).toBeDisabled();
		await expect(imgCards.nth(3).locator('button[data-move="down"]')).toBeDisabled();
		await expect(imgCards.nth(3).locator('.img-slot-tag')).toHaveText('Lightbox only');

		// Button reorder + focus safeguard: moving #2 up moves focus to its Down button at #1
		const secondUpBtn = imgCards.nth(1).locator('button[data-move="up"]');
		await secondUpBtn.focus();
		await page.keyboard.press('Enter');
		await expect(page.getByRole('status').first()).toContainText(/Reordered images/i);
		await expect
			.poll(() => readAdminAltOrder(sanakennoCard))
			.toEqual(['Shot Two', 'Shot One', 'Shot Three', 'Shot Four']);
		const focusedLabel = await page.evaluate(
			() => document.activeElement?.getAttribute('aria-label') ?? ''
		);
		expect(focusedLabel).toContain('Move image 1 (Shot Two) down');

		await page.reload();
		await expect
			.poll(() => readAdminAltOrder(sanakennoCard))
			.toEqual(['Shot Two', 'Shot One', 'Shot Three', 'Shot Four']);

		// Pointer drag-and-drop reorder: drag #4's handle above #2
		await page.setViewportSize({ width: 1280, height: 1200 });
		const fourthHandle = imgCards.nth(3).locator('[data-drag-handle]');
		await fourthHandle.scrollIntoViewIfNeeded();
		const handleBox = await fourthHandle.boundingBox();
		const targetBox = await imgCards.nth(1).boundingBox();
		expect(handleBox && targetBox).toBeTruthy();
		if (handleBox && targetBox) {
			const startX = handleBox.x + handleBox.width / 2;
			const startY = handleBox.y + handleBox.height / 2;
			const endY = targetBox.y + 8;
			await page.mouse.move(startX, startY);
			await page.mouse.down();
			await page.mouse.move(startX, endY, { steps: 12 });
			await page.mouse.up();
		}
		await expect(page.getByRole('status')).toContainText(/Reordered images/i);
		await expect
			.poll(() => readAdminAltOrder(sanakennoCard))
			.toEqual(['Shot Two', 'Shot Four', 'Shot One', 'Shot Three']);

		await page.reload();
		await expect
			.poll(() => readAdminAltOrder(sanakennoCard))
			.toEqual(['Shot Two', 'Shot Four', 'Shot One', 'Shot Three']);
		await page.setViewportSize({ width: 1280, height: 800 });

		// Admin WCAG A/AA & overflow checks with populated reorder controls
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
					`Axe violations on /admin/projects reorder (${viewport.width}px ${colorScheme})`
				).toEqual([]);
				const overflow = await page.evaluate(
					() => document.documentElement.scrollWidth - document.documentElement.clientWidth
				);
				expect(overflow).toBeLessThanOrEqual(0);
			}
		}

		// Public /projects card caps visible thumbnails at 3 in rearranged order with +1 badge
		await page.setViewportSize({ width: 1280, height: 800 });
		await page.emulateMedia({ colorScheme: 'light' });
		await page.goto('/projects');

		const triggers = page
			.locator('article.showcase-card', { hasText: 'Sanakenno' })
			.locator('button.media-trigger');
		await expect(triggers).toHaveCount(3);
		const renderedAlts = await triggers
			.locator('img.project-photo')
			.evaluateAll((imgs) => imgs.map((img) => img.getAttribute('alt')));
		expect(renderedAlts).toEqual(['Shot Two', 'Shot Four', 'Shot One']);
		await expect(triggers.nth(2).locator('.media-more')).toHaveText('+1');

		// Side-by-side (3 in one row) across desktop, narrow 2-pane, and tablet 1-pane viewports
		for (const vp of [
			{ width: 1280, height: 800 },
			{ width: 960, height: 800 },
			{ width: 768, height: 900 }
		]) {
			await page.setViewportSize(vp);
			const boxes = await Promise.all([
				triggers.nth(0).boundingBox(),
				triggers.nth(1).boundingBox(),
				triggers.nth(2).boundingBox()
			]);
			expect(boxes[0] && boxes[1] && boxes[2], `boxes at ${vp.width}px`).toBeTruthy();
			if (boxes[0] && boxes[1] && boxes[2]) {
				expect(Math.abs(boxes[0].y - boxes[1].y), `row y 0-1 at ${vp.width}px`).toBeLessThanOrEqual(
					1
				);
				expect(Math.abs(boxes[1].y - boxes[2].y), `row y 1-2 at ${vp.width}px`).toBeLessThanOrEqual(
					1
				);
				expect(boxes[0].x, `order x 0<1 at ${vp.width}px`).toBeLessThan(boxes[1].x);
				expect(boxes[1].x, `order x 1<2 at ${vp.width}px`).toBeLessThan(boxes[2].x);
			}
		}

		// Stacked (1 per row) on mobile
		await page.setViewportSize({ width: 390, height: 844 });
		const mobileBoxes = await Promise.all([
			triggers.nth(0).boundingBox(),
			triggers.nth(1).boundingBox(),
			triggers.nth(2).boundingBox()
		]);
		expect(mobileBoxes[0] && mobileBoxes[1] && mobileBoxes[2]).toBeTruthy();
		if (mobileBoxes[0] && mobileBoxes[1] && mobileBoxes[2]) {
			expect(Math.abs(mobileBoxes[0].x - mobileBoxes[1].x)).toBeLessThanOrEqual(1);
			expect(Math.abs(mobileBoxes[1].x - mobileBoxes[2].x)).toBeLessThanOrEqual(1);
			expect(mobileBoxes[0].y).toBeLessThan(mobileBoxes[1].y);
			expect(mobileBoxes[1].y).toBeLessThan(mobileBoxes[2].y);
		}

		// Public WCAG A/AA & overflow checks with 3 thumbnails and +1 badge
		for (const vp of [
			{ width: 1280, height: 800 },
			{ width: 390, height: 844 }
		]) {
			await page.setViewportSize(vp);
			for (const colorScheme of ['light', 'dark'] as const) {
				await page.emulateMedia({ colorScheme });
				const axe = await new AxeBuilder({ page })
					.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
					.analyze();
				expect(
					axe.violations,
					`Axe violations on /projects 3-image gallery (${vp.width}px ${colorScheme})`
				).toEqual([]);
				const overflow = await page.evaluate(
					() => document.documentElement.scrollWidth - document.documentElement.clientWidth
				);
				expect(overflow).toBeLessThanOrEqual(0);
			}
		}

		// Clicking the 3rd thumbnail opens lightbox at 3 / 4 and Next reaches the 4th lightbox-only image
		await page.setViewportSize({ width: 1280, height: 800 });
		await page.emulateMedia({ colorScheme: 'light' });
		await triggers.nth(2).click();
		const dialog = page.locator('dialog.lightbox[open]');
		await expect(dialog.locator('.lb-counter')).toHaveText('3 / 4');
		await expect(dialog.locator('.lb-cap')).toHaveText('Caption One');
		await dialog.getByRole('button', { name: 'Next image' }).click();
		await expect(dialog.locator('.lb-counter')).toHaveText('4 / 4');
		await expect(dialog.locator('.lb-cap')).toHaveText('Caption Three');
	} finally {
		await page.goto('/admin/projects');
		const card = page.locator('article.card', { hasText: 'Sanakenno' }).first();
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
});

test('wrapped 12-icon project tech stack aligns edge tooltips without mobile horizontal overflow', async ({
	page
}) => {
	const extraTechs = [
		'Docker',
		'GitHub',
		'Hono',
		'Node.js',
		'PostgreSQL',
		'Python',
		'Svelte',
		'Tailwind CSS'
	];

	await page.goto('/admin/login');
	await page.getByRole('button', { name: /Local Dev Sign-In/i }).click();
	await expect(page).toHaveURL(/\/admin$/);

	await page.goto('/admin/projects');
	const sanakennoCard = page.locator('article.card', { hasText: 'Sanakenno' }).first();
	const techEditor = sanakennoCard.locator('fieldset.tech-editor');

	try {
		for (const techName of extraTechs) {
			if ((await techEditor.getByRole('button', { name: `Remove ${techName}` }).count()) > 0) {
				continue;
			}
			await techEditor.getByRole('searchbox', { name: /Add technology/i }).fill(techName);
			await techEditor
				.locator('.tech-results')
				.getByRole('button', { name: techName, exact: true })
				.first()
				.click();
		}
		await expect(techEditor.locator('.tech-selected li')).toHaveCount(12);
		await sanakennoCard.getByRole('button', { name: 'Save Project' }).click();
		await expect(page.getByRole('status').first()).toContainText(/Project "Sanakenno" saved/i);

		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto('/projects');

		const stackList = page
			.locator('article.showcase-card', { hasText: 'Sanakenno' })
			.locator('ul.tech-stack');
		const badges = stackList.locator('.tech');
		await expect(badges).toHaveCount(12);

		// Confirm icons wrap onto multiple rows at 390px and edge items get data-edge without overflow
		const rowTops = await badges.evaluateAll((els) =>
			els.map((el) => Math.round(el.getBoundingClientRect().top))
		);
		expect(new Set(rowTops).size).toBeGreaterThanOrEqual(2);

		// Focus first item of row 2 (left edge) and last item of row 1 (right edge)
		const firstRowTop = rowTops[0] ?? 0;
		const row2StartIdx = rowTops.findIndex((top) => top > firstRowTop + 4);
		expect(row2StartIdx).toBeGreaterThan(0);

		const row2Start = badges.nth(row2StartIdx);
		await row2Start.focus();
		await expect(row2Start).toHaveAttribute('data-edge', 'start');

		const row1End = badges.nth(row2StartIdx - 1);
		await row1End.focus();
		await expect(row1End).toHaveAttribute('data-edge', 'end');

		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth
		);
		expect(overflow).toBeLessThanOrEqual(0);
	} finally {
		await page.setViewportSize({ width: 1280, height: 800 });
		await page.goto('/admin/projects');
		const card = page.locator('article.card', { hasText: 'Sanakenno' }).first();
		const editor = card.locator('fieldset.tech-editor');
		for (const techName of extraTechs) {
			const removeBtn = editor.getByRole('button', { name: `Remove ${techName}` });
			if ((await removeBtn.count()) > 0) {
				await removeBtn.first().click();
			}
		}
		await card.getByRole('button', { name: 'Save Project' }).click();
		await expect(page.getByRole('status').first()).toContainText(/Project "Sanakenno" saved/i);
	}
});
