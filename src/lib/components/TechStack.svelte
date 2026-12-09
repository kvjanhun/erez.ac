<script lang="ts">
import type { ProjectTech } from '$lib/schemas/content';

interface Props {
	label: string;
	items: ProjectTech[];
	/** Known icon keys; unknown keys (e.g. removed from the set) are skipped. */
	icons: Record<string, { dark: boolean }>;
}

const { label, items, icons }: Props = $props();
const visible = $derived(items.filter((tech) => icons[tech.icon]));
</script>

{#if visible.length > 0}
	<ul class="tech-stack" aria-label={label}>
		{#each visible as tech (tech.icon)}
			<li>
				<!-- Focusable so the tooltip is reachable by keyboard, not just hover. -->
				<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
				<span
					class="tech"
					class:dark-glyph={icons[tech.icon]?.dark}
					role="img"
					aria-label={tech.name}
					data-name={tech.name}
					tabindex="0"
				>
					<img src={`/tech-icons/${tech.icon}.svg`} alt="" width="22" height="22" loading="lazy" />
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
		cursor: default;
	}

	.tech img {
		inline-size: 1.4rem;
		block-size: 1.4rem;
		filter: grayscale(1);
		opacity: 0.8;
		transition: filter 0.14s ease, opacity 0.14s ease;
	}

	.tech:hover img,
	.tech:focus-visible img {
		filter: none;
		opacity: 1;
	}

	/* Near-black glyphs (GitHub, Next.js…) would vanish on Obsidian, so sit them on a light chip. */
	.dark-glyph {
		background: light-dark(transparent, #e8eaed);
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

	.tech:hover::after,
	.tech:focus-visible::after {
		opacity: 1;
		visibility: visible;
	}

	@media (prefers-reduced-motion: reduce) {
		.tech img {
			transition: none;
		}
	}
</style>
