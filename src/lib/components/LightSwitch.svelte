<script lang="ts">
import type { Snippet } from 'svelte';

interface Props {
	checked: boolean;
	label: string;
	href?: string;
	hreflang?: string;
	rel?: string;
	themeDriven?: boolean;
	onclick?: () => void;
	start: Snippet;
	end: Snippet;
}

const {
	checked,
	label,
	href,
	hreflang,
	rel,
	themeDriven = false,
	onclick,
	start,
	end
}: Props = $props();
</script>

{#snippet track()}
	<span class="switch-thumb" aria-hidden="true"></span>
	<span class="switch-opt switch-opt-start" aria-hidden="true">{@render start()}</span>
	<span class="switch-opt switch-opt-end" aria-hidden="true">{@render end()}</span>
{/snippet}

{#if href}
	<a
		{href}
		{hreflang}
		{rel}
		class="light-switch"
		data-checked={checked ? 'true' : 'false'}
		aria-label={label}
		data-sveltekit-noscroll
	>
		{@render track()}
	</a>
{:else}
	<button
		type="button"
		role="switch"
		class="light-switch"
		class:theme-driven={themeDriven}
		data-checked={themeDriven ? undefined : checked ? 'true' : 'false'}
		aria-checked={checked}
		aria-label={label}
		{onclick}
	>
		{@render track()}
	</button>
{/if}

<style>
	.light-switch {
		position: relative;
		display: inline-grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		align-items: center;
		padding: 2px;
		min-block-size: 30px;
		min-inline-size: 64px;
		box-sizing: border-box;
		background: var(--slab-deep);
		border: 1px solid var(--slab-border);
		border-radius: 999px;
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.3);
		cursor: pointer;
		text-decoration: none;
		font-family: var(--font-mono);
		font-size: 0.7rem;
		font-weight: 500;
		letter-spacing: 0.02em;
		line-height: 1;
		user-select: none;
		transition: border-color 0.14s ease;
	}

	.light-switch:hover {
		border-color: var(--accent);
	}

	.switch-thumb {
		position: absolute;
		inset-block: 2px;
		inset-inline-start: 2px;
		inline-size: calc(50% - 2px);
		box-sizing: border-box;
		border-radius: 999px;
		background: var(--slab);
		border: 1px solid color-mix(in oklab, var(--accent) 40%, var(--slab-border));
		box-shadow: 0 1px 3px rgba(0, 0, 0, 0.38);
		transform: translateX(0);
		transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1);
		pointer-events: none;
	}

	.switch-opt {
		position: relative;
		z-index: 1;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-inline-size: 29px;
		min-block-size: 24px;
		padding-inline: 0.2rem;
		transition: color 0.18s ease;
	}

	.switch-opt-start {
		color: var(--accent);
	}

	.switch-opt-end {
		color: var(--slab-muted);
	}

	/* Prop-driven active state (e.g. language switch) */
	.light-switch[data-checked='true'] .switch-thumb {
		transform: translateX(100%);
	}
	.light-switch[data-checked='true'] .switch-opt-start {
		color: var(--slab-muted);
	}
	.light-switch[data-checked='true'] .switch-opt-end {
		color: var(--accent);
	}

	/* CSS-driven dark-mode switch state (follows system default and <meta> override without pre-hydration flash) */
	:global(:root:has(> head > meta[name='color-scheme'][content='dark']))
		.light-switch.theme-driven
		.switch-thumb {
		transform: translateX(100%);
	}
	:global(:root:has(> head > meta[name='color-scheme'][content='dark']))
		.light-switch.theme-driven
		.switch-opt-start {
		color: var(--slab-muted);
	}
	:global(:root:has(> head > meta[name='color-scheme'][content='dark']))
		.light-switch.theme-driven
		.switch-opt-end {
		color: var(--accent);
	}

	@media (prefers-color-scheme: dark) {
		:global(:root:not(:has(> head > meta[name='color-scheme'][content='light'])))
			.light-switch.theme-driven
			.switch-thumb {
			transform: translateX(100%);
		}
		:global(:root:not(:has(> head > meta[name='color-scheme'][content='light'])))
			.light-switch.theme-driven
			.switch-opt-start {
			color: var(--slab-muted);
		}
		:global(:root:not(:has(> head > meta[name='color-scheme'][content='light'])))
			.light-switch.theme-driven
			.switch-opt-end {
			color: var(--accent);
		}
	}

	@media (pointer: coarse) {
		.light-switch {
			min-block-size: 34px;
			min-inline-size: 68px;
		}
		.switch-opt {
			min-inline-size: 31px;
			min-block-size: 28px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.switch-thumb,
		.switch-opt {
			transition: none;
		}
	}

	@media (forced-colors: active) {
		.switch-thumb {
			background: Canvas;
			border: 1px solid Highlight;
		}
	}
</style>
