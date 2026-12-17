<script lang="ts">
import { tick } from 'svelte';
import ArrowLeftIcon from '~icons/hugeicons/arrow-left-01';
import ArrowRightIcon from '~icons/hugeicons/arrow-right-01';
import CloseIcon from '~icons/hugeicons/cancel-01';
import ZoomInIcon from '~icons/hugeicons/zoom-in-area';
import ZoomOutIcon from '~icons/hugeicons/zoom-out-area';
import {
	DEFAULT_LIGHTBOX_LABELS,
	type LightboxImage,
	type LightboxLabels,
	canZoomToOriginal,
	clamp01,
	computeZoomScrollOffset,
	detectSwipeDirection,
	stepLightboxIndex
} from './lightbox';

interface Props {
	items: readonly LightboxImage[];
	index: number | null;
	labels?: Partial<LightboxLabels>;
	onIndexChange?: (nextIndex: number) => void;
	onClose: () => void;
}

const { items, index, labels, onIndexChange, onClose }: Props = $props();

const resolvedLabels = $derived({ ...DEFAULT_LIGHTBOX_LABELS, ...labels });
const isOpen = $derived(index !== null && index >= 0 && index < items.length);
const currentIndex = $derived(isOpen && index !== null ? index : 0);
const current = $derived(isOpen ? items[currentIndex] : null);
const hasMultiple = $derived(items.length > 1);

let dialogEl: HTMLDialogElement | undefined = $state();
let viewportEl: HTMLDivElement | undefined = $state();
let imgEl: HTMLImageElement | undefined = $state();
let zoomed = $state(false);
let canZoom = $state(false);
let dragging = $state(false);

const closedByAttr = { closedby: 'any' } as Record<string, string>;

let dragState = {
	active: false,
	moved: false,
	startX: 0,
	startY: 0,
	scrollLeft: 0,
	scrollTop: 0
};
let suppressNextClick = false;
let touchStart: { x: number; y: number; time: number } | null = null;

function measureZoom() {
	if (!viewportEl || !imgEl || !imgEl.naturalWidth || !imgEl.naturalHeight) {
		canZoom = false;
		return;
	}
	const pad = Number.parseFloat(getComputedStyle(viewportEl).getPropertyValue('--lb-pad')) || 16;
	const availW = Math.max(0, viewportEl.clientWidth - pad * 2);
	const availH = Math.max(0, viewportEl.clientHeight - pad * 2);
	const nextCanZoom = canZoomToOriginal(imgEl.naturalWidth, imgEl.naturalHeight, availW, availH);
	canZoom = nextCanZoom;
	if (!nextCanZoom && zoomed) {
		zoomed = false;
	}
}

$effect(() => {
	if (!dialogEl) return;
	if (isOpen && !dialogEl.open) {
		dialogEl.showModal();
	} else if (!isOpen && dialogEl.open) {
		dialogEl.close();
	}
});

// Reset zoom & scroll when switching slides or closing
$effect(() => {
	const activeIdx = index;
	const activeUrl = current?.url;
	zoomed = false;
	dragging = false;
	dragState.active = false;
	suppressNextClick = false;
	if (viewportEl) {
		viewportEl.scrollTo({ left: 0, top: 0, behavior: 'instant' });
	}
	if (activeIdx !== null && activeUrl) {
		queueMicrotask(measureZoom);
	} else {
		canZoom = false;
	}
});

// Re-evaluate zoom availability when viewport resizes (e.g. window resize / orientation change)
$effect(() => {
	if (!viewportEl || !isOpen) return;
	const observer = new ResizeObserver(measureZoom);
	observer.observe(viewportEl);
	return () => observer.disconnect();
});

// Desktop mouse drag-to-pan (while zoomed) and mobile touch swipe (while fit-to-frame)
$effect(() => {
	if (!viewportEl || !isOpen) return;
	const viewport = viewportEl;

	const onPointerDown = (e: PointerEvent) => {
		if (!zoomed || e.pointerType !== 'mouse' || e.button !== 0) return;
		dragState = {
			active: true,
			moved: false,
			startX: e.clientX,
			startY: e.clientY,
			scrollLeft: viewport.scrollLeft,
			scrollTop: viewport.scrollTop
		};
	};

	const onPointerMove = (e: PointerEvent) => {
		if (!dragState.active) return;
		const dx = e.clientX - dragState.startX;
		const dy = e.clientY - dragState.startY;
		if (!dragState.moved && Math.hypot(dx, dy) >= 6) {
			dragState.moved = true;
			dragging = true;
		}
		if (dragState.moved) {
			viewport.scrollLeft = dragState.scrollLeft - dx;
			viewport.scrollTop = dragState.scrollTop - dy;
		}
	};

	const onPointerEnd = () => {
		if (!dragState.active) return;
		if (dragState.moved) {
			suppressNextClick = true;
			queueMicrotask(() => {
				suppressNextClick = false;
			});
		}
		dragState.active = false;
		dragging = false;
	};

	const onTouchStart = (e: TouchEvent) => {
		const touch = e.touches[0];
		if (zoomed || !hasMultiple || e.touches.length !== 1 || !touch) {
			touchStart = null;
			return;
		}
		touchStart = { x: touch.clientX, y: touch.clientY, time: Date.now() };
	};

	const onTouchEnd = (e: TouchEvent) => {
		const touch = e.changedTouches[0];
		if (!touchStart || zoomed || !hasMultiple || e.changedTouches.length !== 1 || !touch) {
			touchStart = null;
			return;
		}
		const dx = touch.clientX - touchStart.x;
		const dy = touch.clientY - touchStart.y;
		const elapsed = Date.now() - touchStart.time;
		touchStart = null;
		const dir = detectSwipeDirection(dx, dy, elapsed);
		if (dir === 1) goNext();
		else if (dir === -1) goPrev();
	};

	viewport.addEventListener('pointerdown', onPointerDown);
	viewport.addEventListener('pointermove', onPointerMove);
	viewport.addEventListener('pointerup', onPointerEnd);
	viewport.addEventListener('pointercancel', onPointerEnd);
	viewport.addEventListener('touchstart', onTouchStart, { passive: true });
	viewport.addEventListener('touchend', onTouchEnd, { passive: true });

	return () => {
		viewport.removeEventListener('pointerdown', onPointerDown);
		viewport.removeEventListener('pointermove', onPointerMove);
		viewport.removeEventListener('pointerup', onPointerEnd);
		viewport.removeEventListener('pointercancel', onPointerEnd);
		viewport.removeEventListener('touchstart', onTouchStart);
		viewport.removeEventListener('touchend', onTouchEnd);
	};
});

// Fallback for browsers without native <dialog closedby="any"> support (e.g. Safari)
$effect(() => {
	if (!dialogEl || 'closedBy' in HTMLDialogElement.prototype) return;
	const dialog = dialogEl;
	const isOutside = (e: PointerEvent) => {
		const r = dialog.getBoundingClientRect();
		return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
	};
	let pressedOutside = false;
	const onPointerDown = (e: PointerEvent) => {
		pressedOutside = isOutside(e);
	};
	const onPointerUp = (e: PointerEvent) => {
		if (pressedOutside && isOutside(e)) {
			dialog.close();
		}
		pressedOutside = false;
	};
	dialog.addEventListener('pointerdown', onPointerDown);
	dialog.addEventListener('pointerup', onPointerUp);
	return () => {
		dialog.removeEventListener('pointerdown', onPointerDown);
		dialog.removeEventListener('pointerup', onPointerUp);
	};
});

function goTo(targetIndex: number) {
	if (!hasMultiple || !onIndexChange) return;
	onIndexChange(stepLightboxIndex(targetIndex, 0, items.length));
}

function goPrev() {
	if (!hasMultiple || !onIndexChange) return;
	onIndexChange(stepLightboxIndex(currentIndex, -1, items.length));
}

function goNext() {
	if (!hasMultiple || !onIndexChange) return;
	onIndexChange(stepLightboxIndex(currentIndex, 1, items.length));
}

async function toggleZoom(relX = 0.5, relY = 0.5) {
	if (!canZoom) return;
	const nextZoomed = !zoomed;
	zoomed = nextZoomed;
	await tick();
	if (!viewportEl || !imgEl) return;
	if (nextZoomed) {
		const offset = computeZoomScrollOffset({
			relX,
			relY,
			imageWidth: imgEl.offsetWidth,
			imageHeight: imgEl.offsetHeight,
			scrollWidth: viewportEl.scrollWidth,
			scrollHeight: viewportEl.scrollHeight,
			viewportWidth: viewportEl.clientWidth,
			viewportHeight: viewportEl.clientHeight
		});
		viewportEl.scrollTo({ left: offset.left, top: offset.top, behavior: 'instant' });
	} else {
		viewportEl.scrollTo({ left: 0, top: 0, behavior: 'instant' });
	}
}

function handleImageClick(e: MouseEvent) {
	if (suppressNextClick) {
		suppressNextClick = false;
		return;
	}
	if (!canZoom) return;
	if (!zoomed && imgEl && e.detail > 0) {
		const rect = imgEl.getBoundingClientRect();
		const relX = rect.width > 0 ? clamp01((e.clientX - rect.left) / rect.width) : 0.5;
		const relY = rect.height > 0 ? clamp01((e.clientY - rect.top) / rect.height) : 0.5;
		void toggleZoom(relX, relY);
		return;
	}
	void toggleZoom();
}

function handleKeydown(e: KeyboardEvent) {
	if (!isOpen || !hasMultiple || zoomed) return;
	if (e.key === 'ArrowLeft') {
		e.preventDefault();
		goPrev();
	} else if (e.key === 'ArrowRight') {
		e.preventDefault();
		goNext();
	} else if (e.key === 'Home') {
		e.preventDefault();
		goTo(0);
	} else if (e.key === 'End') {
		e.preventDefault();
		goTo(items.length - 1);
	}
}
</script>

<dialog
	bind:this={dialogEl}
	{...closedByAttr}
	class="lightbox"
	aria-labelledby="lightbox-title"
	onclose={onClose}
	onkeydown={handleKeydown}
>
	{#if current}
		<header class="lb-head">
			<div class="lb-head-info">
				<h1 id="lightbox-title" class="lb-title">{current.title}</h1>
				{#if hasMultiple}
					<span class="lb-counter" aria-live="polite" aria-atomic="true">
						{currentIndex + 1} / {items.length}
					</span>
				{/if}
			</div>

			<div class="lb-head-actions">
				{#if canZoom}
					<button
						type="button"
						class="btn-ghost icon-btn"
						aria-pressed={zoomed}
						aria-label={zoomed ? resolvedLabels.zoomOut : resolvedLabels.zoomIn}
						title={zoomed ? resolvedLabels.zoomOut : resolvedLabels.zoomIn}
						onclick={() => toggleZoom()}
					>
						{#if zoomed}
							<ZoomOutIcon width={16} height={16} aria-hidden="true" />
						{:else}
							<ZoomInIcon width={16} height={16} aria-hidden="true" />
						{/if}
					</button>
				{/if}

				<!-- svelte-ignore a11y_autofocus -->
				<button
					type="button"
					class="btn-ghost close-btn"
					autofocus
					onclick={() => dialogEl?.close()}
				>
					<CloseIcon width={15} height={15} aria-hidden="true" />
					<span>{resolvedLabels.close}</span>
				</button>
			</div>
		</header>

		<div class="lb-body" class:has-multi={hasMultiple}>
			{#if hasMultiple}
				<button
					type="button"
					class="lb-nav lb-prev"
					aria-label={resolvedLabels.previous}
					onclick={goPrev}
				>
					<ArrowLeftIcon width={20} height={20} aria-hidden="true" />
				</button>
			{/if}

			<div bind:this={viewportEl} class="lb-viewport" class:zoomed class:dragging>
				<div class="lb-frame">
					{#if current.url}
						<button
							type="button"
							class="lb-img-btn"
							class:can-zoom={canZoom}
							class:is-zoomed={zoomed}
							class:is-dragging={dragging}
							disabled={!canZoom}
							aria-pressed={canZoom ? zoomed : undefined}
							aria-label={canZoom
								? `${current.alt} — ${zoomed ? resolvedLabels.zoomOut : resolvedLabels.zoomIn}`
								: current.alt}
							onclick={handleImageClick}
						>
							<img
								bind:this={imgEl}
								src={current.url}
								alt={current.alt}
								class="lb-img"
								draggable="false"
								onload={measureZoom}
							/>
						</button>
					{:else}
						<div class="lb-placeholder">
							<p>{current.title}</p>
						</div>
					{/if}
				</div>
			</div>

			{#if hasMultiple}
				<button
					type="button"
					class="lb-nav lb-next"
					aria-label={resolvedLabels.next}
					onclick={goNext}
				>
					<ArrowRightIcon width={20} height={20} aria-hidden="true" />
				</button>

				{#if items.length <= 8}
					<div class="lb-dots">
						{#each items as item, idx (`${item.url ?? item.title}-${idx}`)}
							<button
								type="button"
								class="lb-dot"
								class:active={idx === currentIndex}
								aria-label={`${idx + 1} / ${items.length}`}
								aria-current={idx === currentIndex ? 'true' : undefined}
								onclick={() => goTo(idx)}
							>
								<span class="lb-dot-pill" aria-hidden="true"></span>
							</button>
						{/each}
					</div>
				{/if}
			{/if}
		</div>

		{#if current.caption}
			<footer class="lb-foot">
				<p class="lb-cap">{current.caption}</p>
			</footer>
		{/if}
	{/if}
</dialog>

<style>
	dialog.lightbox {
		--lb-pad: 12px;
		margin: auto;
		inline-size: calc(100dvw - 1rem);
		max-inline-size: calc(100dvw - 1rem);
		block-size: calc(100dvh - 1rem);
		max-block-size: calc(100dvh - 1rem);
		background: var(--surface);
		color: var(--ink);
		border: 1px solid var(--border);
		border-radius: var(--radius-card);
		padding: 0;
		overflow: hidden;
		box-shadow: 0 30px 90px rgba(0, 0, 0, 0.45);
		opacity: 0;
		transition: opacity 0.16s ease-out;
	}

	dialog.lightbox[open] {
		display: flex;
		flex-direction: column;
		opacity: 1;

		@starting-style {
			opacity: 0;
		}
	}

	@media (min-width: 48rem) {
		dialog.lightbox {
			--lb-pad: 20px;
			inline-size: calc(100dvw - clamp(2rem, 8.5dvw, 8rem));
			max-inline-size: calc(100dvw - clamp(2rem, 8.5dvw, 8rem));
			block-size: calc(100dvh - clamp(2rem, 13.5dvh, 7rem));
			max-block-size: calc(100dvh - clamp(2rem, 13.5dvh, 7rem));
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		dialog.lightbox {
			transform: scale(0.98);
			transition:
				opacity 0.16s ease-out,
				transform 0.16s ease-out;
		}
		dialog.lightbox[open] {
			transform: scale(1);

			@starting-style {
				transform: scale(0.98);
			}
		}
	}

	@media (prefers-reduced-motion: reduce) {
		dialog.lightbox {
			transition-duration: 0.08s;
		}
	}

	dialog.lightbox:modal {
		overscroll-behavior: contain;
	}

	dialog.lightbox::backdrop {
		background: rgba(8, 10, 12, 0.76);
		backdrop-filter: blur(6px);
		overflow: hidden;
		overscroll-behavior: contain;
	}

	.lb-head {
		flex: 0 0 auto;
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.75rem;
		padding: 0.7rem clamp(0.75rem, 2.5vw, 1.25rem);
		border-block-end: 1px solid var(--border);
		font-family: var(--font-mono);
		font-size: 0.76rem;
	}

	.lb-head-info {
		display: flex;
		align-items: baseline;
		gap: 0.65rem;
		min-inline-size: 0;
	}

	.lb-title {
		font-family: var(--font-mono);
		font-size: 0.78rem;
		font-weight: 500;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.lb-counter {
		flex-shrink: 0;
		color: var(--ink-muted);
		font-variant-numeric: tabular-nums;
	}

	.lb-head-actions {
		flex-shrink: 0;
		display: flex;
		align-items: center;
		gap: 0.45rem;
	}

	.icon-btn {
		min-block-size: 2.15rem;
		min-inline-size: 2.15rem;
		padding-inline: 0.45rem;
	}

	.icon-btn[aria-pressed='true'] {
		border-color: var(--accent-on-surface);
		color: var(--accent-on-surface);
		background: color-mix(in oklab, var(--accent-on-surface) 10%, transparent);
	}

	.close-btn {
		min-block-size: 2.15rem;
		padding-inline: 0.7rem;
	}

	.lb-body {
		flex: 1 1 0;
		min-block-size: 0;
		background: var(--surface-recessed);
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: minmax(0, 1fr);
	}

	.lb-body.has-multi {
		grid-template-columns: auto minmax(0, 1fr) auto;
		grid-template-rows: minmax(0, 1fr) auto;
	}

	.lb-viewport {
		grid-column: 1 / -1;
		grid-row: 1;
		min-inline-size: 0;
		min-block-size: 0;
		inline-size: 100%;
		block-size: 100%;
		overflow: auto;
		overscroll-behavior: contain;
		container-type: size;
		display: flex;
	}

	.lb-viewport.dragging {
		user-select: none;
		cursor: grabbing;
	}

	.lb-frame {
		margin: auto;
		padding: var(--lb-pad);
		flex: 0 0 auto;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.lb-img-btn {
		display: block;
		border: none;
		padding: 0;
		background: transparent;
		border-radius: var(--radius-control);
		line-height: 0;
		cursor: default;
	}

	.lb-img-btn:disabled {
		opacity: 1;
	}

	.lb-img-btn.can-zoom {
		cursor: zoom-in;
	}

	.lb-img-btn.is-zoomed {
		cursor: zoom-out;
	}

	.lb-img-btn.is-dragging {
		cursor: grabbing;
	}

	.lb-img {
		display: block;
		max-inline-size: calc(100cqi - var(--lb-pad) * 2);
		max-block-size: calc(100cqb - var(--lb-pad) * 2);
		inline-size: auto;
		block-size: auto;
		object-fit: contain;
		border-radius: var(--radius-control);
	}

	.lb-viewport.zoomed .lb-img {
		max-inline-size: none;
		max-block-size: none;
		inline-size: auto;
		block-size: auto;
	}

	.lb-placeholder {
		font-family: var(--font-head);
		font-size: 1.35rem;
		padding: 3rem 1.5rem;
	}

	.lb-nav {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		inline-size: 2.5rem;
		block-size: 2.5rem;
		padding: 0;
		border-radius: 999px;
		border: 1px solid var(--border-strong);
		background: var(--surface);
		color: var(--ink);
		cursor: pointer;
		transition:
			background-color 0.14s ease,
			border-color 0.14s ease,
			color 0.14s ease,
			transform 0.12s ease;
	}

	.lb-nav:hover {
		background: var(--surface-hover);
		border-color: var(--accent-on-surface);
		color: var(--accent-on-surface);
	}

	.lb-nav:active {
		transform: scale(0.95);
	}

	.lb-prev {
		grid-column: 1;
		grid-row: 2;
		margin: 0.45rem 0 0.45rem 0.75rem;
	}

	.lb-next {
		grid-column: 3;
		grid-row: 2;
		margin: 0.45rem 0.75rem 0.45rem 0;
	}

	.lb-dots {
		grid-column: 2;
		grid-row: 2;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.15rem;
		padding-block: 0.35rem;
	}

	.lb-dot {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-inline-size: 1.75rem;
		min-block-size: 2rem;
		padding: 0;
		border: none;
		background: transparent;
		cursor: pointer;
	}

	.lb-dot-pill {
		display: block;
		inline-size: 0.45rem;
		block-size: 0.45rem;
		border-radius: 999px;
		background: var(--border-strong);
		transition:
			inline-size 0.16s ease,
			background-color 0.16s ease;
	}

	.lb-dot:hover .lb-dot-pill {
		background: var(--ink-muted);
	}

	.lb-dot.active .lb-dot-pill {
		inline-size: 1.35rem;
		background: var(--accent-on-surface);
	}

	@media (min-width: 48rem) {
		.lb-body.has-multi {
			grid-template-columns: 3.75rem minmax(0, 1fr) 3.75rem;
			grid-template-rows: minmax(0, 1fr) auto;
		}

		.lb-body.has-multi .lb-viewport {
			grid-column: 2;
			grid-row: 1;
		}

		.lb-prev {
			grid-column: 1;
			grid-row: 1;
			place-self: center;
			margin: 0;
		}

		.lb-next {
			grid-column: 3;
			grid-row: 1;
			place-self: center;
			margin: 0;
		}

		.lb-dots {
			grid-column: 1 / -1;
			grid-row: 2;
			padding-block: 0.15rem 0.55rem;
		}
	}

	.lb-foot {
		flex: 0 0 auto;
		border-block-start: 1px solid var(--border);
		max-block-size: min(8.5rem, 24dvh);
		overflow-y: auto;
	}

	.lb-cap {
		padding: 0.85rem clamp(0.75rem, 2.5vw, 1.25rem);
		font-size: 0.92rem;
		color: var(--ink-muted);
	}
</style>
