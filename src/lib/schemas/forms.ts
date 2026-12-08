import { type ValidationAdapter, zod as rawZod } from 'sveltekit-superforms/adapters';
import { z } from 'zod';
import {
	type Profile,
	type Project,
	type StackGroup,
	highlightItemSchema,
	localizedEmailSchema,
	localizedTextSchema,
	profileSchema,
	projectSchema,
	stackEntrySchema,
	stackGroupSchema
} from './content';

/**
 * Bridges Zod v3 schemas with sveltekit-superforms under strict `noUncheckedIndexedAccess`
 * while preserving exact schema input/output type inference.
 */
export function zodAdapter<T extends z.ZodType<Record<string, unknown>, z.ZodTypeDef, unknown>>(
	schema: T
): ValidationAdapter<z.infer<T>, Record<string, unknown>> {
	return rawZod(schema as unknown as Parameters<typeof rawZod>[0]) as unknown as ValidationAdapter<
		z.infer<T>,
		Record<string, unknown>
	>;
}

export function parseParagraphs(raw: string): string[] {
	return raw
		.split(/\n{2,}/)
		.map((s) => s.trim())
		.filter(Boolean);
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
	sortOrder: z.coerce.number().int().min(0).default(0),
	published: z.boolean().default(true)
});
export type ProjectFormInput = z.infer<typeof projectFormSchema>;

export function projectToFormData(project: Project): ProjectFormInput {
	return {
		id: project.id,
		title: project.title,
		url: project.url ?? '',
		urlLabel: project.urlLabel ?? '',
		summaryEn: project.summary.en,
		summaryFi: project.summary.fi,
		sortOrder: project.sortOrder,
		published: project.published
	};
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

export const galleryFormSchema = z.object({
	titleEn: z.string().trim().min(1, 'English title is required'),
	titleFi: z.string().trim().min(1, 'Finnish title is required'),
	captionEn: z.string().trim().default(''),
	captionFi: z.string().trim().default('')
});
export type GalleryFormInput = z.infer<typeof galleryFormSchema>;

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

export function stackGroupToFormData(group: StackGroup): StackGroupFormInput {
	return {
		id: group.id,
		icon: group.icon,
		category: { ...group.category },
		entries: group.entries.map((e) => ({ ...e, note: { ...e.note } })),
		sortOrder: group.sortOrder
	};
}
