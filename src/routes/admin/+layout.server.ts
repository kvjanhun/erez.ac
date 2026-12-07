import { getConfig } from '$lib/server/env';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
	const cfg = getConfig();
	return {
		admin: locals.admin,
		storageDriver: cfg.storageDriver,
		mediaDriver: cfg.mediaDriver
	};
};
