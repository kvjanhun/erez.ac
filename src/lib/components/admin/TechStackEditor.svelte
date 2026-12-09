<script lang="ts">
import { MAX_PROJECT_TECH, type ProjectTech } from '$lib/schemas/content';
import { techLabel } from '$lib/tech-labels';
import { untrack } from 'svelte';
import CloseIcon from '~icons/hugeicons/cancel-01';

interface CatalogEntry {
	key: string;
	label: string;
}

interface Props {
	idPrefix: string;
	catalog: CatalogEntry[];
	stack: ProjectTech[];
}

const { idPrefix, catalog, stack }: Props = $props();

const RESULT_LIMIT = 48;

let items = $state<ProjectTech[]>(untrack(() => stack.map((tech) => ({ ...tech }))));
$effect.pre(() => {
	items = stack.map((tech) => ({ ...tech }));
});
let query = $state('');

const selected = $derived(new Set(items.map((item) => item.icon)));
const full = $derived(items.length >= MAX_PROJECT_TECH);
const matches = $derived.by(() => {
	const q = query.trim().toLowerCase();
	const pool = catalog.filter((entry) => !selected.has(entry.key));
	return q ? pool.filter((e) => e.key.includes(q) || e.label.toLowerCase().includes(q)) : pool;
});

function add(key: string) {
	if (full || selected.has(key)) return;
	items = [...items, { icon: key, name: techLabel(key) }];
}

function remove(key: string) {
	items = items.filter((item) => item.icon !== key);
}
</script>

<fieldset class="tech-editor">
	<legend>Tech stack ({items.length}/{MAX_PROJECT_TECH})</legend>

	{#if items.length > 0}
		<ul class="tech-selected">
			{#each items as item (item.icon)}
				<li>
					<img src={`/tech-icons/${item.icon}.svg`} alt="" width="22" height="22" />
					<input type="hidden" name="techIcon" value={item.icon} />
					<input
						name="techName"
						aria-label={`Display name for ${item.icon}`}
						bind:value={item.name}
						maxlength="60"
						required
					/>
					<button
						type="button"
						class="btn-ghost tiny"
						aria-label={`Remove ${item.name || item.icon}`}
						onclick={() => remove(item.icon)}
					>
						<CloseIcon width={13} height={13} aria-hidden="true" />
					</button>
				</li>
			{/each}
		</ul>
	{/if}

	<div class="field">
		<label for={`tech-search-${idPrefix}`}>Add technology</label>
		<input
			id={`tech-search-${idPrefix}`}
			type="search"
			placeholder="Search {catalog.length} logos (react, firebase, postgres…)"
			bind:value={query}
			disabled={full}
			autocomplete="off"
			onkeydown={(event) => {
				if (event.key === 'Enter') event.preventDefault();
			}}
		/>
	</div>

	<ul class="tech-results" aria-label="Matching technologies">
		{#each matches.slice(0, RESULT_LIMIT) as entry (entry.key)}
			<li>
				<button
					type="button"
					class="tech-option"
					disabled={full}
					title={entry.label}
					onclick={() => add(entry.key)}
				>
					<img src={`/tech-icons/${entry.key}.svg`} alt="" width="24" height="24" loading="lazy" />
					<span>{entry.label}</span>
				</button>
			</li>
		{/each}
	</ul>
	{#if matches.length > RESULT_LIMIT}
		<p class="hint">Showing {RESULT_LIMIT} of {matches.length} — refine the search to see more.</p>
	{:else if matches.length === 0}
		<p class="hint">No matching technologies.</p>
	{/if}
</fieldset>

<style>
	.tech-editor {
		display: grid;
		gap: 0.75rem;
		border: 1px solid var(--border);
		border-radius: var(--radius-card);
		padding: 0.85rem 1rem 1rem;
		min-inline-size: 0;
	}

	legend {
		padding-inline: 0.35rem;
		font-family: var(--font-mono);
		font-size: 0.72rem;
		color: var(--ink-muted);
	}

	ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.tech-selected {
		display: grid;
		gap: 0.5rem;
	}

	.tech-selected li {
		display: flex;
		align-items: center;
		gap: 0.6rem;
	}

	.tech-selected input:not([type='hidden']) {
		flex: 1;
		min-inline-size: 0;
	}

	.tech-results {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr));
		gap: 0.4rem;
		max-block-size: 14rem;
		overflow-y: auto;
	}

	.tech-option {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		inline-size: 100%;
		padding: 0.4rem 0.5rem;
		border: 1px solid var(--border);
		border-radius: var(--radius-control);
		background: var(--surface-recessed);
		color: var(--ink);
		font-size: 0.78rem;
		text-align: start;
		cursor: pointer;
	}

	.tech-option span {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.tech-option:hover:not(:disabled),
	.tech-option:focus-visible {
		border-color: var(--accent-on-surface);
	}

	.tech-option:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.hint {
		margin: 0;
		font-size: 0.74rem;
		color: var(--ink-muted);
	}
</style>
