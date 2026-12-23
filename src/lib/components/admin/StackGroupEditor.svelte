<script lang="ts">
import { enhance } from '$app/forms';
import type { StackGroup } from '$lib/schemas/content';
import ArrowDownIcon from '~icons/hugeicons/arrow-down-02';
import ArrowUpIcon from '~icons/hugeicons/arrow-up-02';
import TrashIcon from '~icons/hugeicons/delete-02';
import PlusIcon from '~icons/hugeicons/plus-sign';
import CardMoveControls from './CardMoveControls.svelte';
import { createAdminFormEnhance, createSyncedDraft, runAdminFormSubmit } from './admin-form.svelte';
import type { AdminFeedback, ConfirmEnhance } from './confirm.svelte';
import { moveItem } from './image-order';

interface Props {
	group?: StackGroup;
	formId: string;
	index?: number;
	total?: number;
	isNew?: boolean;
	confirmAction?: ConfirmEnhance;
	onFeedback: (fb: AdminFeedback | null) => void;
}

const {
	group,
	formId,
	index = 0,
	total = 1,
	isNew = false,
	confirmAction,
	onFeedback
}: Props = $props();

interface StackDraft {
	id: string;
	icon: StackGroup['icon'];
	categoryEn: string;
	categoryFi: string;
	entries: StackGroup['entries'];
}

function emptyDraft(): StackDraft {
	return {
		id: '',
		icon: 'monitor',
		categoryEn: '',
		categoryFi: '',
		entries: [{ name: '', tag: '', note: { en: '', fi: '' } }]
	};
}

const draft = createSyncedDraft<StackDraft>(() =>
	group
		? {
				id: group.id,
				icon: group.icon,
				categoryEn: group.category.en,
				categoryFi: group.category.fi,
				entries:
					group.entries.length > 0
						? group.entries
						: [{ name: '', tag: '', note: { en: '', fi: '' } }]
			}
		: emptyDraft()
);

let saving = $state(false);
let idError = $state('');

function addEntry() {
	if (draft.value.entries.length >= 10) return;
	draft.value.entries.push({ name: '', tag: '', note: { en: '', fi: '' } });
}

function removeEntry(entryIndex: number) {
	if (draft.value.entries.length <= 1) return;
	draft.value.entries.splice(entryIndex, 1);
}

function moveEntry(entryIndex: number, delta: -1 | 1) {
	draft.value.entries = moveItem(draft.value.entries, entryIndex, entryIndex + delta);
}
</script>

<article class="card">
	{#if isNew}
		<h2 class="sub-h2"><PlusIcon width={16} height={16} aria-hidden="true" /> Add New Stack Layer</h2>
	{:else if group}
		<div class="row-head">
			<strong>{group.category.en} <code>({group.id})</code></strong>
			<CardMoveControls
				action="?/moveGroup"
				id={group.id}
				label={group.category.en}
				{index}
				{total}
				{onFeedback}
			/>
		</div>
	{/if}

	<form
		method="POST"
		action={isNew ? '?/createGroup' : '?/saveGroup'}
		class="grid"
		use:enhance={createAdminFormEnhance<{ error?: string; createIdError?: string }>({
			fallbackError: 'Could not save stack layer. Please try again.',
			reset: isNew ? 'on-success' : false,
			setSaving: (active) => (saving = active),
			onStart: () => {
				idError = '';
			},
			onFeedback,
			onSuccess: () => {
				if (isNew) {
					draft.reset(emptyDraft());
				}
			},
			onFailure: (data) => {
				idError = data?.createIdError ?? '';
			}
		})}
	>
		{#if !isNew}
			<input type="hidden" name="id" value={draft.value.id} />
		{/if}
		<input type="hidden" name="entries" value={JSON.stringify(draft.value.entries)} />

		<div class={isNew ? 'four-col' : 'three-col'}>
			{#if isNew}
				<div class="field">
					<label for={`${formId}-id`}>Slug ID (lowercase)</label>
					<input
						id={`${formId}-id`}
						name="id"
						placeholder="observability"
						pattern="[a-z0-9-]+"
						aria-invalid={idError ? 'true' : undefined}
						bind:value={draft.value.id}
						required
					/>
					{#if idError}<span class="field-error">{idError}</span>{/if}
				</div>
			{/if}

			<div class="field">
				<label for={`${formId}-cat-en`}>Category (EN)</label>
				<input id={`${formId}-cat-en`} name="categoryEn" bind:value={draft.value.categoryEn} required />
			</div>
			<div class="field">
				<label for={`${formId}-cat-fi`}>Category (FI)</label>
				<input id={`${formId}-cat-fi`} name="categoryFi" bind:value={draft.value.categoryFi} required />
			</div>
			<div class="field">
				<label for={`${formId}-icon`}>Icon</label>
				<select id={`${formId}-icon`} name="icon" bind:value={draft.value.icon}>
					<option value="monitor">monitor</option>
					<option value="server">server</option>
					<option value="database">database</option>
					<option value="shield">shield</option>
				</select>
			</div>
		</div>

		<fieldset class="fieldset-box">
			<legend>Entries ({draft.value.entries.length}/10)</legend>

			{#each draft.value.entries as entry, i (i)}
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
						{#if draft.value.entries.length > 1}
							<div class="btn-row">
								<button
									type="button"
									class="btn-ghost tiny"
									disabled={i === 0}
									aria-label={`Move entry ${i + 1} up`}
									onclick={() => moveEntry(i, -1)}
								>
									<ArrowUpIcon width={13} height={13} aria-hidden="true" />
									<span>Up</span>
								</button>
								<button
									type="button"
									class="btn-ghost tiny"
									disabled={i === draft.value.entries.length - 1}
									aria-label={`Move entry ${i + 1} down`}
									onclick={() => moveEntry(i, 1)}
								>
									<ArrowDownIcon width={13} height={13} aria-hidden="true" />
									<span>Down</span>
								</button>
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

			{#if draft.value.entries.length < 10}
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
					title: `Delete "${draft.value.categoryEn || group?.category.en || draft.value.id}" layer?`,
					message: 'This permanently removes this stack layer and all of its entries.'
				}),
				() =>
					runAdminFormSubmit({
						fallbackError: 'Could not delete stack layer.',
						reset: true,
						onFeedback
					})
			)}
		>
			<input type="hidden" name="id" value={draft.value.id} />
			<button type="submit" class="btn-ghost tiny">
				<TrashIcon width={13} height={13} aria-hidden="true" />
				Delete layer
			</button>
		</form>
	{/if}
</article>
