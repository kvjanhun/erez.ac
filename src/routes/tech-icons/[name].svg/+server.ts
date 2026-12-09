import { getTechIconSvg } from '$lib/server/tech-icons';
import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params }) => {
	const svg = await getTechIconSvg(params.name ?? '');
	if (!svg) throw error(404, 'Not found');
	return new Response(svg, {
		headers: {
			'content-type': 'image/svg+xml; charset=utf-8',
			'cache-control': 'public, max-age=604800',
			'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'"
		}
	});
};
