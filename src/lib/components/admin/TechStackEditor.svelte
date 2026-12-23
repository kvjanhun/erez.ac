<script lang="ts">
import { MAX_PROJECT_TECH, type ProjectTech } from '$lib/schemas/content';
import { untrack } from 'svelte';
import ArrowDownIcon from '~icons/hugeicons/arrow-down-02';
import ArrowUpIcon from '~icons/hugeicons/arrow-up-02';
import CloseIcon from '~icons/hugeicons/cancel-01';
import { moveItem } from './image-order';

interface CatalogEntry {
	key: string;
	label: string;
	dark?: boolean;
}

interface Props {
	idPrefix: string;
	catalog: CatalogEntry[];
	stack: ProjectTech[];
	resetVersion?: number;
}

const { idPrefix, catalog, stack, resetVersion = 0 }: Props = $props();

const RESULT_LIMIT = 48;
const SUGGESTED_KEYS = new Set([
	'typescript',
	'svelte',
	'react',
	'nodedotjs',
	'python',
	'postgresql',
	'docker',
	'firebase',
	'googlecloud',
	'tailwindcss',
	'vite',
	'hono',
	'turso',
	'github'
]);

let lastStackJson = untrack(() => JSON.stringify(stack));
let lastResetVersion = untrack(() => resetVersion);
let items = $state<ProjectTech[]>(untrack(() => stack.map((tech) => ({ ...tech }))));
let query = $state('');

$effect.pre(() => {
	const nextJson = JSON.stringify(stack);
	if (nextJson !== lastStackJson || resetVersion !== lastResetVersion) {
		lastStackJson = nextJson;
		lastResetVersion = resetVersion;
		items = stack.map((tech) => ({ ...tech }));
		query = '';
	}
});

const darkKeys = $derived(new Set(catalog.filter((e) => e.dark).map((e) => e.key)));
const selected = $derived(new Set(items.map((item) => item.icon)));
const full = $derived(items.length >= MAX_PROJECT_TECH);
const trimmedQuery = $derived(query.trim().toLowerCase());
const matches = $derived.by(() => {
	const pool = catalog.filter((entry) => !selected.has(entry.key));
	if (trimmedQuery) {
		return pool.filter(
			(e) => e.key.includes(trimmedQuery) || e.label.toLowerCase().includes(trimmedQuery)
		);
	}
	const suggested = pool.filter((e) => SUGGESTED_KEYS.has(e.key));
	return suggested.length > 0 ? suggested : pool.slice(0, 12);
});

function isDark(key: string): boolean {
	return darkKeys.has(key);
}

function add(entry: CatalogEntry) {
	if (full || selected.has(entry.key)) return;
	items = [...items, { icon: entry.key, name: entry.label }];
}

function remove(key: string) {
	items = items.filter((item) => item.icon !== key);
}

function move(index: number, delta: -1 | 1) {
	items = moveItem(items, index, index + delta);
}
</script>

<fieldset class="tech-editor">
	<legend>Tech stack ({items.length}/{MAX_PROJECT_TECH})</legend>

	{#if items.length > 0}
		<ul class="tech-selected">
			{#each items as item, i (item.icon)}
				<li>
					<span class="tech-thumb" class:dark-glyph={isDark(item.icon)} aria-hidden="true">
						<img src={`/tech-icons/${item.icon}.svg`} alt="" width="20" height="20" />
					</span>
					<input type="hidden" name="techIcon" value={item.icon} />
					<input
						name="techName"
						aria-label={`Display name for ${item.icon}`}
						bind:value={item.name}
						maxlength="60"
						required
					/>
					{#if items.length > 1}
						<div class="tech-row-actions">
							<button
								type="button"
								class="btn-ghost tiny icon-btn"
								disabled={i === 0}
								aria-label={`Move ${item.name || item.icon} up`}
								onclick={() => move(i, -1)}
							>
								<ArrowUpIcon width={13} height={13} aria-hidden="true" />
							</button>
							<button
								type="button"
								class="btn-ghost tiny icon-btn"
								disabled={i === items.length - 1}
								aria-label={`Move ${item.name || item.icon} down`}
								onclick={() => move(i, 1)}
							>
								<ArrowDownIcon width={13} height={13} aria-hidden="true" />
							</button>
						</div>
					{/if}
					<button
						type="button"
						class="btn-ghost tiny icon-btn"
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
					onclick={() => add(entry)}
				>
					<span class="tech-thumb" class:dark-glyph={Boolean(entry.dark)} aria-hidden="true">
						<img
							src={`/tech-icons/${entry.key}.svg`}
							alt=""
							width="20"
							height="20"
							loading="lazy"
						/>
					</span>
					<span>{entry.label}</span>
				</button>
			</li>
		{/each}
	</ul>
	{#if !trimmedQuery}
		<p class="hint">Showing popular logos — search all {catalog.length} to find more.</p>
	{:else if matches.length > RESULT_LIMIT}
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

	.tech-thumb {
		display: grid;
		place-items: center;
		inline-size: 1.75rem;
		block-size: 1.75rem;
		border-radius: 5px;
		flex-shrink: 0;
	}

	.tech-thumb img {
		inline-size: 1.25rem;
		block-size: 1.25rem;
		object-fit: contain;
	}

	.tech-thumb.dark-glyph {
		background: light-dark(transparent, #e8eaed);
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

	.tech-row-actions {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		flex-shrink: 0;
	}

	.icon-btn {
		padding-inline: 0.45rem;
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

	.tech-option span:last-child {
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
