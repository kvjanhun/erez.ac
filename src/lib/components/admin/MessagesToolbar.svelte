<script lang="ts">
import { enhance as kitEnhance } from '$app/forms';
import {
	type MessageFilters,
	buildBulkDeletePrompt,
	hasActiveMessageFilters
} from '$lib/messaging/inbox';
import { MESSAGE_RETENTION_DAYS } from '$lib/messaging/retention';
import CancelIcon from '~icons/hugeicons/cancel-01';
import TrashIcon from '~icons/hugeicons/delete-02';
import InboxCheckIcon from '~icons/hugeicons/inbox-check';
import InboxUnreadIcon from '~icons/hugeicons/inbox-unread';
import SearchIcon from '~icons/hugeicons/search-01';
import { createAdminFormEnhance, runAdminFormSubmit } from './admin-form.svelte';
import type { AdminFeedback, ConfirmEnhance } from './confirm.svelte';

interface Props {
	filters: MessageFilters;
	totalCount: number;
	visibleCount: number;
	selectedCount: number;
	targetIds: string[];
	targetUnreadCount: number;
	targetReadCount: number;
	allVisibleSelected: boolean;
	someVisibleSelected: boolean;
	confirmAction: ConfirmEnhance;
	onToggleSelectAll: () => void;
	onClearSelection: () => void;
	onResetFilters: () => void;
	onFeedback: (fb: AdminFeedback | null) => void;
}

let {
	filters = $bindable(),
	totalCount,
	visibleCount,
	selectedCount,
	targetIds,
	targetUnreadCount,
	targetReadCount,
	allVisibleSelected,
	someVisibleSelected,
	confirmAction,
	onToggleSelectAll,
	onClearSelection,
	onResetFilters,
	onFeedback
}: Props = $props();

let markingRead = $state(false);
let markingUnread = $state(false);
let deleting = $state(false);

const filtered = $derived(hasActiveMessageFilters(filters));
const isSubset = $derived(filtered || visibleCount < totalCount);
const hasSelection = $derived(selectedCount > 0);
</script>

<div class="card toolbar-card">
	<search class="filter-bar" aria-label="Filter messages">
		<div class="field search-field">
			<label for="msg-search">Search</label>
			<div class="search-wrap">
				<span class="search-icon" aria-hidden="true">
					<SearchIcon width={15} height={15} />
				</span>
				<input
					id="msg-search"
					type="search"
					placeholder="Name, contact, or message..."
					autocomplete="off"
					autocorrect="off"
					autocapitalize="none"
					spellcheck="false"
					bind:value={filters.query}
				/>
			</div>
		</div>

		<div class="filter-controls">
			<div class="field">
				<label for="msg-filter-status">Status</label>
				<select id="msg-filter-status" bind:value={filters.status}>
					<option value="all">All</option>
					<option value="unread">Unread</option>
					<option value="read">Read</option>
				</select>
			</div>

			<div class="field">
				<label for="msg-filter-type">Type</label>
				<select id="msg-filter-type" bind:value={filters.contactType}>
					<option value="all">All</option>
					<option value="email">Email</option>
					<option value="handle">@Handle</option>
					<option value="other">Other</option>
				</select>
			</div>

			<div class="field">
				<label for="msg-filter-locale">Locale</label>
				<select id="msg-filter-locale" bind:value={filters.locale}>
					<option value="all">All</option>
					<option value="en">EN</option>
					<option value="fi">FI</option>
				</select>
			</div>

			<div class="field">
				<label for="msg-filter-days">Last N days</label>
				<input
					id="msg-filter-days"
					type="number"
					min="1"
					max={MESSAGE_RETENTION_DAYS}
					step="1"
					inputmode="numeric"
					list="msg-days-presets"
					placeholder="All"
					bind:value={filters.lastDays}
				/>
				<datalist id="msg-days-presets">
					<option value="7"></option>
					<option value="30"></option>
					<option value="90"></option>
					<option value="180"></option>
					<option value={MESSAGE_RETENTION_DAYS}></option>
				</datalist>
			</div>
		</div>
	</search>

	<div class="bulk-bar">
		<div class="bulk-left">
			<label class="select-all-label" for="msg-select-all">
				<input
					id="msg-select-all"
					type="checkbox"
					class="msg-checkbox"
					checked={allVisibleSelected}
					indeterminate={someVisibleSelected}
					disabled={visibleCount === 0}
					onchange={onToggleSelectAll}
				/>
				<span>{hasSelection ? `${selectedCount} selected` : 'Select all'}</span>
			</label>

			{#if isSubset}
				<span class="stamp">Showing {visibleCount} of {totalCount}</span>
			{/if}
			{#if filtered}
				<button type="button" class="btn-ghost tiny" onclick={onResetFilters}>
					<CancelIcon width={12} height={12} aria-hidden="true" />
					<span>Clear filters</span>
				</button>
			{/if}
		</div>

		<div class="bulk-actions">
			<form
				method="POST"
				action="?/bulkMarkRead"
				use:kitEnhance={createAdminFormEnhance({
					fallbackError: 'Could not mark messages as read. Please try again.',
					setSaving: (active) => (markingRead = active),
					onFeedback,
					onSuccess: () => onClearSelection()
				})}
			>
				{#each targetIds as id (id)}
					<input type="hidden" name="ids" value={id} />
				{/each}
				<button
					type="submit"
					class="btn-ghost tiny"
					disabled={targetIds.length === 0 || targetUnreadCount === 0 || markingRead}
				>
					<InboxCheckIcon width={13} height={13} aria-hidden="true" />
					<span>{hasSelection ? 'Mark selected as read' : 'Mark all as read'}</span>
				</button>
			</form>

			<form
				method="POST"
				action="?/bulkMarkUnread"
				use:kitEnhance={createAdminFormEnhance({
					fallbackError: 'Could not mark messages as unread. Please try again.',
					setSaving: (active) => (markingUnread = active),
					onFeedback,
					onSuccess: () => onClearSelection()
				})}
			>
				{#each targetIds as id (id)}
					<input type="hidden" name="ids" value={id} />
				{/each}
				<button
					type="submit"
					class="btn-ghost tiny"
					disabled={targetIds.length === 0 || targetReadCount === 0 || markingUnread}
				>
					<InboxUnreadIcon width={13} height={13} aria-hidden="true" />
					<span>{hasSelection ? 'Mark selected as unread' : 'Mark all as unread'}</span>
				</button>
			</form>

			<form
				method="POST"
				action="?/bulkDelete"
				use:kitEnhance={confirmAction(
					() =>
						buildBulkDeletePrompt({
							selectedCount,
							visibleCount,
							totalCount,
							filtered: isSubset
						}),
					() =>
						runAdminFormSubmit({
							fallbackError: 'Could not delete selected messages. Please try again.',
							reset: true,
							setSaving: (active) => (deleting = active),
							onFeedback,
							onSuccess: () => onClearSelection()
						})
				)}
			>
				{#each targetIds as id (id)}
					<input type="hidden" name="ids" value={id} />
				{/each}
				<button
					type="submit"
					class="btn-ghost tiny danger-ghost"
					disabled={targetIds.length === 0 || deleting}
				>
					<TrashIcon width={13} height={13} aria-hidden="true" />
					<span>{hasSelection ? 'Delete selected' : 'Delete all'}</span>
				</button>
			</form>
		</div>
	</div>
</div>

<style>
	.toolbar-card {
		padding: 0.9rem 1.05rem;
		gap: 0.85rem;
	}

	.filter-bar {
		display: grid;
		grid-template-columns: 1fr;
		gap: 0.7rem;
	}

	.filter-controls {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.55rem;
	}

	@media (min-width: 48rem) {
		.filter-bar {
			grid-template-columns: minmax(13rem, 1.25fr) minmax(0, 1.55fr);
			align-items: end;
		}

		.filter-controls {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
	}

	.search-wrap {
		position: relative;
		display: flex;
		align-items: center;
	}

	.search-icon {
		position: absolute;
		inset-inline-start: 0.7rem;
		color: var(--ink-muted);
		pointer-events: none;
	}

	.search-wrap input[type='search'] {
		padding-inline-start: 2.15rem;
	}

	.bulk-bar {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 0.65rem 1rem;
		padding-block-start: 0.75rem;
		border-block-start: 1px solid var(--border);
	}

	.bulk-left,
	.bulk-actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 0.75rem;
	}

	.select-all-label {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		min-block-size: 2rem;
		font-family: var(--font-mono);
		font-size: 0.74rem;
		color: var(--ink);
		cursor: pointer;
	}

	.msg-checkbox {
		inline-size: 1rem;
		block-size: 1rem;
		margin: 0;
		accent-color: var(--accent-on-surface);
		cursor: pointer;
	}

	.danger-ghost:not(:disabled) {
		color: var(--status-err);
		border-color: color-mix(in oklab, var(--status-err) 55%, var(--border-strong));
	}

	.danger-ghost:hover:not(:disabled) {
		background: color-mix(in oklab, var(--status-err) 10%, var(--surface));
		border-color: var(--status-err);
	}
</style>
