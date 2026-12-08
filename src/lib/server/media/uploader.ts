import { randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { getConfig } from '$lib/server/env';
import { Storage } from '@google-cloud/storage';
import { fileTypeFromBuffer } from 'file-type';

const ALLOWED_TYPES: Record<string, string> = {
	'image/webp': 'webp',
	'image/png': 'png',
	'image/jpeg': 'jpg',
	'image/avif': 'avif'
};

const MAX_BYTES = 5 * 1024 * 1024; // 5 MiB

let storageSingleton: Storage | null = null;

function getStorageClient(projectId?: string): Storage {
	if (!storageSingleton) {
		storageSingleton = new Storage(projectId ? { projectId } : {});
	}
	return storageSingleton;
}

export interface UploadedImage {
	url: string;
	contentType: string;
	bytes: number;
}

export async function matchesImageMagicBytes(buffer: Buffer, mimeType: string): Promise<boolean> {
	const detected = await fileTypeFromBuffer(buffer);
	return detected?.mime === mimeType;
}

export async function uploadImageAsset(
	file: File,
	folder: 'projects' | 'gallery'
): Promise<UploadedImage> {
	const ext = ALLOWED_TYPES[file.type];
	if (!ext) {
		throw new Error('Unsupported image type. Allowed: WebP, PNG, JPEG, AVIF.');
	}
	if (file.size === 0 || file.size > MAX_BYTES) {
		throw new Error('Image size must be between 1 byte and 5 MiB.');
	}

	const buffer = Buffer.from(await file.arrayBuffer());
	if (!(await matchesImageMagicBytes(buffer, file.type))) {
		throw new Error('Image file contents do not match the declared image format.');
	}

	const filename = `${folder}/${Date.now()}-${randomUUID().slice(0, 8)}.${ext}`;
	const cfg = getConfig();

	if (cfg.mediaDriver === 'gcs') {
		if (!cfg.gcsMediaBucket) {
			throw new Error('GCS_MEDIA_BUCKET must be configured when MEDIA_DRIVER=gcs.');
		}
		const bucket = getStorageClient(cfg.gcpProjectId).bucket(cfg.gcsMediaBucket);
		const blob = bucket.file(filename);
		await blob.save(buffer, {
			contentType: file.type,
			resumable: false,
			metadata: {
				cacheControl: 'public, max-age=31536000, immutable'
			}
		});
		const baseUrl =
			cfg.gcsMediaPublicBaseUrl || `https://storage.googleapis.com/${cfg.gcsMediaBucket}`;
		return {
			url: `${baseUrl}/${filename}`,
			contentType: file.type,
			bytes: buffer.byteLength
		};
	}

	// Local dev fallback: write to static/uploads/
	const targetDir = resolve(process.cwd(), 'static/uploads', folder);
	await mkdir(targetDir, { recursive: true });
	const localName = filename.split('/')[1] ?? `${randomUUID()}.${ext}`;
	await writeFile(resolve(targetDir, localName), buffer);

	return {
		url: `/uploads/${filename}`,
		contentType: file.type,
		bytes: buffer.byteLength
	};
}

export function resolveGcsObjectPath(
	url: string,
	bucketName: string,
	publicBaseUrl?: string
): string | null {
	const prefixes = [
		`https://storage.googleapis.com/${bucketName}/`,
		...(publicBaseUrl ? [`${publicBaseUrl.replace(/\/+$/, '')}/`] : [])
	];
	const matchedPrefix = prefixes.find((prefix) => url.startsWith(prefix));
	if (!matchedPrefix) return null;

	const objectPath = url.slice(matchedPrefix.length);
	if (
		(!objectPath.startsWith('projects/') && !objectPath.startsWith('gallery/')) ||
		objectPath.includes('..')
	) {
		return null;
	}
	return objectPath;
}

export function resolveLocalUploadPath(url: string, uploadsRoot: string): string | null {
	if (!url.startsWith('/uploads/')) return null;
	const relativePath = url.slice('/uploads/'.length);
	if (
		(!relativePath.startsWith('projects/') && !relativePath.startsWith('gallery/')) ||
		relativePath.includes('..')
	) {
		return null;
	}
	const root = resolve(uploadsRoot);
	const targetPath = resolve(root, relativePath);
	if (!targetPath.startsWith(`${root}${sep}`)) return null;
	return targetPath;
}

export async function deleteImageAsset(url: string): Promise<void> {
	const cfg = getConfig();

	try {
		if (cfg.mediaDriver === 'gcs') {
			if (!cfg.gcsMediaBucket) return;
			const objectPath = resolveGcsObjectPath(url, cfg.gcsMediaBucket, cfg.gcsMediaPublicBaseUrl);
			if (!objectPath) return;
			await getStorageClient(cfg.gcpProjectId)
				.bucket(cfg.gcsMediaBucket)
				.file(objectPath)
				.delete({ ignoreNotFound: true });
			return;
		}

		const targetPath = resolveLocalUploadPath(url, resolve(process.cwd(), 'static/uploads'));
		if (!targetPath) return;
		await rm(targetPath, { force: true });
	} catch (err) {
		console.warn('[media:delete] failed to remove asset:', url, err);
	}
}
