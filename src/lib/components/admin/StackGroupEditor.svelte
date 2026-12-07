<script lang="ts">
import { enhance as kitEnhance } from '$app/forms';
import { resetNativeForm } from '$lib/client/forms';
import type { StackGroupFormInput } from '$lib/schemas/forms';
import { type SuperValidated, superForm } from 'sveltekit-superforms';
import TrashIcon from '~icons/hugeicons/delete-02';
import PlusIcon from '~icons/hugeicons/plus-sign';
import type { ConfirmEnhance } from './confirm.svelte';

interface Props {
	groupForm: SuperValidated<StackGroupFormInput, App.Superforms.Message>;
	formId: string;
	isNew?: boolean;
	confirmAction?: ConfirmEnhance;
	onFeedback: (fb: App.Superforms.Message) => void;
}

const { groupForm, formId, isNew = false, confirmAction, onFeedback }: Props = $props();

// svelte-ignore state_referenced_locally
const { form, errors, allErrors, submitting, enhance } = superForm(groupForm, {
	id: formId,
	dataType: 'json',
	resetForm: isNew,
	onUpdate({ form: updatedForm, result, formElement }) {
		if (isNew && result.type === 'success' && updatedForm.valid) {
			resetNativeForm(formElement);
		}
	},
	onUpdated({ form: f }) {
		if (f.message) {
			onFeedback(f.message);
		} else if (!f.valid) {
			onFeedback({
				error: $allErrors[0]?.messages[0] ?? 'Please check the form fields and try again.'
			});
		}
	},
	onError({ result }) {
		onFeedback({
			error: result.error?.message || 'Could not save stack layer. Please try again.'
		});
	}
});

function addEntry() {
	if ($form.entries.length >= 10) return;
	$form.entries = [...$form.entries, { name: '', tag: '', note: { en: '', fi: '' } }];
}

function removeEntry(index: number) {
	if ($form.entries.length <= 1) return;
	$form.entries = $form.entries.filter((_, i) => i !== index);
}
</script>

<article class="card">
	{#if isNew}
		<h2 class="sub-h2"><PlusIcon width={16} height={16} aria-hidden="true" /> Add New Stack Layer</h2>
	{/if}

	<form method="POST" action="?/saveGroup" class="grid" use:enhance>
		<div class={isNew ? 'five-col' : 'four-col'}>
			{#if isNew}
				<div class="field">
					<label for={`${formId}-id`}>Slug ID (lowercase)</label>
					<input
						id={`${formId}-id`}
						placeholder="observability"
						pattern="[a-z0-9-]+"
						bind:value={$form.id}
						required
					/>
					{#if $errors.id}<span class="field-error">{$errors.id[0]}</span>{/if}
				</div>
			{/if}

			<div class="field">
				<label for={`${formId}-cat-en`}>Category (EN)</label>
				<input id={`${formId}-cat-en`} bind:value={$form.category.en} required />
			</div>
			<div class="field">
				<label for={`${formId}-cat-fi`}>Category (FI)</label>
				<input id={`${formId}-cat-fi`} bind:value={$form.category.fi} required />
			</div>
			<div class="field">
				<label for={`${formId}-icon`}>Icon</label>
				<select id={`${formId}-icon`} bind:value={$form.icon}>
					<option value="monitor">monitor</option>
					<option value="server">server</option>
					<option value="database">database</option>
					<option value="shield">shield</option>
				</select>
			</div>
			<div class="field">
				<label for={`${formId}-order`}>Order</label>
				<input id={`${formId}-order`} type="number" min="0" bind:value={$form.sortOrder} />
			</div>
		</div>

		<fieldset class="fieldset-box">
			<legend>Entries ({$form.entries.length}/10)</legend>

			{#each $form.entries as entry, i (i)}
				<div class="sub-card">
					<div class="three-col">
						<div class="field">
							<label for={`${formId}-name-${i}`}>Tool Name</label>
							<input id={`${formId}-name-${i}`} bind:value={entry.name} required />
						</div>
						<div class="field">
							<label for={`${formId}-tag-${i}`}>Tag</label>
							<input id={`${formId}-tag-${i}`} bind:value={entry.tag} required />
						</div>
						{#if $form.entries.length > 1}
							<div class="btn-row">
								<button type="button" class="btn-ghost tiny" onclick={() => removeEntry(i)}>
									<TrashIcon width={13} height={13} aria-hidden="true" />
									<span>Remove</span>
								</button>
							</div>
						{/if}
					</div>
					<div class="two-col">
						<div class="field">
							<label for={`${formId}-note-en-${i}`}>Note (EN)</label>
							<input id={`${formId}-note-en-${i}`} bind:value={entry.note.en} required />
						</div>
						<div class="field">
							<label for={`${formId}-note-fi-${i}`}>Note (FI)</label>
							<input id={`${formId}-note-fi-${i}`} bind:value={entry.note.fi} required />
						</div>
					</div>
				</div>
			{/each}

			{#if $form.entries.length < 10}
				<div class="btn-row">
					<button type="button" class="btn-ghost tiny" onclick={addEntry}>
						<PlusIcon width={13} height={13} aria-hidden="true" />
						<span>Add Entry</span>
					</button>
				</div>
			{/if}
		</fieldset>

		<div class="btn-row">
			<button type="submit" class="btn-solid" disabled={$submitting}>
				{isNew ? 'Create Layer' : 'Save Layer'}
			</button>
		</div>
	</form>

	{#if !isNew && confirmAction}
		<form
			method="POST"
			action="?/deleteGroup"
			class="btn-row"
			use:kitEnhance={confirmAction(
				`Delete "${$form.category.en}" layer?`,
				'This permanently removes this stack layer and all of its entries.'
			)}
		>
			<input type="hidden" name="id" value={$form.id} />
			<button type="submit" class="btn-ghost tiny">
				<TrashIcon width={13} height={13} aria-hidden="true" />
				Delete layer
			</button>
		</form>
	{/if}
</article>
