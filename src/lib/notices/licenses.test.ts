import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
	ALL_OPEN_SOURCE_PACKAGES,
	LICENSE_DOCUMENTS,
	type LicenseId,
	OPEN_SOURCE_GROUPS
} from './licenses';

interface PackageJson {
	license?: string;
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

const TRANSITIVE_CLIENT_PARENTS: Record<string, string> = {
	devalue: '@sveltejs/kit',
	clsx: 'svelte',
	'esm-env': 'svelte',
	'ts-deepmerge': 'sveltekit-superforms',
	'memoize-weak': 'sveltekit-superforms'
};

function readInstalledPackageJson(pkgName: string, fromParent?: string): PackageJson | null {
	const rootDir = process.cwd();
	if (!fromParent) {
		const directPath = resolve(rootDir, 'node_modules', pkgName, 'package.json');
		if (!existsSync(directPath)) return null;
		return JSON.parse(readFileSync(directPath, 'utf8')) as PackageJson;
	}

	const parentDir = resolve(rootDir, 'node_modules', fromParent);
	if (!existsSync(parentDir)) return null;

	let dir = realpathSync(parentDir);
	while (true) {
		const candidate = join(dir, 'node_modules', pkgName, 'package.json');
		if (existsSync(candidate)) {
			return JSON.parse(readFileSync(candidate, 'utf8')) as PackageJson;
		}
		const up = dirname(dir);
		if (up === dir) return null;
		dir = up;
	}
}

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
		expect(byId.get('ISC')?.text).toContain('PERFORMANCE OF THIS SOFTWARE.');
		expect(byId.get('Apache-2.0')?.text).toContain('Apache License');
	});

	it('attributes every direct runtime dependency, client-shipped asset, and listed transitive package with matching SPDX licenses', () => {
		const rootPkg = JSON.parse(
			readFileSync(resolve(process.cwd(), 'package.json'), 'utf8')
		) as PackageJson;

		const attributedByPkg = new Map(ALL_OPEN_SOURCE_PACKAGES.map((p) => [p.packageName, p]));
		expect(attributedByPkg.size).toBe(ALL_OPEN_SOURCE_PACKAGES.length);

		const requiredDirectPackages = [
			...Object.keys(rootPkg.dependencies ?? {}),
			...Object.keys(rootPkg.devDependencies ?? {}).filter(
				(name) =>
					name.startsWith('@fontsource-variable/') ||
					name.startsWith('@iconify-json/') ||
					CLIENT_SHIPPED_DEV_PACKAGES.includes(name)
			)
		];
		const requiredDirectSet = new Set(requiredDirectPackages);

		for (const pkgName of requiredDirectPackages) {
			const entry = attributedByPkg.get(pkgName);
			expect(
				entry,
				`package.json dependency "${pkgName}" must be attributed on /licenses`
			).toBeDefined();

			const installedPkg = readInstalledPackageJson(pkgName);
			expect(installedPkg, `installed package.json missing for "${pkgName}"`).not.toBeNull();
			expect(entry?.license, `license mismatch for ${pkgName}`).toBe(installedPkg?.license);
		}

		// Guard listed transitive client packages against stale entries or license changes
		for (const entry of ALL_OPEN_SOURCE_PACKAGES) {
			if (requiredDirectSet.has(entry.packageName)) continue;

			const parentPkgName = TRANSITIVE_CLIENT_PARENTS[entry.packageName];
			expect(
				parentPkgName,
				`attributed package "${entry.packageName}" must be a direct dependency or declare a transitive parent in licenses.test.ts`
			).toBeDefined();
			if (!parentPkgName) continue;

			const parentPkg = readInstalledPackageJson(parentPkgName);
			expect(
				parentPkg?.dependencies?.[entry.packageName],
				`"${entry.packageName}" is no longer a dependency of "${parentPkgName}"`
			).toBeDefined();

			const installedPkg = readInstalledPackageJson(entry.packageName, parentPkgName);
			expect(
				installedPkg,
				`installed transitive package "${entry.packageName}" not found via "${parentPkgName}"`
			).not.toBeNull();
			expect(entry.license, `license mismatch for transitive package ${entry.packageName}`).toBe(
				installedPkg?.license
			);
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
