import { readFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { getConfig } from '$lib/server/env';
import { resolveLocalUploadPath } from '$lib/server/media/uploader';
import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

const CONTENT_TYPES: Record<string, string> = {
	'.webp': 'image/webp',
	'.png': 'image/png',
	'.jpg': 'image/jpeg',
	'.avif': 'image/avif'
};

/**
 * Serves runtime-uploaded images from `static/uploads/` when `MEDIA_DRIVER=local`
 * (including `node build` / Playwright E2E, where adapter-node only serves build-time `build/client/`).
 */
export const GET: RequestHandler = async ({ params }) => {
	if (getConfig().mediaDriver !== 'local') {
		throw error(404, 'Not found');
	}

	const uploadsRoot = resolve(process.cwd(), 'static/uploads');
	const targetPath = resolveLocalUploadPath(`/uploads/${params.path}`, uploadsRoot);
	if (!targetPath) {
		throw error(404, 'Not found');
	}

	const contentType = CONTENT_TYPES[extname(targetPath).toLowerCase()];
	if (!contentType) {
		throw error(404, 'Not found');
	}

	try {
		const data = await readFile(targetPath);
		return new Response(data, {
			headers: {
				'content-type': contentType,
				'cache-control': 'public, max-age=31536000, immutable'
			}
		});
	} catch {
		throw error(404, 'Not found');
	}
};
