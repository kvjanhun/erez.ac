<script lang="ts">
import ImageLightbox, { type LightboxImage } from '$lib/components/ImageLightbox.svelte';
import TechStack from '$lib/components/TechStack.svelte';
import { UI_COPY, pickLocale } from '$lib/i18n/ui';
import ArrowUpRightIcon from '~icons/hugeicons/arrow-up-right-01';
import MaximizeIcon from '~icons/hugeicons/maximize-01';
import type { PageData } from './$types';

const { data }: { data: PageData } = $props();
const copy = $derived(UI_COPY[data.locale]);
const projects = $derived(data.content.projects);
const gallery = $derived(data.content.gallery);

let activeImage = $state<LightboxImage | null>(null);
</script>

<section class="stage-stack">
	{#if projects.length === 0}
		<p class="empty-msg">{copy.projects.empty}</p>
	{:else}
		{#each projects as project (project.id)}
			<article class="stage-card stage-card-flush showcase-card">
				{#if project.images.length > 0}
					<div class="media-grid" class:multi={project.images.length > 1}>
						{#each project.images as img (img.id)}
							<button
								type="button"
								class="media-trigger"
								onclick={() => {
									activeImage = {
										title: project.title,
										caption: pickLocale(img.caption, data.locale),
										url: img.url,
										alt: pickLocale(img.alt, data.locale)
									};
								}}
							>
								<img
									src={img.url}
									alt={pickLocale(img.alt, data.locale)}
									loading="lazy"
									class="project-photo"
								/>
								<span class="zoom-chip">
									<MaximizeIcon width={12} height={12} aria-hidden="true" />
									{copy.projects.expand}
								</span>
							</button>
						{/each}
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
				{#each gallery as item (item.id)}
					<button
						type="button"
						class="gallery-tile"
						onclick={() => {
							activeImage = {
								title: pickLocale(item.title, data.locale),
								caption: pickLocale(item.caption, data.locale),
								url: item.url,
								alt: pickLocale(item.title, data.locale)
							};
						}}
					>
						<img
							src={item.url}
							alt={pickLocale(item.title, data.locale)}
							loading="lazy"
							class="gallery-img"
						/>
						<span class="gallery-cap">{pickLocale(item.title, data.locale)}</span>
					</button>
				{/each}
			</div>
		</div>
	{/if}
</section>

<ImageLightbox image={activeImage} closeLabel={copy.close} onClose={() => (activeImage = null)} />

<style>
	.empty-msg {
		color: var(--ink-muted);
	}

	.showcase-card {
		overflow: visible;
	}

	.media-grid {
		display: grid;
		grid-template-columns: 1fr;
		gap: 2px;
		background: var(--border);
		border-start-start-radius: calc(var(--radius-card) - 1px);
		border-start-end-radius: calc(var(--radius-card) - 1px);
		overflow: hidden;
	}

	.media-grid.multi {
		grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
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

	.project-photo {
		inline-size: 100%;
		block-size: 100%;
		object-fit: cover;
	}

	.zoom-chip {
		position: absolute;
		inset-block-end: 0.75rem;
		inset-inline-end: 0.75rem;
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		padding: 0.3rem 0.6rem;
		border-radius: 6px;
		background: rgba(0, 0, 0, 0.66);
		color: #ffffff;
		font-family: var(--font-mono);
		font-size: 0.68rem;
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
		justify-content: space-between;
		align-items: baseline;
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
		grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr));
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

	.gallery-tile::after {
		content: '';
		position: absolute;
		inset-inline: 0;
		inset-block-end: 0;
		block-size: 46%;
		background: linear-gradient(to top, rgba(10, 12, 16, 0.78), rgba(10, 12, 16, 0));
		pointer-events: none;
	}

	.gallery-img {
		inline-size: 100%;
		block-size: 100%;
		object-fit: cover;
	}

	.gallery-cap {
		position: absolute;
		z-index: 1;
		inset-inline: 0.6rem;
		inset-block-end: 0.5rem;
		font-family: var(--font-mono);
		font-size: 0.65rem;
		color: #ffffff;
		text-shadow: 0 1px 4px rgba(0, 0, 0, 0.7);
		text-align: start;
	}
</style>
