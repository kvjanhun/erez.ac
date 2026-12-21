import { insertionSlotToTargetIndex, resolveVerticalDropSlot } from './image-order';

export interface DragReorderState {
	fromIndex: number;
	imageId: string;
	pointerId: number;
	offsetY: number;
	dropSlot: number;
	indicatorY: number | null;
}

interface DropGeometry {
	midpoints: number[];
	tops: number[];
	bottoms: number[];
	listTop: number;
}

export function createVerticalDragReorder(options: {
	getListEl: () => HTMLElement | undefined;
	getItemCount: () => number;
	onDrop: (fromIndex: number, toIndex: number) => void;
	onCancel: () => void;
}) {
	let active = $state<DragReorderState | null>(null);
	let geometry: DropGeometry | null = null;
	let startClientY = 0;
	let handleEl: HTMLElement | null = null;

	function detachListeners() {
		if (typeof document === 'undefined') return;
		document.removeEventListener('pointermove', onPointerMove);
		document.removeEventListener('pointerup', onPointerUp);
		document.removeEventListener('pointercancel', onPointerCancel);
		document.removeEventListener('keydown', onKeydown);
		document.documentElement.classList.remove('dragging-active');
	}

	function cleanup() {
		if (!active && !handleEl && !geometry) return;
		detachListeners();
		if (handleEl && active && handleEl.hasPointerCapture?.(active.pointerId)) {
			try {
				handleEl.releasePointerCapture(active.pointerId);
			} catch {
				// Pointer capture may already be released
			}
		}
		handleEl = null;
		geometry = null;
		active = null;
	}

	function computeIndicatorY(geom: DropGeometry, fromIndex: number, slot: number): number | null {
		if (insertionSlotToTargetIndex(fromIndex, slot) === fromIndex) return null;
		const count = geom.tops.length;
		if (count === 0) return null;
		if (slot <= 0) {
			return (geom.tops[0] ?? 0) - geom.listTop - 4;
		}
		if (slot >= count) {
			return (geom.bottoms[count - 1] ?? 0) - geom.listTop + 4;
		}
		const prevBottom = geom.bottoms[slot - 1] ?? 0;
		const nextTop = geom.tops[slot] ?? 0;
		return (prevBottom + nextTop) / 2 - geom.listTop;
	}

	function measureGeometry(listEl: HTMLElement): DropGeometry {
		const listRect = listEl.getBoundingClientRect();
		const cards = Array.from(listEl.querySelectorAll<HTMLElement>('[data-image-id]'));
		const tops: number[] = [];
		const bottoms: number[] = [];
		const midpoints: number[] = [];
		for (const card of cards) {
			const r = card.getBoundingClientRect();
			tops.push(r.top);
			bottoms.push(r.bottom);
			midpoints.push(r.top + r.height / 2);
		}
		return { tops, bottoms, midpoints, listTop: listRect.top };
	}

	function onPointerMove(e: PointerEvent) {
		if (!active || e.pointerId !== active.pointerId || !geometry) return;
		const offsetY = e.clientY - startClientY;
		const slot = resolveVerticalDropSlot(geometry.midpoints, e.clientY);
		const indicatorY = computeIndicatorY(geometry, active.fromIndex, slot);
		active = { ...active, offsetY, dropSlot: slot, indicatorY };
	}

	function onPointerUp(e: PointerEvent) {
		if (!active || e.pointerId !== active.pointerId) return;
		const fromIndex = active.fromIndex;
		const toIndex = insertionSlotToTargetIndex(fromIndex, active.dropSlot);
		cleanup();
		if (toIndex !== fromIndex) {
			options.onDrop(fromIndex, toIndex);
		}
	}

	function onPointerCancel(e: PointerEvent) {
		if (!active || e.pointerId !== active.pointerId) return;
		cleanup();
		options.onCancel();
	}

	function onKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape' && active) {
			e.preventDefault();
			cleanup();
			options.onCancel();
		}
	}

	function start(e: PointerEvent, fromIndex: number, imageId: string) {
		if (e.button !== 0 || active || options.getItemCount() <= 1) return;
		const listEl = options.getListEl();
		const target = e.currentTarget;
		if (!listEl || !(target instanceof HTMLElement)) return;

		e.preventDefault();
		geometry = measureGeometry(listEl);
		startClientY = e.clientY;
		handleEl = target;
		try {
			target.setPointerCapture(e.pointerId);
		} catch {
			// Continue with document-level listeners if capture is unavailable
		}
		active = {
			fromIndex,
			imageId,
			pointerId: e.pointerId,
			offsetY: 0,
			dropSlot: fromIndex,
			indicatorY: null
		};
		document.documentElement.classList.add('dragging-active');
		document.addEventListener('pointermove', onPointerMove);
		document.addEventListener('pointerup', onPointerUp);
		document.addEventListener('pointercancel', onPointerCancel);
		document.addEventListener('keydown', onKeydown);
	}

	function handleLostCapture(e: PointerEvent) {
		if (!active || e.pointerId !== active.pointerId) return;
		cleanup();
	}

	return {
		get active() {
			return active;
		},
		start,
		handleLostCapture,
		destroy: cleanup
	};
}
