<script lang="ts">
import { onNavigate } from '$app/navigation';
import { page } from '$app/state';
import LeftAnchor from '$lib/components/LeftAnchor.svelte';
import { UI_COPY } from '$lib/i18n/ui';
import { buildJsonLd } from '$lib/seo/jsonld';
import { buildPageSeo } from '$lib/seo/meta';
import type { Snippet } from 'svelte';
import type { LayoutData } from './$types';

const { data, children }: { data: LayoutData; children: Snippet } = $props();

const copy = $derived(UI_COPY[data.locale]);
const seo = $derived(
	buildPageSeo(
		data.siteUrl,
		page.url.pathname,
		data.locale,
		data.content.profile,
		data.content.projects
	)
);
const jsonLd = $derived(
	buildJsonLd({
		siteUrl: data.siteUrl,
		route: seo.route,
		canonicalUrl: seo.links.canonical,
		locale: data.locale,
		pageTitle: seo.title,
		pageDescription: seo.description,
		profile: data.content.profile,
		projects: data.content.projects,
		gallery: Array.isArray(page.data.gallery) ? page.data.gallery : [],
		stack: data.content.stack
	})
);

$effect(() => {
	document.documentElement.lang = data.locale;
});

onNavigate((navigation) => {
	if (
		!navigation.to ||
		!document.startViewTransition ||
		window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
		(navigation.from?.url.pathname === navigation.to.url.pathname &&
			navigation.from?.url.search === navigation.to.url.search)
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
	<title>{seo.title}</title>
	<meta name="description" content={seo.description} />
	<link rel="canonical" href={seo.links.canonical} />
	<link rel="alternate" hreflang="en" href={seo.links.en} />
	<link rel="alternate" hreflang="fi" href={seo.links.fi} />
	<link rel="alternate" hreflang="x-default" href={seo.links.en} />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content={seo.siteName} />
	<meta property="og:locale" content={seo.ogLocale} />
	<meta property="og:locale:alternate" content={seo.ogLocaleAlternate} />
	<meta property="og:url" content={seo.links.canonical} />
	<meta property="og:title" content={seo.title} />
	<meta property="og:description" content={seo.description} />
	<meta property="og:image" content={seo.ogImage} />
	<meta property="og:image:type" content="image/png" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content={seo.ogImageAlt} />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={seo.title} />
	<meta name="twitter:description" content={seo.description} />
	<meta name="twitter:image" content={seo.ogImage} />
	<meta name="twitter:image:alt" content={seo.ogImageAlt} />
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
		view-transition-name: stage-pane;
	}

	.right-stage:focus {
		outline: 0;
	}

	.stage-inner {
		max-inline-size: 50rem;
		inline-size: 100%;
	}
</style>
