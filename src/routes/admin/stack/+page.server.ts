import { stackGroupSchema } from '$lib/schemas/content';
import { stackGroupFormSchema, stackGroupToFormData, zodAdapter } from '$lib/schemas/forms';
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
	const { stack } = await getFreshSiteContent();
	const groupForms = await Promise.all(
		stack.map((g) =>
			superValidate(stackGroupToFormData(g), zodAdapter(stackGroupFormSchema), { id: g.id })
		)
	);
	const createForm = await superValidate(
		{
			id: '',
			icon: 'monitor',
			category: { en: '', fi: '' },
			entries: [{ name: '', tag: '', note: { en: '', fi: '' } }],
			sortOrder: stack.length
		},
		zodAdapter(stackGroupFormSchema),
		{ id: 'new-stack-group', errors: false }
	);
	return { stack, groupForms, createForm };
};

export const actions: Actions = {
	saveGroup: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await superValidate(request, zodAdapter(stackGroupFormSchema));
		if (!form.valid) {
			return fail(400, { form });
		}

		const site = await getFreshSiteContent();
		const validated = stackGroupSchema.parse({
			...form.data,
			id: form.data.id.toLowerCase(),
			updatedAt: new Date().toISOString()
		});

		await getContentStore().saveStackGroup(validated);
		invalidateContentCache();
		if (site.profile.sections.stack) {
			await notifySearchEngines(['/stack']);
		}
		return message(form, { saved: `Saved stack group "${validated.category.en}".` });
	},

	deleteGroup: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '');
		if (!id) return fail(400, { error: 'Missing group ID.' });
		const site = await getFreshSiteContent();
		await getContentStore().deleteStackGroup(id);
		invalidateContentCache();
		if (site.profile.sections.stack) {
			await notifySearchEngines(['/stack']);
		}
		return { saved: `Deleted stack group "${id}".` };
	}
};
