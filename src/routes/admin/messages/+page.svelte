<script lang="ts">
import { browser } from '$app/environment';
import { enhance as kitEnhance } from '$app/forms';
import ConfirmDialog from '$lib/components/ConfirmDialog.svelte';
import ContactSectionToggle from '$lib/components/admin/ContactSectionToggle.svelte';
import { createConfirmState } from '$lib/components/admin/confirm.svelte';
import { buildSafeMailtoHref } from '$lib/messaging/contact';
import type { ContactType } from '$lib/schemas/content';
import CopyIcon from '~icons/hugeicons/copy-01';
import TrashIcon from '~icons/hugeicons/delete-02';
import InboxCheckIcon from '~icons/hugeicons/inbox-check';
import InboxUnreadIcon from '~icons/hugeicons/inbox-unread';
import MailIcon from '~icons/hugeicons/mail-01';
import CheckIcon from '~icons/hugeicons/tick-02';
import type { ActionData, PageData } from './$types';

const { data, form }: { data: PageData; form: ActionData } = $props();
const confirm = createConfirmState();

let copyStatus = $state('');
let copyTimer: ReturnType<typeof setTimeout> | undefined;

const unreadCount = $derived(data.messages.filter((m) => !m.read).length);
const savedText = $derived(form && 'saved' in form ? form.saved : undefined);
const errorText = $derived(form && 'error' in form ? form.error : undefined);

function contactTypeLabel(type: ContactType): string {
	if (type === 'email') return 'Email';
	if (type === 'handle') return '@Handle';
	return 'Contact';
}

function formatTimestamp(iso: string): string {
	try {
		return new Intl.DateTimeFormat('en-GB', {
			dateStyle: 'medium',
			timeStyle: 'short'
		}).format(new Date(iso));
	} catch {
		return iso;
	}
}

async function copyContact(contact: string) {
	if (!browser) return;
	try {
		await navigator.clipboard.writeText(contact);
		copyStatus = `Copied "${contact}" to clipboard.`;
	} catch {
		copyStatus = 'Could not copy contact info.';
	}
	clearTimeout(copyTimer);
	copyTimer = setTimeout(() => {
		copyStatus = '';
	}, 2400);
}
</script>

<svelte:head>
	<title>Messages — Admin</title>
</svelte:head>

<section class="stack">
	<div class="head">
		<h1 class="stage-h2">Incoming Messages</h1>
		<div class="inbox-meta">
			<span class="stamp">
				{data.messages.length} total · {unreadCount} unread
			</span>
			<span class="tg-pill" class:active={data.telegramConfigured}>
				{data.telegramConfigured ? 'Telegram alerts active' : 'Telegram alerts not configured'}
			</span>
		</div>
	</div>

	{#if savedText || copyStatus}
		<div class="banner ok" role="status" aria-live="polite">
			<CheckIcon width={16} height={16} aria-hidden="true" />
			<span>{copyStatus || savedText}</span>
		</div>
	{/if}
	{#if errorText}
		<div class="banner err" role="alert">{errorText}</div>
	{/if}

	<ContactSectionToggle enabled={data.contactEnabled} />

	{#if data.messages.length > 0}
		<div class="grid">
			{#each data.messages as msg (msg.id)}
				{@const mailtoHref =
					msg.contactType === 'email' ? buildSafeMailtoHref(msg.contact, 'Re: erez.ac') : null}
				<article class="card msg-card" class:unread={!msg.read}>
					<div class="row-head">
						<div class="sender-block">
							<h2 class="sub-h2">
								<span>{msg.name || 'Anonymous'}</span>
							</h2>
							<div class="badge-row">
								{#if !msg.read}
									<span class="pill pill-unread">Unread</span>
								{/if}
								<span class="pill pill-type">{contactTypeLabel(msg.contactType)}</span>
								<span class="pill pill-locale">{msg.locale.toUpperCase()}</span>
							</div>
						</div>
						<time class="stamp" datetime={msg.createdAt}>
							{formatTimestamp(msg.createdAt)}
						</time>
					</div>

					<div class="contact-strip">
						<span class="contact-label">Contact</span>
						<span class="contact-value">{msg.contact}</span>
					</div>

					<p class="msg-body">{msg.message}</p>

					<div class="msg-actions">
						<div class="action-group">
							{#if mailtoHref}
								<a class="btn-solid tiny" href={mailtoHref}>
									<MailIcon width={13} height={13} aria-hidden="true" />
									Reply via Email
								</a>
							{/if}
							<button
								type="button"
								class="btn-ghost tiny"
								onclick={() => copyContact(msg.contact)}
							>
								<CopyIcon width={13} height={13} aria-hidden="true" />
								Copy contact
							</button>
						</div>

						<div class="action-group">
							<form method="POST" action="?/toggleRead" use:kitEnhance>
								<input type="hidden" name="id" value={msg.id} />
								<input type="hidden" name="read" value={msg.read ? 'false' : 'true'} />
								<button type="submit" class="btn-ghost tiny">
									{#if msg.read}
										<InboxUnreadIcon width={13} height={13} aria-hidden="true" />
										Mark unread
									{:else}
										<InboxCheckIcon width={13} height={13} aria-hidden="true" />
										Mark read
									{/if}
								</button>
							</form>

							<form
								method="POST"
								action="?/deleteMessage"
								use:kitEnhance={confirm.enhance(
									`Delete message from ${msg.name || msg.contact}?`,
									'This permanently removes the message from your inbox.'
								)}
							>
								<input type="hidden" name="id" value={msg.id} />
								<button type="submit" class="btn-ghost tiny">
									<TrashIcon width={13} height={13} aria-hidden="true" />
									Delete
								</button>
							</form>
						</div>
					</div>
				</article>
			{/each}
		</div>
	{:else}
		<div class="card">
			<p class="empty">
				No contact messages yet. Submissions from the public /contact form appear here automatically.
			</p>
		</div>
	{/if}
</section>

<ConfirmDialog
	open={confirm.pending !== null}
	title={confirm.pending?.title ?? ''}
	message={confirm.pending?.message ?? ''}
	onConfirm={confirm.confirm}
	onCancel={confirm.cancel}
/>

<style>
	.inbox-meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.6rem 0.9rem;
	}

	.tg-pill {
		font-family: var(--font-mono);
		font-size: 0.7rem;
		padding: 0.25rem 0.55rem;
		border-radius: 999px;
		border: 1px solid var(--border-strong);
		color: var(--ink-muted);
	}

	.tg-pill.active {
		border-color: var(--status-ok);
		color: var(--ink);
		background: color-mix(in oklab, var(--status-ok) 12%, var(--surface));
	}

	.msg-card {
		gap: 0.9rem;
	}

	.msg-card.unread {
		border-inline-start: 3px solid var(--accent-on-surface);
	}

	.sender-block {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 0.75rem;
	}

	.badge-row {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.35rem;
	}

	.pill {
		font-family: var(--font-mono);
		font-size: 0.68rem;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		padding: 0.16rem 0.5rem;
		border-radius: 999px;
		border: 1px solid var(--border);
		color: var(--ink-muted);
	}

	.pill-unread {
		border-color: var(--accent-on-surface);
		background: var(--accent-on-surface);
		color: var(--accent-on-surface-ink);
		font-weight: 600;
	}

	.pill-type {
		background: var(--surface-recessed);
		color: var(--ink);
	}

	.contact-strip {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.4rem 0.65rem;
		padding: 0.55rem 0.75rem;
		background: var(--surface-recessed);
		border: 1px solid var(--border);
		border-radius: var(--radius-control);
		font-family: var(--font-mono);
	}

	.contact-label {
		font-size: 0.68rem;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--ink-muted);
	}

	.contact-value {
		font-size: 0.82rem;
		color: var(--ink);
		overflow-wrap: anywhere;
	}

	.msg-body {
		margin: 0;
		font-size: 0.95rem;
		line-height: 1.6;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		color: var(--ink);
	}

	.msg-actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 0.6rem;
		padding-block-start: 0.35rem;
		border-block-start: 1px solid var(--border);
	}

	.action-group {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.45rem;
	}
</style>
