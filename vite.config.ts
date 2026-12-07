import { sveltekit } from '@sveltejs/kit/vite';
import Icons from 'unplugin-icons/vite';
import { defineConfig } from 'vitest/config';
import { licenseTextsPlugin } from './src/lib/notices/license-texts-plugin';

export default defineConfig({
	plugins: [
		licenseTextsPlugin(),
		sveltekit(),
		Icons({
			compiler: 'svelte'
		})
	],
	server: {
		port: 5180
	},
	test: {
		include: ['src/**/*.test.ts'],
		environment: 'node'
	}
});
