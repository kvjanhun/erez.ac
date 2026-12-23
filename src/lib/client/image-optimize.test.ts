import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	computeScaledDimensions,
	optimizeImageForUpload,
	replaceExtensionWithWebp
} from './image-optimize';

describe('image-optimize helpers', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('scales dimensions proportionally only when exceeding maxDimension', () => {
		expect(computeScaledDimensions(1600, 1000, 2400)).toEqual({
			width: 1600,
			height: 1000,
			scaled: false
		});
		expect(computeScaledDimensions(4800, 2400, 2400)).toEqual({
			width: 2400,
			height: 1200,
			scaled: true
		});
		expect(computeScaledDimensions(1800, 3600, 2400)).toEqual({
			width: 1200,
			height: 2400,
			scaled: true
		});
	});

	it('replaces image extensions with .webp safely', () => {
		expect(replaceExtensionWithWebp('screenshot.PNG')).toBe('screenshot.webp');
		expect(replaceExtensionWithWebp('photo.v1.jpeg')).toBe('photo.v1.webp');
		expect(replaceExtensionWithWebp('noext')).toBe('noext.webp');
	});

	it('returns original file when createImageBitmap is unavailable', async () => {
		vi.stubGlobal('createImageBitmap', undefined);
		const original = new File([new Uint8Array(64)], 'shot.png', { type: 'image/png' });
		const out = await optimizeImageForUpload(original);
		expect(out).toBe(original);
	});

	it('converts and downscales oversized images to WebP and falls back when unscaled output is larger', async () => {
		const drawImage = vi.fn();
		const close = vi.fn();
		let encodedBytes = new Uint8Array(32);
		let encodedType = 'image/webp';
		let bitmapSize = { width: 3200, height: 1600 };

		vi.stubGlobal(
			'createImageBitmap',
			vi.fn(async () => ({
				width: bitmapSize.width,
				height: bitmapSize.height,
				close
			}))
		);

		const createdCanvas = {
			width: 0,
			height: 0,
			getContext: vi.fn(() => ({ drawImage })),
			toBlob: vi.fn((cb: (blob: Blob | null) => void) => {
				cb(new Blob([encodedBytes], { type: encodedType }));
			})
		};

		vi.stubGlobal('document', {
			createElement: vi.fn(() => createdCanvas)
		});

		// Oversized image -> downscaled to 2400x1200 WebP
		const bigPng = new File([new Uint8Array(200)], 'hero.png', { type: 'image/png' });
		const optimized = await optimizeImageForUpload(bigPng);
		expect(optimized).not.toBe(bigPng);
		expect(optimized.type).toBe('image/webp');
		expect(optimized.name).toBe('hero.webp');
		expect(createdCanvas.width).toBe(2400);
		expect(createdCanvas.height).toBe(1200);
		expect(close).toHaveBeenCalledTimes(1);

		// Already small image where WebP is larger -> preserves original
		bitmapSize = { width: 800, height: 600 };
		encodedBytes = new Uint8Array(500);
		const smallWebp = new File([new Uint8Array(100)], 'tiny.webp', { type: 'image/webp' });
		const kept = await optimizeImageForUpload(smallWebp);
		expect(kept).toBe(smallWebp);

		// Browser without WebP encoder (falls back to image/png) -> preserves original
		encodedBytes = new Uint8Array(20);
		encodedType = 'image/png';
		const keptNoWebp = await optimizeImageForUpload(smallWebp);
		expect(keptNoWebp).toBe(smallWebp);
	});
});
