import { getCachedSiteContent } from '$lib/server/content/repository';
import { resolveClientIp } from '$lib/server/host';
import { createAltchaChallenge } from '$lib/server/messaging/altcha';
import { consumeAltchaChallengeLimit } from '$lib/server/messaging/rate-limit';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ request, getClientAddress }) => {
	const { profile } = await getCachedSiteContent();
	if (!profile.sections.contact) {
		return json(
			{ error: 'Not found' },
			{
				status: 404,
				headers: {
					'cache-control': 'no-store'
				}
			}
		);
	}

	const fetchSite = request.headers.get('sec-fetch-site');
	if (fetchSite === 'cross-site') {
		return json({ error: 'Cross-site requests are not allowed.' }, { status: 403 });
	}

	const limit = consumeAltchaChallengeLimit(resolveClientIp(getClientAddress, request.headers));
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
