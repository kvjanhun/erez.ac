import { randomUUID } from 'node:crypto';
import { UI_COPY } from '$lib/i18n/ui';
import { CONTACT_MIN_LENGTH, MESSAGE_MIN_LENGTH } from '$lib/messaging/contact';
import { type Locale, contactFormSchema, contactMessageSchema } from '$lib/schemas/content';
import { zodAdapter } from '$lib/schemas/forms';
import {
	getCachedSiteContent,
	getContentStore,
	purgeExpiredMessagesIfDue
} from '$lib/server/content/repository';
import { resolveSiteUrl } from '$lib/server/env';
import { verifyAltchaPayload } from '$lib/server/messaging/altcha';
import { checkContactRateLimit, consumeContactRateLimit } from '$lib/server/messaging/rate-limit';
import { sanitizeContactSubmission } from '$lib/server/messaging/sanitize';
import { notifyTelegram } from '$lib/server/messaging/telegram';
import { error } from '@sveltejs/kit';
import { fail, message, setError, superValidate } from 'sveltekit-superforms';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
	const { content } = await parent();
	if (!content.profile.sections.contact) {
		error(404, 'Not found');
	}

	return {
		form: await superValidate(zodAdapter(contactFormSchema))
	};
};

export const actions: Actions = {
	default: async ({ request, params, url, getClientAddress, setHeaders }) => {
		const { profile } = await getCachedSiteContent();
		if (!profile.sections.contact) {
			error(404, 'Not found');
		}

		const locale: Locale = params.lang === 'fi' ? 'fi' : 'en';
		const copy = UI_COPY[locale];

		// Extra defense-in-depth alongside SvelteKit's built-in Origin CSRF check
		if (request.headers.get('sec-fetch-site') === 'cross-site') {
			error(403, 'Cross-site requests are not allowed.');
		}

		const form = await superValidate(request, zodAdapter(contactFormSchema));

		// Silent drop for bots filling the hidden honeypot field
		if (form.data.website.length > 0) {
			return message(form, { ok: true });
		}

		if (!form.valid) {
			return fail(400, { form });
		}

		const clientIp = getClientAddress();
		const preCheck = checkContactRateLimit(clientIp);
		if (!preCheck.allowed) {
			setHeaders({ 'retry-after': String(preCheck.retryAfterSeconds) });
			return message(form, { error: copy.contact.rateLimited }, { status: 429 });
		}

		// Verify self-hosted ALTCHA proof-of-work + replay guard before consuming a message slot
		const verification = await verifyAltchaPayload(form.data.altcha);
		if (!verification.ok) {
			return message(form, { error: copy.contact.verifyFailed }, { status: 400 });
		}

		const sanitized = sanitizeContactSubmission({
			name: form.data.name,
			contact: form.data.contact,
			message: form.data.message
		});

		// Guard against payloads composed only of stripped control/bidi characters
		if (sanitized.contact.length < CONTACT_MIN_LENGTH) {
			setError(form, 'contact', 'Please provide an email, @handle, or other way to reach you');
			return fail(400, { form });
		}
		if (sanitized.message.length < MESSAGE_MIN_LENGTH) {
			setError(form, 'message', 'Message must be at least 5 characters');
			return fail(400, { form });
		}

		const limit = consumeContactRateLimit(clientIp);
		if (!limit.allowed) {
			setHeaders({ 'retry-after': String(limit.retryAfterSeconds) });
			return message(form, { error: copy.contact.rateLimited }, { status: 429 });
		}

		const entry = contactMessageSchema.parse({
			id: `msg-${randomUUID()}`,
			name: sanitized.name,
			contact: sanitized.contact,
			contactType: sanitized.contactType,
			message: sanitized.message,
			locale,
			read: false,
			createdAt: new Date().toISOString()
		});

		try {
			await getContentStore().saveMessage(entry);
		} catch (err) {
			console.error('[contact:store-error]', err);
			return message(form, { error: copy.contact.saveFailed }, { status: 500 });
		}

		// Await bounded-timeout Telegram ping and throttled retention cleanup (never fire-and-forget
		// on Cloud Run); message is already safely saved in Firestore even if either fails.
		const adminInboxUrl = `${resolveSiteUrl(url.origin)}/admin/messages`;
		await Promise.all([notifyTelegram(entry, adminInboxUrl), purgeExpiredMessagesIfDue()]);

		return message(form, { ok: true });
	}
};
