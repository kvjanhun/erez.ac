<script lang="ts">
import ConfirmDialog from '$lib/components/ConfirmDialog.svelte';
import AdminFeedbackBanner from '$lib/components/admin/AdminFeedbackBanner.svelte';
import StackGroupEditor from '$lib/components/admin/StackGroupEditor.svelte';
import { type AdminFeedback, createConfirmState } from '$lib/components/admin/confirm.svelte';
import type { ActionData, PageData } from './$types';

const { data, form: actionForm }: { data: PageData; form: ActionData } = $props();
const confirm = createConfirmState();
let feedback = $state<AdminFeedback | null>(null);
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

	<AdminFeedbackBanner {feedback} {actionForm} />

	{#each data.stack as group, index (group.id)}
		<StackGroupEditor
			{group}
			formId={group.id}
			{index}
			total={data.stack.length}
			confirmAction={confirm.enhance}
			onFeedback={(fb) => (feedback = fb)}
		/>
	{/each}

	<StackGroupEditor formId="new-stack-group" isNew onFeedback={(fb) => (feedback = fb)} />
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
