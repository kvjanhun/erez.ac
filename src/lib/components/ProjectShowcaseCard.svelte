<script lang="ts">
import TechStack, { type TechIconVisual } from '$lib/components/TechStack.svelte';
import { UI_COPY, pickLocale } from '$lib/i18n/ui';
import type { Locale, Project } from '$lib/schemas/content';
import ArrowUpRightIcon from '~icons/hugeicons/arrow-up-right-01';
import MaximizeIcon from '~icons/hugeicons/maximize-01';

const MAX_CARD_IMAGES = 3;

interface Props {
	project: Project;
	locale: Locale;
	isFirst: boolean;
	techIcons: Record<string, TechIconVisual>;
	onOpenImage: (index: number) => void;
}

const { project, locale, isFirst, techIcons, onOpenImage }: Props = $props();
const copy = $derived(UI_COPY[locale].projects);
const visibleImages = $derived(project.images.slice(0, MAX_CARD_IMAGES));
const extraCount = $derived(project.images.length - visibleImages.length);
</script>

<article class="stage-card stage-card-flush showcase-card">
	{#if visibleImages.length > 0}
		<div class="media-frame">
			<div class="media-grid" data-count={visibleImages.length}>
				{#each visibleImages as img, idx (img.id)}
					{@const caption = pickLocale(img.caption, locale)}
					{@const alt = pickLocale(img.alt, locale)}
					{@const showMore = idx === MAX_CARD_IMAGES - 1 && extraCount > 0}
					{@const duplicateCaption = caption.trim().toLowerCase() === alt.trim().toLowerCase()}
					<button
						type="button"
						class="media-trigger"
						onclick={() => onOpenImage(idx)}
					>
						<img
							src={img.url}
							{alt}
							loading={isFirst ? undefined : 'lazy'}
							fetchpriority={isFirst && idx === 0 ? 'high' : undefined}
							decoding={isFirst && idx === 0 ? undefined : 'async'}
							class="project-photo"
						/>
						<span class="media-bar">
							<span class="media-caption" aria-hidden={duplicateCaption ? 'true' : undefined}>
								{caption}
							</span>
							{#if showMore}
								<span class="media-more" aria-hidden="true">+{extraCount}</span>
							{/if}
							<span class="media-expand" aria-hidden="true">
								<MaximizeIcon width={13} height={13} />
							</span>
						</span>
						<span class="visually-hidden">
							— {copy.expand}{#if showMore} (+{extraCount} {copy.moreInGallery}){/if}
						</span>
					</button>
				{/each}
			</div>
		</div>
	{:else}
		<div class="fallback-plate" aria-hidden="true">
			<div class="plate-row">
				<span>{(project.urlLabel || project.id).toUpperCase()}</span>
				<span>SHOWCASE</span>
			</div>
			<div class="plate-mid">
				<span class="plate-title">{project.title}</span>
				<svg width="78" height="72" viewBox="0 0 88 82" fill="none">
					<rect
						x="6"
						y="8"
						width="76"
						height="66"
						rx="8"
						stroke="var(--border-strong)"
						stroke-width="1.5"
					/>
					<line
						x1="6"
						y1="24"
						x2="82"
						y2="24"
						stroke="var(--border-strong)"
						stroke-width="1.2"
					/>
					<circle cx="16" cy="16" r="2.2" fill="var(--accent-on-surface)" />
					<circle cx="24" cy="16" r="2.2" fill="var(--border-strong)" />
					<rect
						x="18"
						y="36"
						width="28"
						height="24"
						rx="4"
						stroke="var(--border-strong)"
						stroke-width="1.4"
					/>
					<rect x="52" y="36" width="18" height="10" rx="3" fill="var(--accent-on-surface)" />
					<line
						x1="52"
						y1="54"
						x2="70"
						y2="54"
						stroke="var(--border-strong)"
						stroke-width="1.5"
					/>
				</svg>
			</div>
		</div>
	{/if}

	<div class="showcase-meta">
		<div class="showcase-row">
			<h2>{project.title}</h2>
			{#if project.url}
				<a class="btn-solid compact-btn" href={project.url} target="_blank" rel="noopener">
					<span>{project.urlLabel || project.url}</span>
					<ArrowUpRightIcon width={14} height={14} aria-hidden="true" />
				</a>
			{/if}
		</div>
		<p class="project-summary">{pickLocale(project.summary, locale)}</p>
		<TechStack label={copy.stackLabel} items={project.stack} icons={techIcons} />
	</div>
</article>

<style>
	.showcase-card {
		overflow: visible;
		min-inline-size: 0;
	}

	.media-frame {
		container-type: inline-size;
		inline-size: 100%;
	}

	.media-grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 2px;
		background: var(--border);
		border-start-start-radius: calc(var(--radius-card) - 1px);
		border-start-end-radius: calc(var(--radius-card) - 1px);
		overflow: clip;
	}

	@container (inline-size >= 32rem) {
		.media-grid[data-count='2'] {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.media-grid[data-count='3'] {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}

	.media-trigger {
		position: relative;
		border: none;
		padding: 0;
		background: var(--surface-recessed);
		cursor: pointer;
		display: block;
		inline-size: 100%;
		aspect-ratio: 16 / 10;
		overflow: hidden;
	}

	.media-trigger:focus-visible {
		outline-offset: -3px;
	}

	.project-photo {
		inline-size: 100%;
		block-size: 100%;
		object-fit: cover;
	}

	.media-bar {
		position: absolute;
		inset-inline: 0;
		inset-block-end: 0;
		z-index: 1;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.6rem;
		padding: 2rem 0.75rem 0.65rem;
		background: linear-gradient(
			to top,
			rgba(10, 12, 16, 0.86) 0%,
			rgba(10, 12, 16, 0.6) 58%,
			rgba(10, 12, 16, 0) 100%
		);
		color: #ffffff;
		pointer-events: none;
	}

	.media-caption {
		min-inline-size: 0;
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		text-align: start;
		font-family: var(--font-body);
		font-size: 0.8rem;
		font-weight: 500;
		line-height: 1.3;
		color: #ffffff;
		text-shadow: 0 1px 3px rgba(0, 0, 0, 0.65);
	}

	.media-more {
		flex-shrink: 0;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		block-size: 1.7rem;
		padding-inline: 0.45rem;
		border-radius: 6px;
		background: rgba(10, 12, 16, 0.82);
		border: 1px solid rgba(255, 255, 255, 0.28);
		font-family: var(--font-mono);
		font-size: 0.72rem;
		font-weight: 600;
		line-height: 1;
		font-variant-numeric: tabular-nums;
		color: #ffffff;
		backdrop-filter: blur(4px);
	}

	.media-expand {
		flex-shrink: 0;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		inline-size: 1.7rem;
		block-size: 1.7rem;
		border-radius: 6px;
		background: rgba(10, 12, 16, 0.62);
		border: 1px solid rgba(255, 255, 255, 0.24);
		color: rgba(255, 255, 255, 0.94);
		backdrop-filter: blur(4px);
		transition:
			background-color 0.16s ease,
			border-color 0.16s ease,
			color 0.16s ease,
			transform 0.16s ease,
			opacity 0.16s ease;
	}

	@media (hover: hover) {
		.media-expand {
			opacity: 0.78;
		}
	}

	.media-trigger:hover .media-expand,
	.media-trigger:focus-visible .media-expand {
		opacity: 1;
		background: var(--accent);
		border-color: transparent;
		color: var(--accent-ink);
	}

	@media (prefers-reduced-motion: no-preference) {
		.project-photo {
			transition: transform 0.28s ease;
		}

		.media-trigger:hover .project-photo,
		.media-trigger:focus-visible .project-photo {
			transform: scale(1.03);
		}

		.media-trigger:hover .media-expand,
		.media-trigger:focus-visible .media-expand {
			transform: scale(1.06);
		}
	}

	.fallback-plate {
		background: var(--surface-recessed);
		color: var(--ink);
		border-block-end: 1px solid var(--border);
		border-start-start-radius: calc(var(--radius-card) - 1px);
		border-start-end-radius: calc(var(--radius-card) - 1px);
		overflow: hidden;
		padding: var(--card-pad);
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 1.5rem;
		min-block-size: 11rem;
	}

	.plate-row {
		display: flex;
		justify-content: space-between;
		font-family: var(--font-mono);
		font-size: 0.7rem;
		color: var(--ink-muted);
	}

	.plate-mid {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}

	.plate-title {
		font-family: var(--font-head);
		font-size: clamp(1.55rem, 3vw, 2.15rem);
		font-weight: 600;
		letter-spacing: -0.03em;
	}

	.showcase-meta {
		padding: var(--card-pad);
		display: grid;
		gap: 0.85rem;
	}

	.showcase-row {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 0.75rem;
	}

	.showcase-row h2 {
		font-family: var(--font-head);
		font-size: 1.18rem;
		font-weight: 600;
	}

	.compact-btn {
		min-block-size: 2.1rem;
		padding-inline: 0.85rem;
	}

	.project-summary {
		color: var(--ink-muted);
		font-size: 0.95rem;
	}
</style>
