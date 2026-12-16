import { z } from 'zod';

export function isHttpUrl(value: string): boolean {
	try {
		const { protocol } = new URL(value);
		return protocol === 'https:' || protocol === 'http:';
	} catch {
		return false;
	}
}

export const httpUrlSchema = z
	.string()
	.trim()
	.url('Enter a valid URL')
	.refine(isHttpUrl, 'URL must use http:// or https://');

export const mediaUrlSchema = z
	.string()
	.trim()
	.min(1)
	.refine(
		(val) =>
			(!val.includes('..') &&
				/^\/uploads\/(?:projects|gallery)\/[A-Za-z0-9][A-Za-z0-9._-]*$/.test(val)) ||
			isHttpUrl(val),
		'Image URL must be a valid http(s) URL or local /uploads/ path'
	);

export const safeDocIdSchema = z
	.string()
	.trim()
	.min(1)
	.max(128)
	.regex(/^[A-Za-z0-9_-]+$/, 'Invalid document ID');

export const slugIdSchema = z
	.string()
	.trim()
	.regex(/^[a-z0-9-]+$/, 'Slug must be lowercase letters, numbers, hyphens');

export const localeSchema = z.enum(['en', 'fi']);
export type Locale = z.infer<typeof localeSchema>;

export const localizedTextSchema = z.object({
	en: z.string().trim().min(1, 'English text is required'),
	fi: z.string().trim().min(1, 'Finnish text is required')
});
export type LocalizedText = z.infer<typeof localizedTextSchema>;

export const localizedEmailSchema = z.preprocess(
	(val) => (typeof val === 'string' ? { en: val, fi: val } : val),
	z.object({
		en: z.string().trim().email('Valid English email is required'),
		fi: z.string().trim().email('Valid Finnish email is required')
	})
);
export type LocalizedEmail = z.infer<typeof localizedEmailSchema>;

export const highlightItemSchema = z.object({
	id: z.string().trim().min(1),
	icon: z.enum(['layout', 'link', 'layers', 'server', 'shield']).default('layout'),
	title: localizedTextSchema,
	description: localizedTextSchema
});
export type HighlightItem = z.infer<typeof highlightItemSchema>;

export const sectionVisibilitySchema = z.object({
	projects: z.boolean().default(true),
	stack: z.boolean().default(true),
	contact: z.boolean().default(true)
});
export type SectionVisibility = z.infer<typeof sectionVisibilitySchema>;

export const DEFAULT_SECTION_VISIBILITY: SectionVisibility = {
	projects: true,
	stack: true,
	contact: true
};

export const profileSchema = z.object({
	name: z.string().trim().min(1).max(80),
	domain: z.string().trim().min(1).max(80),
	email: localizedEmailSchema,
	githubUrl: httpUrlSchema,
	linkedinUrl: httpUrlSchema,
	role: localizedTextSchema,
	statement: localizedTextSchema,
	introParagraphs: z.object({
		en: z.array(z.string().trim().min(1)).min(1).max(5),
		fi: z.array(z.string().trim().min(1)).min(1).max(5)
	}),
	highlights: z.array(highlightItemSchema).max(4),
	sections: sectionVisibilitySchema.default(DEFAULT_SECTION_VISIBILITY),
	updatedAt: z.string().datetime({ offset: true })
});
export type Profile = z.infer<typeof profileSchema>;

export const projectImageSchema = z.object({
	id: z.string().trim().min(1),
	url: mediaUrlSchema,
	alt: localizedTextSchema,
	caption: localizedTextSchema
});
export type ProjectImage = z.infer<typeof projectImageSchema>;

export const MAX_PROJECT_TECH = 12;

export const techIconKeySchema = z
	.string()
	.trim()
	.min(1)
	.max(80)
	.regex(/^(?:(?:logos|simple-icons|devicon):)?[a-z0-9_-]+$/, 'Invalid technology icon');

export const projectTechSchema = z.object({
	icon: techIconKeySchema,
	name: z.string().trim().min(1, 'Technology name is required').max(60)
});
export type ProjectTech = z.infer<typeof projectTechSchema>;

export const projectSchema = z.object({
	id: slugIdSchema,
	title: z.string().trim().min(1).max(100),
	url: httpUrlSchema.optional().or(z.literal('')),
	urlLabel: z.string().trim().max(80).optional().or(z.literal('')),
	summary: localizedTextSchema,
	images: z.array(projectImageSchema).max(6).default([]),
	stack: z.array(projectTechSchema).max(MAX_PROJECT_TECH).default([]),
	sortOrder: z.number().int().min(0).default(0),
	published: z.boolean().default(true),
	updatedAt: z.string().datetime({ offset: true })
});
export type Project = z.infer<typeof projectSchema>;

export const galleryItemSchema = z.object({
	id: slugIdSchema,
	url: mediaUrlSchema,
	title: localizedTextSchema,
	caption: localizedTextSchema,
	sortOrder: z.number().int().min(0).default(0),
	published: z.boolean().default(true),
	updatedAt: z.string().datetime({ offset: true })
});
export type GalleryItem = z.infer<typeof galleryItemSchema>;

export const stackEntrySchema = z.object({
	name: z.string().trim().min(1).max(100),
	tag: z.string().trim().min(1).max(50),
	note: localizedTextSchema
});

export const stackGroupSchema = z.object({
	id: slugIdSchema,
	icon: z.enum(['monitor', 'server', 'database', 'shield']).default('monitor'),
	category: localizedTextSchema,
	entries: z.array(stackEntrySchema).min(1).max(10),
	sortOrder: z.number().int().min(0).default(0),
	updatedAt: z.string().datetime({ offset: true })
});
export type StackGroup = z.infer<typeof stackGroupSchema>;

export const siteContentSchema = z.object({
	profile: profileSchema,
	projects: z.array(projectSchema),
	gallery: z.array(galleryItemSchema),
	stack: z.array(stackGroupSchema)
});
export type SiteContent = z.infer<typeof siteContentSchema>;

export const contactTypeSchema = z.enum(['email', 'handle', 'other']);
export type ContactType = z.infer<typeof contactTypeSchema>;

export const contactMessageSchema = z.object({
	id: safeDocIdSchema,
	name: z.string().max(80).default(''),
	contact: z.string().trim().min(2).max(120),
	contactType: contactTypeSchema.default('other'),
	message: z.string().trim().min(5).max(500),
	locale: localeSchema.default('en'),
	read: z.boolean().default(false),
	createdAt: z.string().datetime({ offset: true })
});
export type ContactMessage = z.infer<typeof contactMessageSchema>;
