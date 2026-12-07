<script lang="ts">
import { UI_COPY, localePath, pickLocale } from '$lib/i18n/ui';
import type { HighlightItem } from '$lib/schemas/content';
import ArrowRightIcon from '~icons/hugeicons/arrow-right-02';
import LayoutIcon from '~icons/hugeicons/dashboard-square-01';
import LayersIcon from '~icons/hugeicons/layers-01';
import LinkIcon from '~icons/hugeicons/link-02';
import ShieldIcon from '~icons/hugeicons/security-check';
import ServerIcon from '~icons/hugeicons/server-stack-02';
import type { PageData } from './$types';

const { data }: { data: PageData } = $props();
const copy = $derived(UI_COPY[data.locale]);
const profile = $derived(data.content.profile);

function resolveHighlightIcon(name: HighlightItem['icon']) {
	switch (name) {
		case 'link':
			return LinkIcon;
		case 'layers':
			return LayersIcon;
		case 'server':
			return ServerIcon;
		case 'shield':
			return ShieldIcon;
		default:
			return LayoutIcon;
	}
}
</script>

<section class="stage-stack">
	<h2 class="intro-statement">{pickLocale(profile.statement, data.locale)}</h2>

	<div class="intro-body">
		{#each profile.introParagraphs[data.locale] as paragraph, i (i)}
			<p>{paragraph}</p>
		{/each}
	</div>

	{#if profile.highlights.length > 0}
		<div class="stage-card highlight-strip">
			{#each profile.highlights as item (item.id)}
				{@const Icon = resolveHighlightIcon(item.icon)}
				<div class="highlight-item">
					<span class="highlight-icon" aria-hidden="true">
						<Icon width={20} height={20} />
					</span>
					<div>
						<h3>{pickLocale(item.title, data.locale)}</h3>
						<p>{pickLocale(item.description, data.locale)}</p>
					</div>
				</div>
			{/each}
		</div>
	{/if}

	<div class="overview-foot">
		{#if profile.sections.projects || profile.sections.contact}
			<div class="quick-jump">
				{#if profile.sections.projects}
					<a class="btn-solid" href={localePath('/projects', data.locale)}>
						<span>{copy.overview.ctaProjects}</span>
						<ArrowRightIcon width={15} height={15} aria-hidden="true" />
					</a>
				{/if}
				{#if profile.sections.contact}
					<a
						class={profile.sections.projects ? 'btn-ghost' : 'btn-solid'}
						href={localePath('/contact', data.locale)}
					>
						<span>{copy.overview.ctaContact}</span>
						{#if !profile.sections.projects}
							<ArrowRightIcon width={15} height={15} aria-hidden="true" />
						{/if}
					</a>
				{/if}
			</div>
		{/if}

		<div class="overview-meta">
			<a class="meta-link" href={localePath('/privacy', data.locale)}>{copy.footer.privacy}</a>
			<a class="meta-link" href={localePath('/licenses', data.locale)}>{copy.footer.licenses}</a>
		</div>
	</div>
</section>

<style>
	.intro-statement {
		font-family: var(--font-head);
		font-weight: 400;
		font-size: clamp(1.35rem, 2.3vw, 1.9rem);
		line-height: 1.38;
		letter-spacing: -0.02em;
	}

	.intro-body {
		display: grid;
		gap: 1rem;
		color: var(--ink-muted);
		font-size: 1.02rem;
		max-inline-size: 42rem;
	}

	.highlight-strip {
		display: grid;
		grid-template-columns: 1fr;
		gap: 1.25rem;
	}

	@media (min-width: 40rem) {
		.highlight-strip {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	.highlight-item {
		display: flex;
		gap: 0.85rem;
		align-items: flex-start;
	}

	.highlight-icon {
		color: var(--accent-on-surface);
		margin-block-start: 0.15rem;
	}

	.highlight-item h3 {
		font-family: var(--font-head);
		font-size: 0.96rem;
		font-weight: 500;
	}

	.highlight-item p {
		font-size: 0.88rem;
		color: var(--ink-muted);
		margin-block-start: 0.25rem;
	}

	.overview-foot {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: flex-end;
		gap: 0.9rem 1.5rem;
	}

	.quick-jump {
		display: flex;
		flex-wrap: wrap;
		gap: 0.65rem;
	}

	.overview-meta {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 1.15rem;
	}

	.meta-link {
		display: inline-flex;
		align-items: flex-end;
		min-block-size: 24px;
		font-family: var(--font-mono);
		font-size: 0.74rem;
		line-height: 1.15;
		color: var(--ink-muted);
		text-decoration: none;
		transition: color 0.14s ease;
	}

	.meta-link:hover {
		color: var(--accent-on-surface);
		text-decoration: underline;
		text-underline-offset: 4px;
	}
</style>
