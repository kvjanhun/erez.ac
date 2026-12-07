import { profileSchema, sectionVisibilitySchema } from '$lib/schemas/content';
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
import { updateSectionVisibility } from '$lib/server/content/sections';
import { notifySearchEngines } from '$lib/server/seo/indexnow';
import { fail, message, superValidate } from 'sveltekit-superforms';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals);
	const { profile } = await getFreshSiteContent();
	return {
		form: await superValidate(profileToFormData(profile), zodAdapter(profileFormSchema)),
		sections: profile.sections,
		updatedAt: profile.updatedAt
	};
};

export const actions: Actions = {
	saveSections: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const nextSections = sectionVisibilitySchema.parse({
			projects: fd.get('projects') === 'on' || fd.get('projects') === 'true',
			stack: fd.get('stack') === 'on' || fd.get('stack') === 'true',
			contact: fd.get('contact') === 'on' || fd.get('contact') === 'true'
		});

		const { updatedAt, sections } = await updateSectionVisibility(nextSections);
		const hidden = [
			!sections.projects ? 'Projects & Images' : null,
			!sections.stack ? 'Tech Stack' : null,
			!sections.contact ? 'Message' : null
		].filter((v): v is string => v !== null);

		const saved =
			hidden.length === 0
				? 'All public sections are visible — navigation and /sitemap.xml updated.'
				: `Section visibility updated (hidden: ${hidden.join(', ')}) — navigation and /sitemap.xml updated.`;

		return { saved, updatedAt };
	},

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
		const notifyPaths = ['/'];
		if (validated.sections.projects) notifyPaths.push('/projects');
		if (validated.sections.stack) notifyPaths.push('/stack');
		if (validated.sections.contact) notifyPaths.push('/contact');
		await notifySearchEngines(notifyPaths);

		return message(form, {
			saved: 'Saved to store, SSR cache invalidated, and /sitemap.xml lastmod updated.',
			updatedAt
		});
	}
};
