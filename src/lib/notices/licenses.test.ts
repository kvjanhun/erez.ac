import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
	ALL_OPEN_SOURCE_PACKAGES,
	LICENSE_DOCUMENTS,
	type LicenseId,
	OPEN_SOURCE_GROUPS
} from './licenses';

interface PackageJson {
	dependencies?: Record<string, string>;
	devDependencies?: Record<string, string>;
}

const CLIENT_SHIPPED_DEV_PACKAGES = [
	'@fontsource-variable/sora',
	'@fontsource-variable/plus-jakarta-sans',
	'@fontsource-variable/jetbrains-mono',
	'@iconify-json/hugeicons',
	'@sveltejs/adapter-node',
	'@sveltejs/kit',
	'svelte'
];

describe('open-source license attribution catalog', () => {
	it('loads complete verbatim texts for every referenced license identifier', () => {
		const byId = new Map(LICENSE_DOCUMENTS.map((doc) => [doc.id, doc]));
		const usedIds = new Set<LicenseId>(ALL_OPEN_SOURCE_PACKAGES.map((pkg) => pkg.license));

		for (const id of usedIds) {
			const doc = byId.get(id);
			expect(doc, `missing full license text for ${id}`).toBeDefined();
			expect(doc?.text.length).toBeGreaterThan(200);
		}

		expect(byId.get('OFL-1.1')?.text).toContain('SIL OPEN FONT LICENSE Version 1.1');
		expect(byId.get('MIT')?.text).toContain('Permission is hereby granted');
		expect(byId.get('ISC')?.text).toContain('Permission to use, copy, modify');
		expect(byId.get('Apache-2.0')?.text).toContain('Apache License');
	});

	it('attributes every direct runtime dependency and client-shipped asset with matching SPDX licenses', () => {
		const rootPkg = JSON.parse(
			readFileSync(resolve(process.cwd(), 'package.json'), 'utf8')
		) as PackageJson;

		const attributedByPkg = new Map(ALL_OPEN_SOURCE_PACKAGES.map((p) => [p.packageName, p]));
		expect(attributedByPkg.size).toBe(ALL_OPEN_SOURCE_PACKAGES.length);

		const requiredPackages = [
			...Object.keys(rootPkg.dependencies ?? {}),
			...Object.keys(rootPkg.devDependencies ?? {}).filter(
				(name) =>
					name.startsWith('@fontsource-variable/') ||
					name.startsWith('@iconify-json/') ||
					CLIENT_SHIPPED_DEV_PACKAGES.includes(name)
			)
		];

		for (const pkgName of requiredPackages) {
			const entry = attributedByPkg.get(pkgName);
			expect(
				entry,
				`package.json dependency "${pkgName}" must be attributed on /licenses`
			).toBeDefined();

			const installedPkg = JSON.parse(
				readFileSync(resolve(process.cwd(), 'node_modules', pkgName, 'package.json'), 'utf8')
			) as { license?: string };
			expect(entry?.license, `license mismatch for ${pkgName}`).toBe(installedPkg.license);
		}
	});

	it('organizes notices cleanly with bilingual copy and HTTPS links', () => {
		expect(OPEN_SOURCE_GROUPS.map((g) => g.id)).toEqual(['assets', 'client', 'server']);
		for (const pkg of ALL_OPEN_SOURCE_PACKAGES) {
			expect(pkg.url).toMatch(/^https:\/\//);
			expect(pkg.copyright.length).toBeGreaterThan(5);
			expect(pkg.role.en.length).toBeGreaterThan(3);
			expect(pkg.role.fi.length).toBeGreaterThan(3);
		}
	});
});
