<script lang="ts">
import { enhance } from '$app/forms';
import type { Project } from '$lib/schemas/content';
import TrashIcon from '~icons/hugeicons/delete-02';
import ProjectImageEditor from './ProjectImageEditor.svelte';
import TechStackEditor from './TechStackEditor.svelte';
import {
	type AdminFeedback,
	type ConfirmEnhance,
	getUnexpectedActionError
} from './confirm.svelte';

interface Props {
	project: Project;
	techCatalog: { key: string; label: string; dark?: boolean }[];
	confirmAction: ConfirmEnhance;
	onFeedback: (fb: AdminFeedback | null) => void;
}

const { project, techCatalog, confirmAction, onFeedback }: Props = $props();

let title = $derived(project.title);
let url = $derived(project.url ?? '');
let urlLabel = $derived(project.urlLabel ?? '');
let sortOrder = $derived(project.sortOrder);
let published = $derived(project.published);
let summaryEn = $derived(project.summary.en);
let summaryFi = $derived(project.summary.fi);
let saving = $state(false);
let fieldErrors = $state<{ title?: string; url?: string }>({});
</script>

<article class="card">
	<form
		method="POST"
		action="?/saveProject"
		class="grid"
		use:enhance={() => {
			onFeedback(null);
			fieldErrors = {};
			saving = true;
			return async ({ result, update }) => {
				saving = false;
				const unexpectedErr = getUnexpectedActionError(
					result,
					'Could not save project. Please try again.'
				);
				if (unexpectedErr) {
					onFeedback({ error: unexpectedErr });
					return;
				}
				await update({ reset: false });
				if (result.type === 'success' && result.data) {
					onFeedback(result.data as AdminFeedback);
				} else if (result.type === 'failure' && result.data) {
					const data = result.data as {
						error?: string;
						fieldErrors?: { title?: string; url?: string };
					};
					fieldErrors = data.fieldErrors ?? {};
					if (data.error) onFeedback({ error: data.error });
				}
			};
		}}
	>
		<input type="hidden" name="id" value={project.id} />
		<div class="row-head">
			<strong>{project.title} <code>({project.id})</code></strong>
			<label class="check-label">
				<input type="checkbox" name="published" bind:checked={published} />
				Published
			</label>
		</div>

		<div class="four-col">
			<div class="field">
				<label for={`title-${project.id}`}>Title</label>
				<input
					id={`title-${project.id}`}
					name="title"
					bind:value={title}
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
					bind:value={url}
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
					bind:value={urlLabel}
				/>
			</div>
			<div class="field">
				<label for={`order-${project.id}`}>Order</label>
				<input
					id={`order-${project.id}`}
					name="sortOrder"
					type="number"
					min="0"
					bind:value={sortOrder}
				/>
			</div>
		</div>

		<div class="two-col">
			<div class="field">
				<label for={`sum-en-${project.id}`}>Summary (EN)</label>
				<textarea id={`sum-en-${project.id}`} name="summaryEn" rows="3" bind:value={summaryEn} required></textarea>
			</div>
			<div class="field">
				<label for={`sum-fi-${project.id}`}>Summary (FI)</label>
				<textarea id={`sum-fi-${project.id}`} name="summaryFi" rows="3" bind:value={summaryFi} required></textarea>
			</div>
		</div>

		<TechStackEditor idPrefix={project.id} catalog={techCatalog} stack={project.stack} />

		<div class="btn-row">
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
				title: `Delete "${project.title}"?`,
				message: 'This permanently deletes the project and all uploaded screenshots attached to it.'
			}),
			() => {
				onFeedback(null);
				return async ({ result, update }) => {
					const unexpectedErr = getUnexpectedActionError(result, 'Could not delete project.');
					if (unexpectedErr) {
						onFeedback({ error: unexpectedErr });
						return;
					}
					await update();
					if ((result.type === 'success' || result.type === 'failure') && result.data) {
						onFeedback(result.data as AdminFeedback);
					}
				};
			}
		)}
	>
		<input type="hidden" name="id" value={project.id} />
		<button type="submit" class="btn-ghost tiny">
			<TrashIcon width={13} height={13} aria-hidden="true" />
			Delete project
		</button>
	</form>
</article>
