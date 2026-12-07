import { profileSchema } from '$lib/schemas/content';
import {
	parseParagraphs,
	profileFormSchema,
	profileToFormData,
	zodAdapter
} from '$lib/schemas/forms';
import { requireAdmin } from '$lib/server/auth/session';
import {
	getContentStore,
	getFreshSiteContent,
	invalidateContentCache
} from '$lib/server/content/repository';
import { notifySearchEngines } from '$lib/server/seo/indexnow';
import { fail, message, superValidate } from 'sveltekit-superforms';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals);
	const { profile } = await getFreshSiteContent();
	return {
		form: await superValidate(profileToFormData(profile), zodAdapter(profileFormSchema)),
		updatedAt: profile.updatedAt
	};
};

export const actions: Actions = {
	saveProfile: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await superValidate(request, zodAdapter(profileFormSchema));
		if (!form.valid) {
			return fail(400, { form });
		}

		const existing = (await getFreshSiteContent()).profile;
		const updatedAt = new Date().toISOString();
		const validated = profileSchema.parse({
			...existing,
			name: form.data.name,
			email: form.data.email,
			githubUrl: form.data.githubUrl,
			linkedinUrl: form.data.linkedinUrl,
			role: form.data.role,
			statement: form.data.statement,
			introParagraphs: {
				en: parseParagraphs(form.data.introEnText),
				fi: parseParagraphs(form.data.introFiText)
			},
			highlights: form.data.highlights,
			updatedAt
		});

		await getContentStore().saveProfile(validated);
		invalidateContentCache();
		await notifySearchEngines(['/', '/contact']);

		return message(form, {
			saved: 'Saved to store, SSR cache invalidated, and /sitemap.xml lastmod updated.',
			updatedAt
		});
	}
};
