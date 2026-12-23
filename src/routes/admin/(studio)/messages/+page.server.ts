import { safeDocIdSchema } from '$lib/schemas/content';
import { requireAdmin } from '$lib/server/auth/session';
import {
	getCachedSiteContent,
	getContentStore,
	invalidateUnreadMessageCount,
	setCachedUnreadMessageCount
} from '$lib/server/content/repository';
import { updateSectionVisibility } from '$lib/server/content/sections';
import { getConfig } from '$lib/server/env';
import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals);
	const cfg = getConfig();
	const [messages, site] = await Promise.all([
		getContentStore().getMessages(),
		getCachedSiteContent()
	]);
	setCachedUnreadMessageCount(messages.filter((m) => !m.read).length);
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
		const parsedId = safeDocIdSchema.safeParse(String(fd.get('id') ?? ''));
		const nextRead = fd.get('read') === 'true';
		if (!parsedId.success) {
			return fail(400, { error: 'Invalid message ID.' });
		}

		const updated = await getContentStore().setMessageRead(parsedId.data, nextRead);
		invalidateUnreadMessageCount();
		if (!updated) {
			return fail(404, { error: 'Message not found.' });
		}

		return { saved: nextRead ? 'Marked message as read.' : 'Marked message as unread.' };
	},

	deleteMessage: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const parsedId = safeDocIdSchema.safeParse(String(fd.get('id') ?? ''));
		if (!parsedId.success) {
			return fail(400, { error: 'Invalid message ID.' });
		}

		await getContentStore().deleteMessage(parsedId.data);
		invalidateUnreadMessageCount();
		return { saved: 'Message deleted.' };
	},

	bulkMarkRead: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const ids = fd
			.getAll('ids')
			.map((v) => safeDocIdSchema.safeParse(String(v)))
			.filter((r) => r.success)
			.map((r) => r.data);
		if (ids.length === 0) {
			return fail(400, { error: 'No messages to mark as read.' });
		}

		const updated = await getContentStore().setMessagesRead(ids, true);
		invalidateUnreadMessageCount();
		if (updated === 0) {
			return { saved: 'All target messages are already marked as read.' };
		}
		return {
			saved: updated === 1 ? 'Marked 1 message as read.' : `Marked ${updated} messages as read.`
		};
	},

	bulkMarkUnread: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const ids = fd
			.getAll('ids')
			.map((v) => safeDocIdSchema.safeParse(String(v)))
			.filter((r) => r.success)
			.map((r) => r.data);
		if (ids.length === 0) {
			return fail(400, { error: 'No messages to mark as unread.' });
		}

		const updated = await getContentStore().setMessagesRead(ids, false);
		invalidateUnreadMessageCount();
		if (updated === 0) {
			return { saved: 'All target messages are already marked as unread.' };
		}
		return {
			saved: updated === 1 ? 'Marked 1 message as unread.' : `Marked ${updated} messages as unread.`
		};
	},

	bulkDelete: async ({ request, locals }) => {
		requireAdmin(locals);
		const fd = await request.formData();
		const ids = fd
			.getAll('ids')
			.map((v) => safeDocIdSchema.safeParse(String(v)))
			.filter((r) => r.success)
			.map((r) => r.data);
		if (ids.length === 0) {
			return fail(400, { error: 'No messages selected to delete.' });
		}

		const deleted = await getContentStore().deleteMessages(ids);
		invalidateUnreadMessageCount();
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
