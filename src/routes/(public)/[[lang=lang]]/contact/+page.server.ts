import { randomUUID } from 'node:crypto';
import { UI_COPY } from '$lib/i18n/ui';
import { CONTACT_MIN_LENGTH, MESSAGE_MIN_LENGTH } from '$lib/messaging/contact';
import { type Locale, contactMessageSchema } from '$lib/schemas/content';
import { createContactFormSchema } from '$lib/schemas/forms';
import {
	getCachedSiteContent,
	getContentStore,
	invalidateUnreadMessageCount
} from '$lib/server/content/repository';
import { resolveSiteUrl } from '$lib/server/env';
import { resolveClientIp } from '$lib/server/host';
import { verifyAltchaPayload } from '$lib/server/messaging/altcha';
import { checkContactRateLimit, consumeContactRateLimit } from '$lib/server/messaging/rate-limit';
import { sanitizeContactSubmission } from '$lib/server/messaging/sanitize';
import { notifyTelegram } from '$lib/server/messaging/telegram';
import { error, fail } from '@sveltejs/kit';
import type { Actions } from './$types';

export interface ContactFieldErrors {
	name?: string;
	contact?: string;
	message?: string;
}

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

		const fd = await request.formData();
		const values = {
			name: String(fd.get('name') ?? ''),
			contact: String(fd.get('contact') ?? ''),
			message: String(fd.get('message') ?? ''),
			website: String(fd.get('website') ?? ''),
			altcha: String(fd.get('altcha') ?? '')
		};

		// Genuine HTTP 200 silent drop for bots filling the hidden honeypot field
		if (values.website.length > 0) {
			return { ok: true as const };
		}

		const parsed = createContactFormSchema(locale).safeParse(values);
		if (!parsed.success) {
			const fieldErrors = parsed.error.flatten().fieldErrors;
			const errors: ContactFieldErrors = {
				name: fieldErrors.name?.[0],
				contact: fieldErrors.contact?.[0],
				message: fieldErrors.message?.[0]
			};
			return fail(400, {
				errors,
				values: { name: values.name, contact: values.contact, message: values.message }
			});
		}

		const clientIp = resolveClientIp(getClientAddress, request.headers);
		const preCheck = checkContactRateLimit(clientIp);
		if (!preCheck.allowed) {
			setHeaders({ 'retry-after': String(preCheck.retryAfterSeconds) });
			return fail(429, {
				error: copy.contact.rateLimited,
				values: { name: values.name, contact: values.contact, message: values.message }
			});
		}

		// Verify self-hosted ALTCHA proof-of-work + replay guard before consuming a message slot
		const verification = await verifyAltchaPayload(parsed.data.altcha);
		if (!verification.ok) {
			return fail(400, {
				error: copy.contact.verifyFailed,
				values: { name: values.name, contact: values.contact, message: values.message }
			});
		}

		const sanitized = sanitizeContactSubmission({
			name: parsed.data.name,
			contact: parsed.data.contact,
			message: parsed.data.message
		});

		// Guard against payloads composed only of stripped control/bidi characters
		if (sanitized.contact.length < CONTACT_MIN_LENGTH) {
			const errors: ContactFieldErrors = { contact: copy.contact.validation.contactMin };
			return fail(400, {
				errors,
				values: { name: values.name, contact: values.contact, message: values.message }
			});
		}
		if (sanitized.message.length < MESSAGE_MIN_LENGTH) {
			const errors: ContactFieldErrors = { message: copy.contact.validation.messageMin };
			return fail(400, {
				errors,
				values: { name: values.name, contact: values.contact, message: values.message }
			});
		}

		const limit = consumeContactRateLimit(clientIp);
		if (!limit.allowed) {
			setHeaders({ 'retry-after': String(limit.retryAfterSeconds) });
			return fail(429, {
				error: copy.contact.rateLimited,
				values: { name: values.name, contact: values.contact, message: values.message }
			});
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
			invalidateUnreadMessageCount();
		} catch (err) {
			console.error('[contact:store-error]', err);
			return fail(500, {
				error: copy.contact.saveFailed,
				values: { name: values.name, contact: values.contact, message: values.message }
			});
		}

		// Await bounded-timeout Telegram ping (never fire-and-forget on Cloud Run);
		// message is already safely persisted in Firestore even if notification fails.
		const adminInboxUrl = `${resolveSiteUrl(url.origin)}/admin/messages`;
		await notifyTelegram(entry, adminInboxUrl);

		return { ok: true as const };
	}
};
