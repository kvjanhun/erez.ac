import { z } from 'zod';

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
	githubUrl: z.string().trim().url(),
	linkedinUrl: z.string().trim().url(),
	role: localizedTextSchema,
	statement: localizedTextSchema,
	introParagraphs: z.object({
		en: z.array(z.string().trim().min(1)).min(1).max(5),
		fi: z.array(z.string().trim().min(1)).min(1).max(5)
	}),
	highlights: z.array(highlightItemSchema).max(4),
	sections: sectionVisibilitySchema.default(DEFAULT_SECTION_VISIBILITY),
	updatedAt: z.string().datetime()
});
export type Profile = z.infer<typeof profileSchema>;

export const projectImageSchema = z.object({
	id: z.string().trim().min(1),
	url: z.string().trim().min(1),
	alt: localizedTextSchema,
	caption: localizedTextSchema
});
export type ProjectImage = z.infer<typeof projectImageSchema>;

export const projectSchema = z.object({
	id: z
		.string()
		.trim()
		.regex(/^[a-z0-9-]+$/, 'Slug must be lowercase letters, numbers, hyphens'),
	title: z.string().trim().min(1).max(100),
	url: z.string().trim().url().optional().or(z.literal('')),
	urlLabel: z.string().trim().max(80).optional().or(z.literal('')),
	summary: localizedTextSchema,
	images: z.array(projectImageSchema).max(6).default([]),
	sortOrder: z.number().int().min(0).default(0),
	published: z.boolean().default(true),
	updatedAt: z.string().datetime()
});
export type Project = z.infer<typeof projectSchema>;

export const galleryItemSchema = z.object({
	id: z
		.string()
		.trim()
		.regex(/^[a-z0-9-]+$/),
	url: z.string().trim().min(1),
	title: localizedTextSchema,
	caption: localizedTextSchema,
	sortOrder: z.number().int().min(0).default(0),
	published: z.boolean().default(true),
	updatedAt: z.string().datetime()
});
export type GalleryItem = z.infer<typeof galleryItemSchema>;

export const stackEntrySchema = z.object({
	name: z.string().trim().min(1).max(100),
	tag: z.string().trim().min(1).max(50),
	note: localizedTextSchema
});

export const stackGroupSchema = z.object({
	id: z
		.string()
		.trim()
		.regex(/^[a-z0-9-]+$/),
	icon: z.enum(['monitor', 'server', 'database', 'shield']).default('monitor'),
	category: localizedTextSchema,
	entries: z.array(stackEntrySchema).min(1).max(10),
	sortOrder: z.number().int().min(0).default(0),
	updatedAt: z.string().datetime()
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
	id: z.string().trim().min(1),
	name: z.string().max(80).default(''),
	contact: z.string().trim().min(2).max(120),
	contactType: contactTypeSchema.default('other'),
	message: z.string().trim().min(5).max(500),
	locale: localeSchema.default('en'),
	read: z.boolean().default(false),
	createdAt: z.string().datetime()
});
export type ContactMessage = z.infer<typeof contactMessageSchema>;

export const contactFormSchema = z.object({
	name: z.string().trim().max(80, 'Name must be 80 characters or fewer').optional().default(''),
	contact: z
		.string()
		.trim()
		.min(2, 'Please provide an email, @handle, or other way to reach you')
		.max(120, 'Contact info must be 120 characters or fewer'),
	message: z
		.string()
		.trim()
		.min(5, 'Message must be at least 5 characters')
		.max(500, 'Message must be 500 characters or fewer'),
	website: z.string().max(0).optional().default(''), // Honeypot anti-spam field
	altcha: z.string().optional().default('') // Solved headless ALTCHA proof-of-work payload
});
export type ContactFormInput = z.infer<typeof contactFormSchema>;
