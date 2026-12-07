import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
	const { content } = await parent();
	if (!content.profile.sections.projects) {
		error(404, 'Not found');
	}
};
