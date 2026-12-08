<script lang="ts">
import { enhance as kitEnhance } from '$app/forms';
import type { Project } from '$lib/schemas/content';
import type { ProjectFormInput } from '$lib/schemas/forms';
import { type SuperValidated, superForm } from 'sveltekit-superforms';
import TrashIcon from '~icons/hugeicons/delete-02';
import ProjectImageEditor from './ProjectImageEditor.svelte';
import type { ConfirmEnhance } from './confirm.svelte';

interface Props {
	project: Project;
	projectForm: SuperValidated<ProjectFormInput, App.Superforms.Message>;
	confirmAction: ConfirmEnhance;
	onFeedback: (fb: App.Superforms.Message | null) => void;
}

const { project, projectForm, confirmAction, onFeedback }: Props = $props();

// svelte-ignore state_referenced_locally
const { form, errors, submitting, enhance } = superForm(projectForm, {
	id: project.id,
	resetForm: false,
	onSubmit() {
		onFeedback(null);
	},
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

	<ProjectImageEditor {project} {confirmAction} {onFeedback} />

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
