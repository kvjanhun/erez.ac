import { reorderByDirection } from '$lib/components/admin/image-order';
import { slugIdSchema, stackGroupSchema } from '$lib/schemas/content';
import { stackGroupFormSchema } from '$lib/schemas/forms';
import { requireAdmin } from '$lib/server/auth/session';
import {
	getCachedSiteContent,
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
	const { stack } = await getCachedSiteContent();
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

		const nextSortOrder = site.stack.reduce((max, g) => Math.max(max, g.sortOrder), -1) + 1;
		const validated = stackGroupSchema.parse({
			...parsed.data,
			sortOrder: fd.has('sortOrder') ? parsed.data.sortOrder : nextSortOrder,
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
		const existing = site.stack.find((g) => g.id === parsed.data.id);
		if (!existing) {
			return fail(404, { error: 'Stack layer not found.' });
		}

		const validated = stackGroupSchema.parse({
			...parsed.data,
			sortOrder: fd.has('sortOrder') ? parsed.data.sortOrder : existing.sortOrder,
			updatedAt: new Date().toISOString()
		});

		await getContentStore().saveStackGroup(validated);
		invalidateContentCache();
		if (site.profile.sections.stack) {
			await notifySearchEngines(['/stack']);
		}
		return { saved: `Saved stack group "${validated.category.en}".` };
	},

	moveGroup: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const parsedId = slugIdSchema.safeParse(String(fd.get('id') ?? ''));
		const direction = String(fd.get('direction') ?? '');
		if (!parsedId.success || (direction !== 'up' && direction !== 'down')) {
			return fail(400, { error: 'Invalid stack layer move request.' });
		}

		const site = await getFreshSiteContent();
		const reordered = reorderByDirection(site.stack, parsedId.data, direction);
		if (!reordered) {
			return fail(400, { error: 'Stack layer cannot be moved further in that direction.' });
		}

		const prevOrder = new Map(site.stack.map((g) => [g.id, g.sortOrder]));
		const nowIso = new Date().toISOString();
		const changed = reordered.filter((g) => prevOrder.get(g.id) !== g.sortOrder);
		const store = getContentStore();
		await Promise.all(
			changed.map((g) => store.saveStackGroup(stackGroupSchema.parse({ ...g, updatedAt: nowIso })))
		);
		invalidateContentCache();
		if (site.profile.sections.stack) {
			await notifySearchEngines(['/stack']);
		}
		const moved = reordered.find((g) => g.id === parsedId.data);
		return { saved: `Reordered stack group "${moved?.category.en ?? parsedId.data}".` };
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
