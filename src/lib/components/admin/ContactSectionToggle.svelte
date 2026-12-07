<script lang="ts">
import { enhance } from '$app/forms';

const { enabled }: { enabled: boolean } = $props();
const switchAttr = { switch: '' } as Record<string, string>;

let formEl = $state<HTMLFormElement | undefined>();
let saving = $state(false);
let pendingToggle = false;
// svelte-ignore state_referenced_locally
let draft = $state(enabled);

$effect(() => {
	const next = enabled;
	if (!saving && !pendingToggle) {
		draft = next;
	}
});

function handleToggle() {
	if (saving) {
		pendingToggle = true;
		return;
	}
	formEl?.requestSubmit();
}
</script>

<form
	bind:this={formEl}
	method="POST"
	action="?/toggleContactSection"
	class="card contact-toggle-card"
	use:enhance={() => {
		saving = true;
		return async ({ update }) => {
			if (pendingToggle && formEl) {
				pendingToggle = false;
				formEl.requestSubmit();
				return;
			}
			try {
				await update({ reset: false });
			} finally {
				if (pendingToggle && formEl) {
					pendingToggle = false;
					formEl.requestSubmit();
				} else {
					saving = false;
				}
			}
		};
	}}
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
				onchange={handleToggle}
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

	.state-pill {
		font-family: var(--font-mono);
		font-size: 0.68rem;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		padding: 0.16rem 0.5rem;
		border-radius: 999px;
		border: 1px solid var(--status-ok);
		background: color-mix(in oklab, var(--status-ok) 12%, var(--surface));
		color: var(--ink);
	}

	.state-pill.is-off {
		border-color: var(--border-strong);
		background: var(--surface-recessed);
		color: var(--ink-muted);
	}
</style>
