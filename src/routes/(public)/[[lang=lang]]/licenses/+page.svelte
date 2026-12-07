<script lang="ts">
import { localePath, pickLocale } from '$lib/i18n/ui';
import { LICENSE_DOCUMENTS, type LicenseId, OPEN_SOURCE_GROUPS } from '$lib/notices/licenses';
import ChevronDownIcon from '~icons/hugeicons/arrow-down-01';
import ArrowUpRightIcon from '~icons/hugeicons/arrow-up-right-01';
import type { PageData } from './$types';

const { data }: { data: PageData } = $props();

const COPY = {
	en: {
		heading: 'Open-Source Licenses',
		lead: 'This site is built with self-hosted open-source typography, icons, and software libraries. Copyright notices and complete license texts for distributed client assets and direct runtime dependencies are listed below.',
		textsHeading: 'Full license texts',
		textsHint: 'Expand any license below to read the verbatim terms.',
		spdxLabel: 'SPDX reference',
		privacyPrompt: 'Looking for how personal data is handled?',
		privacyLink: 'Read Privacy Notice'
	},
	fi: {
		heading: 'Avoimen lähdekoodin lisenssit',
		lead: 'Tämä sivusto rakentuu itse isännöidyille avoimen lähdekoodin fonteille, ikoneille ja kirjastoille. Alla on lueteltu selaimeen toimitettujen resurssien ja suorien ajonaikaisten riippuvuuksien tekijänoikeustiedot sekä täydet lisenssitekstit.',
		textsHeading: 'Täydet lisenssitekstit',
		textsHint: 'Avaa alta haluamasi lisenssi lukeaksesi sen alkuperäiset ehdot (englanniksi).',
		spdxLabel: 'SPDX-viite',
		privacyPrompt: 'Etsitkö tietoja henkilötietojen käsittelystä?',
		privacyLink: 'Lue tietosuojaseloste'
	}
} as const;

const copy = $derived(COPY[data.locale]);
let detailsRefs = $state<Partial<Record<LicenseId, HTMLDetailsElement>>>({});

function jumpToLicense(id: LicenseId) {
	const el = detailsRefs[id];
	if (el) {
		el.open = true;
	}
}
</script>

<section class="stage-stack" aria-labelledby="licenses-heading">
	<div class="notice-head">
		<h1 id="licenses-heading" class="stage-h2">{copy.heading}</h1>
		<p class="notice-lead">{copy.lead}</p>
	</div>

	<div class="stage-card stage-card-flush license-ledger">
		{#each OPEN_SOURCE_GROUPS as group (group.id)}
			<div class="ledger-group">
				<div class="group-meta">
					<h2 class="group-cat">{pickLocale(group.title, data.locale)}</h2>
					<p class="group-summary">{pickLocale(group.summary, data.locale)}</p>
				</div>

				<ul class="pkg-list" role="list">
					{#each group.packages as pkg (pkg.packageName)}
						<li class="pkg-item">
							<div class="pkg-head">
								<a class="pkg-name" href={pkg.url} target="_blank" rel="noopener">
									<span>{pkg.name}</span>
									<ArrowUpRightIcon width={13} height={13} aria-hidden="true" />
								</a>
								<a
									class="license-badge"
									href={`#license-${pkg.license}`}
									onclick={() => jumpToLicense(pkg.license)}
								>
									{pkg.license}
								</a>
							</div>
							<p class="pkg-role">{pickLocale(pkg.role, data.locale)}</p>
							<p class="pkg-copy" lang="en">{pkg.copyright}</p>
						</li>
					{/each}
				</ul>
			</div>
		{/each}
	</div>

	<section class="stage-card stage-card-flush license-texts" aria-labelledby="full-license-texts">
		<div class="texts-head">
			<h2 id="full-license-texts" class="texts-title">{copy.textsHeading}</h2>
			<p class="texts-hint">{copy.textsHint}</p>
		</div>

		{#each LICENSE_DOCUMENTS as doc (doc.id)}
			<details
				class="license-disclosure"
				id={`license-${doc.id}`}
				bind:this={detailsRefs[doc.id]}
			>
				<summary class="license-summary">
					<span class="disclosure-chevron" aria-hidden="true">
						<ChevronDownIcon width={15} height={15} />
					</span>
					<span class="summary-name" lang="en">{doc.name}</span>
					<span class="summary-spdx">{doc.id}</span>
				</summary>
				<div class="license-body">
					<p class="spdx-row">
						<a class="inline-link ext-link" href={doc.spdxUrl} target="_blank" rel="noopener">
							<span>{copy.spdxLabel}: {doc.id}</span>
							<ArrowUpRightIcon width={13} height={13} aria-hidden="true" />
						</a>
					</p>
					<pre class="license-pre" lang="en">{doc.text}</pre>
				</div>
			</details>
		{/each}
	</section>

	<p class="cross-note">
		{copy.privacyPrompt}
		<a class="inline-link" href={localePath('/privacy', data.locale)}>{copy.privacyLink}</a>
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

	.ledger-group {
		display: grid;
		grid-template-columns: 1fr;
		gap: 0.85rem 1.75rem;
		padding: var(--card-pad);
	}

	.ledger-group + .ledger-group {
		border-block-start: 1px solid var(--border);
	}

	@media (min-width: 44rem) {
		.ledger-group {
			grid-template-columns: 11.5rem minmax(0, 1fr);
			align-items: start;
		}
	}

	.group-meta {
		display: grid;
		gap: 0.4rem;
	}

	.group-cat {
		font-family: var(--font-mono);
		font-size: 0.74rem;
		font-weight: 500;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--ink-muted);
	}

	.group-summary {
		font-size: 0.82rem;
		line-height: 1.5;
		color: var(--ink-muted);
	}

	.pkg-list {
		display: grid;
		gap: 0.95rem;
	}

	.pkg-item {
		display: grid;
		gap: 0.18rem;
	}

	.pkg-head {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 0.35rem 0.75rem;
	}

	.pkg-name {
		display: inline-flex;
		align-items: center;
		gap: 0.28rem;
		font-family: var(--font-head);
		font-size: 0.98rem;
		font-weight: 500;
		letter-spacing: -0.015em;
		text-decoration: none;
		color: var(--ink);
		transition: color 0.14s ease;
	}

	.pkg-name:hover {
		color: var(--accent-on-surface);
	}

	.license-badge {
		display: inline-flex;
		align-items: center;
		min-block-size: 1.65rem;
		padding: 0.1rem 0.55rem;
		border-radius: 999px;
		background: var(--surface-recessed);
		border: 1px solid var(--border);
		font-family: var(--font-mono);
		font-size: 0.68rem;
		color: var(--ink-muted);
		text-decoration: none;
		transition: color 0.14s ease, border-color 0.14s ease;
	}

	.license-badge:hover {
		color: var(--ink);
		border-color: var(--accent-on-surface);
	}

	.pkg-role {
		font-size: 0.88rem;
		color: var(--ink-muted);
	}

	.pkg-copy {
		font-family: var(--font-mono);
		font-size: 0.72rem;
		color: var(--ink-muted);
		overflow-wrap: anywhere;
	}

	.texts-head {
		padding: var(--card-pad);
		display: grid;
		gap: 0.3rem;
	}

	.texts-title {
		font-family: var(--font-head);
		font-size: 1.08rem;
		font-weight: 500;
		letter-spacing: -0.015em;
	}

	.texts-hint {
		font-size: 0.86rem;
		color: var(--ink-muted);
	}

	.license-disclosure {
		border-block-start: 1px solid var(--border);
	}

	.license-summary {
		list-style: none;
		display: flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0.9rem var(--card-pad);
		min-block-size: 2.75rem;
		cursor: pointer;
		transition: background-color 0.14s ease;
	}

	.license-summary::-webkit-details-marker {
		display: none;
	}

	.license-summary:hover {
		background: var(--surface-hover);
	}

	.disclosure-chevron {
		color: var(--accent-on-surface);
		rotate: -90deg;
		flex-shrink: 0;
	}

	.license-disclosure[open] > .license-summary .disclosure-chevron {
		rotate: 0deg;
	}

	.summary-name {
		font-family: var(--font-head);
		font-size: 0.95rem;
		font-weight: 500;
		color: var(--ink);
	}

	.summary-spdx {
		margin-inline-start: auto;
		font-family: var(--font-mono);
		font-size: 0.7rem;
		color: var(--ink-muted);
	}

	.license-disclosure::details-content {
		interpolate-size: allow-keywords;
		overflow: clip;
		contain: layout;
	}

	.license-disclosure:not([open])::details-content {
		block-size: 0;
	}

	@media (prefers-reduced-motion: no-preference) {
		.disclosure-chevron {
			transition: rotate 0.2s ease;
		}
		.license-disclosure::details-content {
			transition: block-size 0.24s ease, content-visibility 0.24s ease;
			transition-behavior: allow-discrete;
		}
	}

	.license-body {
		padding: 0 var(--card-pad) var(--card-pad);
		display: grid;
		gap: 0.7rem;
	}

	.spdx-row {
		font-family: var(--font-mono);
		font-size: 0.74rem;
	}

	.license-pre {
		margin: 0;
		padding: 0.9rem 1rem;
		background: var(--surface-recessed);
		border: 1px solid var(--border);
		border-radius: var(--radius-control);
		font-family: var(--font-mono);
		font-size: 0.74rem;
		line-height: 1.55;
		color: var(--ink);
		white-space: pre-wrap;
		overflow-wrap: anywhere;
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
		font-size: 0.85rem;
		color: var(--ink-muted);
	}
</style>
