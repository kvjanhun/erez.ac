<script lang="ts">
import { enhance } from '$app/forms';
import type { Project } from '$lib/schemas/content';
import { onDestroy, tick } from 'svelte';
import ArrowDownIcon from '~icons/hugeicons/arrow-down-02';
import ArrowUpIcon from '~icons/hugeicons/arrow-up-02';
import TrashIcon from '~icons/hugeicons/delete-02';
import DragIcon from '~icons/hugeicons/drag-drop-vertical';
import ProjectImageUploadForm from './ProjectImageUploadForm.svelte';
import {
	type AdminFeedback,
	type ConfirmEnhance,
	getUnexpectedActionError
} from './confirm.svelte';
import { createVerticalDragReorder } from './drag-reorder.svelte';
import { moveItem } from './image-order';
import { createQueuedToggle } from './queued-toggle.svelte';

interface Props {
	project: Project;
	confirmAction: ConfirmEnhance;
	onFeedback: (fb: AdminFeedback | null) => void;
}

const { project, confirmAction, onFeedback }: Props = $props();

let savingImageIds = $state<Set<string>>(new Set());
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

function setImageSaving(imageId: string, saving: boolean) {
	const next = new Set(savingImageIds);
	if (saving) next.add(imageId);
	else next.delete(imageId);
	savingImageIds = next;
}

function extractActionMessage(data: unknown): AdminFeedback | null {
	if (!data || typeof data !== 'object') return null;
	if ('error' in data && typeof data.error === 'string') return { error: data.error };
	if ('saved' in data && typeof data.saved === 'string') return { saved: data.saved };
	return null;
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
				<div
					class="img-card sub-card"
					class:is-dragging={isDragging}
					data-image-id={img.id}
					style={isDragging && drag.active ? `translate: 0 ${drag.active.offsetY}px;` : undefined}
				>
					<div class="img-card-head">
						<div class="img-card-pos">
							{#if displayImages.length > 1}
								<span
									class="drag-handle"
									data-drag-handle
									aria-hidden="true"
									title="Drag to reorder"
									onpointerdown={(e) => drag.start(e, index, img.id)}
									onlostpointercapture={drag.handleLostCapture}
								>
									<DragIcon width={15} height={15} />
								</span>
							{/if}
							<span class="img-pos">#{index + 1}</span>
							{#if index >= 3}
								<span class="img-slot-tag">Lightbox only</span>
							{/if}
						</div>

						{#if displayImages.length > 1}
							<div class="move-actions">
								<button
									type="button"
									class="btn-ghost tiny move-btn"
									data-move="up"
									disabled={index === 0}
									aria-label={`Move image ${index + 1} (${img.alt.en}) up`}
									onclick={() => void applyReorder(index, index - 1, 'up')}
								>
									<ArrowUpIcon width={13} height={13} aria-hidden="true" />
									<span>Up</span>
								</button>
								<button
									type="button"
									class="btn-ghost tiny move-btn"
									data-move="down"
									disabled={index === displayImages.length - 1}
									aria-label={`Move image ${index + 1} (${img.alt.en}) down`}
									onclick={() => void applyReorder(index, index + 1, 'down')}
								>
									<ArrowDownIcon width={13} height={13} aria-hidden="true" />
									<span>Down</span>
								</button>
							</div>
						{/if}
					</div>

					<div class="img-preview">
						<img src={img.url} alt={img.alt.en} draggable="false" />
						<form
							method="POST"
							action="?/removeImage"
							use:enhance={confirmAction(
								() => ({
									title: 'Remove project image?',
									message: `This removes the screenshot from "${project.title}" and deletes the uploaded file.`
								}),
								() => {
									onFeedback(null);
									return async ({ result, update }) => {
										const unexpectedErr = getUnexpectedActionError(
											result,
											'Could not remove image.'
										);
										if (unexpectedErr) {
											onFeedback({ error: unexpectedErr });
											return;
										}
										await update();
										if (result.type === 'success' || result.type === 'failure') {
											const fb = extractActionMessage(result.data);
											if (fb) onFeedback(fb);
										}
									};
								}
							)}
						>
							<input type="hidden" name="projectId" value={project.id} />
							<input type="hidden" name="imageId" value={img.id} />
							<button type="submit" class="btn-ghost tiny remove-btn">
								<TrashIcon width={13} height={13} aria-hidden="true" />
								<span>Remove</span>
								<span class="visually-hidden">image ({img.alt.en})</span>
							</button>
						</form>
					</div>

					<form
						method="POST"
						action="?/updateImage"
						class="img-fields"
						use:enhance={() => {
							onFeedback(null);
							setImageSaving(img.id, true);
							return async ({ result, update }) => {
								setImageSaving(img.id, false);
								const unexpectedErr = getUnexpectedActionError(
									result,
									'Could not update image details.'
								);
								if (unexpectedErr) {
									onFeedback({ error: unexpectedErr });
									return;
								}
								await update({ reset: false });
								if (result.type === 'success' || result.type === 'failure') {
									const fb = extractActionMessage(result.data);
									if (fb) onFeedback(fb);
								}
							};
						}}
					>
						<input type="hidden" name="projectId" value={project.id} />
						<input type="hidden" name="imageId" value={img.id} />

						<div class="two-col">
							<div class="field">
								<label for={`edit-alt-en-${project.id}-${img.id}`}>Alt Text (EN)</label>
								<input
									id={`edit-alt-en-${project.id}-${img.id}`}
									name="altEn"
									type="text"
									value={img.alt.en}
									required
								/>
							</div>
							<div class="field">
								<label for={`edit-alt-fi-${project.id}-${img.id}`}>Alt Text (FI)</label>
								<input
									id={`edit-alt-fi-${project.id}-${img.id}`}
									name="altFi"
									type="text"
									value={img.alt.fi}
									required
								/>
							</div>
						</div>

						<div class="two-col">
							<div class="field">
								<label for={`edit-cap-en-${project.id}-${img.id}`}>Caption (EN)</label>
								<input
									id={`edit-cap-en-${project.id}-${img.id}`}
									name="captionEn"
									type="text"
									value={img.caption.en}
									required
								/>
							</div>
							<div class="field">
								<label for={`edit-cap-fi-${project.id}-${img.id}`}>Caption (FI)</label>
								<input
									id={`edit-cap-fi-${project.id}-${img.id}`}
									name="captionFi"
									type="text"
									value={img.caption.fi}
									required
								/>
							</div>
						</div>

						<div class="btn-row">
							<button
								type="submit"
								class="btn-solid tiny"
								disabled={savingImageIds.has(img.id)}
								aria-busy={savingImageIds.has(img.id)}
							>
								<span>Save Image</span>
								<span class="visually-hidden">({img.alt.en})</span>
							</button>
						</div>
					</form>
				</div>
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

	.img-card {
		position: relative;
		display: grid;
		grid-template-columns: 1fr;
		gap: 0.85rem;
		align-items: start;
	}

	.img-card.is-dragging {
		z-index: 4;
		border-color: var(--accent-on-surface);
		box-shadow: 0 12px 28px rgba(0, 0, 0, 0.22);
		pointer-events: none;
	}

	@media (min-width: 44rem) {
		.img-card {
			grid-template-columns: 10.5rem minmax(0, 1fr);
		}
	}

	.img-card-head {
		grid-column: 1 / -1;
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 0.5rem;
		padding-block-end: 0.5rem;
		border-block-end: 1px solid var(--border);
	}

	.img-card-pos,
	.move-actions {
		display: flex;
		align-items: center;
		gap: 0.45rem;
	}

	.drag-handle {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		inline-size: 1.8rem;
		block-size: 1.8rem;
		border-radius: var(--radius-control);
		border: 1px solid var(--border);
		background: var(--surface);
		color: var(--ink-muted);
		cursor: grab;
		touch-action: none;
		-webkit-user-select: none;
		user-select: none;
	}

	.drag-handle:hover {
		color: var(--ink);
		border-color: var(--border-strong);
	}

	.img-pos {
		font-family: var(--font-mono);
		font-size: 0.74rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		color: var(--ink);
	}

	.img-slot-tag {
		font-family: var(--font-mono);
		font-size: 0.66rem;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		padding: 0.14rem 0.45rem;
		border-radius: 999px;
		border: 1px solid var(--border-strong);
		background: var(--surface);
		color: var(--ink-muted);
	}

	.move-btn {
		padding-inline: 0.55rem;
	}

	.img-preview {
		display: grid;
		gap: 0.45rem;
	}

	.img-preview img {
		inline-size: 100%;
		aspect-ratio: 16 / 10;
		object-fit: cover;
		border-radius: var(--radius-control);
		border: 1px solid var(--border);
	}

	.remove-btn {
		inline-size: 100%;
	}

	.img-fields {
		display: grid;
		gap: 0.75rem;
		min-inline-size: 0;
	}
</style>
