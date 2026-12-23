import { createDefaultContent } from '$lib/server/content/defaults';
import { describe, expect, it } from 'vitest';
import {
	contactMessageSchema,
	httpUrlSchema,
	localizedEmailSchema,
	mediaUrlSchema,
	projectSchema,
	siteContentSchema
} from './content';
import legacyProdV1 from './fixtures/legacy-prod-v1.json';
import {
	createContactFormSchema,
	parseTechStackFields,
	profileFormSchema,
	profileToFormData,
	projectFormSchema,
	projectImageMetadataSchema,
	projectImageOrderSchema,
	stackGroupFormSchema
} from './forms';

describe('content & contact Zod schemas', () => {
	it('validates and de-duplicates project tech stack entries from form fields', () => {
		const fd = new FormData();
		fd.append('techIcon', 'react');
		fd.append('techName', 'React');
		fd.append('techIcon', 'googlecloud');
		fd.append('techName', 'Google Cloud');
		const stack = parseTechStackFields(fd);
		expect(stack).toEqual([
			{ icon: 'react', name: 'React' },
			{ icon: 'googlecloud', name: 'Google Cloud' }
		]);

		const base = {
			id: 'demo',
			title: 'Demo',
			summaryEn: 'EN',
			summaryFi: 'FI'
		};
		expect(projectFormSchema.safeParse({ ...base, stack }).success).toBe(true);
		expect(projectFormSchema.safeParse(base).data?.stack).toEqual([]);
		expect(
			projectFormSchema.safeParse({ ...base, stack: [...stack, { icon: 'react', name: 'Again' }] })
				.success
		).toBe(false);
		expect(
			projectFormSchema.safeParse({ ...base, stack: [{ icon: '../etc', name: 'Bad' }] }).success
		).toBe(false);
		expect(
			projectFormSchema.safeParse({ ...base, stack: [{ icon: 'react', name: ' ' }] }).success
		).toBe(false);
		expect(
			projectFormSchema.safeParse({
				...base,
				stack: Array.from({ length: 13 }, (_, i) => ({ icon: `tech${i}`, name: `T${i}` }))
			}).success
		).toBe(false);
	});

	it('validates the default seed site content cleanly', () => {
		const defaults = createDefaultContent();
		expect(() => siteContentSchema.parse(defaults)).not.toThrow();
	});

	it('remains backward-compatible with frozen v1 production Firestore documents', () => {
		const parsed = siteContentSchema.parse(legacyProdV1);
		expect(parsed.profile.email).toEqual({ en: 'hello@erez.ac', fi: 'hello@erez.ac' });
		expect(parsed.profile.sections).toEqual({ projects: true, stack: true, contact: true });
		expect(parsed.projects[0]?.images).toEqual([]);
		expect(parsed.projects[0]?.stack).toEqual([]);
		expect(parsed.projects[0]?.published).toBe(true);
		expect(parsed.projects[0]?.sortOrder).toBe(0);
		expect(parsed.gallery[0]?.published).toBe(true);
		expect(parsed.stack[0]?.icon).toBe('monitor');
	});

	it('defaults omitted section visibility flags safely when partially specified', () => {
		const parsed = siteContentSchema.parse({
			...legacyProdV1,
			profile: {
				...legacyProdV1.profile,
				sections: { projects: false, stack: false }
			}
		});
		expect(parsed.profile.sections).toEqual({ projects: false, stack: false, contact: true });
	});

	it('supports localized EN/FI email addresses and upgrades legacy string emails', () => {
		expect(localizedEmailSchema.parse({ en: 'hello@erez.ac', fi: 'moi@erez.ac' })).toEqual({
			en: 'hello@erez.ac',
			fi: 'moi@erez.ac'
		});
		expect(localizedEmailSchema.parse('hello@erez.ac')).toEqual({
			en: 'hello@erez.ac',
			fi: 'hello@erez.ac'
		});
		expect(localizedEmailSchema.safeParse({ en: 'hello@erez.ac', fi: 'invalid' }).success).toBe(
			false
		);
	});

	it('rejects invalid project slugs', () => {
		const res = projectSchema.safeParse({
			id: 'Invalid Slug!',
			title: 'Test',
			summary: { en: 'Hello', fi: 'Moi' },
			updatedAt: new Date().toISOString()
		});
		expect(res.success).toBe(false);
	});

	it('validates contact input with optional name, unverified contact, and 500-char message cap', () => {
		const contactFormSchema = createContactFormSchema('en');
		expect(
			contactFormSchema.safeParse({
				contact: '@ada_dev',
				message: 'Hello Konsta, great portfolio!'
			}).success
		).toBe(true);

		expect(
			contactFormSchema.safeParse({
				name: 'Ada',
				contact: '+358 40 123 4567',
				message: 'a'.repeat(500)
			}).success
		).toBe(true);

		// FormData normalizes textarea newlines to CRLF (\r\n); 495 logical chars with 8 newlines (503 wire chars) must pass
		const multiline495 = Array.from({ length: 9 }, (_, i) => `${i}${'x'.repeat(53)}`).join('\r\n');
		expect(multiline495.length).toBe(502);
		const multilineParsed = contactFormSchema.safeParse({
			contact: 'ada@example.com',
			message: multiline495
		});
		expect(multilineParsed.success).toBe(true);
		if (multilineParsed.success) {
			expect(multilineParsed.data.message.length).toBe(494);
			expect(multilineParsed.data.message).not.toContain('\r');
		}

		// Rejects missing contact, short message, and messages exceeding 500 chars
		expect(
			contactFormSchema.safeParse({
				name: 'Ada',
				contact: '',
				message: 'Valid length message'
			}).success
		).toBe(false);

		expect(
			contactFormSchema.safeParse({
				contact: 'ada@example.com',
				message: 'hi'
			}).success
		).toBe(false);

		expect(
			contactFormSchema.safeParse({
				contact: 'ada@example.com',
				message: 'a'.repeat(501)
			}).success
		).toBe(false);

		expect(
			contactMessageSchema.parse({
				id: 'msg-1',
				contact: '@ada',
				contactType: 'handle',
				message: 'Hello there!',
				createdAt: '2026-12-07T10:00:00.000Z'
			})
		).toMatchObject({
			name: '',
			contactType: 'handle',
			locale: 'en',
			read: false
		});
	});

	it('requires unique keys across overview highlights in profileFormSchema', () => {
		const defaults = createDefaultContent();
		const formData = profileToFormData(defaults.profile);
		expect(profileFormSchema.safeParse(formData).success).toBe(true);

		const duplicate = {
			...formData,
			highlights: formData.highlights.map((h) => ({ ...h, id: 'same-key' }))
		};
		const res = profileFormSchema.safeParse(duplicate);
		expect(res.success).toBe(false);
	});

	it('requires unique entry names (case-insensitively) within a stack layer in stackGroupFormSchema', () => {
		const defaults = createDefaultContent();
		const group = defaults.stack[0];
		expect(group).toBeDefined();
		if (!group) return;

		const formData = {
			id: group.id,
			icon: group.icon,
			category: { ...group.category },
			entries: group.entries.map((e) => ({ ...e, note: { ...e.note } })),
			sortOrder: group.sortOrder
		};
		expect(stackGroupFormSchema.safeParse(formData).success).toBe(true);

		const firstEntry = formData.entries[0];
		expect(firstEntry).toBeDefined();
		if (!firstEntry) return;

		const duplicate = {
			...formData,
			entries: [
				firstEntry,
				{
					...firstEntry,
					name: firstEntry.name.toLowerCase()
				}
			]
		};
		const res = stackGroupFormSchema.safeParse(duplicate);
		expect(res.success).toBe(false);
	});

	it('validates bilingual project image metadata updates cleanly', () => {
		expect(
			projectImageMetadataSchema.safeParse({
				projectId: 'sanakenno',
				imageId: 'img-1234',
				altEn: 'Sanakenno daily board',
				altFi: 'Sanakennon päivittäinen pelilauta',
				captionEn: 'Daily Finnish word puzzle',
				captionFi: 'Päivittäinen suomenkielinen sanapeli'
			}).success
		).toBe(true);

		expect(
			projectImageMetadataSchema.safeParse({
				projectId: 'sanakenno',
				imageId: 'img-1234',
				altEn: '   ',
				altFi: 'FI alt',
				captionEn: 'EN cap',
				captionFi: 'FI cap'
			}).success
		).toBe(false);
	});

	it('validates project image reorder payloads cleanly', () => {
		expect(
			projectImageOrderSchema.safeParse({
				projectId: 'sanakenno',
				imageIds: ['img-2', 'img-1', 'img-3']
			}).success
		).toBe(true);

		expect(
			projectImageOrderSchema.safeParse({
				projectId: 'sanakenno',
				imageIds: []
			}).success
		).toBe(false);

		expect(
			projectImageOrderSchema.safeParse({
				projectId: 'sanakenno',
				imageIds: ['img-1', 'img-1']
			}).success
		).toBe(false);

		expect(
			projectImageOrderSchema.safeParse({
				projectId: 'sanakenno',
				imageIds: ['1', '2', '3', '4', '5', '6', '7']
			}).success
		).toBe(false);

		expect(
			projectImageOrderSchema.safeParse({
				projectId: 'Invalid Slug!',
				imageIds: ['img-1']
			}).success
		).toBe(false);
	});

	it('rejects non-http(s) URL schemes and invalid local media paths', () => {
		expect(httpUrlSchema.safeParse('https://erez.ac').success).toBe(true);
		expect(httpUrlSchema.safeParse('javascript:alert(1)').success).toBe(false);
		expect(httpUrlSchema.safeParse('data:text/html,<script>alert(1)</script>').success).toBe(false);

		expect(mediaUrlSchema.safeParse('/uploads/projects/shot.webp').success).toBe(true);
		expect(
			mediaUrlSchema.safeParse('https://storage.googleapis.com/bucket/gallery/a.png').success
		).toBe(true);
		expect(mediaUrlSchema.safeParse('/uploads/.gitkeep').success).toBe(false);
		expect(mediaUrlSchema.safeParse('/uploads/projects/..').success).toBe(false);
		expect(mediaUrlSchema.safeParse('/uploads/projects/.gitkeep').success).toBe(false);
		expect(mediaUrlSchema.safeParse('javascript:alert(1)').success).toBe(false);
	});

	it('localizes contact form validation messages for EN and FI', () => {
		const enRes = createContactFormSchema('en').safeParse({ contact: 'a', message: 'hi' });
		expect(enRes.success).toBe(false);
		if (!enRes.success) {
			expect(enRes.error.flatten().fieldErrors.message?.[0]).toContain('at least 5 characters');
		}

		const fiRes = createContactFormSchema('fi').safeParse({ contact: 'a', message: 'hi' });
		expect(fiRes.success).toBe(false);
		if (!fiRes.success) {
			expect(fiRes.error.flatten().fieldErrors.message?.[0]).toContain('vähintään 5 merkkiä');
		}
	});
});
