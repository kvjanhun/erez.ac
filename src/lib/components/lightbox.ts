export interface LightboxImage {
	title: string;
	caption: string;
	url?: string;
	alt: string;
}

export interface LightboxLabels {
	close: string;
	previous: string;
	next: string;
	zoomIn: string;
	zoomOut: string;
}

export const DEFAULT_LIGHTBOX_LABELS: LightboxLabels = {
	close: 'Close',
	previous: 'Previous image',
	next: 'Next image',
	zoomIn: 'Zoom to original size',
	zoomOut: 'Fit to frame'
};

export function clamp01(value: number): number {
	if (!Number.isFinite(value)) return 0.5;
	return Math.min(1, Math.max(0, value));
}

export function stepLightboxIndex(current: number, delta: number, total: number): number {
	if (total <= 0) return 0;
	return (((current + delta) % total) + total) % total;
}

export function canZoomToOriginal(
	naturalWidth: number,
	naturalHeight: number,
	availableWidth: number,
	availableHeight: number,
	tolerance = 2
): boolean {
	if (naturalWidth <= 0 || naturalHeight <= 0 || availableWidth <= 0 || availableHeight <= 0) {
		return false;
	}
	return naturalWidth > availableWidth + tolerance || naturalHeight > availableHeight + tolerance;
}

export function computeZoomScrollOffset(params: {
	relX: number;
	relY: number;
	imageWidth: number;
	imageHeight: number;
	scrollWidth: number;
	scrollHeight: number;
	viewportWidth: number;
	viewportHeight: number;
}): { left: number; top: number } {
	const { imageWidth, imageHeight, scrollWidth, scrollHeight, viewportWidth, viewportHeight } =
		params;
	const rx = clamp01(params.relX);
	const ry = clamp01(params.relY);
	const padX = Math.max(0, (scrollWidth - imageWidth) / 2);
	const padY = Math.max(0, (scrollHeight - imageHeight) / 2);
	const maxLeft = Math.max(0, scrollWidth - viewportWidth);
	const maxTop = Math.max(0, scrollHeight - viewportHeight);
	const left = Math.min(
		maxLeft,
		Math.max(0, Math.round(padX + rx * imageWidth - viewportWidth / 2))
	);
	const top = Math.min(
		maxTop,
		Math.max(0, Math.round(padY + ry * imageHeight - viewportHeight / 2))
	);
	return { left, top };
}

export function detectSwipeDirection(dx: number, dy: number, elapsedMs: number): -1 | 1 | 0 {
	if (elapsedMs > 650) return 0;
	if (Math.abs(dx) < 48) return 0;
	if (Math.abs(dx) <= Math.abs(dy) * 1.4) return 0;
	return dx < 0 ? 1 : -1;
}
