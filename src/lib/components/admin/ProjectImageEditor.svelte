<script lang="ts">
import { enhance } from '$app/forms';
import type { Project } from '$lib/schemas/content';
import { onDestroy, tick } from 'svelte';
import ProjectImageCard from './ProjectImageCard.svelte';
import ProjectImageUploadForm from './ProjectImageUploadForm.svelte';
import type { AdminFeedback, ConfirmEnhance } from './confirm.svelte';
import { createVerticalDragReorder } from './drag-reorder.svelte';
import { moveItem } from './image-order';
import { createQueuedToggle } from './queued-toggle.svelte';

interface Props {
	project: Project;
	confirmAction: ConfirmEnhance;
	onFeedback: (fb: AdminFeedback | null) => void;
}

const { project, confirmAction, onFeedback }: Props = $props();

let orderedIds = $state<string[]>([]);
let listEl = $state<HTMLDivElement>();
let reorderFormEl = $state<HTMLFormElement>();

const reorderQueue = createQueuedToggle({
	getForm: () => reorderFormEl,
	fallbackError: 'Could not save image order.',
	onFeedback: (fb) => onFeedback(fb)
});

$effect(() => {
	const serverIds = project.images.map((img) => img.id);
	if (!reorderQueue.isBusy) {
		orderedIds = serverIds;
	}
});

const displayImages = $derived.by(() => {
	const byId = new Map(project.images.map((img) => [img.id, img]));
	const ordered = orderedIds.flatMap((id) => {
		const img = byId.get(id);
		if (!img) return [];
		byId.delete(id);
		return [img];
	});
	return [...ordered, ...byId.values()];
});

const drag = createVerticalDragReorder({
	getListEl: () => listEl,
	getItemCount: () => displayImages.length,
	onDrop: (fromIndex, toIndex) => {
		void applyReorder(fromIndex, toIndex);
	},
	onCancel: () => {
		// Drag cancelled without changing image order
	}
});

onDestroy(() => drag.destroy());

async function applyReorder(fromIndex: number, toIndex: number, focusMoveDir?: 'up' | 'down') {
	const current = displayImages;
	const moved = current[fromIndex];
	if (!moved || fromIndex === toIndex || toIndex < 0 || toIndex >= current.length) return;

	const prevTops = new Map<string, number>();
	if (listEl) {
		for (const el of listEl.querySelectorAll<HTMLElement>('[data-image-id]')) {
			const id = el.dataset.imageId;
			if (id) prevTops.set(id, el.getBoundingClientRect().top);
		}
	}

	orderedIds = moveItem(
		current.map((img) => img.id),
		fromIndex,
		toIndex
	);
	onFeedback(null);

	await tick();

	if (focusMoveDir && listEl) {
		const card = listEl.querySelector<HTMLElement>(`[data-image-id="${moved.id}"]`);
		if (card) {
			card.scrollIntoView({ block: 'nearest', inline: 'nearest' });
			const fallbackDir = focusMoveDir === 'up' ? 'down' : 'up';
			const targetBtn =
				card.querySelector<HTMLButtonElement>(
					`button[data-move="${focusMoveDir}"]:not(:disabled)`
				) ??
				card.querySelector<HTMLButtonElement>(`button[data-move="${fallbackDir}"]:not(:disabled)`);
			targetBtn?.focus({ preventScroll: true });
		}
	}

	if (listEl && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
		for (const el of listEl.querySelectorAll<HTMLElement>('[data-image-id]')) {
			const id = el.dataset.imageId;
			const oldTop = id ? prevTops.get(id) : undefined;
			if (oldTop === undefined) continue;
			const dy = oldTop - el.getBoundingClientRect().top;
			if (Math.abs(dy) >= 1) {
				el.animate([{ translate: `0 ${dy}px` }, { translate: '0 0' }], {
					duration: 165,
					easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
				});
			}
		}
	}

	reorderQueue.submit();
}
</script>

<div class="img-section">
	<div class="img-head">
		<h3>Project Images ({displayImages.length}/6)</h3>
		{#if displayImages.length > 3}
			<p class="img-order-hint">
				First 3 images appear on the project card; additional images appear in the lightbox.
			</p>
		{/if}
	</div>

	<form
		bind:this={reorderFormEl}
		method="POST"
		action="?/reorderImages"
		class="visually-hidden"
		aria-hidden="true"
		use:enhance={reorderQueue.enhance}
	>
		<input type="hidden" name="projectId" value={project.id} />
		{#each displayImages as img (img.id)}
			<input type="hidden" name="imageId" value={img.id} />
		{/each}
	</form>

	{#if displayImages.length > 0}
		<div class="img-list" bind:this={listEl}>
			{#if drag.active && drag.active.indicatorY !== null}
				<div
					class="drop-indicator"
					aria-hidden="true"
					style={`transform: translateY(${drag.active.indicatorY}px);`}
				></div>
			{/if}

			{#each displayImages as img, index (img.id)}
				{@const isDragging = drag.active?.imageId === img.id}
				<ProjectImageCard
					projectId={project.id}
					projectTitle={project.title}
					image={img}
					{index}
					total={displayImages.length}
					{isDragging}
					dragOffsetY={isDragging && drag.active ? drag.active.offsetY : null}
					{confirmAction}
					{onFeedback}
					onMove={(from, to, dir) => void applyReorder(from, to, dir)}
					onDragStart={(e, idx, id) => drag.start(e, idx, id)}
					onDragLostCapture={drag.handleLostCapture}
				/>
			{/each}
		</div>
	{/if}

	{#if displayImages.length < 6}
		<ProjectImageUploadForm
			projectId={project.id}
			hasExisting={displayImages.length > 0}
			{onFeedback}
		/>
	{/if}
</div>

<style>
	:global(html.dragging-active),
	:global(html.dragging-active *) {
		cursor: grabbing !important;
	}

	.img-section {
		border-block-start: 1px solid var(--border);
		padding-block-start: 1rem;
		display: grid;
		gap: 0.85rem;
	}

	.img-head {
		display: grid;
		gap: 0.25rem;
	}

	.img-section h3 {
		font-family: var(--font-mono);
		font-size: 0.74rem;
		text-transform: uppercase;
		color: var(--ink-muted);
	}

	.img-order-hint {
		font-size: 0.8rem;
		color: var(--ink-muted);
	}

	.img-list {
		position: relative;
		display: grid;
		gap: 0.75rem;
	}

	.drop-indicator {
		position: absolute;
		inset-block-start: -1px;
		inset-inline: 0;
		block-size: 3px;
		border-radius: 999px;
		background: var(--accent-on-surface);
		pointer-events: none;
		z-index: 6;
	}

	@media (forced-colors: active) {
		.drop-indicator {
			background: Highlight;
		}
	}
</style>
