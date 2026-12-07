<script lang="ts">
import ConfirmDialog from '$lib/components/ConfirmDialog.svelte';
import StackGroupEditor from '$lib/components/admin/StackGroupEditor.svelte';
import { createConfirmState } from '$lib/components/admin/confirm.svelte';
import CheckIcon from '~icons/hugeicons/tick-02';
import type { ActionData, PageData } from './$types';

const { data, form: actionForm }: { data: PageData; form: ActionData } = $props();
const confirm = createConfirmState();
let feedback = $state<App.Superforms.Message | null>(null);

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
	<title>Tech Stack — Admin</title>
</svelte:head>

<section class="stack">
	<h1 class="stage-h2">Architecture Layers &amp; Entries</h1>

	{#if !data.sections.stack}
		<div class="banner info" role="note">
			<span>
				Tech Stack is currently hidden on the public site (<code>/stack</code> returns 404). Edits
				here stay private until re-enabled in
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

	{#each data.stack as group, i (group.id)}
		{#if data.groupForms[i]}
			<StackGroupEditor
				groupForm={data.groupForms[i]}
				formId={group.id}
				confirmAction={confirm.enhance}
				onFeedback={(fb) => (feedback = fb)}
			/>
		{/if}
	{/each}

	<StackGroupEditor
		groupForm={data.createForm}
		formId="new-stack-group"
		isNew
		onFeedback={(fb) => (feedback = fb)}
	/>
</section>

<ConfirmDialog
	open={confirm.pending !== null}
	title={confirm.pending?.title ?? ''}
	message={confirm.pending?.message ?? ''}
	onConfirm={confirm.confirm}
	onCancel={confirm.cancel}
/>
