import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

async function assertAccessibleAndNoOverflow(page: import('@playwright/test').Page, label: string) {
	const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
	expect(results.violations, `Axe violations on ${label}`).toEqual([]);

	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth
	);
	expect(overflow, `Horizontal overflow (${overflow}px) on ${label}`).toBeLessThanOrEqual(0);
}

test('public routes pass WCAG A/AA and have zero horizontal overflow across viewports and themes', async ({
	page
}) => {
	const routes = [
		'/',
		'/projects',
		'/stack',
		'/contact',
		'/privacy',
		'/licenses',
		'/fi',
		'/fi/projects',
		'/fi/privacy',
		'/fi/licenses'
	];

	// Desktop light & dark
	await page.setViewportSize({ width: 1280, height: 800 });
	for (const colorScheme of ['light', 'dark'] as const) {
		await page.emulateMedia({ colorScheme });
		for (const route of routes) {
			await page.goto(route);
			await assertAccessibleAndNoOverflow(page, `${route} desktop ${colorScheme}`);
		}
	}

	// Mobile light & dark (including expanded full license text disclosure)
	await page.setViewportSize({ width: 390, height: 844 });
	for (const colorScheme of ['light', 'dark'] as const) {
		await page.emulateMedia({ colorScheme });
		for (const route of ['/', '/projects', '/stack', '/contact', '/privacy', '/licenses']) {
			await page.goto(route);
			if (route === '/licenses') {
				await page.locator('#license-OFL-1\\.1 > summary').click();
			}
			await assertAccessibleAndNoOverflow(page, `${route} mobile ${colorScheme}`);
		}
	}
});

test('admin login and CMS pages pass WCAG A/AA and have zero horizontal overflow', async ({
	page
}) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto('/admin/login');
	await assertAccessibleAndNoOverflow(page, '/admin/login');

	await page.getByRole('button', { name: /Local Dev Sign-In/i }).click();
	await expect(page).toHaveURL(/\/admin$/);

	for (const route of [
		'/admin',
		'/admin/projects',
		'/admin/gallery',
		'/admin/stack',
		'/admin/messages'
	]) {
		await page.goto(route);
		await assertAccessibleAndNoOverflow(page, route);
	}
});
