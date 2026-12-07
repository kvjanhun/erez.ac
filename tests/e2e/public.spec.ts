import { expect, test } from '@playwright/test';

test('public 1:3 / 2:3 folio renders cleanly across all views and EN/FI locales', async ({
	page
}) => {
	const errors: string[] = [];
	page.on('pageerror', (err) => errors.push(err.message));

	await page.goto('/');
	await expect(page.locator('html')).toHaveAttribute('lang', 'en');
	await expect(page.getByRole('heading', { level: 1, name: 'Konsta Janhunen' })).toBeVisible();
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/$/);
	await expect(page.locator('link[rel="alternate"][hreflang="fi"]')).toHaveAttribute(
		'href',
		/\/fi$/
	);

	// Navigate via integrated left-panel chapter selectors
	await page
		.locator('.left-anchor')
		.getByRole('link', { name: /Projects & Images/i })
		.click();
	await expect(page).toHaveURL(/\/projects$/);
	await expect(page.getByRole('heading', { name: 'Sanakenno' })).toBeVisible();

	await page.getByRole('link', { name: /Tech Stack/i }).click();
	await expect(page).toHaveURL(/\/stack$/);
	await expect(page.getByText('SvelteKit & React')).toBeVisible();

	// Bilingual switch to Finnish preserves current section
	await page.getByRole('link', { name: /Switch to Finnish/i }).click();
	await expect(page).toHaveURL(/\/fi\/stack$/);
	await expect(page.locator('html')).toHaveAttribute('lang', 'fi');
	await expect(page.getByRole('heading', { name: /Työkalut joihin luotan/i })).toBeVisible();

	// Theme toggle updates <meta name="color-scheme">
	const metaBefore = await page.locator('meta[name="color-scheme"]').getAttribute('content');
	await page.locator('.left-anchor button.icon-ctrl').click();
	const metaAfter = await page.locator('meta[name="color-scheme"]').getAttribute('content');
	expect(metaAfter).not.toBe(metaBefore);

	// Contact form submits cleanly via headless ALTCHA + server action and blocks password-manager login prompts
	await page.getByRole('link', { name: /Viesti/i }).click();
	await expect(page).toHaveURL(/\/fi\/contact$/);
	await expect(page.getByText('hello@erez.ac').first()).toBeVisible();
	await expect(page.getByLabel(/Yhteystietosi/)).toHaveAttribute('data-1p-ignore', '');
	await expect(page.locator('#msg-counter')).toHaveText('0 / 500');
	// Name is optional; contact accepts @handle without strict email validation
	await page.getByLabel(/Yhteystietosi/).fill('@playwright_sender');
	await page.getByLabel(/Viesti/).fill('Hello from Playwright end-to-end verification!');
	await expect(page.locator('#msg-counter')).toHaveText('46 / 500');
	await page.getByRole('button', { name: /Lähetä viesti/i }).click();
	await expect(page.getByRole('status')).toContainText(/Viesti lähetetty/i);

	expect(errors).toEqual([]);
});
