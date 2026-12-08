import { randomUUID } from 'node:crypto';
import { projectSchema } from '$lib/schemas/content';
import {
	projectFormSchema,
	projectImageMetadataSchema,
	projectToFormData,
	zodAdapter
} from '$lib/schemas/forms';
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

const MAX_PROJECT_IMAGES = 6;

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals);
	const { projects } = await getFreshSiteContent();
	const projectForms = await Promise.all(
		projects.map((p) =>
			superValidate(projectToFormData(p), zodAdapter(projectFormSchema), { id: p.id })
		)
	);
	const createForm = await superValidate(zodAdapter(projectFormSchema), { id: 'new-project' });
	return { projects, projectForms, createForm };
};

export const actions: Actions = {
	saveProject: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await superValidate(request, zodAdapter(projectFormSchema));
		if (!form.valid) {
			return fail(400, { form });
		}

		const id = form.data.id.toLowerCase();
		const site = await getFreshSiteContent();
		const existing = site.projects.find((p) => p.id === id);
		const validated = projectSchema.parse({
			id,
			title: form.data.title,
			url: form.data.url,
			urlLabel: form.data.urlLabel,
			summary: { en: form.data.summaryEn, fi: form.data.summaryFi },
			images: existing?.images ?? [],
			sortOrder: form.data.sortOrder,
			published: form.data.published,
			updatedAt: new Date().toISOString()
		});

		await getContentStore().saveProject(validated);
		invalidateContentCache();
		if (site.profile.sections.projects) {
			await notifySearchEngines(['/projects']);
		}
		return message(form, { saved: `Project "${validated.title}" saved.` });
	},

	uploadImage: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const projectId = String(fd.get('projectId') ?? '');
		const file = fd.get('image');
		const altEn = String(fd.get('altEn') ?? '').trim();
		const altFi = String(fd.get('altFi') ?? '').trim();
		const captionEn = String(fd.get('captionEn') ?? '').trim();
		const captionFi = String(fd.get('captionFi') ?? '').trim();

		const site = await getFreshSiteContent();
		const project = site.projects.find((p) => p.id === projectId);
		if (!project) return fail(404, { error: 'Project not found.' });
		if (project.images.length >= MAX_PROJECT_IMAGES) {
			return fail(400, { error: `Maximum of ${MAX_PROJECT_IMAGES} images per project reached.` });
		}
		if (!(file instanceof File) || file.size === 0) {
			return fail(400, { error: 'Please select an image file.' });
		}

		let uploadedUrl: string | undefined;
		try {
			const uploaded = await uploadImageAsset(file, 'projects');
			uploadedUrl = uploaded.url;
			const updated = projectSchema.parse({
				...project,
				images: [
					...project.images,
					{
						id: randomUUID().slice(0, 8),
						url: uploaded.url,
						alt: { en: altEn || project.title, fi: altFi || altEn || project.title },
						caption: {
							en: captionEn || project.title,
							fi: captionFi || captionEn || project.title
						}
					}
				],
				updatedAt: new Date().toISOString()
			});
			await getContentStore().saveProject(updated);
			invalidateContentCache();
			if (site.profile.sections.projects) {
				await notifySearchEngines(['/projects']);
			}
			return { saved: `Uploaded image to "${project.title}".` };
		} catch (err) {
			if (uploadedUrl) await deleteImageAsset(uploadedUrl);
			return fail(400, { error: err instanceof Error ? err.message : 'Image upload failed.' });
		}
	},

	updateImage: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const parsed = projectImageMetadataSchema.safeParse({
			projectId: String(fd.get('projectId') ?? ''),
			imageId: String(fd.get('imageId') ?? ''),
			altEn: String(fd.get('altEn') ?? ''),
			altFi: String(fd.get('altFi') ?? ''),
			captionEn: String(fd.get('captionEn') ?? ''),
			captionFi: String(fd.get('captionFi') ?? '')
		});
		if (!parsed.success) {
			return fail(400, {
				error: parsed.error.issues[0]?.message ?? 'Invalid image metadata.'
			});
		}

		const { projectId, imageId, altEn, altFi, captionEn, captionFi } = parsed.data;
		const site = await getFreshSiteContent();
		const project = site.projects.find((p) => p.id === projectId);
		if (!project) return fail(404, { error: 'Project not found.' });
		if (!project.images.some((img) => img.id === imageId)) {
			return fail(404, { error: 'Project image not found.' });
		}

		const updated = projectSchema.parse({
			...project,
			images: project.images.map((img) =>
				img.id === imageId
					? {
							...img,
							alt: { en: altEn, fi: altFi },
							caption: { en: captionEn, fi: captionFi }
						}
					: img
			),
			updatedAt: new Date().toISOString()
		});

		await getContentStore().saveProject(updated);
		invalidateContentCache();
		if (site.profile.sections.projects) {
			await notifySearchEngines(['/projects']);
		}
		return { saved: `Updated image details for "${project.title}".` };
	},

	removeImage: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const projectId = String(fd.get('projectId') ?? '');
		const imageId = String(fd.get('imageId') ?? '');
		const site = await getFreshSiteContent();
		const project = site.projects.find((p) => p.id === projectId);
		if (!project) return fail(404, { error: 'Project not found.' });

		const target = project.images.find((img) => img.id === imageId);
		const updated = projectSchema.parse({
			...project,
			images: project.images.filter((img) => img.id !== imageId),
			updatedAt: new Date().toISOString()
		});
		await getContentStore().saveProject(updated);
		invalidateContentCache();
		if (target) await deleteImageAsset(target.url);
		if (site.profile.sections.projects) {
			await notifySearchEngines(['/projects']);
		}
		return { saved: 'Removed project image.' };
	},

	deleteProject: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '');
		if (!id) return fail(400, { error: 'Missing project ID.' });

		const site = await getFreshSiteContent();
		const existing = site.projects.find((p) => p.id === id);
		await getContentStore().deleteProject(id);
		invalidateContentCache();
		if (existing && existing.images.length > 0) {
			await Promise.all(existing.images.map((img) => deleteImageAsset(img.url)));
		}
		if (site.profile.sections.projects) {
			await notifySearchEngines(['/projects']);
		}
		return { saved: `Deleted project "${id}".` };
	}
};
