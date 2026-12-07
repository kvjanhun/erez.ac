import { type Locale, contactFormSchema } from '$lib/schemas/content';
import { zodAdapter } from '$lib/schemas/forms';
import { getCachedSiteContent } from '$lib/server/content/repository';
import { checkContactRateLimit, sendContactEmail } from '$lib/server/messaging/email';
import { fail, message, superValidate } from 'sveltekit-superforms';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => ({
	form: await superValidate(zodAdapter(contactFormSchema))
});

export const actions: Actions = {
	default: async ({ request, params, getClientAddress }) => {
		const form = await superValidate(request, zodAdapter(contactFormSchema));

		// Silent drop for bots filling the hidden honeypot field
		if (form.data.website.length > 0) {
			return message(form, { ok: true });
		}

		if (!form.valid) {
			return fail(400, { form });
		}

		if (!checkContactRateLimit(getClientAddress())) {
			return message(
				form,
				{ error: 'Too many messages sent recently. Please try again in a few minutes.' },
				{ status: 429 }
			);
		}

		const locale: Locale = params.lang === 'fi' ? 'fi' : 'en';
		const { profile } = await getCachedSiteContent();
		const result = await sendContactEmail(form.data, profile.email[locale]);
		if (!result.delivered) {
			return message(
				form,
				{ error: result.error ?? 'Failed to deliver message.' },
				{ status: 502 }
			);
		}

		return message(form, { ok: true });
	}
};
