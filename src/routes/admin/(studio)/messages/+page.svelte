<script lang="ts">
import { browser } from '$app/environment';
import ConfirmDialog from '$lib/components/ConfirmDialog.svelte';
import ContactSectionToggle from '$lib/components/admin/ContactSectionToggle.svelte';
import MessageListItem from '$lib/components/admin/MessageListItem.svelte';
import MessagesToolbar from '$lib/components/admin/MessagesToolbar.svelte';
import { createConfirmState } from '$lib/components/admin/confirm.svelte';
import { DEFAULT_MESSAGE_FILTERS, type MessageFilters, filterMessages } from '$lib/messaging/inbox';
import CheckIcon from '~icons/hugeicons/tick-02';
import type { ActionData, PageData } from './$types';

const { data, form }: { data: PageData; form: ActionData } = $props();
const confirm = createConfirmState();

let filters = $state<MessageFilters>({ ...DEFAULT_MESSAGE_FILTERS });
let selectedIdSet = $state<Set<string>>(new Set());
let copyFeedback = $state<{ message: string; isError: boolean } | null>(null);
let toggleError = $state('');
let copyTimer: ReturnType<typeof setTimeout> | undefined;

const unreadCount = $derived(data.messages.filter((m) => !m.read).length);
const filteredMessages = $derived(filterMessages(data.messages, filters));
const selectedVisibleIds = $derived(
	filteredMessages.filter((m) => selectedIdSet.has(m.id)).map((m) => m.id)
);
const targetMessages = $derived(
	selectedVisibleIds.length > 0
		? filteredMessages.filter((m) => selectedIdSet.has(m.id))
		: filteredMessages
);
const targetIds = $derived(targetMessages.map((m) => m.id));
const targetUnreadCount = $derived(targetMessages.filter((m) => !m.read).length);
const allVisibleSelected = $derived(
	filteredMessages.length > 0 && selectedVisibleIds.length === filteredMessages.length
);
const someVisibleSelected = $derived(
	selectedVisibleIds.length > 0 && selectedVisibleIds.length < filteredMessages.length
);

const savedText = $derived(
	toggleError ? undefined : form && 'saved' in form ? form.saved : undefined
);
const errorText = $derived(toggleError || (form && 'error' in form ? form.error : undefined));
const okBanner = $derived(
	copyFeedback ? (copyFeedback.isError ? undefined : copyFeedback.message) : savedText
);
const errBanner = $derived(
	copyFeedback ? (copyFeedback.isError ? copyFeedback.message : undefined) : errorText
);

$effect(() => {
	void form;
	toggleError = '';
});

$effect(() => {
	const existingIds = new Set(data.messages.map((m) => m.id));
	for (const id of selectedIdSet) {
		if (!existingIds.has(id)) {
			selectedIdSet = new Set([...selectedIdSet].filter((entry) => existingIds.has(entry)));
			break;
		}
	}
});

$effect(() => {
	return () => {
		clearTimeout(copyTimer);
	};
});

function toggleSelect(id: string) {
	const next = new Set(selectedIdSet);
	if (next.has(id)) {
		next.delete(id);
	} else {
		next.add(id);
	}
	selectedIdSet = next;
}

function toggleSelectAll() {
	const next = new Set(selectedIdSet);
	if (allVisibleSelected) {
		for (const msg of filteredMessages) {
			next.delete(msg.id);
		}
	} else {
		for (const msg of filteredMessages) {
			next.add(msg.id);
		}
	}
	selectedIdSet = next;
}

function clearSelection() {
	selectedIdSet = new Set();
}

function resetFilters() {
	filters = { ...DEFAULT_MESSAGE_FILTERS };
}

async function copyContact(contact: string) {
	if (!browser) return;
	try {
		await navigator.clipboard.writeText(contact);
		copyFeedback = { message: `Copied "${contact}" to clipboard.`, isError: false };
	} catch {
		copyFeedback = { message: 'Could not copy contact info.', isError: true };
	}
	clearTimeout(copyTimer);
	copyTimer = setTimeout(() => {
		copyFeedback = null;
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
			<span class="meta-pill">Auto-deleted after 1 year</span>
			<span class="tg-pill" class:active={data.telegramConfigured}>
				{data.telegramConfigured ? 'Telegram alerts active' : 'Telegram alerts not configured'}
			</span>
		</div>
	</div>

	{#if okBanner}
		<div class="stage-banner ok" role="status" aria-live="polite">
			<CheckIcon width={16} height={16} aria-hidden="true" />
			<span>{okBanner}</span>
		</div>
	{/if}
	{#if errBanner}
		<div class="stage-banner err" role="alert">{errBanner}</div>
	{/if}

	<ContactSectionToggle
		enabled={data.contactEnabled}
		onFeedback={(fb) => {
			toggleError = fb.error ?? '';
		}}
	/>

	{#if data.messages.length > 0}
		<MessagesToolbar
			bind:filters
			totalCount={data.messages.length}
			visibleCount={filteredMessages.length}
			selectedCount={selectedVisibleIds.length}
			{targetIds}
			{targetUnreadCount}
			{allVisibleSelected}
			{someVisibleSelected}
			confirmAction={confirm.enhance}
			onToggleSelectAll={toggleSelectAll}
			onClearSelection={clearSelection}
			onResetFilters={resetFilters}
		/>

		{#if filteredMessages.length > 0}
			<div class="card msg-ledger">
				<ul class="msg-list" role="list">
					{#each filteredMessages as msg (msg.id)}
						<MessageListItem
							{msg}
							selected={selectedIdSet.has(msg.id)}
							confirmAction={confirm.enhance}
							onToggleSelect={toggleSelect}
							onCopyContact={copyContact}
						/>
					{/each}
				</ul>
			</div>
		{:else}
			<div class="card empty-filter">
				<p class="empty">No messages match the current search or filters.</p>
				<button type="button" class="btn-ghost tiny" onclick={resetFilters}>Clear filters</button>
			</div>
		{/if}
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
	confirmLabel={confirm.pending?.confirmLabel}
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

	.meta-pill,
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

	.msg-ledger {
		padding: 0;
		gap: 0;
		overflow: hidden;
	}

	.msg-list {
		display: grid;
		margin: 0;
		padding: 0;
	}

	.empty-filter {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 0.75rem;
	}
</style>
