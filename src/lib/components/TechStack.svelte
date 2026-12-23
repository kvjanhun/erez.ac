<script lang="ts">
import type { ProjectTech } from '$lib/schemas/content';

export interface TechIconVisual {
	path: string;
	lightColor: string;
	darkColor: string;
}

interface Props {
	label: string;
	items: ProjectTech[];
	/** Known icon keys; unknown keys are skipped cleanly. */
	icons: Record<string, TechIconVisual>;
}

const { label, items, icons }: Props = $props();
let listEl = $state<HTMLUListElement | undefined>();
let edgeByIcon = $state<Record<string, 'start' | 'end' | undefined>>({});

const visible = $derived(
	items.flatMap((tech) => {
		const icon = icons[tech.icon];
		return icon ? [{ tech, icon }] : [];
	})
);

function alignTooltip(iconKey: string, el: HTMLElement) {
	if (!listEl) return;
	const listRect = listEl.getBoundingClientRect();
	const itemRect = el.getBoundingClientRect();
	const approxHalfWidth = Math.max(48, (el.dataset.name?.length ?? 0) * 4.4 + 14);
	const center = itemRect.left + itemRect.width / 2;
	let next: 'start' | 'end' | undefined;
	if (center - approxHalfWidth < listRect.left) {
		next = 'start';
	} else if (center + approxHalfWidth > listRect.right) {
		next = 'end';
	}
	if (edgeByIcon[iconKey] !== next) {
		edgeByIcon[iconKey] = next;
	}
}
</script>

{#if visible.length > 0}
	<ul class="tech-stack" aria-label={label} bind:this={listEl}>
		{#each visible as { tech, icon } (tech.icon)}
			<li>
				<!-- Focusable so the tooltip is reachable by keyboard and dismissible with Escape. -->
				<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
				<span
					class="tech"
					role="img"
					aria-label={tech.name}
					data-name={tech.name}
					data-edge={edgeByIcon[tech.icon]}
					tabindex="0"
					style={`--brand: light-dark(${icon.lightColor}, ${icon.darkColor})`}
					onmouseenter={(event) => alignTooltip(tech.icon, event.currentTarget)}
					onfocus={(event) => alignTooltip(tech.icon, event.currentTarget)}
					onkeydown={(event) => {
						if (event.key === 'Escape') event.currentTarget.blur();
					}}
				>
					<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
						<path fill="currentColor" d={icon.path} />
					</svg>
				</span>
			</li>
		{/each}
	</ul>
{/if}

<style>
	.tech-stack {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.tech {
		position: relative;
		display: grid;
		place-items: center;
		inline-size: 2rem;
		block-size: 2rem;
		border-radius: 6px;
		color: var(--ink-muted);
		cursor: default;
		transition: color 0.14s ease;
	}

	.tech svg {
		inline-size: 1.3rem;
		block-size: 1.3rem;
	}

	.tech:hover,
	.tech:focus-visible {
		color: var(--brand);
	}

	.tech:focus-visible {
		outline: 2px solid var(--accent-on-surface);
		outline-offset: 2px;
	}

	/* Instant tooltip: no delay, shown on hover and keyboard focus. */
	.tech::after {
		content: attr(data-name);
		position: absolute;
		inset-block-end: calc(100% + 0.4rem);
		inset-inline-start: 50%;
		translate: -50% 0;
		padding: 0.25rem 0.5rem;
		border-radius: 6px;
		background: var(--ink);
		color: var(--bg);
		font-family: var(--font-mono);
		font-size: 0.7rem;
		line-height: 1.2;
		white-space: nowrap;
		pointer-events: none;
		opacity: 0;
		visibility: hidden;
		z-index: 10;
	}

	.tech-stack li:first-child .tech::after,
	.tech[data-edge='start']::after {
		inset-inline-start: 0;
		inset-inline-end: auto;
		translate: 0;
	}

	.tech[data-edge='end']::after {
		inset-inline-start: auto;
		inset-inline-end: 0;
		translate: 0;
	}

	.tech:hover::after,
	.tech:focus-visible::after {
		opacity: 1;
		visibility: visible;
	}

	@media (prefers-reduced-motion: reduce) {
		.tech {
			transition: none;
		}
	}
</style>
