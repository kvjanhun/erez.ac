<script lang="ts">
import { enhance } from '$app/forms';
import HighlightsEditor from '$lib/components/admin/HighlightsEditor.svelte';
import SectionVisibilityCard from '$lib/components/admin/SectionVisibilityCard.svelte';
import { type AdminFeedback, getUnexpectedActionError } from '$lib/components/admin/confirm.svelte';
import type { HighlightItem } from '$lib/schemas/content';
import CheckIcon from '~icons/hugeicons/tick-02';
import type { ActionData, PageData } from './$types';

const { data, form: actionForm }: { data: PageData; form: ActionData } = $props();

function cloneHighlights(items: HighlightItem[]): HighlightItem[] {
	return items.map((h) => ({
		...h,
		title: { ...h.title },
		description: { ...h.description }
	}));
}

let name = $derived(data.profile.name);
let emailEn = $derived(data.profile.email.en);
let emailFi = $derived(data.profile.email.fi);
let githubUrl = $derived(data.profile.githubUrl);
let linkedinUrl = $derived(data.profile.linkedinUrl);
let roleEn = $derived(data.profile.role.en);
let roleFi = $derived(data.profile.role.fi);
let statementEn = $derived(data.profile.statement.en);
let statementFi = $derived(data.profile.statement.fi);
let introEnText = $derived(data.profile.introEnText);
let introFiText = $derived(data.profile.introFiText);
// svelte-ignore state_referenced_locally
let highlights = $state<HighlightItem[]>(cloneHighlights(data.profile.highlights));

let saving = $state(false);
let feedback = $state<AdminFeedback | null>(null);

$effect(() => {
	highlights = cloneHighlights(data.profile.highlights);
});

const updatedAt = $derived(
	feedback?.updatedAt ??
		(actionForm && 'updatedAt' in actionForm ? actionForm.updatedAt : undefined) ??
		data.updatedAt
);
const formattedLastmod = $derived.by(() => {
	const ms = Date.parse(updatedAt);
	const iso = Number.isNaN(ms) ? updatedAt : new Date(ms).toISOString();
	return `${iso.slice(0, 19).replace('T', ' ')}Z`;
});
const savedBanner = $derived(
	feedback?.error
		? undefined
		: (feedback?.saved ?? (actionForm && 'saved' in actionForm ? actionForm.saved : undefined))
);
const firstError = $derived(
	feedback?.error ?? (actionForm && 'error' in actionForm ? actionForm.error : undefined)
);
</script>

<svelte:head>
	<title>Profile &amp; Intro — Admin</title>
</svelte:head>

<section class="panel">
	<div class="head">
		<h1 class="stage-h2">Identity &amp; Overview Copy</h1>
		<span class="stamp">lastmod: {formattedLastmod}</span>
	</div>

	{#if savedBanner}
		<div class="stage-banner ok" role="status" aria-live="polite">
			<CheckIcon width={16} height={16} aria-hidden="true" />
			<span>{savedBanner}</span>
		</div>
	{/if}

	{#if firstError}
		<div class="stage-banner err" role="alert">{firstError}</div>
	{/if}

	<SectionVisibilityCard sections={data.sections} onFeedback={(fb) => (feedback = fb)} />

	<form
		method="POST"
		action="?/saveProfile"
		class="card"
		use:enhance={() => {
			feedback = null;
			saving = true;
			return async ({ result, update }) => {
				saving = false;
				const unexpectedErr = getUnexpectedActionError(
					result,
					'Could not save profile changes. Please try again.'
				);
				if (unexpectedErr) {
					feedback = { error: unexpectedErr };
					return;
				}
				await update({ reset: false });
				if ((result.type === 'success' || result.type === 'failure') && result.data) {
					feedback = result.data as AdminFeedback;
				}
			};
		}}
	>
		<div class="field">
			<label for="name">Name</label>
			<input id="name" name="name" type="text" bind:value={name} required />
		</div>

		<div class="two-col">
			<div class="field">
				<label for="emailEn">Public Email (EN)</label>
				<input id="emailEn" name="emailEn" type="email" bind:value={emailEn} required />
			</div>
			<div class="field">
				<label for="emailFi">Public Email (FI)</label>
				<input id="emailFi" name="emailFi" type="email" bind:value={emailFi} required />
			</div>
		</div>

		<div class="two-col">
			<div class="field">
				<label for="githubUrl">GitHub URL</label>
				<input id="githubUrl" name="githubUrl" type="url" bind:value={githubUrl} required />
			</div>
			<div class="field">
				<label for="linkedinUrl">LinkedIn URL</label>
				<input id="linkedinUrl" name="linkedinUrl" type="url" bind:value={linkedinUrl} required />
			</div>
		</div>

		<div class="two-col">
			<div class="field">
				<label for="roleEn">Role (EN)</label>
				<input id="roleEn" name="roleEn" type="text" bind:value={roleEn} required />
			</div>
			<div class="field">
				<label for="roleFi">Role (FI)</label>
				<input id="roleFi" name="roleFi" type="text" bind:value={roleFi} required />
			</div>
		</div>

		<div class="two-col">
			<div class="field">
				<label for="statementEn">Lead Statement (EN)</label>
				<textarea id="statementEn" name="statementEn" rows="3" bind:value={statementEn} required></textarea>
			</div>
			<div class="field">
				<label for="statementFi">Lead Statement (FI)</label>
				<textarea id="statementFi" name="statementFi" rows="3" bind:value={statementFi} required></textarea>
			</div>
		</div>

		<div class="two-col">
			<div class="field">
				<label for="introEn">Intro Paragraphs (EN — blank line separates paragraphs)</label>
				<textarea id="introEn" name="introEn" rows="6" bind:value={introEnText} required></textarea>
			</div>
			<div class="field">
				<label for="introFi">Intro Paragraphs (FI — blank line separates paragraphs)</label>
				<textarea id="introFi" name="introFi" rows="6" bind:value={introFiText} required></textarea>
			</div>
		</div>

		<HighlightsEditor bind:items={highlights} />

		<div class="btn-row">
			<button type="submit" class="btn-solid" disabled={saving} aria-busy={saving}>
				Publish Profile Changes
			</button>
		</div>
	</form>
</section>
