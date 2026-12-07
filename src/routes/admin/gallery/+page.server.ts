import { randomUUID } from 'node:crypto';
import { galleryItemSchema } from '$lib/schemas/content';
import { galleryFormSchema, zodAdapter } from '$lib/schemas/forms';
import { requireAdmin } from '$lib/server/auth/session';
import {
	getContentStore,
	getFreshSiteContent,
	invalidateContentCache
} from '$lib/server/content/repository';
import { deleteImageAsset, uploadImageAsset } from '$lib/server/media/uploader';
import { notifySearchEngines } from '$lib/server/seo/indexnow';
import { fail, message, superValidate } from 'sveltekit-superforms';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals);
	const { gallery } = await getFreshSiteContent();
	return {
		gallery,
		form: await superValidate(zodAdapter(galleryFormSchema))
	};
};

export const actions: Actions = {
	addPhoto: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const form = await superValidate(fd, zodAdapter(galleryFormSchema));
		if (!form.valid) {
			return fail(400, { form });
		}

		const file = fd.get('image');
		if (!(file instanceof File) || file.size === 0) {
			return message(form, { error: 'Please select an image to upload.' }, { status: 400 });
		}

		let uploadedUrl: string | undefined;
		try {
			const uploaded = await uploadImageAsset(file, 'gallery');
			uploadedUrl = uploaded.url;
			const site = await getFreshSiteContent();
			const existing = site.gallery;
			const nextSortOrder = existing.reduce((max, g) => Math.max(max, g.sortOrder), -1) + 1;
			const item = galleryItemSchema.parse({
				id: `photo-${randomUUID().slice(0, 8)}`,
				url: uploaded.url,
				title: { en: form.data.titleEn, fi: form.data.titleFi },
				caption: {
					en: form.data.captionEn || form.data.titleEn,
					fi: form.data.captionFi || form.data.captionEn || form.data.titleFi
				},
				sortOrder: nextSortOrder,
				published: true,
				updatedAt: new Date().toISOString()
			});
			await getContentStore().saveGalleryItem(item);
			invalidateContentCache();
			if (site.profile.sections.projects) {
				await notifySearchEngines(['/projects']);
			}
			return message(form, { saved: `Added "${item.title.en}" to visual gallery.` });
		} catch (err) {
			if (uploadedUrl) await deleteImageAsset(uploadedUrl);
			return message(
				form,
				{ error: err instanceof Error ? err.message : 'Upload failed.' },
				{ status: 400 }
			);
		}
	},

	deletePhoto: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '');
		if (!id) return fail(400, { error: 'Missing photo ID.' });

		const site = await getFreshSiteContent();
		const existing = site.gallery.find((g) => g.id === id);
		await getContentStore().deleteGalleryItem(id);
		invalidateContentCache();
		if (existing) await deleteImageAsset(existing.url);
		if (site.profile.sections.projects) {
			await notifySearchEngines(['/projects']);
		}
		return { saved: 'Removed gallery photo.' };
	}
};
