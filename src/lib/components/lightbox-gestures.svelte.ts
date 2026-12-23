import { detectSwipeDirection } from './lightbox';

interface LightboxGestureOptions {
	getDialog: () => HTMLDialogElement | undefined;
	getViewport: () => HTMLDivElement | undefined;
	isOpen: () => boolean;
	isZoomed: () => boolean;
	hasMultiple: () => boolean;
	onPrev: () => void;
	onNext: () => void;
}

/**
 * Manages desktop zoomed drag-to-pan, mobile touch swipe cycling, and the Safari
 * fallback for `<dialog closedby="any">`.
 */
export function createLightboxGestures(opts: LightboxGestureOptions) {
	let dragging = $state(false);
	let suppressNextClick = false;
	let dragState = {
		active: false,
		moved: false,
		startX: 0,
		startY: 0,
		scrollLeft: 0,
		scrollTop: 0
	};
	let touchStart: { x: number; y: number; time: number } | null = null;

	function reset() {
		dragging = false;
		dragState.active = false;
		suppressNextClick = false;
	}

	function consumeSuppressedClick(): boolean {
		if (!suppressNextClick) return false;
		suppressNextClick = false;
		return true;
	}

	// Desktop mouse drag-to-pan (while zoomed) and mobile touch swipe (while fit-to-frame)
	$effect(() => {
		const viewport = opts.getViewport();
		if (!viewport || !opts.isOpen()) return;

		const onPointerDown = (e: PointerEvent) => {
			if (!opts.isZoomed() || e.pointerType !== 'mouse' || e.button !== 0) return;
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
			if (opts.isZoomed() || !opts.hasMultiple() || e.touches.length !== 1 || !touch) {
				touchStart = null;
				return;
			}
			touchStart = { x: touch.clientX, y: touch.clientY, time: Date.now() };
		};

		const onTouchEnd = (e: TouchEvent) => {
			const touch = e.changedTouches[0];
			if (
				!touchStart ||
				opts.isZoomed() ||
				!opts.hasMultiple() ||
				e.changedTouches.length !== 1 ||
				!touch
			) {
				touchStart = null;
				return;
			}
			const dx = touch.clientX - touchStart.x;
			const dy = touch.clientY - touchStart.y;
			const elapsed = Date.now() - touchStart.time;
			touchStart = null;
			const dir = detectSwipeDirection(dx, dy, elapsed);
			if (dir === 1) opts.onNext();
			else if (dir === -1) opts.onPrev();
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
		const dialog = opts.getDialog();
		if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;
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

	return {
		get dragging() {
			return dragging;
		},
		reset,
		consumeSuppressedClick
	};
}
