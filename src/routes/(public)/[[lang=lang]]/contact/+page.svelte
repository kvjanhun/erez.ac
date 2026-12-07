<script lang="ts">
import { UI_COPY } from '$lib/i18n/ui';
import { superForm } from 'sveltekit-superforms';
import MailIcon from '~icons/hugeicons/mail-01';
import SendIcon from '~icons/hugeicons/sent';
import CheckIcon from '~icons/hugeicons/tick-02';
import type { PageData } from './$types';

const { data }: { data: PageData } = $props();
const copy = $derived(UI_COPY[data.locale]);
const pageTitle = $derived(`${copy.seo.contactPrefix} — ${data.content.profile.name}`);
const publicEmail = $derived(data.content.profile.email[data.locale]);

// svelte-ignore state_referenced_locally
const { form, errors, message, submitting, enhance } = superForm(data.form);
</script>

<svelte:head>
	<title>{pageTitle}</title>
	<meta property="og:title" content={pageTitle} />
</svelte:head>

<section aria-labelledby="contact-heading">
	<p class="stage-kicker">{copy.contact.kicker}</p>
	<h2 id="contact-heading" class="stage-h2">{copy.contact.heading}</h2>

	<div class="msg-shell">
		<div class="channel-banner">
			<MailIcon width={18} height={18} aria-hidden="true" />
			<span>{copy.contact.routeNotePrefix} {publicEmail}</span>
		</div>

		{#if $message?.ok}
			<div class="feedback ok" role="status" aria-live="polite">
				<CheckIcon width={16} height={16} aria-hidden="true" />
				<span>{copy.contact.success}</span>
			</div>
		{/if}

		{#if $message?.error}
			<div class="feedback err" role="alert">
				<span>{$message.error}</span>
			</div>
		{/if}

		<form
			method="POST"
			class="msg-form"
			aria-labelledby="contact-heading"
			data-form-type="other"
			use:enhance
		>
			<!-- Honeypot anti-spam trap -->
			<div class="visually-hidden" aria-hidden="true">
				<label for="website">Website</label>
				<input
					id="website"
					name="website"
					type="text"
					tabindex="-1"
					autocomplete="off"
					data-1p-ignore
					data-lpignore="true"
					data-bwignore
					bind:value={$form.website}
				/>
			</div>

			<div class="form-row">
				<div class="field">
					<label for="contact-sender-name">{copy.contact.nameLabel}</label>
					<input
						id="contact-sender-name"
						name="name"
						type="text"
						autocomplete="section-contact name"
						data-1p-ignore
						data-lpignore="true"
						data-bwignore
						required
						aria-invalid={$errors.name ? 'true' : undefined}
						aria-describedby={$errors.name ? 'name-err' : undefined}
						bind:value={$form.name}
					/>
					{#if $errors.name}
						<span id="name-err" class="field-err">{$errors.name[0]}</span>
					{/if}
				</div>

				<div class="field">
					<label for="contact-reply-email">{copy.contact.emailLabel}</label>
					<input
						id="contact-reply-email"
						name="email"
						type="email"
						autocomplete="section-contact email"
						autocorrect="off"
						autocapitalize="none"
						spellcheck="false"
						data-1p-ignore
						data-lpignore="true"
						data-bwignore
						required
						aria-invalid={$errors.email ? 'true' : undefined}
						aria-describedby={$errors.email ? 'email-err' : undefined}
						bind:value={$form.email}
					/>
					{#if $errors.email}
						<span id="email-err" class="field-err">{$errors.email[0]}</span>
					{/if}
				</div>
			</div>

			<div class="field">
				<label for="contact-message-body">{copy.contact.messageLabel}</label>
				<span class="field-hint" id="msg-hint">{copy.contact.messageHint}</span>
				<textarea
					id="contact-message-body"
					name="message"
					rows="5"
					aria-invalid={$errors.message ? 'true' : undefined}
					aria-describedby={$errors.message ? 'msg-hint msg-err' : 'msg-hint'}
					data-1p-ignore
					data-lpignore="true"
					data-bwignore
					required
					bind:value={$form.message}
				></textarea>
				{#if $errors.message}
					<span id="msg-err" class="field-err">{$errors.message[0]}</span>
				{/if}
			</div>

			<div class="form-foot">
				<span class="direct-note">{publicEmail}</span>
				<button type="submit" class="btn-solid" disabled={$submitting}>
					<SendIcon width={15} height={15} aria-hidden="true" />
					<span>{$submitting ? copy.contact.sending : copy.contact.submit}</span>
				</button>
			</div>
		</form>
	</div>
</section>

<style>
	.msg-shell {
		margin-block-start: 1.5rem;
		background: var(--surface);
		border: 1px solid var(--border);
		border-radius: 12px;
		padding: clamp(1.25rem, 3vw, 2rem);
		display: grid;
		gap: 1.25rem;
	}

	.channel-banner {
		display: inline-flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0.65rem 0.9rem;
		background: var(--tint);
		border-radius: 8px;
		font-family: var(--font-mono);
		font-size: 0.76rem;
		color: var(--ink);
	}

	.feedback {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.75rem 0.95rem;
		border-radius: 8px;
		font-size: 0.9rem;
	}

	.feedback.ok {
		background: color-mix(in oklab, var(--status-ok) 14%, transparent);
		border: 1px solid var(--status-ok);
		color: var(--ink);
	}

	.feedback.err {
		background: color-mix(in oklab, var(--status-err) 14%, transparent);
		border: 1px solid var(--status-err);
		color: var(--ink);
	}

	.msg-form {
		display: grid;
		gap: 1.1rem;
	}

	.form-row {
		display: grid;
		grid-template-columns: 1fr;
		gap: 1rem;
	}

	@media (min-width: 38rem) {
		.form-row {
			grid-template-columns: 1fr 1fr;
		}
	}

	.field {
		display: grid;
		gap: 0.35rem;
	}

	.field label {
		font-family: var(--font-mono);
		font-size: 0.72rem;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--ink-muted);
	}

	.field-hint {
		font-size: 0.8rem;
		color: var(--ink-muted);
	}

	.field-err {
		font-size: 0.8rem;
		color: var(--status-err);
	}

	.field input,
	.field textarea {
		box-sizing: border-box;
		inline-size: 100%;
		padding: 0.7rem 0.85rem;
		background: var(--bg);
		border: 1px solid var(--border-strong);
		border-radius: 8px;
		font-size: 0.95rem;
	}

	.field :is(input, textarea):user-invalid,
	.field :is(input, textarea)[aria-invalid='true'] {
		border-color: var(--status-err);
	}

	.form-foot {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 1rem;
		padding-block-start: 0.25rem;
	}

	.direct-note {
		font-family: var(--font-mono);
		font-size: 0.75rem;
		color: var(--ink-muted);
	}
</style>
