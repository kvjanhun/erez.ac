import { getCachedSiteContent } from '$lib/server/content/repository';
import { resolveTechIcons } from '$lib/server/tech-icons';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
	const [{ content }, fullSite] = await Promise.all([parent(), getCachedSiteContent()]);
	const keys = content.projects.flatMap((project) => project.stack.map((tech) => tech.icon));
	const gallery = fullSite.profile.sections.projects
		? fullSite.gallery.filter((item) => item.published)
		: [];
	return {
		gallery,
		techIcons: await resolveTechIcons(keys)
	};
};
