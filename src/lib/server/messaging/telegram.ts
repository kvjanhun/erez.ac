import type { ContactMessage } from '$lib/schemas/content';
import { getConfig } from '$lib/server/env';

const TELEGRAM_TIMEOUT_MS = 4000;

export interface TelegramNotifyResult {
	delivered: boolean;
	mode: 'telegram' | 'dev-log' | 'disabled';
	error?: string;
}

/**
 * Formats a plain-text Telegram notification (no `parse_mode`), making it
 * immune to Markdown/HTML formatting injection while Telegram still auto-links
 * valid emails and @handles natively.
 */
export function formatTelegramMessage(msg: ContactMessage, adminInboxUrl: string): string {
	const sender = msg.name || '(not provided)';
	const lines = [
		'New message on erez.ac',
		'',
		`From: ${sender}`,
		`Contact [${msg.contactType}]: ${msg.contact}`,
		`Locale: ${msg.locale.toUpperCase()}`,
		'',
		msg.message,
		'',
		`Inbox: ${adminInboxUrl}`
	];
	return lines.join('\n');
}

/**
 * Sends a bounded-timeout Telegram Bot API ping after a message is persisted.
 * Always awaited on Cloud Run (never fire-and-forget); never leaks the bot token.
 */
export async function notifyTelegram(
	msg: ContactMessage,
	adminInboxUrl: string,
	fetchImpl: typeof fetch = fetch
): Promise<TelegramNotifyResult> {
	const cfg = getConfig();
	const token = cfg.telegramBotToken;
	const chatId = cfg.telegramChatId;

	if (!token || !chatId) {
		if (!cfg.isProd) {
			console.info('[contact:telegram-dev-log]', {
				id: msg.id,
				name: msg.name || '(not provided)',
				contactType: msg.contactType,
				contact: msg.contact,
				locale: msg.locale,
				messagePreview: msg.message.slice(0, 120)
			});
			return { delivered: true, mode: 'dev-log' };
		}
		console.warn('[contact:telegram-disabled] TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is unset');
		return { delivered: false, mode: 'disabled' };
	}

	try {
		const resp = await fetchImpl(`https://api.telegram.org/bot${token}/sendMessage`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			signal: AbortSignal.timeout(TELEGRAM_TIMEOUT_MS),
			body: JSON.stringify({
				chat_id: chatId,
				text: formatTelegramMessage(msg, adminInboxUrl),
				link_preview_options: { is_disabled: true }
			})
		});

		if (!resp.ok) {
			console.error('[contact:telegram-error]', { status: resp.status, messageId: msg.id });
			return {
				delivered: false,
				mode: 'telegram',
				error: `Telegram API responded with status ${resp.status}`
			};
		}

		return { delivered: true, mode: 'telegram' };
	} catch (err) {
		const reason = err instanceof Error ? err.message : 'Network error';
		console.error('[contact:telegram-failed]', { messageId: msg.id, reason });
		return { delivered: false, mode: 'telegram', error: reason };
	}
}
