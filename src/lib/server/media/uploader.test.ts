import { describe, expect, it } from 'vitest';
import { matchesImageMagicBytes, resolveGcsObjectPath, resolveLocalUploadPath } from './uploader';

describe('image magic-byte validation', () => {
	const validPng = Buffer.from(
		'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
		'base64'
	);

	it('accepts valid PNG, JPEG, WebP, and AVIF headers', async () => {
		const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
		const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP')]);
		const avif = Buffer.concat([
			Buffer.from([0x00, 0x00, 0x00, 0x18]),
			Buffer.from('ftypavif'),
			Buffer.alloc(8)
		]);

		expect(await matchesImageMagicBytes(validPng, 'image/png')).toBe(true);
		expect(await matchesImageMagicBytes(jpeg, 'image/jpeg')).toBe(true);
		expect(await matchesImageMagicBytes(webp, 'image/webp')).toBe(true);
		expect(await matchesImageMagicBytes(avif, 'image/avif')).toBe(true);
	});

	it('rejects spoofed MIME types and non-image payloads', async () => {
		const html = Buffer.from('<svg onload=alert(1)></svg>', 'utf8');

		expect(await matchesImageMagicBytes(html, 'image/png')).toBe(false);
		expect(await matchesImageMagicBytes(html, 'image/jpeg')).toBe(false);
		expect(await matchesImageMagicBytes(html, 'image/webp')).toBe(false);
		expect(await matchesImageMagicBytes(html, 'image/avif')).toBe(false);
		expect(await matchesImageMagicBytes(validPng, 'image/jpeg')).toBe(false);
	});
});

describe('media deletion path resolution', () => {
	it('resolves valid GCS object paths and rejects foreign buckets or traversal', () => {
		expect(
			resolveGcsObjectPath(
				'https://storage.googleapis.com/erez-media/projects/shot.webp',
				'erez-media'
			)
		).toBe('projects/shot.webp');
		expect(
			resolveGcsObjectPath(
				'https://cdn.erez.ac/gallery/pic.avif',
				'erez-media',
				'https://cdn.erez.ac/'
			)
		).toBe('gallery/pic.avif');
		expect(
			resolveGcsObjectPath(
				'https://storage.googleapis.com/other-bucket/projects/shot.webp',
				'erez-media'
			)
		).toBeNull();
		expect(
			resolveGcsObjectPath(
				'https://storage.googleapis.com/erez-media/projects/../secrets.json',
				'erez-media'
			)
		).toBeNull();
		expect(
			resolveGcsObjectPath('https://storage.googleapis.com/erez-media/other/file.png', 'erez-media')
		).toBeNull();
	});

	it('resolves valid local upload paths and blocks directory traversal or non-media files', () => {
		expect(resolveLocalUploadPath('/uploads/projects/a.webp', '/app/static/uploads')).toBe(
			'/app/static/uploads/projects/a.webp'
		);
		expect(resolveLocalUploadPath('/uploads/gallery/b.png', '/app/static/uploads')).toBe(
			'/app/static/uploads/gallery/b.png'
		);
		expect(resolveLocalUploadPath('/uploads/.gitkeep', '/app/static/uploads')).toBeNull();
		expect(resolveLocalUploadPath('/uploads/../../etc/passwd', '/app/static/uploads')).toBeNull();
		expect(resolveLocalUploadPath('https://example.com/a.webp', '/app/static/uploads')).toBeNull();
	});
});
