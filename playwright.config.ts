import { rmSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

if (process.env.TEST_WORKER_INDEX === undefined) {
	rmSync('data/playwright-test.json', { force: true });
}

export default defineConfig({
	testDir: './tests/e2e',
	fullyParallel: false,
	workers: 1,
	retries: process.env.CI ? 1 : 0,
	reporter: 'list',
	use: {
		baseURL: 'http://127.0.0.1:4173',
		trace: 'on-first-retry'
	},
	webServer: {
		command: 'PORT=4173 HOST=127.0.0.1 node build',
		url: 'http://127.0.0.1:4173/health',
		reuseExistingServer: !process.env.CI,
		timeout: 30_000,
		env: {
			ORIGIN: 'http://127.0.0.1:4173',
			BODY_SIZE_LIMIT: '6M',
			PUBLIC_SITE_URL: 'http://127.0.0.1:4173',
			STORAGE_DRIVER: 'local',
			LOCAL_DATA_PATH: 'data/playwright-test.json',
			MEDIA_DRIVER: 'local',
			ADMIN_EMAIL: 'hello@erez.ac',
			SESSION_SECRET: 'playwright-test-secret-minimum-32-bytes!',
			DEV_AUTH_BYPASS: 'true'
		}
	}
});
