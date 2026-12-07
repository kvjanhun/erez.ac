<script lang="ts">
import HighlightsEditor from '$lib/components/admin/HighlightsEditor.svelte';
import SectionVisibilityCard from '$lib/components/admin/SectionVisibilityCard.svelte';
import { superForm } from 'sveltekit-superforms';
import CheckIcon from '~icons/hugeicons/tick-02';
import type { ActionData, PageData } from './$types';

const { data, form: actionForm }: { data: PageData; form: ActionData } = $props();

let sectionFeedback = $state<{ saved?: string; error?: string; updatedAt?: string } | null>(null);

// svelte-ignore state_referenced_locally
const { form, errors, message, submitting, enhance } = superForm(data.form, {
	dataType: 'json',
	resetForm: false,
	onSubmit() {
		sectionFeedback = null;
	}
});

const updatedAt = $derived(
	sectionFeedback?.updatedAt ??
		(actionForm && 'updatedAt' in actionForm ? actionForm.updatedAt : undefined) ??
		$message?.updatedAt ??
		data.updatedAt
);
const savedBanner = $derived(
	sectionFeedback?.saved ??
		(actionForm && 'saved' in actionForm ? actionForm.saved : undefined) ??
		$message?.saved
);
const firstError = $derived(
	sectionFeedback?.error ??
		$message?.error ??
		$errors.name?.[0] ??
		$errors.email?.en?.[0] ??
		$errors.email?.fi?.[0] ??
		$errors.githubUrl?.[0] ??
		$errors.linkedinUrl?.[0] ??
		$errors.role?.en?.[0] ??
		$errors.role?.fi?.[0] ??
		$errors.statement?.en?.[0] ??
		$errors.statement?.fi?.[0] ??
		$errors.introEnText?.[0] ??
		$errors.introFiText?.[0]
);
</script>

<svelte:head>
	<title>Profile &amp; Intro — Admin</title>
</svelte:head>

<section class="panel">
	<div class="head">
		<h1 class="stage-h2">Identity &amp; Overview Copy</h1>
		<span class="stamp">lastmod: {updatedAt.slice(0, 19).replace('T', ' ')}Z</span>
	</div>

	{#if savedBanner}
		<div class="banner ok" role="status" aria-live="polite">
			<CheckIcon width={16} height={16} aria-hidden="true" />
			<span>{savedBanner}</span>
		</div>
	{/if}

	{#if firstError}
		<div class="banner err" role="alert">{firstError}</div>
	{/if}

	<SectionVisibilityCard sections={data.sections} onFeedback={(fb) => (sectionFeedback = fb)} />

	<form method="POST" action="?/saveProfile" class="card" use:enhance>
		<div class="field">
			<label for="name">Name</label>
			<input id="name" name="name" type="text" bind:value={$form.name} required />
		</div>

		<div class="two-col">
			<div class="field">
				<label for="emailEn">Public Email (EN)</label>
				<input id="emailEn" name="emailEn" type="email" bind:value={$form.email.en} required />
			</div>
			<div class="field">
				<label for="emailFi">Public Email (FI)</label>
				<input id="emailFi" name="emailFi" type="email" bind:value={$form.email.fi} required />
			</div>
		</div>

		<div class="two-col">
			<div class="field">
				<label for="githubUrl">GitHub URL</label>
				<input id="githubUrl" name="githubUrl" type="url" bind:value={$form.githubUrl} required />
			</div>
			<div class="field">
				<label for="linkedinUrl">LinkedIn URL</label>
				<input id="linkedinUrl" name="linkedinUrl" type="url" bind:value={$form.linkedinUrl} required />
			</div>
		</div>

		<div class="two-col">
			<div class="field">
				<label for="roleEn">Role (EN)</label>
				<input id="roleEn" name="roleEn" type="text" bind:value={$form.role.en} required />
			</div>
			<div class="field">
				<label for="roleFi">Role (FI)</label>
				<input id="roleFi" name="roleFi" type="text" bind:value={$form.role.fi} required />
			</div>
		</div>

		<div class="two-col">
			<div class="field">
				<label for="statementEn">Lead Statement (EN)</label>
				<textarea id="statementEn" name="statementEn" rows="3" bind:value={$form.statement.en} required></textarea>
			</div>
			<div class="field">
				<label for="statementFi">Lead Statement (FI)</label>
				<textarea id="statementFi" name="statementFi" rows="3" bind:value={$form.statement.fi} required></textarea>
			</div>
		</div>

		<div class="two-col">
			<div class="field">
				<label for="introEn">Intro Paragraphs (EN — blank line separates paragraphs)</label>
				<textarea id="introEn" name="introEn" rows="6" bind:value={$form.introEnText} required></textarea>
			</div>
			<div class="field">
				<label for="introFi">Intro Paragraphs (FI — blank line separates paragraphs)</label>
				<textarea id="introFi" name="introFi" rows="6" bind:value={$form.introFiText} required></textarea>
			</div>
		</div>

		<HighlightsEditor bind:items={$form.highlights} />

		<div class="btn-row">
			<button type="submit" class="btn-solid" disabled={$submitting}>Publish Profile Changes</button>
		</div>
	</form>
</section>
