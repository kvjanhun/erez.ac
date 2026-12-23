import { UI_COPY } from '$lib/i18n/ui';
import { z } from 'zod';
import {
	type Locale,
	MAX_PROJECT_TECH,
	type Profile,
	highlightItemSchema,
	localizedEmailSchema,
	localizedTextSchema,
	profileSchema,
	projectSchema,
	projectTechSchema,
	slugIdSchema,
	stackEntrySchema,
	stackGroupSchema
} from './content';

export function parseParagraphs(raw: string): string[] {
	return raw
		.split(/\n{2,}/)
		.map((s) => s.trim())
		.filter(Boolean);
}

export function createContactFormSchema(locale: Locale) {
	const v = UI_COPY[locale].contact.validation;
	return z.object({
		name: z.string().trim().max(80, v.nameMax).optional().default(''),
		contact: z.string().trim().min(2, v.contactMin).max(120, v.contactMax),
		message: z.preprocess(
			(val) => (typeof val === 'string' ? val.replace(/\r\n?/g, '\n') : val),
			z.string().trim().min(5, v.messageMin).max(500, v.messageMax)
		),
		website: z.string().optional().default(''),
		altcha: z.string().optional().default('')
	});
}

export const profileFormSchema = z.object({
	name: profileSchema.shape.name,
	email: localizedEmailSchema,
	githubUrl: profileSchema.shape.githubUrl,
	linkedinUrl: profileSchema.shape.linkedinUrl,
	role: localizedTextSchema,
	statement: localizedTextSchema,
	introEnText: z
		.string()
		.trim()
		.refine((v) => {
			const count = parseParagraphs(v).length;
			return count >= 1 && count <= 5;
		}, 'Enter between 1 and 5 English intro paragraphs'),
	introFiText: z
		.string()
		.trim()
		.refine((v) => {
			const count = parseParagraphs(v).length;
			return count >= 1 && count <= 5;
		}, 'Enter between 1 and 5 Finnish intro paragraphs'),
	highlights: z
		.array(highlightItemSchema)
		.max(4)
		.refine(
			(items) => new Set(items.map((item) => item.id)).size === items.length,
			'Each overview highlight must have a unique key'
		)
});
export type ProfileFormInput = z.infer<typeof profileFormSchema>;

export function profileToFormData(profile: Profile): ProfileFormInput {
	return {
		name: profile.name,
		email: { ...profile.email },
		githubUrl: profile.githubUrl,
		linkedinUrl: profile.linkedinUrl,
		role: { ...profile.role },
		statement: { ...profile.statement },
		introEnText: profile.introParagraphs.en.join('\n\n'),
		introFiText: profile.introParagraphs.fi.join('\n\n'),
		highlights: profile.highlights.map((h) => ({
			...h,
			title: { ...h.title },
			description: { ...h.description }
		}))
	};
}

export const projectFormSchema = z.object({
	id: projectSchema.shape.id,
	title: projectSchema.shape.title,
	url: projectSchema.shape.url.default(''),
	urlLabel: projectSchema.shape.urlLabel.default(''),
	summaryEn: z.string().trim().min(1, 'English summary is required'),
	summaryFi: z.string().trim().min(1, 'Finnish summary is required'),
	stack: z
		.array(projectTechSchema)
		.max(MAX_PROJECT_TECH, `Add at most ${MAX_PROJECT_TECH} technologies`)
		.refine(
			(items) => new Set(items.map((item) => item.icon)).size === items.length,
			'Each technology can only be added once'
		)
		.default([]),
	sortOrder: z.coerce.number().int().min(0).default(0),
	published: z.boolean().default(true)
});
export type ProjectFormInput = z.infer<typeof projectFormSchema>;

/** Zips repeated `techIcon` / `techName` form fields into project stack entries. */
export function parseTechStackFields(fd: FormData): { icon: string; name: string }[] {
	const icons = fd.getAll('techIcon').map(String);
	const names = fd.getAll('techName').map(String);
	return icons.map((icon, i) => ({ icon, name: names[i] ?? '' }));
}

export const projectImageMetadataSchema = z.object({
	projectId: projectSchema.shape.id,
	imageId: z.string().trim().min(1, 'Missing image ID.'),
	altEn: z.string().trim().min(1, 'English alt text is required.'),
	altFi: z.string().trim().min(1, 'Finnish alt text is required.'),
	captionEn: z.string().trim().min(1, 'English caption is required.'),
	captionFi: z.string().trim().min(1, 'Finnish caption is required.')
});
export type ProjectImageMetadataInput = z.infer<typeof projectImageMetadataSchema>;

export const projectImageOrderSchema = z.object({
	projectId: projectSchema.shape.id,
	imageIds: z
		.array(z.string().trim().min(1, 'Missing image ID.'))
		.min(1, 'At least one image is required.')
		.max(6, 'Maximum of 6 images per project.')
		.refine((ids) => new Set(ids).size === ids.length, 'Duplicate image IDs are not allowed.')
});
export type ProjectImageOrderInput = z.infer<typeof projectImageOrderSchema>;

export const galleryFormSchema = z.object({
	titleEn: z.string().trim().min(1, 'English title is required'),
	titleFi: z.string().trim().min(1, 'Finnish title is required'),
	captionEn: z.string().trim().default(''),
	captionFi: z.string().trim().default('')
});
export type GalleryFormInput = z.infer<typeof galleryFormSchema>;

export const galleryUpdateFormSchema = z.object({
	id: slugIdSchema,
	titleEn: z.string().trim().min(1, 'English title is required'),
	titleFi: z.string().trim().min(1, 'Finnish title is required'),
	captionEn: z.string().trim().min(1, 'English caption is required'),
	captionFi: z.string().trim().min(1, 'Finnish caption is required'),
	sortOrder: z.coerce.number().int().min(0).default(0),
	published: z.boolean().default(true)
});
export type GalleryUpdateFormInput = z.infer<typeof galleryUpdateFormSchema>;

export const stackGroupFormSchema = z.object({
	id: stackGroupSchema.shape.id,
	icon: stackGroupSchema.shape.icon,
	category: localizedTextSchema,
	entries: z
		.array(stackEntrySchema)
		.min(1, 'Add at least one tool entry')
		.max(10)
		.refine(
			(items) => new Set(items.map((item) => item.name.toLowerCase())).size === items.length,
			'Each tool entry in a layer must have a unique name'
		),
	sortOrder: z.coerce.number().int().min(0).default(0)
});
export type StackGroupFormInput = z.infer<typeof stackGroupFormSchema>;
