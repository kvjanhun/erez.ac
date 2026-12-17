import { describe, expect, it } from 'vitest';
import {
	canZoomToOriginal,
	clamp01,
	computeZoomScrollOffset,
	detectSwipeDirection,
	stepLightboxIndex
} from './lightbox';

describe('lightbox helpers', () => {
	it('wraps gallery indices forward and backward cleanly', () => {
		expect(stepLightboxIndex(0, 1, 3)).toBe(1);
		expect(stepLightboxIndex(2, 1, 3)).toBe(0);
		expect(stepLightboxIndex(0, -1, 3)).toBe(2);
		expect(stepLightboxIndex(1, -1, 3)).toBe(0);
		expect(stepLightboxIndex(0, 1, 1)).toBe(0);
		expect(stepLightboxIndex(0, 1, 0)).toBe(0);
	});

	it('determines whether an image can zoom beyond its available frame', () => {
		expect(canZoomToOriginal(1600, 1000, 900, 520)).toBe(true);
		expect(canZoomToOriginal(800, 1400, 900, 520)).toBe(true);
		expect(canZoomToOriginal(600, 400, 900, 520)).toBe(false);
		expect(canZoomToOriginal(901, 521, 900, 520)).toBe(false);
		expect(canZoomToOriginal(0, 0, 900, 520)).toBe(false);
	});

	it('computes scroll offsets centered around the clicked point and clamped to bounds', () => {
		expect(
			computeZoomScrollOffset({
				relX: 0.5,
				relY: 0.5,
				imageWidth: 1600,
				imageHeight: 1000,
				scrollWidth: 1632,
				scrollHeight: 1032,
				viewportWidth: 800,
				viewportHeight: 500
			})
		).toEqual({ left: 416, top: 266 });

		expect(
			computeZoomScrollOffset({
				relX: 0,
				relY: 0,
				imageWidth: 1600,
				imageHeight: 1000,
				scrollWidth: 1632,
				scrollHeight: 1032,
				viewportWidth: 800,
				viewportHeight: 500
			})
		).toEqual({ left: 0, top: 0 });

		expect(
			computeZoomScrollOffset({
				relX: 1,
				relY: 1,
				imageWidth: 1600,
				imageHeight: 1000,
				scrollWidth: 1632,
				scrollHeight: 1032,
				viewportWidth: 800,
				viewportHeight: 500
			})
		).toEqual({ left: 832, top: 532 });

		expect(clamp01(Number.NaN)).toBe(0.5);
	});

	it('detects horizontal swipes while ignoring vertical scrolls and slow drags', () => {
		expect(detectSwipeDirection(-90, 12, 220)).toBe(1);
		expect(detectSwipeDirection(90, -10, 180)).toBe(-1);
		expect(detectSwipeDirection(-30, 5, 120)).toBe(0);
		expect(detectSwipeDirection(-80, 75, 200)).toBe(0);
		expect(detectSwipeDirection(-120, 0, 900)).toBe(0);
	});
});
