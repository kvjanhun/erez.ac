import { resolveTechIcons } from '$lib/server/tech-icons';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
	const { content } = await parent();
	const keys = content.projects.flatMap((project) => project.stack.map((tech) => tech.icon));
	return { techIcons: await resolveTechIcons(keys) };
};
