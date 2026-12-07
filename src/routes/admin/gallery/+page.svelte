<script lang="ts">
import { enhance as kitEnhance } from '$app/forms';
import { resetNativeForm } from '$lib/client/forms';
import ConfirmDialog from '$lib/components/ConfirmDialog.svelte';
import { createConfirmState } from '$lib/components/admin/confirm.svelte';
import { superForm } from 'sveltekit-superforms';
import TrashIcon from '~icons/hugeicons/delete-02';
import CheckIcon from '~icons/hugeicons/tick-02';
import UploadIcon from '~icons/hugeicons/upload-04';
import type { ActionData, PageData } from './$types';

const { data, form: actionForm }: { data: PageData; form: ActionData } = $props();
const confirm = createConfirmState();
let submitError = $state('');

// svelte-ignore state_referenced_locally
const { form, errors, message, submitting, enhance } = superForm(data.form, {
	onSubmit() {
		submitError = '';
	},
	onUpdate({ form: updatedForm, result, formElement }) {
		if (result.type === 'success' && updatedForm.valid) {
			resetNativeForm(formElement);
		}
	},
	onError({ result }) {
		submitError = result.error?.message || 'Could not upload photo. Please try again.';
	}
});

const savedText = $derived(
	submitError
		? undefined
		: ($message?.saved ?? (actionForm && 'saved' in actionForm ? actionForm.saved : undefined))
);
const errorText = $derived(
	submitError ||
		$message?.error ||
		(actionForm && 'error' in actionForm ? actionForm.error : undefined)
);
</script>

<svelte:head>
	<title>Gallery — Admin</title>
</svelte:head>

<section class="stack">
	<h1 class="stage-h2">Uploaded Photos &amp; Visual Frames</h1>

	{#if !data.sections.projects}
		<div class="banner info" role="note">
			<span>
				The gallery renders on <code>/projects</code>, which is currently hidden on the public site
				(returns 404). Re-enable Projects &amp; Images in
				<a href="/admin#public-sections">Profile &amp; Intro</a> when ready.
			</span>
		</div>
	{/if}

	{#if savedText}
		<div class="banner ok" role="status" aria-live="polite">
			<CheckIcon width={16} height={16} aria-hidden="true" />
			<span>{savedText}</span>
		</div>
	{/if}
	{#if errorText}
		<div class="banner err" role="alert">{errorText}</div>
	{/if}

	<form
		method="POST"
		action="?/addPhoto"
		enctype="multipart/form-data"
		class="card"
		use:enhance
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
				<input id="g-title-en" name="titleEn" type="text" bind:value={$form.titleEn} required />
				{#if $errors.titleEn}<span class="field-error">{$errors.titleEn[0]}</span>{/if}
			</div>
		</div>

		<div class="two-col">
			<div class="field">
				<label for="g-title-fi">Title (FI)</label>
				<input id="g-title-fi" name="titleFi" type="text" bind:value={$form.titleFi} required />
				{#if $errors.titleFi}<span class="field-error">{$errors.titleFi[0]}</span>{/if}
			</div>
			<div class="field">
				<label for="g-cap-en">Caption (EN)</label>
				<input id="g-cap-en" name="captionEn" type="text" bind:value={$form.captionEn} />
			</div>
		</div>

		<div class="field">
			<label for="g-cap-fi">Caption (FI)</label>
			<input id="g-cap-fi" name="captionFi" type="text" bind:value={$form.captionFi} />
		</div>

		<div class="btn-row">
			<button type="submit" class="btn-solid" disabled={$submitting}>
				<UploadIcon width={14} height={14} aria-hidden="true" />
				Upload Photo
			</button>
		</div>
	</form>

	{#if data.gallery.length > 0}
		<div class="grid-list">
			{#each data.gallery as item (item.id)}
				<article class="stage-card stage-card-flush photo-card">
					<img src={item.url} alt={item.title.en} />
					<div class="photo-meta">
						<strong>{item.title.en}</strong>
						<form
							method="POST"
							action="?/deletePhoto"
							use:kitEnhance={confirm.enhance(
								`Delete "${item.title.en}"?`,
								'This removes the photo from the gallery and deletes the uploaded image file.'
							)}
						>
							<input type="hidden" name="id" value={item.id} />
							<button type="submit" class="btn-ghost tiny">
								<TrashIcon width={13} height={13} aria-hidden="true" />
								Delete
							</button>
						</form>
					</div>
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
	onConfirm={confirm.confirm}
	onCancel={confirm.cancel}
/>

<style>
	.grid-list {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr));
		gap: 1rem;
	}

	.photo-card img {
		inline-size: 100%;
		aspect-ratio: 4 / 3;
		object-fit: cover;
	}

	.photo-meta {
		padding: 0.8rem;
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.5rem;
	}
</style>
