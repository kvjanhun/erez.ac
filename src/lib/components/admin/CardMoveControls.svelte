<script lang="ts">
import { enhance } from '$app/forms';
import ArrowDownIcon from '~icons/hugeicons/arrow-down-02';
import ArrowUpIcon from '~icons/hugeicons/arrow-up-02';
import { createAdminFormEnhance } from './admin-form.svelte';
import type { AdminFeedback } from './confirm.svelte';

interface Props {
	action: string;
	id: string;
	label: string;
	index: number;
	total: number;
	onFeedback: (fb: AdminFeedback | null) => void;
}

const { action, id, label, index, total, onFeedback }: Props = $props();

let moving = $state(false);
</script>

{#if total > 1}
	<div class="card-move-controls">
		<span class="card-pos">#{index + 1}</span>
		<form
			method="POST"
			{action}
			use:enhance={createAdminFormEnhance({
				fallbackError: `Could not reorder "${label}".`,
				setSaving: (active) => (moving = active),
				onFeedback
			})}
		>
			<input type="hidden" name="id" value={id} />
			<input type="hidden" name="direction" value="up" />
			<button
				type="submit"
				class="btn-ghost tiny move-btn"
				disabled={index === 0 || moving}
				aria-label={`Move ${label} up`}
			>
				<ArrowUpIcon width={13} height={13} aria-hidden="true" />
				<span>Up</span>
			</button>
		</form>
		<form
			method="POST"
			{action}
			use:enhance={createAdminFormEnhance({
				fallbackError: `Could not reorder "${label}".`,
				setSaving: (active) => (moving = active),
				onFeedback
			})}
		>
			<input type="hidden" name="id" value={id} />
			<input type="hidden" name="direction" value="down" />
			<button
				type="submit"
				class="btn-ghost tiny move-btn"
				disabled={index === total - 1 || moving}
				aria-label={`Move ${label} down`}
			>
				<ArrowDownIcon width={13} height={13} aria-hidden="true" />
				<span>Down</span>
			</button>
		</form>
	</div>
{/if}

<style>
	.card-move-controls {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
	}

	.card-pos {
		font-family: var(--font-mono);
		font-size: 0.72rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		color: var(--ink-muted);
	}

	.move-btn {
		padding-inline: 0.55rem;
	}
</style>
