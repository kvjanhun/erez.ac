import { slugIdSchema, stackGroupSchema } from '$lib/schemas/content';
import { stackGroupFormSchema } from '$lib/schemas/forms';
import { requireAdmin } from '$lib/server/auth/session';
import { getAdminRequestSite } from '$lib/server/content/admin-request';
import {
	getContentStore,
	getFreshSiteContent,
	invalidateContentCache
} from '$lib/server/content/repository';
import { notifySearchEngines } from '$lib/server/seo/indexnow';
import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

function parseStackGroupForm(fd: FormData) {
	let rawEntries: unknown = [];
	const entriesJson = String(fd.get('entries') ?? '').trim();
	if (entriesJson) {
		try {
			rawEntries = JSON.parse(entriesJson);
		} catch {
			return { ok: false as const, error: 'Invalid stack entries payload.' };
		}
	}

	const parsed = stackGroupFormSchema.safeParse({
		id: String(fd.get('id') ?? ''),
		icon: String(fd.get('icon') ?? 'monitor'),
		category: {
			en: String(fd.get('categoryEn') ?? ''),
			fi: String(fd.get('categoryFi') ?? '')
		},
		entries: rawEntries,
		sortOrder: fd.get('sortOrder') ?? 0
	});

	if (!parsed.success) {
		const fieldErrors = parsed.error.flatten().fieldErrors;
		return {
			ok: false as const,
			error: parsed.error.issues[0]?.message ?? 'Please check the stack layer fields.',
			idError: fieldErrors.id?.[0]
		};
	}

	return { ok: true as const, data: parsed.data };
}

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals);
	const { stack } = await getAdminRequestSite(locals);
	return { stack };
};

export const actions: Actions = {
	createGroup: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const parsed = parseStackGroupForm(fd);
		if (!parsed.ok) {
			return fail(400, { error: parsed.error, createIdError: parsed.idError });
		}

		const site = await getFreshSiteContent();
		if (site.stack.some((g) => g.id === parsed.data.id)) {
			return fail(409, {
				error: `A stack layer with slug "${parsed.data.id}" already exists. Edit the existing layer or pick a unique slug.`,
				createIdError: `Slug "${parsed.data.id}" is already in use.`
			});
		}

		const validated = stackGroupSchema.parse({
			...parsed.data,
			updatedAt: new Date().toISOString()
		});

		await getContentStore().saveStackGroup(validated);
		invalidateContentCache();
		if (site.profile.sections.stack) {
			await notifySearchEngines(['/stack']);
		}
		return { saved: `Saved stack group "${validated.category.en}".` };
	},

	saveGroup: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const parsed = parseStackGroupForm(fd);
		if (!parsed.ok) {
			return fail(400, { error: parsed.error });
		}

		const site = await getFreshSiteContent();
		if (!site.stack.some((g) => g.id === parsed.data.id)) {
			return fail(404, { error: 'Stack layer not found.' });
		}

		const validated = stackGroupSchema.parse({
			...parsed.data,
			updatedAt: new Date().toISOString()
		});

		await getContentStore().saveStackGroup(validated);
		invalidateContentCache();
		if (site.profile.sections.stack) {
			await notifySearchEngines(['/stack']);
		}
		return { saved: `Saved stack group "${validated.category.en}".` };
	},

	deleteGroup: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const parsedId = slugIdSchema.safeParse(String(fd.get('id') ?? ''));
		if (!parsedId.success) return fail(400, { error: 'Invalid group ID.' });

		const id = parsedId.data;
		const site = await getFreshSiteContent();
		if (!site.stack.some((g) => g.id === id)) {
			return fail(404, { error: 'Stack layer not found.' });
		}

		await getContentStore().deleteStackGroup(id);
		invalidateContentCache();
		if (site.profile.sections.stack) {
			await notifySearchEngines(['/stack']);
		}
		return { saved: `Deleted stack group "${id}".` };
	}
};
