import {
	type SectionVisibility,
	profileSchema,
	sectionVisibilitySchema
} from '$lib/schemas/content';
import {
	getContentStore,
	getFreshSiteContent,
	invalidateContentCache
} from '$lib/server/content/repository';
import { notifySearchEngines } from '$lib/server/seo/indexnow';

export async function updateSectionVisibility(
	nextSections: Partial<SectionVisibility>
): Promise<{ updatedAt: string; sections: SectionVisibility }> {
	const existing = (await getFreshSiteContent()).profile;
	const parsedSections = sectionVisibilitySchema.parse({
		...existing.sections,
		...nextSections
	});
	const updatedAt = new Date().toISOString();

	const validated = profileSchema.parse({
		...existing,
		sections: parsedSections,
		updatedAt
	});

	await getContentStore().saveProfile(validated);
	invalidateContentCache();

	const changedPaths = ['/'];
	if (existing.sections.projects !== validated.sections.projects) changedPaths.push('/projects');
	if (existing.sections.stack !== validated.sections.stack) changedPaths.push('/stack');
	if (existing.sections.contact !== validated.sections.contact) {
		changedPaths.push('/contact', '/privacy');
	}
	await notifySearchEngines(changedPaths);

	return { updatedAt, sections: validated.sections };
}
