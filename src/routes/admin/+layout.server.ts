import { DEFAULT_SECTION_VISIBILITY, type SectionVisibility } from '$lib/schemas/content';
import { getContentStore, getFreshSiteContent } from '$lib/server/content/repository';
import { getConfig } from '$lib/server/env';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	const cfg = getConfig();
	let unreadMessageCount = 0;
	let sections: SectionVisibility = { ...DEFAULT_SECTION_VISIBILITY };

	if (locals.admin) {
		try {
			const [messages, site] = await Promise.all([
				getContentStore().getMessages(),
				getFreshSiteContent()
			]);
			unreadMessageCount = messages.filter((m) => !m.read).length;
			sections = site.profile.sections;
		} catch (err) {
			console.error('[admin:layout] failed to load admin metadata:', err);
		}
	}

	return {
		admin: locals.admin,
		storageDriver: cfg.storageDriver,
		mediaDriver: cfg.mediaDriver,
		unreadMessageCount,
		sections
	};
};
