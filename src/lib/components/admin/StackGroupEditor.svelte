<script lang="ts">
import { enhance } from '$app/forms';
import type { StackGroup } from '$lib/schemas/content';
import TrashIcon from '~icons/hugeicons/delete-02';
import PlusIcon from '~icons/hugeicons/plus-sign';
import {
	type AdminFeedback,
	type ConfirmEnhance,
	getUnexpectedActionError
} from './confirm.svelte';

interface Props {
	group?: StackGroup;
	formId: string;
	defaultSortOrder?: number;
	isNew?: boolean;
	confirmAction?: ConfirmEnhance;
	onFeedback: (fb: AdminFeedback | null) => void;
}

const {
	group,
	formId,
	defaultSortOrder = 0,
	isNew = false,
	confirmAction,
	onFeedback
}: Props = $props();

function cloneEntries(source: StackGroup['entries'] | undefined): StackGroup['entries'] {
	if (!source || source.length === 0) {
		return [{ name: '', tag: '', note: { en: '', fi: '' } }];
	}
	return source.map((e) => ({ ...e, note: { ...e.note } }));
}

let id = $derived(group?.id ?? '');
let icon = $derived<StackGroup['icon']>(group?.icon ?? 'monitor');
let categoryEn = $derived(group?.category.en ?? '');
let categoryFi = $derived(group?.category.fi ?? '');
let sortOrder = $derived(group ? group.sortOrder : defaultSortOrder);
// svelte-ignore state_referenced_locally
let entries = $state<StackGroup['entries']>(cloneEntries(group?.entries));
let saving = $state(false);
let idError = $state('');

$effect(() => {
	if (group) {
		entries = cloneEntries(group.entries);
	}
});

function addEntry() {
	if (entries.length >= 10) return;
	entries.push({ name: '', tag: '', note: { en: '', fi: '' } });
}

function removeEntry(index: number) {
	if (entries.length <= 1) return;
	entries.splice(index, 1);
}
</script>

<article class="card">
	{#if isNew}
		<h2 class="sub-h2"><PlusIcon width={16} height={16} aria-hidden="true" /> Add New Stack Layer</h2>
	{/if}

	<form
		method="POST"
		action={isNew ? '?/createGroup' : '?/saveGroup'}
		class="grid"
		use:enhance={() => {
			onFeedback(null);
			idError = '';
			saving = true;
			return async ({ result, update }) => {
				saving = false;
				const unexpectedErr = getUnexpectedActionError(
					result,
					'Could not save stack layer. Please try again.'
				);
				if (unexpectedErr) {
					onFeedback({ error: unexpectedErr });
					return;
				}
				const reset = isNew && result.type === 'success';
				await update({ reset });
				if (reset) {
					id = '';
					icon = 'monitor';
					categoryEn = '';
					categoryFi = '';
					entries = cloneEntries(undefined);
				}
				if (result.type === 'success' && result.data) {
					onFeedback(result.data as AdminFeedback);
				} else if (result.type === 'failure' && result.data) {
					const data = result.data as { error?: string; createIdError?: string };
					idError = data.createIdError ?? '';
					if (data.error) onFeedback({ error: data.error });
				}
			};
		}}
	>
		{#if !isNew}
			<input type="hidden" name="id" value={id} />
		{/if}
		<input type="hidden" name="entries" value={JSON.stringify(entries)} />

		<div class={isNew ? 'five-col' : 'four-col'}>
			{#if isNew}
				<div class="field">
					<label for={`${formId}-id`}>Slug ID (lowercase)</label>
					<input
						id={`${formId}-id`}
						name="id"
						placeholder="observability"
						pattern="[a-z0-9-]+"
						aria-invalid={idError ? 'true' : undefined}
						bind:value={id}
						required
					/>
					{#if idError}<span class="field-error">{idError}</span>{/if}
				</div>
			{/if}

			<div class="field">
				<label for={`${formId}-cat-en`}>Category (EN)</label>
				<input id={`${formId}-cat-en`} name="categoryEn" bind:value={categoryEn} required />
			</div>
			<div class="field">
				<label for={`${formId}-cat-fi`}>Category (FI)</label>
				<input id={`${formId}-cat-fi`} name="categoryFi" bind:value={categoryFi} required />
			</div>
			<div class="field">
				<label for={`${formId}-icon`}>Icon</label>
				<select id={`${formId}-icon`} name="icon" bind:value={icon}>
					<option value="monitor">monitor</option>
					<option value="server">server</option>
					<option value="database">database</option>
					<option value="shield">shield</option>
				</select>
			</div>
			<div class="field">
				<label for={`${formId}-order`}>Order</label>
				<input id={`${formId}-order`} name="sortOrder" type="number" min="0" bind:value={sortOrder} />
			</div>
		</div>

		<fieldset class="fieldset-box">
			<legend>Entries ({entries.length}/10)</legend>

			{#each entries as entry, i (i)}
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
						{#if entries.length > 1}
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

			{#if entries.length < 10}
				<div class="btn-row">
					<button type="button" class="btn-ghost tiny" onclick={addEntry}>
						<PlusIcon width={13} height={13} aria-hidden="true" />
						<span>Add Entry</span>
					</button>
				</div>
			{/if}
		</fieldset>

		<div class="btn-row">
			<button type="submit" class="btn-solid" disabled={saving} aria-busy={saving}>
				{isNew ? 'Create Layer' : 'Save Layer'}
			</button>
		</div>
	</form>

	{#if !isNew && confirmAction}
		<form
			method="POST"
			action="?/deleteGroup"
			class="btn-row"
			use:enhance={confirmAction(
				() => ({
					title: `Delete "${categoryEn || group?.category.en || id}" layer?`,
					message: 'This permanently removes this stack layer and all of its entries.'
				}),
				() => {
					onFeedback(null);
					return async ({ result, update }) => {
						const unexpectedErr = getUnexpectedActionError(result, 'Could not delete stack layer.');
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
			<input type="hidden" name="id" value={id} />
			<button type="submit" class="btn-ghost tiny">
				<TrashIcon width={13} height={13} aria-hidden="true" />
				Delete layer
			</button>
		</form>
	{/if}
</article>
