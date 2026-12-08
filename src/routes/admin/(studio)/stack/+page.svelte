<script lang="ts">
import ConfirmDialog from '$lib/components/ConfirmDialog.svelte';
import StackGroupEditor from '$lib/components/admin/StackGroupEditor.svelte';
import { type AdminFeedback, createConfirmState } from '$lib/components/admin/confirm.svelte';
import CheckIcon from '~icons/hugeicons/tick-02';
import type { ActionData, PageData } from './$types';

const { data, form: actionForm }: { data: PageData; form: ActionData } = $props();
const confirm = createConfirmState();
let feedback = $state<AdminFeedback | null>(null);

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
		<div class="stage-banner info" role="note">
			<span>
				Tech Stack is currently hidden on the public site (<code>/stack</code> returns 404). Edits
				here stay private until re-enabled in
				<a href="/admin#public-sections">Profile &amp; Intro</a>.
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

	{#each data.stack as group (group.id)}
		<StackGroupEditor
			{group}
			formId={group.id}
			confirmAction={confirm.enhance}
			onFeedback={(fb) => (feedback = fb)}
		/>
	{/each}

	<StackGroupEditor
		formId="new-stack-group"
		defaultSortOrder={data.stack.length}
		isNew
		onFeedback={(fb) => (feedback = fb)}
	/>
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
