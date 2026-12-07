import { createDefaultContent } from '$lib/server/content/defaults';
import { describe, expect, it } from 'vitest';
import {
	contactFormSchema,
	localizedEmailSchema,
	projectSchema,
	siteContentSchema
} from './content';
import legacyProdV1 from './fixtures/legacy-prod-v1.json';

describe('content & contact Zod schemas', () => {
	it('validates the default seed site content cleanly', () => {
		const defaults = createDefaultContent();
		expect(() => siteContentSchema.parse(defaults)).not.toThrow();
	});

	it('remains backward-compatible with frozen v1 production Firestore documents', () => {
		const parsed = siteContentSchema.parse(legacyProdV1);
		expect(parsed.profile.email).toEqual({ en: 'hello@erez.ac', fi: 'hello@erez.ac' });
		expect(parsed.projects[0]?.images).toEqual([]);
		expect(parsed.projects[0]?.published).toBe(true);
		expect(parsed.projects[0]?.sortOrder).toBe(0);
		expect(parsed.gallery[0]?.published).toBe(true);
		expect(parsed.stack[0]?.icon).toBe('monitor');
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

	it('validates contact input and rejects invalid emails or short messages', () => {
		expect(
			contactFormSchema.safeParse({
				name: 'Ada',
				email: 'ada@example.com',
				message: 'Hello Konsta, great portfolio!'
			}).success
		).toBe(true);

		expect(
			contactFormSchema.safeParse({
				name: 'Ada',
				email: 'not-an-email',
				message: 'short'
			}).success
		).toBe(false);
	});
});
