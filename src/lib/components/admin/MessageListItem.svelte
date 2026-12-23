<script lang="ts">
import { enhance as kitEnhance } from '$app/forms';
import { buildSafeMailtoHref } from '$lib/messaging/contact';
import { contactTypeLabel, formatMessageTimestamp } from '$lib/messaging/inbox';
import type { ContactMessage } from '$lib/schemas/content';
import ChevronDownIcon from '~icons/hugeicons/arrow-down-01';
import CopyIcon from '~icons/hugeicons/copy-01';
import TrashIcon from '~icons/hugeicons/delete-02';
import InboxCheckIcon from '~icons/hugeicons/inbox-check';
import InboxUnreadIcon from '~icons/hugeicons/inbox-unread';
import MailIcon from '~icons/hugeicons/mail-01';
import { createAdminFormEnhance, runAdminFormSubmit } from './admin-form.svelte';
import type { AdminFeedback, ConfirmEnhance } from './confirm.svelte';
import { createQueuedToggle } from './queued-toggle.svelte';

interface Props {
	msg: ContactMessage;
	selected: boolean;
	confirmAction: ConfirmEnhance;
	onToggleSelect: (id: string) => void;
	onCopyContact: (contact: string) => void;
	onFeedback: (fb: AdminFeedback | null) => void;
}

const { msg, selected, confirmAction, onToggleSelect, onCopyContact, onFeedback }: Props = $props();

let togglingRead = $state(false);
let autoReadFormEl = $state<HTMLFormElement | undefined>();

const autoReadQueue = createQueuedToggle({
	getForm: () => autoReadFormEl,
	fallbackError: 'Could not mark message as read.',
	onFeedback: (fb) => {
		if (fb.error) onFeedback(fb);
	}
});

const mailtoHref = $derived(
	msg.contactType === 'email' ? buildSafeMailtoHref(msg.contact, 'Re: erez.ac') : null
);
const previewText = $derived(msg.name ? msg.message : `${msg.contact} — ${msg.message}`);

function handleDisclosureToggle(event: Event) {
	const details = event.currentTarget as HTMLDetailsElement;
	if (details.open && !msg.read && !togglingRead && !autoReadQueue.isBusy) {
		autoReadQueue.submit();
	}
}
</script>

<li class="msg-row" class:unread={!msg.read} class:selected>
	<form
		bind:this={autoReadFormEl}
		method="POST"
		action="?/toggleRead"
		class="visually-hidden"
		aria-hidden="true"
		use:kitEnhance={autoReadQueue.enhance}
	>
		<input type="hidden" name="id" value={msg.id} />
		<input type="hidden" name="read" value="true" />
	</form>

	<label class="row-select" for={`select-msg-${msg.id}`}>
		<input
			id={`select-msg-${msg.id}`}
			type="checkbox"
			class="msg-checkbox"
			checked={selected}
			onchange={() => onToggleSelect(msg.id)}
		/>
		<span class="visually-hidden">Select message from {msg.name || msg.contact}</span>
	</label>

	<details class="msg-disclosure" ontoggle={handleDisclosureToggle}>
		<summary class="msg-summary">
			<span class="disclosure-chevron" aria-hidden="true">
				<ChevronDownIcon width={14} height={14} />
			</span>

			<span class="summary-main">
				<span class="summary-sender">{msg.name || 'Anonymous'}</span>
				<span class="summary-preview">{previewText}</span>
			</span>

			<span class="summary-meta">
				{#if !msg.read}
					<span class="pill pill-unread">Unread</span>
				{/if}
				<span class="pill pill-type">{contactTypeLabel(msg.contactType)}</span>
				<span class="pill pill-locale">{msg.locale.toUpperCase()}</span>
				<time class="stamp summary-time" datetime={msg.createdAt}>
					{formatMessageTimestamp(msg.createdAt)}
				</time>
			</span>
		</summary>

		<div class="msg-detail">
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
						onclick={() => onCopyContact(msg.contact)}
					>
						<CopyIcon width={13} height={13} aria-hidden="true" />
						Copy contact
					</button>
				</div>

				<div class="action-group">
					<form
						method="POST"
						action="?/toggleRead"
						use:kitEnhance={createAdminFormEnhance({
							fallbackError: 'Could not update message status. Please try again.',
							setSaving: (active) => (togglingRead = active),
							onFeedback
						})}
					>
						<input type="hidden" name="id" value={msg.id} />
						<input type="hidden" name="read" value={msg.read ? 'false' : 'true'} />
						<button type="submit" class="btn-ghost tiny" disabled={togglingRead}>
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
						use:kitEnhance={confirmAction(
							() => ({
								title: `Delete message from ${msg.name || msg.contact}?`,
								message: 'This permanently removes the message from your inbox.'
							}),
							() =>
								runAdminFormSubmit({
									fallbackError: 'Could not delete message. Please try again.',
									reset: true,
									onFeedback
								})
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
		</div>
	</details>
</li>

<style>
	.msg-row {
		position: relative;
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: start;
		background: var(--surface);
	}

	.msg-row:not(:has(> .msg-disclosure[open])) {
		align-items: stretch;
	}

	.msg-row:not(:first-child) {
		border-block-start: 1px solid var(--border);
	}

	.msg-row.unread::before {
		content: '';
		position: absolute;
		inset-block: 0;
		inset-inline-start: 0;
		inline-size: 3px;
		background: var(--accent-on-surface);
		pointer-events: none;
		z-index: 1;
	}

	.msg-row.selected {
		background: color-mix(in oklab, var(--accent-on-surface) 7%, var(--surface));
	}

	.row-select {
		box-sizing: border-box;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		inline-size: 2.9rem;
		padding-inline-start: 3px;
		min-block-size: 3rem;
		cursor: pointer;
		transition: background-color 0.14s ease;
	}

	.msg-checkbox {
		inline-size: 1rem;
		block-size: 1rem;
		margin: 0;
		accent-color: var(--accent-on-surface);
		cursor: pointer;
	}

	.msg-disclosure {
		min-inline-size: 0;
	}

	.msg-summary {
		box-sizing: border-box;
		list-style: none;
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: 0.35rem 0.55rem;
		min-block-size: 3rem;
		padding: 0.55rem 0.9rem 0.55rem 0.15rem;
		cursor: pointer;
		transition: background-color 0.14s ease;
	}

	.msg-summary::-webkit-details-marker {
		display: none;
	}

	.msg-row:has(> .row-select:hover, > .msg-disclosure > .msg-summary:hover) > .row-select,
	.msg-row:has(> .row-select:hover, > .msg-disclosure > .msg-summary:hover)
		> .msg-disclosure
		> .msg-summary {
		background: var(--surface-hover);
	}

	.disclosure-chevron {
		color: var(--ink-muted);
		rotate: -90deg;
		flex-shrink: 0;
	}

	.msg-disclosure[open] > .msg-summary .disclosure-chevron {
		rotate: 0deg;
		color: var(--accent-on-surface);
	}

	.summary-main {
		display: flex;
		flex-direction: column;
		gap: 0.1rem;
		min-inline-size: 0;
	}

	.summary-sender {
		font-family: var(--font-head);
		font-size: 0.9rem;
		font-weight: 500;
		color: var(--ink);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.msg-row.unread .summary-sender {
		font-weight: 600;
	}

	.summary-preview {
		font-size: 0.84rem;
		color: var(--ink-muted);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.msg-disclosure[open] > .msg-summary .summary-preview {
		display: none;
	}

	.summary-meta {
		grid-column: 2;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.35rem 0.45rem;
	}

	@media (min-width: 48rem) {
		.msg-summary {
			grid-template-columns: auto minmax(0, 1fr) auto;
			gap: 0.65rem;
		}

		.summary-main {
			flex-direction: row;
			align-items: baseline;
			gap: 0.6rem;
		}

		.summary-sender {
			flex-shrink: 0;
			max-inline-size: 13rem;
		}

		.summary-preview {
			flex: 1 1 auto;
			min-inline-size: 0;
		}

		.summary-meta {
			grid-column: auto;
			flex-wrap: nowrap;
			justify-content: flex-end;
		}
	}

	.summary-time {
		white-space: nowrap;
	}

	.pill {
		font-family: var(--font-mono);
		font-size: 0.65rem;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		padding: 0.14rem 0.45rem;
		border-radius: 999px;
		border: 1px solid var(--border);
		color: var(--ink-muted);
		white-space: nowrap;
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

	.msg-disclosure::details-content {
		interpolate-size: allow-keywords;
		overflow: clip;
		contain: layout;
	}

	.msg-disclosure:not([open])::details-content {
		block-size: 0;
	}

	@media (prefers-reduced-motion: no-preference) {
		.disclosure-chevron {
			transition: rotate 0.18s ease;
		}

		.msg-disclosure::details-content {
			transition: block-size 0.22s ease, content-visibility 0.22s ease;
			transition-behavior: allow-discrete;
		}
	}

	.msg-detail {
		padding: 0.2rem 1rem 0.95rem 0.15rem;
		display: grid;
		gap: 0.8rem;
	}

	.contact-strip {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.35rem 0.65rem;
		padding: 0.5rem 0.7rem;
		background: var(--surface-recessed);
		border: 1px solid var(--border);
		border-radius: var(--radius-control);
		font-family: var(--font-mono);
	}

	.contact-label {
		font-size: 0.66rem;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--ink-muted);
	}

	.contact-value {
		font-size: 0.8rem;
		color: var(--ink);
		overflow-wrap: anywhere;
	}

	.msg-body {
		margin: 0;
		font-size: 0.93rem;
		line-height: 1.58;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		color: var(--ink);
	}

	.msg-actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 0.55rem;
		padding-block-start: 0.45rem;
		border-block-start: 1px solid var(--border);
	}

	.action-group {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.45rem;
	}
</style>
