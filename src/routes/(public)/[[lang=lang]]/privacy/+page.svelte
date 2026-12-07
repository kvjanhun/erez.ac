<script lang="ts">
import { localePath, pickLocale } from '$lib/i18n/ui';
import { buildSafeMailtoHref } from '$lib/messaging/contact';
import { PRIVACY_COPY } from '$lib/notices/privacy';
import ArrowUpRightIcon from '~icons/hugeicons/arrow-up-right-01';
import type { PageData } from './$types';

const { data }: { data: PageData } = $props();
const copy = $derived(PRIVACY_COPY[data.locale]);
const profile = $derived(data.content.profile);
const publicEmail = $derived(pickLocale(profile.email, data.locale));
const emailHref = $derived(buildSafeMailtoHref(publicEmail));
</script>

<section class="stage-stack" aria-labelledby="privacy-heading">
	<div class="notice-head">
		<h1 id="privacy-heading" class="stage-h2">{copy.heading}</h1>
		<p class="notice-lead">{copy.lead}</p>
	</div>

	<div class="stage-card stage-card-flush notice-ledger">
		<div class="ledger-row">
			<h2 class="ledger-cat">{copy.controllerTitle}</h2>
			<p class="controller-line">
				<span class="controller-name">{profile.name}</span>
				<span class="sep" aria-hidden="true">·</span>
				{#if emailHref}
					<a class="inline-link" href={emailHref}>{publicEmail}</a>
				{:else}
					<span>{publicEmail}</span>
				{/if}
			</p>
		</div>

		<div class="ledger-row">
			<h2 class="ledger-cat">{copy.messagesTitle}</h2>
			<div class="prose-stack">
				{#if profile.sections.contact}
					{#each copy.messagesParagraphs as paragraph, i (i)}
						<p class="notice-body">{paragraph}</p>
					{/each}
				{:else}
					<p class="notice-body">{copy.messagesDisabledNote}</p>
				{/if}
			</div>
		</div>

		<div class="ledger-row">
			<h2 class="ledger-cat">{copy.rightsTitle}</h2>
			<div class="prose-stack">
				<p class="notice-body">
					{copy.rightsContactPrefix}{#if emailHref}<a class="inline-link" href={emailHref}
							>{publicEmail}</a
						>{:else}{publicEmail}{/if}{copy.rightsContactSuffix}
				</p>
				<p class="notice-body">
					{copy.authorityPrefix}<a
						class="inline-link ext-link"
						href={copy.authorityUrl}
						target="_blank"
						rel="noopener"
					>
						<span>{copy.authorityName}</span>
						<ArrowUpRightIcon width={13} height={13} aria-hidden="true" />
					</a>{copy.authoritySuffix}
				</p>
			</div>
		</div>
	</div>

	<p class="cross-note">
		<a class="inline-link" href={localePath('/licenses', data.locale)}>{copy.licensesLink}</a>
	</p>
</section>

<style>
	.notice-head {
		display: grid;
		gap: 0.65rem;
	}

	.notice-lead {
		color: var(--ink-muted);
		font-size: 0.98rem;
		max-inline-size: 44rem;
	}

	.ledger-row {
		display: grid;
		grid-template-columns: 1fr;
		gap: 0.65rem 1.75rem;
		padding: var(--card-pad);
	}

	.ledger-row + .ledger-row {
		border-block-start: 1px solid var(--border);
	}

	@media (min-width: 44rem) {
		.ledger-row {
			grid-template-columns: 10.5rem minmax(0, 1fr);
			align-items: start;
		}
	}

	.ledger-cat {
		font-family: var(--font-mono);
		font-size: 0.74rem;
		font-weight: 500;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--ink-muted);
	}

	.controller-line {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.45rem;
		font-size: 0.94rem;
		color: var(--ink);
	}

	.controller-name {
		font-weight: 500;
	}

	.sep {
		color: var(--ink-muted);
	}

	.prose-stack {
		display: grid;
		gap: 0.85rem;
	}

	.notice-body {
		font-size: 0.92rem;
		color: var(--ink-muted);
	}

	.inline-link {
		color: var(--ink);
		text-underline-offset: 3px;
		text-decoration-thickness: 1px;
		transition: color 0.14s ease;
	}

	.inline-link:hover {
		color: var(--accent-on-surface);
	}

	.ext-link {
		display: inline-flex;
		align-items: center;
		gap: 0.2rem;
	}

	.cross-note {
		font-size: 0.84rem;
		color: var(--ink-muted);
	}
</style>
