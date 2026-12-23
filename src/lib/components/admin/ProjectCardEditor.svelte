<script lang="ts">
import { enhance } from '$app/forms';
import type { Project } from '$lib/schemas/content';
import TrashIcon from '~icons/hugeicons/delete-02';
import CardMoveControls from './CardMoveControls.svelte';
import ProjectImageEditor from './ProjectImageEditor.svelte';
import TechStackEditor from './TechStackEditor.svelte';
import { createAdminFormEnhance, createSyncedDraft, runAdminFormSubmit } from './admin-form.svelte';
import type { AdminFeedback, ConfirmEnhance } from './confirm.svelte';

interface Props {
	project: Project;
	index: number;
	total: number;
	techCatalog: { key: string; label: string; dark?: boolean }[];
	confirmAction: ConfirmEnhance;
	onFeedback: (fb: AdminFeedback | null) => void;
}

const { project, index, total, techCatalog, confirmAction, onFeedback }: Props = $props();

const draft = createSyncedDraft(() => ({
	title: project.title,
	url: project.url ?? '',
	urlLabel: project.urlLabel ?? '',
	published: project.published,
	summaryEn: project.summary.en,
	summaryFi: project.summary.fi
}));

let saving = $state(false);
let fieldErrors = $state<{ title?: string; url?: string }>({});
</script>

<article class="card">
	<div class="row-head">
		<strong>{project.title} <code>({project.id})</code></strong>
		<CardMoveControls
			action="?/moveProject"
			id={project.id}
			label={project.title}
			{index}
			{total}
			{onFeedback}
		/>
	</div>

	<form
		method="POST"
		action="?/saveProject"
		class="grid"
		use:enhance={createAdminFormEnhance<{
			error?: string;
			fieldErrors?: { title?: string; url?: string };
		}>({
			fallbackError: 'Could not save project. Please try again.',
			setSaving: (active) => (saving = active),
			onStart: () => {
				fieldErrors = {};
			},
			onFeedback,
			onFailure: (data) => {
				fieldErrors = data?.fieldErrors ?? {};
			}
		})}
	>
		<input type="hidden" name="id" value={project.id} />

		<div class="three-col">
			<div class="field">
				<label for={`title-${project.id}`}>Title</label>
				<input
					id={`title-${project.id}`}
					name="title"
					bind:value={draft.value.title}
					aria-invalid={fieldErrors.title ? 'true' : undefined}
					required
				/>
				{#if fieldErrors.title}<span class="field-error">{fieldErrors.title}</span>{/if}
			</div>
			<div class="field">
				<label for={`url-${project.id}`}>URL</label>
				<input
					id={`url-${project.id}`}
					name="url"
					type="url"
					bind:value={draft.value.url}
					aria-invalid={fieldErrors.url ? 'true' : undefined}
				/>
				{#if fieldErrors.url}<span class="field-error">{fieldErrors.url}</span>{/if}
			</div>
			<div class="field">
				<label for={`url-label-${project.id}`}>URL Label</label>
				<input
					id={`url-label-${project.id}`}
					name="urlLabel"
					type="text"
					placeholder="sanakenno.fi"
					bind:value={draft.value.urlLabel}
				/>
			</div>
		</div>

		<div class="two-col">
			<div class="field">
				<label for={`sum-en-${project.id}`}>Summary (EN)</label>
				<textarea
					id={`sum-en-${project.id}`}
					name="summaryEn"
					rows="3"
					bind:value={draft.value.summaryEn}
					required
				></textarea>
			</div>
			<div class="field">
				<label for={`sum-fi-${project.id}`}>Summary (FI)</label>
				<textarea
					id={`sum-fi-${project.id}`}
					name="summaryFi"
					rows="3"
					bind:value={draft.value.summaryFi}
					required
				></textarea>
			</div>
		</div>

		<TechStackEditor idPrefix={project.id} catalog={techCatalog} stack={project.stack} />

		<div class="row-head">
			<label class="check-label">
				<input type="checkbox" name="published" bind:checked={draft.value.published} />
				Published
			</label>
			<button type="submit" class="btn-solid" disabled={saving} aria-busy={saving}>
				Save Project
			</button>
		</div>
	</form>

	<ProjectImageEditor {project} {confirmAction} {onFeedback} />

	<form
		method="POST"
		action="?/deleteProject"
		class="btn-row"
		use:enhance={confirmAction(
			() => ({
				title: `Delete "${draft.value.title || project.title}"?`,
				message: 'This permanently deletes the project and all uploaded screenshots attached to it.'
			}),
			() =>
				runAdminFormSubmit({
					fallbackError: 'Could not delete project.',
					reset: true,
					onFeedback
				})
		)}
	>
		<input type="hidden" name="id" value={project.id} />
		<button type="submit" class="btn-ghost tiny">
			<TrashIcon width={13} height={13} aria-hidden="true" />
			Delete project
		</button>
	</form>
</article>
