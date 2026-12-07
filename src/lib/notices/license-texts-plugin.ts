import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Plugin } from 'vite';

const VIRTUAL_ID = 'virtual:open-source-license-texts';
const RESOLVED_VIRTUAL_ID = `\0${VIRTUAL_ID}`;

function normalizeNewlines(text: string): string {
	return text.replace(/\r\n/g, '\n').trim();
}

function sliceFromMarker(text: string, marker: string, sourceLabel: string): string {
	const normalized = normalizeNewlines(text);
	const idx = normalized.indexOf(marker);
	if (idx === -1) {
		throw new Error(`Expected license marker "${marker}" not found in ${sourceLabel}`);
	}
	return normalized.slice(idx).trim();
}

function readApacheText(rootDir: string): string {
	const file = resolve(rootDir, 'node_modules/@google-cloud/firestore/LICENSE');
	const normalized = normalizeNewlines(readFileSync(file, 'utf8'));
	const endMarker = 'END OF TERMS AND CONDITIONS';
	const endIdx = normalized.indexOf(endMarker);
	if (endIdx === -1) {
		throw new Error(`Expected Apache-2.0 end marker not found in ${file}`);
	}
	return normalized.slice(0, endIdx + endMarker.length).trim();
}

function readIscText(rootDir: string): string {
	const pnpmDir = resolve(rootDir, 'node_modules/.pnpm');
	if (!existsSync(pnpmDir)) {
		throw new Error('Cannot resolve ISC license text: node_modules/.pnpm not found.');
	}

	const entries = readdirSync(pnpmDir).sort();
	for (const entry of entries) {
		const nmDir = join(pnpmDir, entry, 'node_modules');
		if (!existsSync(nmDir)) continue;
		for (const item of readdirSync(nmDir)) {
			if (item.startsWith('@')) continue;
			const pkgDir = join(nmDir, item);
			const pkgPath = join(pkgDir, 'package.json');
			if (!existsSync(pkgPath)) continue;
			const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as { license?: string };
			if (pkg.license !== 'ISC') continue;
			const licFile = readdirSync(pkgDir).find((f) => /^licen[cs]e/i.test(f));
			if (!licFile) continue;
			const raw = normalizeNewlines(readFileSync(join(pkgDir, licFile), 'utf8'));
			const marker = 'Permission to use, copy, modify';
			const idx = raw.indexOf(marker);
			if (idx !== -1) {
				return raw.slice(idx).trim();
			}
		}
	}

	throw new Error('Could not find an ISC LICENSE file in node_modules.');
}

function loadAllLicenseTexts(
	rootDir: string
): Record<'OFL-1.1' | 'MIT' | 'ISC' | 'Apache-2.0', string> {
	const oflFile = resolve(rootDir, 'node_modules/@fontsource-variable/sora/LICENSE');
	const mitFile = resolve(rootDir, 'node_modules/zod/LICENSE');

	return {
		'OFL-1.1': sliceFromMarker(
			readFileSync(oflFile, 'utf8'),
			'SIL OPEN FONT LICENSE Version 1.1',
			oflFile
		),
		MIT: sliceFromMarker(readFileSync(mitFile, 'utf8'), 'Permission is hereby granted', mitFile),
		ISC: readIscText(rootDir),
		'Apache-2.0': readApacheText(rootDir)
	};
}

export function licenseTextsPlugin(): Plugin {
	let rootDir = process.cwd();

	return {
		name: 'erez-open-source-license-texts',
		configResolved(config) {
			rootDir = config.root;
		},
		resolveId(id) {
			if (id === VIRTUAL_ID) return RESOLVED_VIRTUAL_ID;
			return undefined;
		},
		load(id) {
			if (id !== RESOLVED_VIRTUAL_ID) return undefined;
			const texts = loadAllLicenseTexts(rootDir);
			return `export const LICENSE_TEXTS = ${JSON.stringify(texts)};`;
		}
	};
}
