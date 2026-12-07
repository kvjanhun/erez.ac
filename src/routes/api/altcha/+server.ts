import { createAltchaChallenge } from '$lib/server/messaging/altcha';
import { consumeAltchaChallengeLimit } from '$lib/server/messaging/rate-limit';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ request, getClientAddress }) => {
	const fetchSite = request.headers.get('sec-fetch-site');
	if (fetchSite === 'cross-site') {
		return json({ error: 'Cross-site requests are not allowed.' }, { status: 403 });
	}

	const limit = consumeAltchaChallengeLimit(getClientAddress());
	if (!limit.allowed) {
		return json(
			{ error: 'Too many verification requests. Please try again shortly.' },
			{
				status: 429,
				headers: {
					'cache-control': 'no-store',
					'retry-after': String(limit.retryAfterSeconds)
				}
			}
		);
	}

	const challenge = await createAltchaChallenge();
	return json(challenge, {
		headers: {
			'cache-control': 'no-store'
		}
	});
};
