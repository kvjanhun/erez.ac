<script lang="ts">
import { enhance } from '$app/forms';
import type { SectionVisibility } from '$lib/schemas/content';
import type { ToggleableSection } from '$lib/sections';
import type { AdminFeedback } from './confirm.svelte';
import { createQueuedToggle } from './queued-toggle.svelte';

interface Props {
	sections: SectionVisibility;
	onFeedback: (fb: AdminFeedback) => void;
}

const { sections, onFeedback }: Props = $props();

const switchAttr = { switch: '' } as Record<string, string>;

const sectionItems: ReadonlyArray<{
	key: ToggleableSection;
	label: string;
	path: string;
	hint: string;
}> = [
	{
		key: 'projects',
		label: 'Projects & Images',
		path: '/projects',
		hint: 'Selected work showcase and visual gallery'
	},
	{
		key: 'stack',
		label: 'Tech Stack',
		path: '/stack',
		hint: 'Tools and architecture ledger'
	},
	{
		key: 'contact',
		label: 'Message',
		path: '/contact',
		hint: 'Public contact form and /api/altcha verification'
	}
];

let formEl = $state<HTMLFormElement | undefined>();
// svelte-ignore state_referenced_locally
let draft = $state<SectionVisibility>({ ...sections });

const queue = createQueuedToggle({
	getForm: () => formEl,
	fallbackError: 'Could not save section visibility.',
	onFeedback: (fb) => onFeedback(fb)
});

$effect(() => {
	const next = { ...sections };
	if (!queue.isBusy) {
		draft = next;
	}
});
</script>

<article id="public-sections" class="card visibility-card">
	<div class="row-head">
		<div>
			<h2 class="sub-h2">Public Sections</h2>
			<p class="visibility-desc">
				Toggle which pages appear in the left pane and respond publicly. Disabled paths return 404
				and are removed from <code>/sitemap.xml</code>.
			</p>
		</div>
		<span class="stamp">Overview (/) is always visible</span>
	</div>

	<form
		bind:this={formEl}
		method="POST"
		action="?/saveSections"
		class="toggle-list"
		use:enhance={queue.enhance}
	>
		{#each sectionItems as item (item.key)}
			{@const isEnabled = draft[item.key]}
			<label class="toggle-row" for={`section-${item.key}`}>
				<span class="toggle-copy">
					<span class="toggle-title">
						<span>{item.label}</span>
						<code class="toggle-path">{item.path}</code>
					</span>
					<span class="toggle-hint">{item.hint}</span>
				</span>
				<span class="toggle-end">
					<span class="state-pill" class:is-off={!isEnabled} aria-hidden="true">
						{isEnabled ? 'Visible' : 'Hidden'}
					</span>
					<input
						id={`section-${item.key}`}
						name={item.key}
						type="checkbox"
						role="switch"
						class="cms-switch"
						{...switchAttr}
						bind:checked={draft[item.key]}
						onchange={queue.submit}
					/>
				</span>
			</label>
		{/each}

		<noscript>
			<div class="btn-row">
				<button type="submit" class="btn-solid tiny">Save Section Visibility</button>
			</div>
		</noscript>
	</form>
</article>

<style>
	.visibility-card {
		gap: 0.9rem;
	}

	.visibility-desc {
		margin-block-start: 0.25rem;
		font-size: 0.86rem;
		color: var(--ink-muted);
	}

	.visibility-desc code,
	.toggle-path {
		font-family: var(--font-mono);
		font-size: 0.74rem;
		color: var(--ink-muted);
	}

	.toggle-list {
		display: grid;
		gap: 0.55rem;
	}

	.toggle-row {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 0.75rem 1rem;
		padding: 0.75rem 0.9rem;
		min-block-size: 44px;
		background: var(--surface-recessed);
		border: 1px solid var(--border);
		border-radius: var(--radius-control);
		cursor: pointer;
		transition: border-color 0.14s ease;
	}

	.toggle-row:hover {
		border-color: var(--border-strong);
	}

	.toggle-copy {
		display: grid;
		gap: 0.15rem;
	}

	.toggle-title {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.45rem;
		font-family: var(--font-head);
		font-size: 0.94rem;
		font-weight: 500;
		color: var(--ink);
	}

	.toggle-hint {
		font-size: 0.8rem;
		color: var(--ink-muted);
	}

	.toggle-end {
		display: inline-flex;
		align-items: center;
		gap: 0.65rem;
	}

	.toggle-row .state-pill.is-off {
		background: var(--surface);
	}
</style>
