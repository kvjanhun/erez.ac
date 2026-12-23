export interface OptimizeImageOptions {
	maxDimension?: number;
	quality?: number;
}

export const DEFAULT_MAX_IMAGE_DIMENSION = 2400;
export const DEFAULT_WEBP_QUALITY = 0.86;

export function computeScaledDimensions(
	width: number,
	height: number,
	maxDimension = DEFAULT_MAX_IMAGE_DIMENSION
): { width: number; height: number; scaled: boolean } {
	if (width <= 0 || height <= 0 || maxDimension <= 0) {
		return { width: Math.max(0, width), height: Math.max(0, height), scaled: false };
	}
	const longest = Math.max(width, height);
	if (longest <= maxDimension) {
		return { width, height, scaled: false };
	}
	const ratio = maxDimension / longest;
	return {
		width: Math.max(1, Math.round(width * ratio)),
		height: Math.max(1, Math.round(height * ratio)),
		scaled: true
	};
}

export function replaceExtensionWithWebp(filename: string): string {
	const trimmed = filename.trim() || 'upload';
	const stripped = trimmed.replace(/\.[a-z0-9]+$/i, '');
	return `${stripped || 'upload'}.webp`;
}

/**
 * Downscales large images to `maxDimension` and re-encodes as WebP on the client before upload.
 * Falls back transparently to the original `File` whenever browser APIs are unavailable,
 * WebP encoding is unsupported, or the original file is already smaller and within dimensions.
 */
export async function optimizeImageForUpload(
	file: File,
	options: OptimizeImageOptions = {}
): Promise<File> {
	const maxDimension = options.maxDimension ?? DEFAULT_MAX_IMAGE_DIMENSION;
	const quality = options.quality ?? DEFAULT_WEBP_QUALITY;

	if (
		typeof createImageBitmap !== 'function' ||
		typeof document === 'undefined' ||
		!file.type.startsWith('image/')
	) {
		return file;
	}

	let bitmap: ImageBitmap | undefined;
	try {
		bitmap = await createImageBitmap(file);
		const { width, height, scaled } = computeScaledDimensions(
			bitmap.width,
			bitmap.height,
			maxDimension
		);
		if (width <= 0 || height <= 0) return file;

		const canvas = document.createElement('canvas');
		canvas.width = width;
		canvas.height = height;
		const ctx = canvas.getContext('2d');
		if (!ctx) return file;

		ctx.drawImage(bitmap, 0, 0, width, height);

		const blob = await new Promise<Blob | null>((resolve) => {
			canvas.toBlob((result) => resolve(result), 'image/webp', quality);
		});
		if (!blob || blob.type !== 'image/webp') {
			return file;
		}
		if (!scaled && blob.size >= file.size) {
			return file;
		}

		return new File([blob], replaceExtensionWithWebp(file.name), {
			type: 'image/webp',
			lastModified: file.lastModified
		});
	} catch {
		return file;
	} finally {
		bitmap?.close();
	}
}
