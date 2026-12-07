<script lang="ts">
import { enhance as kitEnhance } from '$app/forms';
import type { Project } from '$lib/schemas/content';
import type { ProjectFormInput } from '$lib/schemas/forms';
import { type SuperValidated, superForm } from 'sveltekit-superforms';
import TrashIcon from '~icons/hugeicons/delete-02';
import UploadIcon from '~icons/hugeicons/upload-04';
import type { ConfirmEnhance } from './confirm.svelte';

interface Props {
	project: Project;
	projectForm: SuperValidated<ProjectFormInput, App.Superforms.Message>;
	confirmAction: ConfirmEnhance;
	onFeedback: (fb: App.Superforms.Message) => void;
}

const { project, projectForm, confirmAction, onFeedback }: Props = $props();

// svelte-ignore state_referenced_locally
const { form, errors, submitting, enhance } = superForm(projectForm, {
	id: project.id,
	resetForm: false,
	onUpdated({ form: f }) {
		if (f.message) onFeedback(f.message);
	},
	onError({ result }) {
		onFeedback({
			error: result.error?.message || 'Could not save project. Please try again.'
		});
	}
});
</script>

<article class="card">
	<form method="POST" action="?/saveProject" class="grid" use:enhance>
		<input type="hidden" name="id" bind:value={$form.id} />
		<div class="row-head">
			<strong>{project.title} <code>({project.id})</code></strong>
			<label class="check-label">
				<input type="checkbox" name="published" bind:checked={$form.published} />
				Published
			</label>
		</div>

		<div class="four-col">
			<div class="field">
				<label for={`title-${project.id}`}>Title</label>
				<input id={`title-${project.id}`} name="title" bind:value={$form.title} required />
				{#if $errors.title}<span class="field-error">{$errors.title[0]}</span>{/if}
			</div>
			<div class="field">
				<label for={`url-${project.id}`}>URL</label>
				<input id={`url-${project.id}`} name="url" type="url" bind:value={$form.url} />
				{#if $errors.url}<span class="field-error">{$errors.url[0]}</span>{/if}
			</div>
			<div class="field">
				<label for={`url-label-${project.id}`}>URL Label</label>
				<input
					id={`url-label-${project.id}`}
					name="urlLabel"
					type="text"
					placeholder="sanakenno.fi"
					bind:value={$form.urlLabel}
				/>
			</div>
			<div class="field">
				<label for={`order-${project.id}`}>Order</label>
				<input
					id={`order-${project.id}`}
					name="sortOrder"
					type="number"
					min="0"
					bind:value={$form.sortOrder}
				/>
			</div>
		</div>

		<div class="two-col">
			<div class="field">
				<label for={`sum-en-${project.id}`}>Summary (EN)</label>
				<textarea id={`sum-en-${project.id}`} name="summaryEn" rows="3" bind:value={$form.summaryEn} required></textarea>
			</div>
			<div class="field">
				<label for={`sum-fi-${project.id}`}>Summary (FI)</label>
				<textarea id={`sum-fi-${project.id}`} name="summaryFi" rows="3" bind:value={$form.summaryFi} required></textarea>
			</div>
		</div>

		<div class="btn-row">
			<button type="submit" class="btn-solid" disabled={$submitting}>Save Project</button>
		</div>
	</form>

	<div class="img-section">
		<h3>Project Images ({project.images.length}/6)</h3>
		{#if project.images.length > 0}
			<div class="thumb-row">
				{#each project.images as img (img.id)}
					<div class="thumb">
						<img src={img.url} alt={img.alt.en} />
						<form
							method="POST"
							action="?/removeImage"
							use:kitEnhance={confirmAction(
								'Remove project image?',
								`This removes the screenshot from "${project.title}" and deletes the uploaded file.`
							)}
						>
							<input type="hidden" name="projectId" value={project.id} />
							<input type="hidden" name="imageId" value={img.id} />
							<button type="submit" class="btn-ghost tiny">
								<TrashIcon width={13} height={13} aria-hidden="true" />
								Remove
							</button>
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
				class="grid"
				use:kitEnhance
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
					<button type="submit" class="btn-ghost">
						<UploadIcon width={14} height={14} aria-hidden="true" />
						Upload Image
					</button>
				</div>
			</form>
		{/if}
	</div>

	<form
		method="POST"
		action="?/deleteProject"
		class="btn-row"
		use:kitEnhance={confirmAction(
			`Delete "${project.title}"?`,
			'This permanently deletes the project and all uploaded screenshots attached to it.'
		)}
	>
		<input type="hidden" name="id" value={project.id} />
		<button type="submit" class="btn-ghost tiny">
			<TrashIcon width={13} height={13} aria-hidden="true" />
			Delete project
		</button>
	</form>
</article>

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
	.thumb-row {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
	}
	.thumb {
		inline-size: 10rem;
		display: grid;
		gap: 0.4rem;
	}
	.thumb img {
		inline-size: 100%;
		aspect-ratio: 16 / 10;
		object-fit: cover;
		border-radius: var(--radius-control);
		border: 1px solid var(--border);
	}
</style>
