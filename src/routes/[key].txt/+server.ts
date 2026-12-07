import { getConfig } from '$lib/server/env';
import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params }) => {
	const { indexNowKey } = getConfig();
	if (!indexNowKey || params.key !== indexNowKey) {
		throw error(404, 'Not found');
	}
	return new Response(indexNowKey, {
		headers: {
			'content-type': 'text/plain; charset=utf-8',
			'cache-control': 'public, max-age=86400'
		}
	});
};
