<script lang="ts">
import ImageLightbox from '$lib/components/ImageLightbox.svelte';
import ProjectShowcaseCard from '$lib/components/ProjectShowcaseCard.svelte';
import type { LightboxImage } from '$lib/components/lightbox';
import { UI_COPY, pickLocale } from '$lib/i18n/ui';
import MaximizeIcon from '~icons/hugeicons/maximize-01';
import type { PageData } from './$types';

type LightboxSelection =
	| { kind: 'project'; projectId: string; index: number }
	| { kind: 'gallery'; index: number };

const { data }: { data: PageData } = $props();
const copy = $derived(UI_COPY[data.locale]);
const projects = $derived(data.content.projects);
const gallery = $derived(data.gallery);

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

<section class="stage-stack" aria-labelledby="projects-heading">
	<h1 id="projects-heading" class="visually-hidden">{copy.tabs.projects.title}</h1>

	{#if projects.length === 0}
		<p class="empty-msg">{copy.projects.empty}</p>
	{:else}
		{#each projects as project, projectIdx (project.id)}
			<ProjectShowcaseCard
				{project}
				locale={data.locale}
				isFirst={projectIdx === 0}
				techIcons={data.techIcons}
				onOpenImage={(index) => {
					selection = { kind: 'project', projectId: project.id, index };
				}}
			/>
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
						<img src={item.url} alt={title} loading="lazy" decoding="async" class="gallery-img" />
						<span class="media-bar gallery-bar" aria-hidden="true">
							<span class="gallery-cap">{title}</span>
							<span class="media-expand">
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

	.gallery-tile:focus-visible {
		outline-offset: -3px;
	}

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
		padding: 1.5rem 0.6rem 0.5rem;
		background: linear-gradient(
			to top,
			rgba(10, 12, 16, 0.86) 0%,
			rgba(10, 12, 16, 0.6) 58%,
			rgba(10, 12, 16, 0) 100%
		);
		color: #ffffff;
		pointer-events: none;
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

	.gallery-tile:hover .media-expand,
	.gallery-tile:focus-visible .media-expand {
		opacity: 1;
		background: var(--accent);
		border-color: transparent;
		color: var(--accent-ink);
	}

	@media (prefers-reduced-motion: no-preference) {
		.gallery-img {
			transition: transform 0.28s ease;
		}

		.gallery-tile:hover .gallery-img,
		.gallery-tile:focus-visible .gallery-img {
			transform: scale(1.03);
		}

		.gallery-tile:hover .media-expand,
		.gallery-tile:focus-visible .media-expand {
			transform: scale(1.06);
		}
	}
</style>
