<script lang="ts">
import { enhance } from '$app/forms';
import type { ProjectImage } from '$lib/schemas/content';
import ArrowDownIcon from '~icons/hugeicons/arrow-down-02';
import ArrowUpIcon from '~icons/hugeicons/arrow-up-02';
import TrashIcon from '~icons/hugeicons/delete-02';
import DragIcon from '~icons/hugeicons/drag-drop-vertical';
import { createAdminFormEnhance, runAdminFormSubmit } from './admin-form.svelte';
import type { AdminFeedback, ConfirmEnhance } from './confirm.svelte';

interface Props {
	projectId: string;
	projectTitle: string;
	image: ProjectImage;
	index: number;
	total: number;
	isDragging: boolean;
	dragOffsetY: number | null;
	confirmAction: ConfirmEnhance;
	onFeedback: (fb: AdminFeedback | null) => void;
	onMove: (fromIndex: number, toIndex: number, focusMoveDir: 'up' | 'down') => void;
	onDragStart: (event: PointerEvent, index: number, imageId: string) => void;
	onDragLostCapture: (event: PointerEvent) => void;
}

const {
	projectId,
	projectTitle,
	image,
	index,
	total,
	isDragging,
	dragOffsetY,
	confirmAction,
	onFeedback,
	onMove,
	onDragStart,
	onDragLostCapture
}: Props = $props();

let saving = $state(false);
</script>

<div
	class="img-card sub-card"
	class:is-dragging={isDragging}
	data-image-id={image.id}
	style={isDragging && dragOffsetY !== null ? `translate: 0 ${dragOffsetY}px;` : undefined}
>
	<div class="img-card-head">
		<div class="img-card-pos">
			{#if total > 1}
				<span
					class="drag-handle"
					data-drag-handle
					aria-hidden="true"
					title="Drag to reorder"
					onpointerdown={(e) => onDragStart(e, index, image.id)}
					onlostpointercapture={onDragLostCapture}
				>
					<DragIcon width={15} height={15} />
				</span>
			{/if}
			<span class="img-pos">#{index + 1}</span>
			{#if index >= 3}
				<span class="img-slot-tag">Lightbox only</span>
			{/if}
		</div>

		{#if total > 1}
			<div class="move-actions">
				<button
					type="button"
					class="btn-ghost tiny move-btn"
					data-move="up"
					disabled={index === 0}
					aria-label={`Move image ${index + 1} (${image.alt.en}) up`}
					onclick={() => onMove(index, index - 1, 'up')}
				>
					<ArrowUpIcon width={13} height={13} aria-hidden="true" />
					<span>Up</span>
				</button>
				<button
					type="button"
					class="btn-ghost tiny move-btn"
					data-move="down"
					disabled={index === total - 1}
					aria-label={`Move image ${index + 1} (${image.alt.en}) down`}
					onclick={() => onMove(index, index + 1, 'down')}
				>
					<ArrowDownIcon width={13} height={13} aria-hidden="true" />
					<span>Down</span>
				</button>
			</div>
		{/if}
	</div>

	<div class="img-preview">
		<img src={image.url} alt={image.alt.en} draggable="false" />
		<form
			method="POST"
			action="?/removeImage"
			use:enhance={confirmAction(
				() => ({
					title: 'Remove project image?',
					message: `This removes the screenshot from "${projectTitle}" and deletes the uploaded file.`
				}),
				() =>
					runAdminFormSubmit({
						fallbackError: 'Could not remove image.',
						reset: true,
						onFeedback
					})
			)}
		>
			<input type="hidden" name="projectId" value={projectId} />
			<input type="hidden" name="imageId" value={image.id} />
			<button type="submit" class="btn-ghost tiny remove-btn">
				<TrashIcon width={13} height={13} aria-hidden="true" />
				<span>Remove</span>
				<span class="visually-hidden">image ({image.alt.en})</span>
			</button>
		</form>
	</div>

	<form
		method="POST"
		action="?/updateImage"
		class="img-fields"
		use:enhance={createAdminFormEnhance({
			fallbackError: 'Could not update image details.',
			setSaving: (active) => (saving = active),
			onFeedback
		})}
	>
		<input type="hidden" name="projectId" value={projectId} />
		<input type="hidden" name="imageId" value={image.id} />

		<div class="two-col">
			<div class="field">
				<label for={`edit-alt-en-${projectId}-${image.id}`}>Alt Text (EN)</label>
				<input
					id={`edit-alt-en-${projectId}-${image.id}`}
					name="altEn"
					type="text"
					value={image.alt.en}
					required
				/>
			</div>
			<div class="field">
				<label for={`edit-alt-fi-${projectId}-${image.id}`}>Alt Text (FI)</label>
				<input
					id={`edit-alt-fi-${projectId}-${image.id}`}
					name="altFi"
					type="text"
					value={image.alt.fi}
					required
				/>
			</div>
		</div>

		<div class="two-col">
			<div class="field">
				<label for={`edit-cap-en-${projectId}-${image.id}`}>Caption (EN)</label>
				<input
					id={`edit-cap-en-${projectId}-${image.id}`}
					name="captionEn"
					type="text"
					value={image.caption.en}
					required
				/>
			</div>
			<div class="field">
				<label for={`edit-cap-fi-${projectId}-${image.id}`}>Caption (FI)</label>
				<input
					id={`edit-cap-fi-${projectId}-${image.id}`}
					name="captionFi"
					type="text"
					value={image.caption.fi}
					required
				/>
			</div>
		</div>

		<div class="btn-row">
			<button type="submit" class="btn-solid tiny" disabled={saving} aria-busy={saving}>
				<span>Save Image</span>
				<span class="visually-hidden">({image.alt.en})</span>
			</button>
		</div>
	</form>
</div>

<style>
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
