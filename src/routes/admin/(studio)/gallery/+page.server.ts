import { randomUUID } from 'node:crypto';
import { galleryItemSchema, slugIdSchema } from '$lib/schemas/content';
import { galleryFormSchema, galleryUpdateFormSchema } from '$lib/schemas/forms';
import { requireAdmin } from '$lib/server/auth/session';
import { getAdminRequestSite } from '$lib/server/content/admin-request';
import {
	getContentStore,
	getFreshSiteContent,
	invalidateContentCache
} from '$lib/server/content/repository';
import { deleteImageAsset, uploadImageAsset } from '$lib/server/media/uploader';
import { notifySearchEngines } from '$lib/server/seo/indexnow';
import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals);
	const { gallery } = await getAdminRequestSite(locals);
	return { gallery };
};

export const actions: Actions = {
	addPhoto: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const parsed = galleryFormSchema.safeParse({
			titleEn: String(fd.get('titleEn') ?? ''),
			titleFi: String(fd.get('titleFi') ?? ''),
			captionEn: String(fd.get('captionEn') ?? ''),
			captionFi: String(fd.get('captionFi') ?? '')
		});
		if (!parsed.success) {
			const fieldErrors = parsed.error.flatten().fieldErrors;
			return fail(400, {
				error: parsed.error.issues[0]?.message ?? 'Please fill out the required fields.',
				createErrors: {
					titleEn: fieldErrors.titleEn?.[0],
					titleFi: fieldErrors.titleFi?.[0]
				}
			});
		}

		const file = fd.get('image');
		if (!(file instanceof File) || file.size === 0) {
			return fail(400, { error: 'Please select an image to upload.' });
		}

		let uploadedUrl: string | undefined;
		try {
			const site = await getFreshSiteContent();
			const uploaded = await uploadImageAsset(file, 'gallery');
			uploadedUrl = uploaded.url;
			const nextSortOrder = site.gallery.reduce((max, g) => Math.max(max, g.sortOrder), -1) + 1;
			const item = galleryItemSchema.parse({
				id: `photo-${randomUUID().slice(0, 8)}`,
				url: uploaded.url,
				title: { en: parsed.data.titleEn, fi: parsed.data.titleFi },
				caption: {
					en: parsed.data.captionEn || parsed.data.titleEn,
					fi: parsed.data.captionFi || parsed.data.captionEn || parsed.data.titleFi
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
			return { saved: `Added "${item.title.en}" to visual gallery.` };
		} catch (err) {
			if (uploadedUrl) await deleteImageAsset(uploadedUrl);
			return fail(400, { error: err instanceof Error ? err.message : 'Upload failed.' });
		}
	},

	updatePhoto: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const parsed = galleryUpdateFormSchema.safeParse({
			id: String(fd.get('id') ?? ''),
			titleEn: String(fd.get('titleEn') ?? ''),
			titleFi: String(fd.get('titleFi') ?? ''),
			captionEn: String(fd.get('captionEn') ?? ''),
			captionFi: String(fd.get('captionFi') ?? ''),
			sortOrder: fd.get('sortOrder') ?? 0,
			published: fd.get('published') === 'on' || fd.get('published') === 'true'
		});
		if (!parsed.success) {
			return fail(400, {
				error: parsed.error.issues[0]?.message ?? 'Invalid photo details.'
			});
		}

		const site = await getFreshSiteContent();
		const existing = site.gallery.find((g) => g.id === parsed.data.id);
		if (!existing) return fail(404, { error: 'Gallery photo not found.' });

		const updated = galleryItemSchema.parse({
			...existing,
			title: { en: parsed.data.titleEn, fi: parsed.data.titleFi },
			caption: { en: parsed.data.captionEn, fi: parsed.data.captionFi },
			sortOrder: parsed.data.sortOrder,
			published: parsed.data.published,
			updatedAt: new Date().toISOString()
		});

		await getContentStore().saveGalleryItem(updated);
		invalidateContentCache();
		if (site.profile.sections.projects && (existing.published || updated.published)) {
			await notifySearchEngines(['/projects']);
		}
		return { saved: `Updated "${updated.title.en}".` };
	},

	deletePhoto: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const parsedId = slugIdSchema.safeParse(String(fd.get('id') ?? ''));
		if (!parsedId.success) return fail(400, { error: 'Invalid photo ID.' });

		const id = parsedId.data;
		const site = await getFreshSiteContent();
		const existing = site.gallery.find((g) => g.id === id);
		if (!existing) return fail(404, { error: 'Gallery photo not found.' });

		await getContentStore().deleteGalleryItem(id);
		invalidateContentCache();
		await deleteImageAsset(existing.url);
		if (site.profile.sections.projects && existing.published) {
			await notifySearchEngines(['/projects']);
		}
		return { saved: 'Removed gallery photo.' };
	}
};
