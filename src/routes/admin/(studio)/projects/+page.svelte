<script lang="ts">
import { enhance } from '$app/forms';
import ConfirmDialog from '$lib/components/ConfirmDialog.svelte';
import AdminFeedbackBanner from '$lib/components/admin/AdminFeedbackBanner.svelte';
import ProjectCardEditor from '$lib/components/admin/ProjectCardEditor.svelte';
import TechStackEditor from '$lib/components/admin/TechStackEditor.svelte';
import { createAdminFormEnhance } from '$lib/components/admin/admin-form.svelte';
import { type AdminFeedback, createConfirmState } from '$lib/components/admin/confirm.svelte';
import PlusIcon from '~icons/hugeicons/plus-sign';
import type { ActionData, PageData } from './$types';

const { data, form: actionForm }: { data: PageData; form: ActionData } = $props();
const confirm = createConfirmState();
let feedback = $state<AdminFeedback | null>(null);
let creating = $state(false);
let createErrors = $state<{ id?: string; title?: string; url?: string }>({});

let newId = $state('');
let newTitle = $state('');
let newUrl = $state('');
let newUrlLabel = $state('');
let newSummaryEn = $state('');
let newSummaryFi = $state('');
let newPublished = $state(true);
let newStackReset = $state(0);
</script>

<svelte:head>
	<title>Projects &amp; Images — Admin</title>
</svelte:head>

<section class="stack">
	<h1 class="stage-h2">Projects &amp; Uploaded Screenshots</h1>

	{#if !data.sections.projects}
		<div class="stage-banner info" role="note">
			<span>
				Projects &amp; Images is currently hidden on the public site (<code>/projects</code> returns
				404). Edits here stay private until re-enabled in
				<a href="/admin#public-sections">Profile &amp; Intro</a>.
			</span>
		</div>
	{/if}

	<AdminFeedbackBanner {feedback} {actionForm} />

	{#each data.projects as project, index (project.id)}
		<ProjectCardEditor
			{project}
			{index}
			total={data.projects.length}
			techCatalog={data.techCatalog}
			confirmAction={confirm.enhance}
			onFeedback={(fb) => (feedback = fb)}
		/>
	{/each}

	<article class="card">
		<h2 class="sub-h2"><PlusIcon width={16} height={16} aria-hidden="true" /> Add New Project</h2>
		<form
			method="POST"
			action="?/createProject"
			class="grid"
			use:enhance={createAdminFormEnhance<{
				error?: string;
				createErrors?: { id?: string; title?: string; url?: string };
			}>({
				fallbackError: 'Could not create project. Please try again.',
				reset: 'on-success',
				setSaving: (active) => (creating = active),
				onStart: () => {
					createErrors = {};
				},
				onFeedback: (fb) => (feedback = fb),
				onSuccess: () => {
					newId = '';
					newTitle = '';
					newUrl = '';
					newUrlLabel = '';
					newSummaryEn = '';
					newSummaryFi = '';
					newPublished = true;
					newStackReset += 1;
				},
				onFailure: (d) => {
					createErrors = d?.createErrors ?? {};
				}
			})}
		>
			<div class="four-col">
				<div class="field">
					<label for="new-id">Slug ID (lowercase)</label>
					<input
						id="new-id"
						name="id"
						placeholder="my-project"
						required
						pattern="[a-z0-9-]+"
						aria-invalid={createErrors.id ? 'true' : undefined}
						bind:value={newId}
					/>
					{#if createErrors.id}<span class="field-error">{createErrors.id}</span>{/if}
				</div>
				<div class="field">
					<label for="new-title">Title</label>
					<input
						id="new-title"
						name="title"
						bind:value={newTitle}
						aria-invalid={createErrors.title ? 'true' : undefined}
						required
					/>
					{#if createErrors.title}<span class="field-error">{createErrors.title}</span>{/if}
				</div>
				<div class="field">
					<label for="new-url">URL (optional)</label>
					<input
						id="new-url"
						name="url"
						type="url"
						placeholder="https://..."
						aria-invalid={createErrors.url ? 'true' : undefined}
						bind:value={newUrl}
					/>
					{#if createErrors.url}<span class="field-error">{createErrors.url}</span>{/if}
				</div>
				<div class="field">
					<label for="new-url-label">URL Label (optional)</label>
					<input
						id="new-url-label"
						name="urlLabel"
						type="text"
						placeholder="example.com"
						bind:value={newUrlLabel}
					/>
				</div>
			</div>
			<div class="two-col">
				<div class="field">
					<label for="new-en">Summary (EN)</label>
					<textarea id="new-en" name="summaryEn" rows="2" bind:value={newSummaryEn} required></textarea>
				</div>
				<div class="field">
					<label for="new-fi">Summary (FI)</label>
					<textarea id="new-fi" name="summaryFi" rows="2" bind:value={newSummaryFi} required></textarea>
				</div>
			</div>
			<TechStackEditor
				idPrefix="new-project"
				catalog={data.techCatalog}
				stack={[]}
				resetVersion={newStackReset}
			/>
			<div class="row-head">
				<label class="check-label">
					<input type="checkbox" name="published" bind:checked={newPublished} />
					Published immediately
				</label>
				<button type="submit" class="btn-solid" disabled={creating} aria-busy={creating}>
					Create Project
				</button>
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
