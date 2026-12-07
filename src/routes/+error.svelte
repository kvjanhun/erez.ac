<script lang="ts">
import { page } from '$app/state';
import { UI_COPY, localePath } from '$lib/i18n/ui';
import type { Locale } from '$lib/schemas/content';
import ArrowLeftIcon from '~icons/hugeicons/arrow-left-02';

const locale: Locale = $derived(
	page.url.pathname === '/fi' || page.url.pathname.startsWith('/fi/') ? 'fi' : 'en'
);
const otherLocale: Locale = $derived(locale === 'fi' ? 'en' : 'fi');
const copy = $derived(UI_COPY[locale]);
const isNotFound = $derived(page.status === 404);
const heading = $derived(isNotFound ? copy.error.notFoundTitle : copy.error.genericTitle);
const body = $derived(isNotFound ? copy.error.notFoundBody : copy.error.genericBody);

$effect(() => {
	document.documentElement.lang = locale;
});
</script>

<svelte:head>
	<title>{page.status} — {heading} — erez.ac</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main class="error-shell">
	<article class="stage-card stage-card-flush error-card">
		<header class="error-slab">
			<a href={localePath('/', locale)} class="error-brand">
				<svg
					class="error-mark"
					width="24"
					height="24"
					viewBox="0 0 64 64"
					fill="none"
					aria-hidden="true"
				>
					<rect width="64" height="64" rx="14" fill="var(--slab-deep)" />
					<circle cx="32" cy="32" r="18" stroke="var(--accent)" stroke-width="3.5" />
					<circle cx="32" cy="32" r="5" fill="#f0a030" />
				</svg>
				<span>erez.ac</span>
			</a>
			<span class="error-code">HTTP {page.status}</span>
		</header>

		<div class="error-body">
			<h1 class="stage-h2">{heading}</h1>
			<p class="error-copy">{body}</p>
			<p class="stage-well error-path">
				<code>{page.url.pathname}</code>
			</p>

			<div class="error-actions">
				<a class="btn-solid" href={localePath('/', locale)}>
					<ArrowLeftIcon width={15} height={15} aria-hidden="true" />
					<span>{copy.error.backHome}</span>
				</a>
				<a
					class="btn-ghost"
					href={localePath('/', otherLocale)}
					hreflang={otherLocale}
					lang={otherLocale}
					rel="alternate"
				>
					{copy.error.otherLocale}
				</a>
			</div>
		</div>
	</article>
</main>

<style>
	.error-shell {
		min-block-size: 100dvh;
		display: grid;
		place-items: center;
		padding: clamp(1.25rem, 4vw, 2.5rem);
		box-sizing: border-box;
	}

	.error-card {
		inline-size: 100%;
		max-inline-size: 36rem;
	}

	.error-slab {
		background: var(--slab);
		color: var(--slab-ink);
		padding: 1.05rem var(--card-pad);
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		border-block-end: 1px solid var(--border);
		font-family: var(--font-mono);
		font-size: 0.78rem;
	}

	.error-brand {
		display: inline-flex;
		align-items: center;
		gap: 0.6rem;
		font-weight: 500;
		letter-spacing: -0.01em;
		text-decoration: none;
	}

	.error-mark {
		border-radius: 6px;
	}

	.error-code {
		color: var(--accent);
		font-weight: 500;
		letter-spacing: 0.04em;
	}

	.error-body {
		padding: clamp(1.5rem, 3.5vw, 2.25rem) var(--card-pad);
		display: grid;
		gap: 1rem;
	}

	.error-copy {
		color: var(--ink-muted);
		font-size: 0.98rem;
	}

	.error-path {
		padding: 0.55rem 0.85rem;
		font-family: var(--font-mono);
		font-size: 0.78rem;
		color: var(--ink-muted);
		overflow-wrap: anywhere;
	}

	.error-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.65rem;
		padding-block-start: 0.4rem;
	}
</style>
