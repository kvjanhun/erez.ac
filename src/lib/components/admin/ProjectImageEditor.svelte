<script lang="ts">
import { enhance } from '$app/forms';
import type { Project } from '$lib/schemas/content';
import TrashIcon from '~icons/hugeicons/delete-02';
import UploadIcon from '~icons/hugeicons/upload-04';
import {
	type AdminFeedback,
	type ConfirmEnhance,
	getUnexpectedActionError
} from './confirm.svelte';

interface Props {
	project: Project;
	confirmAction: ConfirmEnhance;
	onFeedback: (fb: AdminFeedback | null) => void;
}

const { project, confirmAction, onFeedback }: Props = $props();

let savingImageIds = $state<Set<string>>(new Set());
let uploading = $state(false);

function setImageSaving(imageId: string, saving: boolean) {
	const next = new Set(savingImageIds);
	if (saving) {
		next.add(imageId);
	} else {
		next.delete(imageId);
	}
	savingImageIds = next;
}

function extractActionMessage(data: unknown): AdminFeedback | null {
	if (!data || typeof data !== 'object') return null;
	if ('error' in data && typeof data.error === 'string') return { error: data.error };
	if ('saved' in data && typeof data.saved === 'string') return { saved: data.saved };
	return null;
}
</script>

<div class="img-section">
	<h3>Project Images ({project.images.length}/6)</h3>

	{#if project.images.length > 0}
		<div class="img-list">
			{#each project.images as img (img.id)}
				<div class="img-card sub-card">
					<div class="img-preview">
						<img src={img.url} alt={img.alt.en} />
						<form
							method="POST"
							action="?/removeImage"
							use:enhance={confirmAction(
								() => ({
									title: 'Remove project image?',
									message: `This removes the screenshot from "${project.title}" and deletes the uploaded file.`
								}),
								() => {
									onFeedback(null);
									return async ({ result, update }) => {
										const unexpectedErr = getUnexpectedActionError(
											result,
											'Could not remove image.'
										);
										if (unexpectedErr) {
											onFeedback({ error: unexpectedErr });
											return;
										}
										await update();
										if (result.type === 'success' || result.type === 'failure') {
											const fb = extractActionMessage(result.data);
											if (fb) onFeedback(fb);
										}
									};
								}
							)}
						>
							<input type="hidden" name="projectId" value={project.id} />
							<input type="hidden" name="imageId" value={img.id} />
							<button type="submit" class="btn-ghost tiny remove-btn">
								<TrashIcon width={13} height={13} aria-hidden="true" />
								<span>Remove</span>
								<span class="visually-hidden">image ({img.alt.en})</span>
							</button>
						</form>
					</div>

					<form
						method="POST"
						action="?/updateImage"
						class="img-fields"
						use:enhance={() => {
							onFeedback(null);
							setImageSaving(img.id, true);
							return async ({ result, update }) => {
								setImageSaving(img.id, false);
								const unexpectedErr = getUnexpectedActionError(
									result,
									'Could not update image details.'
								);
								if (unexpectedErr) {
									onFeedback({ error: unexpectedErr });
									return;
								}
								await update({ reset: false });
								if (result.type === 'success' || result.type === 'failure') {
									const fb = extractActionMessage(result.data);
									if (fb) onFeedback(fb);
								}
							};
						}}
					>
						<input type="hidden" name="projectId" value={project.id} />
						<input type="hidden" name="imageId" value={img.id} />

						<div class="two-col">
							<div class="field">
								<label for={`edit-alt-en-${project.id}-${img.id}`}>Alt Text (EN)</label>
								<input
									id={`edit-alt-en-${project.id}-${img.id}`}
									name="altEn"
									type="text"
									value={img.alt.en}
									required
								/>
							</div>
							<div class="field">
								<label for={`edit-alt-fi-${project.id}-${img.id}`}>Alt Text (FI)</label>
								<input
									id={`edit-alt-fi-${project.id}-${img.id}`}
									name="altFi"
									type="text"
									value={img.alt.fi}
									required
								/>
							</div>
						</div>

						<div class="two-col">
							<div class="field">
								<label for={`edit-cap-en-${project.id}-${img.id}`}>Caption (EN)</label>
								<input
									id={`edit-cap-en-${project.id}-${img.id}`}
									name="captionEn"
									type="text"
									value={img.caption.en}
									required
								/>
							</div>
							<div class="field">
								<label for={`edit-cap-fi-${project.id}-${img.id}`}>Caption (FI)</label>
								<input
									id={`edit-cap-fi-${project.id}-${img.id}`}
									name="captionFi"
									type="text"
									value={img.caption.fi}
									required
								/>
							</div>
						</div>

						<div class="btn-row">
							<button
								type="submit"
								class="btn-solid tiny"
								disabled={savingImageIds.has(img.id)}
								aria-busy={savingImageIds.has(img.id)}
							>
								<span>Save Image</span>
								<span class="visually-hidden">({img.alt.en})</span>
							</button>
						</div>
					</form>
				</div>
			{/each}
		</div>
	{/if}

	{#if project.images.length < 6}
		<form
			method="POST"
			action="?/uploadImage"
			enctype="multipart/form-data"
			class="grid upload-form"
			class:has-existing={project.images.length > 0}
			use:enhance={() => {
				onFeedback(null);
				uploading = true;
				return async ({ result, update }) => {
					uploading = false;
					const unexpectedErr = getUnexpectedActionError(result, 'Image upload failed.');
					if (unexpectedErr) {
						onFeedback({ error: unexpectedErr });
						return;
					}
					await update({ reset: result.type === 'success' });
					if (result.type === 'success' || result.type === 'failure') {
						const fb = extractActionMessage(result.data);
						if (fb) onFeedback(fb);
					}
				};
			}}
		>
			<input type="hidden" name="projectId" value={project.id} />
			<div class="field">
				<label for={`img-file-${project.id}`}>Image (WebP/PNG/JPEG/AVIF, max 5 MiB)</label>
				<input
					id={`img-file-${project.id}`}
					name="image"
					type="file"
					accept="image/webp,image/png,image/jpeg,image/avif"
					required
				/>
			</div>
			<div class="two-col">
				<div class="field">
					<label for={`alt-en-${project.id}`}>Alt Text (EN)</label>
					<input id={`alt-en-${project.id}`} name="altEn" type="text" />
				</div>
				<div class="field">
					<label for={`alt-fi-${project.id}`}>Alt Text (FI)</label>
					<input id={`alt-fi-${project.id}`} name="altFi" type="text" />
				</div>
			</div>
			<div class="two-col">
				<div class="field">
					<label for={`cap-en-${project.id}`}>Caption (EN)</label>
					<input id={`cap-en-${project.id}`} name="captionEn" type="text" />
				</div>
				<div class="field">
					<label for={`cap-fi-${project.id}`}>Caption (FI)</label>
					<input id={`cap-fi-${project.id}`} name="captionFi" type="text" />
				</div>
			</div>
			<div class="btn-row">
				<button type="submit" class="btn-ghost" disabled={uploading} aria-busy={uploading}>
					<UploadIcon width={14} height={14} aria-hidden="true" />
					Upload Image
				</button>
			</div>
		</form>
	{/if}
</div>

<style>
	.img-section {
		border-block-start: 1px solid var(--border);
		padding-block-start: 1rem;
		display: grid;
		gap: 0.85rem;
	}

	.img-section h3 {
		font-family: var(--font-mono);
		font-size: 0.74rem;
		text-transform: uppercase;
		color: var(--ink-muted);
	}

	.img-list {
		display: grid;
		gap: 0.75rem;
	}

	.img-card {
		display: grid;
		grid-template-columns: 1fr;
		gap: 0.85rem;
		align-items: start;
	}

	@media (min-width: 44rem) {
		.img-card {
			grid-template-columns: 10.5rem minmax(0, 1fr);
		}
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

	.upload-form.has-existing {
		border-block-start: 1px solid var(--border);
		padding-block-start: 0.85rem;
	}
</style>
