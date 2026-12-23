<script lang="ts">
import { enhance } from '$app/forms';
import AdminFeedbackBanner from '$lib/components/admin/AdminFeedbackBanner.svelte';
import HighlightsEditor from '$lib/components/admin/HighlightsEditor.svelte';
import SectionVisibilityCard from '$lib/components/admin/SectionVisibilityCard.svelte';
import { createAdminFormEnhance, createSyncedDraft } from '$lib/components/admin/admin-form.svelte';
import type { AdminFeedback } from '$lib/components/admin/confirm.svelte';
import type { ActionData, PageData } from './$types';

const { data, form: actionForm }: { data: PageData; form: ActionData } = $props();

const draft = createSyncedDraft(() => ({
	name: data.profile.name,
	emailEn: data.profile.email.en,
	emailFi: data.profile.email.fi,
	githubUrl: data.profile.githubUrl,
	linkedinUrl: data.profile.linkedinUrl,
	roleEn: data.profile.role.en,
	roleFi: data.profile.role.fi,
	statementEn: data.profile.statement.en,
	statementFi: data.profile.statement.fi,
	introEnText: data.profile.introEnText,
	introFiText: data.profile.introFiText,
	highlights: data.profile.highlights
}));

let saving = $state(false);
let feedback = $state<AdminFeedback | null>(null);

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
</script>

<svelte:head>
	<title>Profile &amp; Intro — Admin</title>
</svelte:head>

<section class="panel">
	<div class="head">
		<h1 class="stage-h2">Identity &amp; Overview Copy</h1>
		<span class="stamp">lastmod: {formattedLastmod}</span>
	</div>

	<AdminFeedbackBanner {feedback} {actionForm} />

	<SectionVisibilityCard sections={data.sections} onFeedback={(fb) => (feedback = fb)} />

	<form
		method="POST"
		action="?/saveProfile"
		class="card"
		use:enhance={createAdminFormEnhance({
			fallbackError: 'Could not save profile changes. Please try again.',
			setSaving: (active) => (saving = active),
			onFeedback: (fb) => (feedback = fb)
		})}
	>
		<div class="field">
			<label for="name">Name</label>
			<input id="name" name="name" type="text" bind:value={draft.value.name} required />
		</div>

		<div class="two-col">
			<div class="field">
				<label for="emailEn">Public Email (EN)</label>
				<input id="emailEn" name="emailEn" type="email" bind:value={draft.value.emailEn} required />
			</div>
			<div class="field">
				<label for="emailFi">Public Email (FI)</label>
				<input id="emailFi" name="emailFi" type="email" bind:value={draft.value.emailFi} required />
			</div>
		</div>

		<div class="two-col">
			<div class="field">
				<label for="githubUrl">GitHub URL</label>
				<input id="githubUrl" name="githubUrl" type="url" bind:value={draft.value.githubUrl} required />
			</div>
			<div class="field">
				<label for="linkedinUrl">LinkedIn URL</label>
				<input id="linkedinUrl" name="linkedinUrl" type="url" bind:value={draft.value.linkedinUrl} required />
			</div>
		</div>

		<div class="two-col">
			<div class="field">
				<label for="roleEn">Role (EN)</label>
				<input id="roleEn" name="roleEn" type="text" bind:value={draft.value.roleEn} required />
			</div>
			<div class="field">
				<label for="roleFi">Role (FI)</label>
				<input id="roleFi" name="roleFi" type="text" bind:value={draft.value.roleFi} required />
			</div>
		</div>

		<div class="two-col">
			<div class="field">
				<label for="statementEn">Lead Statement (EN)</label>
				<textarea
					id="statementEn"
					name="statementEn"
					rows="3"
					bind:value={draft.value.statementEn}
					required
				></textarea>
			</div>
			<div class="field">
				<label for="statementFi">Lead Statement (FI)</label>
				<textarea
					id="statementFi"
					name="statementFi"
					rows="3"
					bind:value={draft.value.statementFi}
					required
				></textarea>
			</div>
		</div>

		<div class="two-col">
			<div class="field">
				<label for="introEn">Intro Paragraphs (EN — blank line separates paragraphs)</label>
				<textarea id="introEn" name="introEn" rows="6" bind:value={draft.value.introEnText} required></textarea>
			</div>
			<div class="field">
				<label for="introFi">Intro Paragraphs (FI — blank line separates paragraphs)</label>
				<textarea id="introFi" name="introFi" rows="6" bind:value={draft.value.introFiText} required></textarea>
			</div>
		</div>

		<HighlightsEditor bind:items={draft.value.highlights} />

		<div class="btn-row">
			<button type="submit" class="btn-solid" disabled={saving} aria-busy={saving}>
				Publish Profile Changes
			</button>
		</div>
	</form>
</section>
