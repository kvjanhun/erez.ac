<script lang="ts">
import { resetNativeForm } from '$lib/client/forms';
import ConfirmDialog from '$lib/components/ConfirmDialog.svelte';
import ProjectCardEditor from '$lib/components/admin/ProjectCardEditor.svelte';
import { createConfirmState } from '$lib/components/admin/confirm.svelte';
import { superForm } from 'sveltekit-superforms';
import PlusIcon from '~icons/hugeicons/plus-sign';
import CheckIcon from '~icons/hugeicons/tick-02';
import type { ActionData, PageData } from './$types';

const { data, form: actionForm }: { data: PageData; form: ActionData } = $props();
const confirm = createConfirmState();
let feedback = $state<App.Superforms.Message | null>(null);

// svelte-ignore state_referenced_locally
const { form, errors, submitting, enhance } = superForm(data.createForm, {
	id: 'new-project',
	onSubmit() {
		feedback = null;
	},
	onUpdate({ form: updatedForm, result, formElement }) {
		if (result.type === 'success' && updatedForm.valid) {
			resetNativeForm(formElement);
		}
	},
	onUpdated({ form: f }) {
		if (f.message) feedback = f.message;
	},
	onError({ result }) {
		feedback = {
			error: result.error?.message || 'Could not create project. Please try again.'
		};
	}
});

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
	<title>Projects &amp; Images — Admin</title>
</svelte:head>

<section class="stack">
	<h1 class="stage-h2">Projects &amp; Uploaded Screenshots</h1>

	{#if !data.sections.projects}
		<div class="banner info" role="note">
			<span>
				Projects &amp; Images is currently hidden on the public site (<code>/projects</code> returns
				404). Edits here stay private until re-enabled in
				<a href="/admin#public-sections">Profile &amp; Intro</a>.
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

	{#each data.projects as project, i (project.id)}
		{#if data.projectForms[i]}
			<ProjectCardEditor
				{project}
				projectForm={data.projectForms[i]}
				confirmAction={confirm.enhance}
				onFeedback={(fb) => (feedback = fb)}
			/>
		{/if}
	{/each}

	<article class="card">
		<h2 class="sub-h2"><PlusIcon width={16} height={16} aria-hidden="true" /> Add New Project</h2>
		<form method="POST" action="?/saveProject" class="grid" use:enhance>
			<div class="four-col">
				<div class="field">
					<label for="new-id">Slug ID (lowercase)</label>
					<input
						id="new-id"
						name="id"
						placeholder="my-project"
						required
						pattern="[a-z0-9-]+"
						bind:value={$form.id}
					/>
					{#if $errors.id}<span class="field-error">{$errors.id[0]}</span>{/if}
				</div>
				<div class="field">
					<label for="new-title">Title</label>
					<input id="new-title" name="title" bind:value={$form.title} required />
					{#if $errors.title}<span class="field-error">{$errors.title[0]}</span>{/if}
				</div>
				<div class="field">
					<label for="new-url">URL (optional)</label>
					<input id="new-url" name="url" type="url" placeholder="https://..." bind:value={$form.url} />
				</div>
				<div class="field">
					<label for="new-url-label">URL Label (optional)</label>
					<input
						id="new-url-label"
						name="urlLabel"
						type="text"
						placeholder="example.com"
						bind:value={$form.urlLabel}
					/>
				</div>
			</div>
			<div class="two-col">
				<div class="field">
					<label for="new-en">Summary (EN)</label>
					<textarea id="new-en" name="summaryEn" rows="2" bind:value={$form.summaryEn} required></textarea>
				</div>
				<div class="field">
					<label for="new-fi">Summary (FI)</label>
					<textarea id="new-fi" name="summaryFi" rows="2" bind:value={$form.summaryFi} required></textarea>
				</div>
			</div>
			<div class="row-head">
				<label class="check-label">
					<input type="checkbox" name="published" bind:checked={$form.published} />
					Published immediately
				</label>
				<button type="submit" class="btn-solid" disabled={$submitting}>Create Project</button>
			</div>
		</form>
	</article>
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
