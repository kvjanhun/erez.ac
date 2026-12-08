import { profileSchema, sectionVisibilitySchema } from '$lib/schemas/content';
import { parseParagraphs, profileFormSchema, profileToFormData } from '$lib/schemas/forms';
import { requireAdmin } from '$lib/server/auth/session';
import { getAdminRequestSite } from '$lib/server/content/admin-request';
import {
	getContentStore,
	getFreshSiteContent,
	invalidateContentCache
} from '$lib/server/content/repository';
import { updateSectionVisibility } from '$lib/server/content/sections';
import { notifySearchEngines } from '$lib/server/seo/indexnow';
import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals);
	const { profile } = await getAdminRequestSite(locals);
	return {
		profile: profileToFormData(profile),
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
		const fd = await request.formData();

		let rawHighlights: unknown = [];
		const highlightsJson = String(fd.get('highlights') ?? '').trim();
		if (highlightsJson) {
			try {
				rawHighlights = JSON.parse(highlightsJson);
			} catch {
				return fail(400, { error: 'Invalid highlights payload.' });
			}
		}

		const parsed = profileFormSchema.safeParse({
			name: String(fd.get('name') ?? ''),
			email: {
				en: String(fd.get('emailEn') ?? ''),
				fi: String(fd.get('emailFi') ?? '')
			},
			githubUrl: String(fd.get('githubUrl') ?? ''),
			linkedinUrl: String(fd.get('linkedinUrl') ?? ''),
			role: {
				en: String(fd.get('roleEn') ?? ''),
				fi: String(fd.get('roleFi') ?? '')
			},
			statement: {
				en: String(fd.get('statementEn') ?? ''),
				fi: String(fd.get('statementFi') ?? '')
			},
			introEnText: String(fd.get('introEn') ?? ''),
			introFiText: String(fd.get('introFi') ?? ''),
			highlights: rawHighlights
		});

		if (!parsed.success) {
			return fail(400, {
				error: parsed.error.issues[0]?.message ?? 'Please check the profile fields and try again.'
			});
		}

		const existing = (await getFreshSiteContent()).profile;
		const updatedAt = new Date().toISOString();
		const validated = profileSchema.parse({
			...existing,
			name: parsed.data.name,
			email: parsed.data.email,
			githubUrl: parsed.data.githubUrl,
			linkedinUrl: parsed.data.linkedinUrl,
			role: parsed.data.role,
			statement: parsed.data.statement,
			introParagraphs: {
				en: parseParagraphs(parsed.data.introEnText),
				fi: parseParagraphs(parsed.data.introFiText)
			},
			highlights: parsed.data.highlights,
			updatedAt
		});

		await getContentStore().saveProfile(validated);
		invalidateContentCache();
		const notifyPaths = ['/', '/privacy', '/licenses'];
		if (validated.sections.projects) notifyPaths.push('/projects');
		if (validated.sections.stack) notifyPaths.push('/stack');
		if (validated.sections.contact) notifyPaths.push('/contact');
		await notifySearchEngines(notifyPaths);

		return {
			saved: 'Saved to store, SSR cache invalidated, and /sitemap.xml lastmod updated.',
			updatedAt
		};
	}
};
