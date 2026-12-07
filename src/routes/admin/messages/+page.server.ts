import { requireAdmin } from '$lib/server/auth/session';
import { getContentStore } from '$lib/server/content/repository';
import { getConfig } from '$lib/server/env';
import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals);
	const cfg = getConfig();
	const messages = await getContentStore().getMessages();
	return {
		messages,
		telegramConfigured: Boolean(cfg.telegramBotToken && cfg.telegramChatId)
	};
};

export const actions: Actions = {
	toggleRead: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '').trim();
		const nextRead = fd.get('read') === 'true';
		if (!id) {
			return fail(400, { error: 'Missing message ID.' });
		}

		const updated = await getContentStore().setMessageRead(id, nextRead);
		if (!updated) {
			return fail(404, { error: 'Message not found.' });
		}

		return { saved: nextRead ? 'Marked message as read.' : 'Marked message as unread.' };
	},

	deleteMessage: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '').trim();
		if (!id) {
			return fail(400, { error: 'Missing message ID.' });
		}

		await getContentStore().deleteMessage(id);
		return { saved: 'Message deleted.' };
	}
};
