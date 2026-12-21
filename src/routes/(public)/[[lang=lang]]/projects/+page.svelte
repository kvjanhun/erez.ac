<script lang="ts">
import ImageLightbox from '$lib/components/ImageLightbox.svelte';
import TechStack from '$lib/components/TechStack.svelte';
import type { LightboxImage } from '$lib/components/lightbox';
import { UI_COPY, pickLocale } from '$lib/i18n/ui';
import ArrowUpRightIcon from '~icons/hugeicons/arrow-up-right-01';
import MaximizeIcon from '~icons/hugeicons/maximize-01';
import type { PageData } from './$types';

type LightboxSelection =
	| { kind: 'project'; projectId: string; index: number }
	| { kind: 'gallery'; index: number };

const MAX_CARD_IMAGES = 3;

const { data }: { data: PageData } = $props();
const copy = $derived(UI_COPY[data.locale]);
const projects = $derived(data.content.projects);
const gallery = $derived(data.content.gallery);

let selection = $state<LightboxSelection | null>(null);

const lightboxItems = $derived.by<LightboxImage[]>(() => {
	const active = selection;
	if (!active) return [];
	if (active.kind === 'project') {
		const project = projects.find((p) => p.id === active.projectId);
		if (!project) return [];
		return project.images.map((img) => ({
			title: project.title,
			caption: pickLocale(img.caption, data.locale),
			url: img.url,
			alt: pickLocale(img.alt, data.locale)
		}));
	}
	return gallery.map((item) => ({
		title: pickLocale(item.title, data.locale),
		caption: pickLocale(item.caption, data.locale),
		url: item.url,
		alt: pickLocale(item.title, data.locale)
	}));
});
</script>

<section class="stage-stack">
	{#if projects.length === 0}
		<p class="empty-msg">{copy.projects.empty}</p>
	{:else}
		{#each projects as project (project.id)}
			<article class="stage-card stage-card-flush showcase-card">
				{#if project.images.length > 0}
					{@const visibleImages = project.images.slice(0, MAX_CARD_IMAGES)}
					{@const extraCount = project.images.length - visibleImages.length}
					<div class="media-frame">
						<div class="media-grid" data-count={visibleImages.length}>
							{#each visibleImages as img, idx (img.id)}
								{@const caption = pickLocale(img.caption, data.locale)}
								{@const alt = pickLocale(img.alt, data.locale)}
								{@const showMore = idx === MAX_CARD_IMAGES - 1 && extraCount > 0}
								<button
									type="button"
									class="media-trigger"
									onclick={() => {
										selection = { kind: 'project', projectId: project.id, index: idx };
									}}
								>
									<img
										src={img.url}
										{alt}
										loading="lazy"
										class="project-photo"
									/>
									<span class="media-bar">
										<span class="media-caption">{caption}</span>
										{#if showMore}
											<span class="media-more" aria-hidden="true">+{extraCount}</span>
										{/if}
										<span class="media-expand" aria-hidden="true">
											<MaximizeIcon width={13} height={13} />
										</span>
									</span>
									<span class="visually-hidden">
										— {copy.projects.expand}{#if showMore} (+{extraCount} {copy.projects.moreInGallery}){/if}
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
					<p class="project-summary">{pickLocale(project.summary, data.locale)}</p>
					<TechStack
						label={copy.projects.stackLabel}
						items={project.stack}
						icons={data.techIcons}
					/>
				</div>
			</article>
		{/each}
	{/if}

	{#if gallery.length > 0}
		<div class="gallery-block">
			<div class="gallery-head">
				<h2>{copy.projects.galleryHeading}</h2>
				<span>{copy.projects.galleryHint}</span>
			</div>

			<div class="gallery-strip">
				{#each gallery as item, idx (item.id)}
					{@const title = pickLocale(item.title, data.locale)}
					<button
						type="button"
						class="gallery-tile"
						onclick={() => {
							selection = { kind: 'gallery', index: idx };
						}}
					>
						<img src={item.url} alt={title} loading="lazy" class="gallery-img" />
						<span class="media-bar gallery-bar">
							<span class="gallery-cap">{title}</span>
							<span class="media-expand" aria-hidden="true">
								<MaximizeIcon width={12} height={12} />
							</span>
						</span>
						<span class="visually-hidden"> — {copy.projects.expand}</span>
					</button>
				{/each}
			</div>
		</div>
	{/if}
</section>

<ImageLightbox
	items={lightboxItems}
	index={selection ? selection.index : null}
	labels={{
		close: copy.close,
		previous: copy.lightbox.previous,
		next: copy.lightbox.next,
		zoomIn: copy.lightbox.zoomIn,
		zoomOut: copy.lightbox.zoomOut
	}}
	onIndexChange={(nextIndex) => {
		if (selection) {
			selection = { ...selection, index: nextIndex };
		}
	}}
	onClose={() => {
		selection = null;
	}}
/>

<style>
	.empty-msg {
		color: var(--ink-muted);
	}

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

	.media-trigger:focus-visible,
	.gallery-tile:focus-visible {
		outline-offset: -3px;
	}

	.project-photo,
	.gallery-img {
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
			opacity: 0.78;
		}
	}

	.media-trigger:hover .media-expand,
	.media-trigger:focus-visible .media-expand,
	.gallery-tile:hover .media-expand,
	.gallery-tile:focus-visible .media-expand {
		opacity: 1;
		background: var(--accent);
		border-color: transparent;
		color: var(--accent-ink);
	}

	@media (prefers-reduced-motion: no-preference) {
		.project-photo,
		.gallery-img {
			transition: transform 0.28s ease;
		}

		.media-trigger:hover .project-photo,
		.media-trigger:focus-visible .project-photo,
		.gallery-tile:hover .gallery-img,
		.gallery-tile:focus-visible .gallery-img {
			transform: scale(1.03);
		}

		.media-trigger:hover .media-expand,
		.media-trigger:focus-visible .media-expand,
		.gallery-tile:hover .media-expand,
		.gallery-tile:focus-visible .media-expand {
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

	.gallery-block {
		display: grid;
		gap: 0.75rem;
	}

	.gallery-head {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: baseline;
		gap: 0.5rem;
		font-family: var(--font-mono);
		font-size: 0.72rem;
		color: var(--ink-muted);
	}

	.gallery-head h2 {
		font-size: 0.72rem;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		font-weight: 500;
	}

	.gallery-strip {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(11rem, 100%), 1fr));
		gap: 0.75rem;
	}

	.gallery-tile {
		border: 1px solid var(--border);
		border-radius: var(--radius-card);
		aspect-ratio: 4 / 3;
		overflow: hidden;
		padding: 0;
		cursor: pointer;
		position: relative;
		background: var(--surface-recessed);
	}

	.gallery-bar {
		padding: 1.5rem 0.6rem 0.5rem;
	}

	.gallery-cap {
		min-inline-size: 0;
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-family: var(--font-mono);
		font-size: 0.68rem;
		color: #ffffff;
		text-shadow: 0 1px 4px rgba(0, 0, 0, 0.7);
		text-align: start;
	}
</style>
