<script lang="ts">
import { enhance } from '$app/forms';
import type { AdminFeedback } from './confirm.svelte';
import { createQueuedToggle } from './queued-toggle.svelte';

interface Props {
	enabled: boolean;
	onFeedback?: (fb: AdminFeedback) => void;
}

const { enabled, onFeedback }: Props = $props();
const switchAttr = { switch: '' } as Record<string, string>;

let formEl = $state<HTMLFormElement | undefined>();
// svelte-ignore state_referenced_locally
let draft = $state(enabled);

const queue = createQueuedToggle({
	getForm: () => formEl,
	fallbackError: 'Could not update public /contact visibility.',
	onFeedback: (fb) => onFeedback?.(fb)
});

$effect(() => {
	const next = enabled;
	if (!queue.isBusy) {
		draft = next;
	}
});
</script>

<form
	bind:this={formEl}
	method="POST"
	action="?/toggleContactSection"
	class="card contact-toggle-card"
	use:enhance={queue.enhance}
>
	<label class="contact-toggle-row" for="messages-contact-toggle">
		<span class="contact-toggle-copy">
			<span class="contact-toggle-title">Public <code>/contact</code> page</span>
			<span class="contact-toggle-hint">
				{draft
					? 'Visible in the left pane and accepting submissions.'
					: 'Hidden from navigation — /contact and /api/altcha return 404.'}
			</span>
		</span>
		<span class="contact-toggle-end">
			<span class="state-pill" class:is-off={!draft} aria-hidden="true">
				{draft ? 'Visible' : 'Hidden'}
			</span>
			<input
				id="messages-contact-toggle"
				name="contact"
				type="checkbox"
				role="switch"
				class="cms-switch"
				{...switchAttr}
				bind:checked={draft}
				onchange={queue.submit}
			/>
		</span>
	</label>
	<noscript>
		<div class="btn-row">
			<button type="submit" class="btn-solid tiny">Update Public /contact</button>
		</div>
	</noscript>
</form>

<style>
	.contact-toggle-card {
		padding: 0.85rem 1.05rem;
		gap: 0.65rem;
	}

	.contact-toggle-row {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 0.75rem 1rem;
		min-block-size: 44px;
		cursor: pointer;
	}

	.contact-toggle-copy {
		display: grid;
		gap: 0.15rem;
	}

	.contact-toggle-title {
		font-family: var(--font-head);
		font-size: 0.94rem;
		font-weight: 500;
		color: var(--ink);
	}

	.contact-toggle-title code {
		font-family: var(--font-mono);
		font-size: 0.8rem;
	}

	.contact-toggle-hint {
		font-size: 0.8rem;
		color: var(--ink-muted);
	}

	.contact-toggle-end {
		display: inline-flex;
		align-items: center;
		gap: 0.65rem;
	}
</style>
