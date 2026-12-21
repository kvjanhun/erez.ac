import { randomUUID } from 'node:crypto';
import { isExactIdPermutation } from '$lib/components/admin/image-order';
import { projectSchema, slugIdSchema } from '$lib/schemas/content';
import {
	parseTechStackFields,
	projectFormSchema,
	projectImageMetadataSchema,
	projectImageOrderSchema
} from '$lib/schemas/forms';
import { requireAdmin } from '$lib/server/auth/session';
import { getAdminRequestSite } from '$lib/server/content/admin-request';
import {
	getContentStore,
	getFreshSiteContent,
	invalidateContentCache
} from '$lib/server/content/repository';
import { deleteImageAsset, uploadImageAsset } from '$lib/server/media/uploader';
import { notifySearchEngines } from '$lib/server/seo/indexnow';
import { isKnownTechIcon, listTechIcons } from '$lib/server/tech-icons';
import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

const MAX_PROJECT_IMAGES = 6;

function parseProjectForm(fd: FormData) {
	return projectFormSchema.safeParse({
		id: String(fd.get('id') ?? ''),
		title: String(fd.get('title') ?? ''),
		url: String(fd.get('url') ?? ''),
		urlLabel: String(fd.get('urlLabel') ?? ''),
		summaryEn: String(fd.get('summaryEn') ?? ''),
		summaryFi: String(fd.get('summaryFi') ?? ''),
		sortOrder: fd.get('sortOrder') ?? 0,
		stack: parseTechStackFields(fd),
		published: fd.get('published') === 'on' || fd.get('published') === 'true'
	});
}

async function findUnknownTech(stack: { icon: string }[]): Promise<string | undefined> {
	for (const { icon } of stack) {
		if (!(await isKnownTechIcon(icon))) return icon;
	}
	return undefined;
}

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals);
	const { projects } = await getAdminRequestSite(locals);
	return { projects, techCatalog: await listTechIcons() };
};

export const actions: Actions = {
	createProject: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const parsed = parseProjectForm(fd);
		if (!parsed.success) {
			const fieldErrors = parsed.error.flatten().fieldErrors;
			return fail(400, {
				error: parsed.error.issues[0]?.message ?? 'Invalid project fields.',
				createErrors: {
					id: fieldErrors.id?.[0],
					title: fieldErrors.title?.[0],
					url: fieldErrors.url?.[0]
				}
			});
		}

		const id = parsed.data.id;
		const unknownTech = await findUnknownTech(parsed.data.stack);
		if (unknownTech) {
			return fail(400, {
				error: `Unknown technology icon "${unknownTech}".`,
				createErrors: {}
			});
		}
		const site = await getFreshSiteContent();
		if (site.projects.some((p) => p.id === id)) {
			return fail(409, {
				error: `A project with slug "${id}" already exists. Edit the existing card or choose a unique slug.`,
				createErrors: { id: `Slug "${id}" is already in use.` }
			});
		}

		const nextSortOrder = site.projects.reduce((max, p) => Math.max(max, p.sortOrder), -1) + 1;
		const validated = projectSchema.parse({
			id,
			title: parsed.data.title,
			url: parsed.data.url,
			urlLabel: parsed.data.urlLabel,
			summary: { en: parsed.data.summaryEn, fi: parsed.data.summaryFi },
			images: [],
			stack: parsed.data.stack,
			sortOrder: fd.has('sortOrder') ? parsed.data.sortOrder : nextSortOrder,
			published: parsed.data.published,
			updatedAt: new Date().toISOString()
		});

		await getContentStore().saveProject(validated);
		invalidateContentCache();
		if (site.profile.sections.projects && validated.published) {
			await notifySearchEngines(['/projects']);
		}
		return { saved: `Project "${validated.title}" created.` };
	},

	saveProject: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const parsed = parseProjectForm(fd);
		if (!parsed.success) {
			const fieldErrors = parsed.error.flatten().fieldErrors;
			return fail(400, {
				error: parsed.error.issues[0]?.message ?? 'Invalid project fields.',
				projectId: String(fd.get('id') ?? ''),
				fieldErrors: {
					title: fieldErrors.title?.[0],
					url: fieldErrors.url?.[0]
				}
			});
		}

		const id = parsed.data.id;
		const unknownTech = await findUnknownTech(parsed.data.stack);
		if (unknownTech) {
			return fail(400, {
				error: `Unknown technology icon "${unknownTech}".`,
				projectId: id,
				fieldErrors: {}
			});
		}
		const site = await getFreshSiteContent();
		const existing = site.projects.find((p) => p.id === id);
		if (!existing) {
			return fail(404, { error: 'Project not found.' });
		}

		const validated = projectSchema.parse({
			id,
			title: parsed.data.title,
			url: parsed.data.url,
			urlLabel: parsed.data.urlLabel,
			summary: { en: parsed.data.summaryEn, fi: parsed.data.summaryFi },
			images: existing.images,
			stack: parsed.data.stack,
			sortOrder: parsed.data.sortOrder,
			published: parsed.data.published,
			updatedAt: new Date().toISOString()
		});

		await getContentStore().saveProject(validated);
		invalidateContentCache();
		if (site.profile.sections.projects && (existing.published || validated.published)) {
			await notifySearchEngines(['/projects']);
		}
		return { saved: `Project "${validated.title}" saved.` };
	},

	uploadImage: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const parsedId = slugIdSchema.safeParse(String(fd.get('projectId') ?? ''));
		if (!parsedId.success) return fail(400, { error: 'Invalid project ID.' });

		const projectId = parsedId.data;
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
			if (site.profile.sections.projects && project.published) {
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
		if (site.profile.sections.projects && project.published) {
			await notifySearchEngines(['/projects']);
		}
		return { saved: `Updated image details for "${project.title}".` };
	},

	reorderImages: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const parsed = projectImageOrderSchema.safeParse({
			projectId: String(fd.get('projectId') ?? ''),
			imageIds: fd.getAll('imageId').map((v) => String(v).trim())
		});
		if (!parsed.success) {
			return fail(400, {
				error: parsed.error.issues[0]?.message ?? 'Invalid image order.'
			});
		}

		const { projectId, imageIds } = parsed.data;
		const site = await getFreshSiteContent();
		const project = site.projects.find((p) => p.id === projectId);
		if (!project) return fail(404, { error: 'Project not found.' });

		if (
			!isExactIdPermutation(
				project.images.map((img) => img.id),
				imageIds
			)
		) {
			return fail(409, {
				error: 'Project images changed; please reload and try again.'
			});
		}

		if (project.images.every((img, idx) => img.id === imageIds[idx])) {
			return { saved: `Reordered images for "${project.title}".` };
		}

		const byId = new Map(project.images.map((img) => [img.id, img]));
		const images = imageIds.flatMap((id) => {
			const img = byId.get(id);
			return img ? [img] : [];
		});
		const updated = projectSchema.parse({
			...project,
			images,
			updatedAt: new Date().toISOString()
		});

		await getContentStore().saveProject(updated);
		invalidateContentCache();
		if (site.profile.sections.projects && project.published) {
			await notifySearchEngines(['/projects']);
		}
		return { saved: `Reordered images for "${project.title}".` };
	},

	removeImage: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const parsedId = slugIdSchema.safeParse(String(fd.get('projectId') ?? ''));
		if (!parsedId.success) return fail(400, { error: 'Invalid project ID.' });

		const projectId = parsedId.data;
		const imageId = String(fd.get('imageId') ?? '').trim();
		const site = await getFreshSiteContent();
		const project = site.projects.find((p) => p.id === projectId);
		if (!project) return fail(404, { error: 'Project not found.' });

		const target = project.images.find((img) => img.id === imageId);
		if (!target) return fail(404, { error: 'Project image not found.' });

		const updated = projectSchema.parse({
			...project,
			images: project.images.filter((img) => img.id !== imageId),
			updatedAt: new Date().toISOString()
		});
		await getContentStore().saveProject(updated);
		invalidateContentCache();
		await deleteImageAsset(target.url);
		if (site.profile.sections.projects && project.published) {
			await notifySearchEngines(['/projects']);
		}
		return { saved: 'Removed project image.' };
	},

	deleteProject: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const parsedId = slugIdSchema.safeParse(String(fd.get('id') ?? ''));
		if (!parsedId.success) return fail(400, { error: 'Invalid project ID.' });

		const id = parsedId.data;
		const site = await getFreshSiteContent();
		const existing = site.projects.find((p) => p.id === id);
		if (!existing) return fail(404, { error: 'Project not found.' });

		await getContentStore().deleteProject(id);
		invalidateContentCache();
		if (existing.images.length > 0) {
			await Promise.all(existing.images.map((img) => deleteImageAsset(img.url)));
		}
		if (site.profile.sections.projects && existing.published) {
			await notifySearchEngines(['/projects']);
		}
		return { saved: `Deleted project "${id}".` };
	}
};
