import { requireAdmin } from '$lib/server/auth/session';
import { getContentStore, getFreshSiteContent } from '$lib/server/content/repository';
import { updateSectionVisibility } from '$lib/server/content/sections';
import { getConfig } from '$lib/server/env';
import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals);
	const cfg = getConfig();
	const [messages, site] = await Promise.all([
		getContentStore().getMessages(),
		getFreshSiteContent()
	]);
	return {
		messages,
		contactEnabled: site.profile.sections.contact,
		telegramConfigured: Boolean(cfg.telegramBotToken && cfg.telegramChatId)
	};
};

export const actions: Actions = {
	toggleContactSection: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const enabled = fd.get('contact') === 'on' || fd.get('contact') === 'true';
		await updateSectionVisibility({ contact: enabled });
		return {
			saved: enabled
				? 'Public /contact page enabled and restored to navigation and /sitemap.xml.'
				: 'Public /contact page hidden — /contact and /api/altcha now return 404.'
		};
	},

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
	},

	bulkMarkRead: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const ids = fd
			.getAll('ids')
			.map((v) => String(v).trim())
			.filter(Boolean);
		if (ids.length === 0) {
			return fail(400, { error: 'No messages to mark as read.' });
		}

		const updated = await getContentStore().setMessagesRead(ids, true);
		if (updated === 0) {
			return { saved: 'All target messages are already marked as read.' };
		}
		return {
			saved: updated === 1 ? 'Marked 1 message as read.' : `Marked ${updated} messages as read.`
		};
	},

	bulkDelete: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const ids = fd
			.getAll('ids')
			.map((v) => String(v).trim())
			.filter(Boolean);
		if (ids.length === 0) {
			return fail(400, { error: 'No messages selected to delete.' });
		}

		const deleted = await getContentStore().deleteMessages(ids);
		return {
			saved:
				deleted === 0
					? 'No messages were deleted.'
					: deleted === 1
						? 'Deleted 1 message.'
						: `Deleted ${deleted} messages.`
		};
	}
};
