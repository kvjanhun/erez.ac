import { getContentStore } from '$lib/server/content/repository';
import { getConfig } from '$lib/server/env';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	const cfg = getConfig();
	let unreadMessageCount = 0;

	if (locals.admin) {
		try {
			const messages = await getContentStore().getMessages();
			unreadMessageCount = messages.filter((m) => !m.read).length;
		} catch (err) {
			console.error('[admin:layout] failed to count unread messages:', err);
		}
	}

	return {
		admin: locals.admin,
		storageDriver: cfg.storageDriver,
		mediaDriver: cfg.mediaDriver,
		unreadMessageCount
	};
};
