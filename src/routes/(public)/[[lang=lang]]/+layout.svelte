<script lang="ts">
import { onNavigate } from '$app/navigation';
import { page } from '$app/state';
import LeftAnchor from '$lib/components/LeftAnchor.svelte';
import { UI_COPY, pickLocale } from '$lib/i18n/ui';
import { buildJsonLd } from '$lib/seo/jsonld';
import { buildSeoLinks } from '$lib/seo/meta';
import type { Snippet } from 'svelte';
import type { LayoutData } from './$types';

const { data, children }: { data: LayoutData; children: Snippet } = $props();

const copy = $derived(UI_COPY[data.locale]);
const metaDescription = $derived(
	`${data.content.profile.name} — ${pickLocale(data.content.profile.statement, data.locale)}`
);
const strippedPath = $derived(
	page.url.pathname === '/fi' ? '/' : page.url.pathname.replace(/^\/fi(?=\/)/, '') || '/'
);
const seoLinks = $derived(buildSeoLinks(data.siteUrl, strippedPath, data.locale));
const jsonLd = $derived(
	buildJsonLd(data.siteUrl, data.locale, data.content.profile, data.content.projects)
);

$effect(() => {
	document.documentElement.lang = data.locale;
});

onNavigate((navigation) => {
	if (
		!document.startViewTransition ||
		window.matchMedia('(prefers-reduced-motion: reduce)').matches
	) {
		return;
	}
	return new Promise((resolve) => {
		document.startViewTransition(async () => {
			resolve();
			await navigation.complete;
		});
	});
});
</script>

<svelte:head>
	<meta name="description" content={metaDescription} />
	<link rel="canonical" href={seoLinks.canonical} />
	<link rel="alternate" hreflang="en" href={seoLinks.en} />
	<link rel="alternate" hreflang="fi" href={seoLinks.fi} />
	<link rel="alternate" hreflang="x-default" href={seoLinks.en} />
	<meta property="og:type" content="website" />
	<meta property="og:url" content={seoLinks.canonical} />
	<meta property="og:description" content={metaDescription} />
	{@html `<script type="application/ld+json">${jsonLd}</script>`}
</svelte:head>

<a href="#dynamic-stage" class="skip-link">{copy.skipToContent}</a>

<div class="folio-grid">
	<LeftAnchor
		profile={data.content.profile}
		locale={data.locale}
		pathname={page.url.pathname}
	/>

	<main class="right-stage" id="dynamic-stage" tabindex="-1">
		<div class="stage-inner">
			{@render children()}
		</div>
	</main>
</div>

<style>
	.folio-grid {
		display: grid;
		grid-template-columns: 1fr;
		min-block-size: 100dvh;
	}

	@media (min-width: 60rem) {
		.folio-grid {
			grid-template-columns: minmax(20rem, 1fr) minmax(0, 2fr);
		}
	}

	.right-stage {
		padding: clamp(1.75rem, 4.5vw, 4rem) clamp(1.35rem, 5vw, 4.75rem) 5rem;
		display: flex;
		flex-direction: column;
		justify-content: center;
	}

	.stage-inner {
		max-inline-size: 50rem;
		inline-size: 100%;
		view-transition-name: stage-pane;
	}
</style>
