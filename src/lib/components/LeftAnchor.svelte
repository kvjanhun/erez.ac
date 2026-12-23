<script lang="ts">
import { createThemeState } from '$lib/client/theme.svelte';
import CopyEmailButton from '$lib/components/CopyEmailButton.svelte';
import LightSwitch from '$lib/components/LightSwitch.svelte';
import { UI_COPY, localePath, pickLocale, stripLocalePrefix, switchLocalePath } from '$lib/i18n/ui';
import type { Locale, Profile } from '$lib/schemas/content';
import GithubIcon from '~icons/hugeicons/github';
import LinkedinIcon from '~icons/hugeicons/linkedin-01';
import CodeIcon from '~icons/solar/code-bold-duotone';
import LayersIcon from '~icons/solar/layers-minimalistic-bold-duotone';
import MoonIcon from '~icons/solar/moon-line-duotone';
import SendIcon from '~icons/solar/plain-bold-duotone';
import SunIcon from '~icons/solar/sun-2-line-duotone';
import UserIcon from '~icons/solar/user-rounded-bold-duotone';

interface Props {
	profile: Profile;
	locale: Locale;
	pathname: string;
}

const { profile, locale, pathname }: Props = $props();

const copy = $derived(UI_COPY[locale]);
const publicEmail = $derived(pickLocale(profile.email, locale));
const domainParts = $derived(profile.domain.split('.'));
const targetLocale: Locale = $derived(locale === 'en' ? 'fi' : 'en');
const langHref = $derived(switchLocalePath(pathname, targetLocale));

const strippedPath = $derived(stripLocalePrefix(pathname));
const isOverview = $derived(strippedPath === '/');
const theme = createThemeState();

function hasProfilePath(url: string): boolean {
	try {
		return new URL(url).pathname.replace(/\/+$/, '').length > 0;
	} catch {
		return false;
	}
}
const hasLinkedinProfile = $derived(hasProfilePath(profile.linkedinUrl));

const chapters = $derived(
	[
		{
			key: 'overview',
			visible: true,
			href: localePath('/', locale),
			active: strippedPath === '/',
			title: copy.tabs.overview.title,
			hint: copy.tabs.overview.hint,
			icon: UserIcon
		},
		{
			key: 'projects',
			visible: profile.sections.projects,
			href: localePath('/projects', locale),
			active: strippedPath === '/projects' || strippedPath.startsWith('/projects/'),
			title: copy.tabs.projects.title,
			hint: copy.tabs.projects.hint,
			icon: CodeIcon
		},
		{
			key: 'stack',
			visible: profile.sections.stack,
			href: localePath('/stack', locale),
			active: strippedPath === '/stack' || strippedPath.startsWith('/stack/'),
			title: copy.tabs.stack.title,
			hint: copy.tabs.stack.hint,
			icon: LayersIcon
		},
		{
			key: 'contact',
			visible: profile.sections.contact,
			href: localePath('/contact', locale),
			active: strippedPath === '/contact' || strippedPath.startsWith('/contact/'),
			title: copy.tabs.contact.title,
			hint: copy.tabs.contact.hint,
			icon: SendIcon
		}
	].filter((chapter) => chapter.visible)
);
</script>

<aside class="left-anchor">
	<div class="anchor-top-stack">
		<div class="slab-top">
			<a href={localePath('/', locale)} class="domain-tag"
				>{#each domainParts as part, i (i)}{#if i > 0}<span class="domain-dot">.</span>{/if}{part}{/each}</a
			>

			<div class="top-controls">
				<LightSwitch
					href={langHref}
					hreflang={targetLocale}
					rel="alternate"
					checked={locale === 'fi'}
					label={copy.switchLangLabel}
				>
					{#snippet start()}EN{/snippet}
					{#snippet end()}FI{/snippet}
				</LightSwitch>

				<LightSwitch
					checked={theme.dark}
					themeDriven={true}
					label={copy.darkModeLabel}
					onclick={theme.toggle}
				>
					{#snippet start()}
						<SunIcon width={14} height={14} aria-hidden="true" />
					{/snippet}
					{#snippet end()}
						<MoonIcon width={14} height={14} aria-hidden="true" />
					{/snippet}
				</LightSwitch>
			</div>
		</div>

		<header class="identity">
			{#if isOverview}
				<h1 class="identity-name">{profile.name}</h1>
			{:else}
				<p class="identity-name">
					<a href={localePath('/', locale)} class="identity-home-link">{profile.name}</a>
				</p>
			{/if}
			<p class="identity-sub">{pickLocale(profile.role, locale)}</p>
		</header>

		<nav class="chapter-list" aria-label={copy.navLabel}>
			{#each chapters as chapter (chapter.key)}
				{@const Icon = chapter.icon}
				<a
					href={chapter.href}
					class="chapter-card"
					aria-current={chapter.active ? 'page' : undefined}
				>
					<span class="chapter-icon" aria-hidden="true">
						<Icon width={20} height={20} />
					</span>
					<span>
						<span class="chapter-title">{chapter.title}</span>
						<span class="chapter-hint">{chapter.hint}</span>
					</span>
				</a>
			{/each}
		</nav>
	</div>

	<footer class="slab-footer">
		<div class="social-row">
			<a class="social-pill" href={profile.githubUrl} target="_blank" rel="me noopener">
				<GithubIcon width={15} height={15} aria-hidden="true" />
				GitHub
			</a>
			{#if hasLinkedinProfile}
				<a class="social-pill" href={profile.linkedinUrl} target="_blank" rel="me noopener">
					<LinkedinIcon width={15} height={15} aria-hidden="true" />
					LinkedIn
				</a>
			{/if}
		</div>

		<CopyEmailButton
			email={publicEmail}
			copiedText={copy.copiedEmail}
			failedText={copy.copyEmailFailed}
		/>
	</footer>
</aside>

<style>
	.left-anchor {
		background: var(--slab);
		color: var(--slab-ink);
		padding: clamp(1.35rem, 3vw, 2.5rem);
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 2rem;
	}

	@media (min-width: 60rem) {
		.left-anchor {
			position: sticky;
			inset-block-start: 0;
			block-size: 100dvh;
			box-sizing: border-box;
			border-inline-end: 1px solid var(--border);
			overflow-y: auto;
		}
	}

	.anchor-top-stack {
		display: grid;
		gap: 1.75rem;
	}

	.slab-top {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.75rem;
		font-family: var(--font-mono);
		font-size: 0.75rem;
	}

	.domain-tag {
		font-weight: 500;
		letter-spacing: -0.01em;
		text-decoration: none;
	}

	.domain-dot {
		color: var(--accent);
	}

	.top-controls {
		display: flex;
		align-items: center;
		gap: 0.55rem;
	}

	.identity-name {
		font-family: var(--font-head);
		font-weight: 500;
		font-size: clamp(1.75rem, 2.7vw, 2.35rem);
		line-height: 1.12;
		letter-spacing: -0.03em;
	}

	.identity-home-link {
		text-decoration: none;
	}

	.identity-sub {
		margin-block-start: 0.45rem;
		font-size: 0.92rem;
		color: var(--slab-muted);
	}

	.chapter-list {
		display: grid;
		gap: 0.45rem;
	}

	@media (max-width: 59.99rem) {
		.chapter-list {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.chapter-list:has(> :only-child) {
			grid-template-columns: 1fr;
		}
	}

	.chapter-card {
		display: flex;
		align-items: flex-start;
		gap: 0.85rem;
		padding: 0.78rem 0.9rem;
		background: transparent;
		border: 1px solid transparent;
		border-radius: 8px;
		text-decoration: none;
		color: var(--slab-muted);
		transition: color 0.14s ease, background-color 0.14s ease, border-color 0.14s ease;
	}

	.chapter-card:hover,
	.chapter-card:focus-visible {
		color: var(--slab-ink);
		background: var(--slab-hover);
		border-color: var(--accent);
	}

	.chapter-card[aria-current='page'] {
		color: var(--slab-ink);
		background: var(--slab-active);
		border-color: var(--accent);
	}

	.chapter-icon {
		margin-block-start: 0.05rem;
		color: var(--slab-muted);
		transition: color 0.14s ease;
	}

	.chapter-icon :global([opacity]) {
		fill: var(--slab-muted);
		opacity: 0.5;
		transition: fill 0.14s ease, opacity 0.14s ease;
	}

	.chapter-card:hover .chapter-icon,
	.chapter-card:focus-visible .chapter-icon,
	.chapter-card[aria-current='page'] .chapter-icon {
		color: var(--slab-ink);
	}

	.chapter-card:hover .chapter-icon :global([opacity]),
	.chapter-card:focus-visible .chapter-icon :global([opacity]),
	.chapter-card[aria-current='page'] .chapter-icon :global([opacity]) {
		fill: var(--accent);
		opacity: 0.92;
	}

	.chapter-title {
		display: block;
		font-family: var(--font-head);
		font-size: 0.94rem;
		font-weight: 500;
		letter-spacing: -0.015em;
	}

	.chapter-hint {
		display: block;
		font-size: 0.78rem;
		color: var(--slab-muted);
		margin-block-start: 0.12rem;
	}

	.slab-footer {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 0.75rem;
	}

	.social-row {
		display: flex;
		align-items: center;
		gap: 0.35rem;
	}

	.social-pill {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		padding: 0.4rem 0.65rem;
		border-radius: 8px;
		background: transparent;
		border: 1px solid transparent;
		text-decoration: none;
		cursor: pointer;
		font-family: var(--font-mono);
		font-size: 0.74rem;
		color: var(--slab-muted);
		transition: color 0.14s ease, background-color 0.14s ease, border-color 0.14s ease;
	}
	.social-pill:hover,
	.social-pill:focus-visible {
		color: var(--slab-ink);
		background: var(--slab-hover);
		border-color: var(--accent);
	}

	@media (prefers-reduced-motion: reduce) {
		.chapter-card,
		.chapter-icon,
		.chapter-icon :global([opacity]),
		.social-pill {
			transition: none;
		}
	}
</style>
