import { DEFAULT_SECTION_VISIBILITY, type SectionVisibility } from '$lib/schemas/content';
import { requireAdmin } from '$lib/server/auth/session';
import { getAdminRequestMessages, getAdminRequestSite } from '$lib/server/content/admin-request';
import { getConfig } from '$lib/server/env';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	const admin = requireAdmin(locals);
	const cfg = getConfig();
	let unreadMessageCount = 0;
	let sections: SectionVisibility = { ...DEFAULT_SECTION_VISIBILITY };

	try {
		const [messages, site] = await Promise.all([
			getAdminRequestMessages(locals),
			getAdminRequestSite(locals)
		]);
		unreadMessageCount = messages.filter((m) => !m.read).length;
		sections = site.profile.sections;
	} catch (err) {
		console.error('[admin:layout] failed to load admin metadata:', err);
	}

	return {
		admin,
		storageDriver: cfg.storageDriver,
		mediaDriver: cfg.mediaDriver,
		unreadMessageCount,
		sections
	};
};
