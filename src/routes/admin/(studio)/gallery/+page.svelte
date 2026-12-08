<script lang="ts">
import { enhance } from '$app/forms';
import ConfirmDialog from '$lib/components/ConfirmDialog.svelte';
import {
	type AdminFeedback,
	createConfirmState,
	getUnexpectedActionError
} from '$lib/components/admin/confirm.svelte';
import TrashIcon from '~icons/hugeicons/delete-02';
import CheckIcon from '~icons/hugeicons/tick-02';
import UploadIcon from '~icons/hugeicons/upload-04';
import type { ActionData, PageData } from './$types';

const { data, form: actionForm }: { data: PageData; form: ActionData } = $props();
const confirm = createConfirmState();

let feedback = $state<AdminFeedback | null>(null);
let uploading = $state(false);
let savingIds = $state<Set<string>>(new Set());
let createErrors = $state<{ titleEn?: string; titleFi?: string }>({});

function setPhotoSaving(id: string, active: boolean) {
	const next = new Set(savingIds);
	if (active) next.add(id);
	else next.delete(id);
	savingIds = next;
}

const savedText = $derived(
	feedback?.error
		? undefined
		: (feedback?.saved ?? (actionForm && 'saved' in actionForm ? actionForm.saved : undefined))
);
const errorText = $derived(
	feedback?.error ?? (actionForm && 'error' in actionForm ? actionForm.error : undefined)
);
</script>

<svelte:head>
	<title>Gallery — Admin</title>
</svelte:head>

<section class="stack">
	<h1 class="stage-h2">Uploaded Photos &amp; Visual Frames</h1>

	{#if !data.sections.projects}
		<div class="stage-banner info" role="note">
			<span>
				The gallery renders on <code>/projects</code>, which is currently hidden on the public site
				(returns 404). Re-enable Projects &amp; Images in
				<a href="/admin#public-sections">Profile &amp; Intro</a> when ready.
			</span>
		</div>
	{/if}

	{#if savedText}
		<div class="stage-banner ok" role="status" aria-live="polite">
			<CheckIcon width={16} height={16} aria-hidden="true" />
			<span>{savedText}</span>
		</div>
	{/if}
	{#if errorText}
		<div class="stage-banner err" role="alert">{errorText}</div>
	{/if}

	<form
		method="POST"
		action="?/addPhoto"
		enctype="multipart/form-data"
		class="card"
		use:enhance={() => {
			feedback = null;
			createErrors = {};
			uploading = true;
			return async ({ result, update }) => {
				uploading = false;
				const unexpectedErr = getUnexpectedActionError(
					result,
					'Could not upload photo. Please try again.'
				);
				if (unexpectedErr) {
					feedback = { error: unexpectedErr };
					return;
				}
				const ok = result.type === 'success';
				await update({ reset: ok });
				if (ok && result.data) {
					feedback = result.data as AdminFeedback;
				} else if (result.type === 'failure' && result.data) {
					const d = result.data as {
						error?: string;
						createErrors?: { titleEn?: string; titleFi?: string };
					};
					createErrors = d.createErrors ?? {};
					if (d.error) feedback = { error: d.error };
				}
			};
		}}
	>
		<div class="two-col">
			<div class="field">
				<label for="g-file">Image file (WebP, PNG, JPEG, AVIF — max 5 MiB)</label>
				<input
					id="g-file"
					name="image"
					type="file"
					accept="image/webp,image/png,image/jpeg,image/avif"
					required
				/>
			</div>
			<div class="field">
				<label for="g-title-en">Title (EN)</label>
				<input
					id="g-title-en"
					name="titleEn"
					type="text"
					aria-invalid={createErrors.titleEn ? 'true' : undefined}
					required
				/>
				{#if createErrors.titleEn}<span class="field-error">{createErrors.titleEn}</span>{/if}
			</div>
		</div>

		<div class="two-col">
			<div class="field">
				<label for="g-title-fi">Title (FI)</label>
				<input
					id="g-title-fi"
					name="titleFi"
					type="text"
					aria-invalid={createErrors.titleFi ? 'true' : undefined}
					required
				/>
				{#if createErrors.titleFi}<span class="field-error">{createErrors.titleFi}</span>{/if}
			</div>
			<div class="field">
				<label for="g-cap-en">Caption (EN)</label>
				<input id="g-cap-en" name="captionEn" type="text" />
			</div>
		</div>

		<div class="field">
			<label for="g-cap-fi">Caption (FI)</label>
			<input id="g-cap-fi" name="captionFi" type="text" />
		</div>

		<div class="btn-row">
			<button type="submit" class="btn-solid" disabled={uploading} aria-busy={uploading}>
				<UploadIcon width={14} height={14} aria-hidden="true" />
				Upload Photo
			</button>
		</div>
	</form>

	{#if data.gallery.length > 0}
		<div class="gallery-editor-list">
			{#each data.gallery as item (item.id)}
				<article class="card photo-card">
					<div class="photo-preview">
						<img src={item.url} alt={item.title.en} />
						<form
							method="POST"
							action="?/deletePhoto"
							use:enhance={confirm.enhance(
								() => ({
									title: `Delete "${item.title.en}"?`,
									message:
										'This removes the photo from the gallery and deletes the uploaded image file.'
								}),
								() => {
									feedback = null;
									return async ({ result, update }) => {
										const unexpectedErr = getUnexpectedActionError(
											result,
											'Could not delete photo.'
										);
										if (unexpectedErr) {
											feedback = { error: unexpectedErr };
											return;
										}
										await update();
										if ((result.type === 'success' || result.type === 'failure') && result.data) {
											feedback = result.data as AdminFeedback;
										}
									};
								}
							)}
						>
							<input type="hidden" name="id" value={item.id} />
							<button type="submit" class="btn-ghost tiny delete-btn">
								<TrashIcon width={13} height={13} aria-hidden="true" />
								Delete
							</button>
						</form>
					</div>

					<form
						method="POST"
						action="?/updatePhoto"
						class="grid"
						use:enhance={() => {
							feedback = null;
							setPhotoSaving(item.id, true);
							return async ({ result, update }) => {
								setPhotoSaving(item.id, false);
								const unexpectedErr = getUnexpectedActionError(result, 'Could not update photo.');
								if (unexpectedErr) {
									feedback = { error: unexpectedErr };
									return;
								}
								await update({ reset: false });
								if ((result.type === 'success' || result.type === 'failure') && result.data) {
									feedback = result.data as AdminFeedback;
								}
							};
						}}
					>
						<input type="hidden" name="id" value={item.id} />
						<div class="row-head">
							<strong>{item.title.en} <code>({item.id})</code></strong>
							<label class="check-label">
								<input type="checkbox" name="published" checked={item.published} />
								Published
							</label>
						</div>

						<div class="three-col">
							<div class="field">
								<label for={`g-edit-ten-${item.id}`}>Title (EN)</label>
								<input id={`g-edit-ten-${item.id}`} name="titleEn" type="text" value={item.title.en} required />
							</div>
							<div class="field">
								<label for={`g-edit-tfi-${item.id}`}>Title (FI)</label>
								<input id={`g-edit-tfi-${item.id}`} name="titleFi" type="text" value={item.title.fi} required />
							</div>
							<div class="field">
								<label for={`g-edit-order-${item.id}`}>Order</label>
								<input
									id={`g-edit-order-${item.id}`}
									name="sortOrder"
									type="number"
									min="0"
									value={item.sortOrder}
								/>
							</div>
						</div>

						<div class="two-col">
							<div class="field">
								<label for={`g-edit-cen-${item.id}`}>Caption (EN)</label>
								<input
									id={`g-edit-cen-${item.id}`}
									name="captionEn"
									type="text"
									value={item.caption.en}
									required
								/>
							</div>
							<div class="field">
								<label for={`g-edit-cfi-${item.id}`}>Caption (FI)</label>
								<input
									id={`g-edit-cfi-${item.id}`}
									name="captionFi"
									type="text"
									value={item.caption.fi}
									required
								/>
							</div>
						</div>

						<div class="btn-row">
							<button
								type="submit"
								class="btn-solid tiny"
								disabled={savingIds.has(item.id)}
								aria-busy={savingIds.has(item.id)}
							>
								Save Photo
							</button>
						</div>
					</form>
				</article>
			{/each}
		</div>
	{:else}
		<p class="empty">No gallery photos uploaded yet—the gallery strip stays hidden on public /projects until you add one.</p>
	{/if}
</section>

<ConfirmDialog
	open={confirm.pending !== null}
	title={confirm.pending?.title ?? ''}
	message={confirm.pending?.message ?? ''}
	onConfirm={() => {
		feedback = null;
		confirm.confirm();
	}}
	onCancel={confirm.cancel}
/>

<style>
	.gallery-editor-list {
		display: grid;
		gap: 1rem;
	}

	.photo-card {
		display: grid;
		grid-template-columns: 1fr;
		gap: 1rem;
		align-items: start;
	}

	@media (min-width: 44rem) {
		.photo-card {
			grid-template-columns: 12rem minmax(0, 1fr);
		}
	}

	.photo-preview {
		display: grid;
		gap: 0.5rem;
	}

	.photo-preview img {
		inline-size: 100%;
		aspect-ratio: 4 / 3;
		object-fit: cover;
		border-radius: var(--radius-control);
		border: 1px solid var(--border);
	}

	.delete-btn {
		inline-size: 100%;
	}
</style>
