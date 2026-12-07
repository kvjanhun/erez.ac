import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

const VIRTUAL_ID = 'virtual:open-source-license-texts';
const RESOLVED_VIRTUAL_ID = `\0${VIRTUAL_ID}`;

// Canonical SPDX ISC license text (attributed ISC packages `ts-deepmerge` and
// `memoize-weak` declare `"license": "ISC"` in package.json without shipping a LICENSE file).
const ISC_LICENSE_TEXT = `Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY
AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM
LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR
OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR
PERFORMANCE OF THIS SOFTWARE.`;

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
		ISC: ISC_LICENSE_TEXT,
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
