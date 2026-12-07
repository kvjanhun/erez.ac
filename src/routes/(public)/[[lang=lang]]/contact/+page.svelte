<script lang="ts">
import {
	consumeAltchaPayload,
	prefetchAltchaChallenge,
	resetAltchaClientCache
} from '$lib/client/altcha';
import { resetNativeForm } from '$lib/client/forms';
import { UI_COPY, localePath } from '$lib/i18n/ui';
import {
	CONTACT_MAX_LENGTH,
	CONTACT_MIN_LENGTH,
	MESSAGE_MAX_LENGTH,
	MESSAGE_MIN_LENGTH,
	NAME_MAX_LENGTH
} from '$lib/messaging/contact';
import { superForm } from 'sveltekit-superforms';
import SendIcon from '~icons/hugeicons/sent';
import CheckIcon from '~icons/hugeicons/tick-02';
import type { PageData } from './$types';

const { data }: { data: PageData } = $props();
const copy = $derived(UI_COPY[data.locale]);

let verifying = $state(false);
let clientError = $state('');

// svelte-ignore state_referenced_locally
const { form, errors, message, submitting, enhance } = superForm(data.form, {
	onSubmit: async ({ formData, cancel }) => {
		clientError = '';
		verifying = true;
		try {
			const payload = await consumeAltchaPayload();
			formData.set('altcha', payload);
		} catch {
			resetAltchaClientCache();
			clientError = copy.contact.verifyFailed;
			cancel();
		} finally {
			verifying = false;
		}
	},
	onUpdate: ({ form: updatedForm, result, formElement }) => {
		if (result.type === 'success' && updatedForm.valid) {
			resetNativeForm(formElement);
		}
	},
	onError: () => {
		resetAltchaClientCache();
		clientError = copy.contact.sendFailed;
	}
});

const messageLength = $derived($form.message.length);
const nearLimit = $derived(messageLength >= MESSAGE_MAX_LENGTH - 50);
const isBusy = $derived(verifying || $submitting);
const alertError = $derived(clientError || $message?.error || '');

function handleFieldInteraction() {
	prefetchAltchaChallenge();
}
</script>

<section class="stage-stack" aria-labelledby="contact-heading">
	<h1 id="contact-heading" class="stage-h2">{copy.contact.heading}</h1>

	<div class="stage-card msg-shell">
		{#if $message?.ok}
			<div class="stage-banner ok" role="status" aria-live="polite">
				<CheckIcon width={16} height={16} aria-hidden="true" />
				<span>{copy.contact.success}</span>
			</div>
		{/if}

		{#if alertError}
			<div class="stage-banner err" role="alert">
				<span>{alertError}</span>
			</div>
		{/if}

		<form
			method="POST"
			class="msg-form"
			aria-labelledby="contact-heading"
			data-form-type="other"
			onfocusin={handleFieldInteraction}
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
						maxlength={NAME_MAX_LENGTH}
						autocomplete="section-contact name"
						enterkeyhint="next"
						data-1p-ignore
						data-lpignore="true"
						data-bwignore
						aria-invalid={$errors.name ? 'true' : 'false'}
						aria-describedby={$errors.name ? 'name-err' : undefined}
						bind:value={$form.name}
					/>
					{#if $errors.name}
						<span id="name-err" class="field-err">{$errors.name[0]}</span>
					{/if}
				</div>

				<div class="field">
					<label for="contact-reply-channel">
						{copy.contact.contactLabel} <span class="req-mark" aria-hidden="true">*</span>
					</label>
					<span class="field-hint" id="contact-hint">{copy.contact.contactHint}</span>
					<input
						id="contact-reply-channel"
						name="contact"
						type="text"
						minlength={CONTACT_MIN_LENGTH}
						maxlength={CONTACT_MAX_LENGTH}
						autocomplete="section-contact email"
						autocorrect="off"
						autocapitalize="none"
						spellcheck="false"
						enterkeyhint="next"
						data-1p-ignore
						data-lpignore="true"
						data-bwignore
						required
						aria-invalid={$errors.contact ? 'true' : 'false'}
						aria-describedby={$errors.contact ? 'contact-hint contact-err' : 'contact-hint'}
						bind:value={$form.contact}
					/>
					{#if $errors.contact}
						<span id="contact-err" class="field-err">{$errors.contact[0]}</span>
					{/if}
				</div>
			</div>

			<div class="field">
				<label for="contact-message-body">
					{copy.contact.messageLabel} <span class="req-mark" aria-hidden="true">*</span>
				</label>
				<div class="hint-row">
					<span class="field-hint" id="msg-hint">{copy.contact.messageHint}</span>
					<span class="char-counter" class:near-limit={nearLimit} id="msg-counter">
						{messageLength} / {MESSAGE_MAX_LENGTH}
					</span>
				</div>
				<textarea
					id="contact-message-body"
					name="message"
					rows="5"
					minlength={MESSAGE_MIN_LENGTH}
					maxlength={MESSAGE_MAX_LENGTH}
					aria-invalid={$errors.message ? 'true' : 'false'}
					aria-describedby={$errors.message
						? 'msg-hint msg-counter msg-err'
						: 'msg-hint msg-counter'}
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
				<button type="submit" class="btn-solid" disabled={isBusy}>
					<SendIcon width={15} height={15} aria-hidden="true" />
					<span>
						{#if verifying}
							{copy.contact.verifying}
						{:else if $submitting}
							{copy.contact.sending}
						{:else}
							{copy.contact.submit}
						{/if}
					</span>
				</button>
			</div>

			<p class="privacy-note">
				{copy.contact.privacySummary}
				<a href={localePath('/privacy', data.locale)} class="privacy-link">
					{copy.contact.privacyLink}
				</a>.
			</p>
		</form>
	</div>
</section>

<style>
	.msg-shell {
		display: grid;
		gap: 1.25rem;
	}

	.msg-form {
		display: grid;
		gap: 1.1rem;
	}

	.form-row {
		display: grid;
		grid-template-columns: 1fr;
		gap: 1.1rem;
	}

	.field {
		display: grid;
		gap: 0.35rem;
	}

	.hint-row {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: baseline;
		gap: 0.35rem 0.75rem;
	}

	.field label {
		font-family: var(--font-mono);
		font-size: 0.72rem;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--ink-muted);
	}

	.req-mark {
		color: var(--accent-on-surface);
	}

	.char-counter {
		font-family: var(--font-mono);
		font-size: 0.72rem;
		color: var(--ink-muted);
		font-variant-numeric: tabular-nums;
	}

	.char-counter.near-limit {
		color: var(--accent-on-surface);
		font-weight: 600;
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
		background: var(--surface-recessed);
		border: 1px solid var(--border-strong);
		border-radius: var(--radius-control);
		font-size: max(1rem, 0.95rem);
		min-block-size: 44px;
	}

	.field textarea {
		resize: vertical;
	}

	.field :is(input, textarea):user-invalid,
	.field :is(input, textarea)[aria-invalid='true'] {
		border-color: var(--status-err);
	}

	.form-foot {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-start;
		align-items: center;
		gap: 1rem;
		padding-block-start: 0.25rem;
	}

	.privacy-note {
		font-size: 0.82rem;
		line-height: 1.5;
		color: var(--ink-muted);
	}

	.privacy-link {
		color: var(--ink);
		text-underline-offset: 3px;
		text-decoration-thickness: 1px;
		transition: color 0.14s ease;
	}

	.privacy-link:hover {
		color: var(--accent-on-surface);
	}
</style>
