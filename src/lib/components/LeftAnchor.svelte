<script lang="ts">
import { browser } from '$app/environment';
import LightSwitch from '$lib/components/LightSwitch.svelte';
import { UI_COPY, localePath, pickLocale, stripLocalePrefix, switchLocalePath } from '$lib/i18n/ui';
import type { Locale, Profile } from '$lib/schemas/content';
import CodeXmlIcon from '~icons/hugeicons/code-xml';
import CopyIcon from '~icons/hugeicons/copy-01';
import LayersIcon from '~icons/hugeicons/layers-01';
import MoonIcon from '~icons/hugeicons/moon-02';
import SendIcon from '~icons/hugeicons/sent';
import SunIcon from '~icons/hugeicons/sun-03';
import CheckIcon from '~icons/hugeicons/tick-02';
import UserIcon from '~icons/hugeicons/user';
import LinkedinColorIcon from '~icons/logos/linkedin-icon';
import GithubMonoIcon from '~icons/simple-icons/github';
import LinkedinMonoIcon from '~icons/simple-icons/linkedin';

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
			icon: CodeXmlIcon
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

let renderedDark = $state(false);
let copyBtnEl = $state<HTMLButtonElement | undefined>();
let toastEl = $state<HTMLDivElement | undefined>();
let toastMessage = $state('');
let toastError = $state(false);
let toastTimer: ReturnType<typeof setTimeout> | undefined;

function syncThemeFromDom() {
	if (!browser) return;
	const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
	const content = meta?.content ?? 'light dark';
	if (content === 'dark' || content === 'light') {
		renderedDark = content === 'dark';
	} else {
		renderedDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
	}
}

$effect(() => {
	syncThemeFromDom();
	const mq = window.matchMedia('(prefers-color-scheme: dark)');
	const onMediaChange = () => syncThemeFromDom();
	const onStorage = (event: StorageEvent) => {
		if (event.key !== null && event.key !== 'erez-color-scheme') return;
		const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
		if (meta) {
			const saved = event.newValue;
			meta.content = saved === 'light' || saved === 'dark' ? saved : 'light dark';
		}
		syncThemeFromDom();
	};
	mq.addEventListener('change', onMediaChange);
	window.addEventListener('storage', onStorage);
	return () => {
		mq.removeEventListener('change', onMediaChange);
		window.removeEventListener('storage', onStorage);
		clearTimeout(toastTimer);
	};
});

$effect(() => {
	const msg = toastMessage;
	const el = toastEl;
	if (!browser || !el) return;

	if (!msg) {
		if (typeof el.hidePopover === 'function' && el.matches(':popover-open')) {
			el.hidePopover();
		}
		return;
	}

	if (typeof el.showPopover === 'function' && !el.matches(':popover-open')) {
		el.showPopover();
	}

	const supportsAnchor =
		typeof CSS !== 'undefined' &&
		CSS.supports('anchor-name', '--a') &&
		CSS.supports('position-area', 'block-start');
	if (!supportsAnchor && copyBtnEl) {
		const rect = copyBtnEl.getBoundingClientRect();
		const width = el.offsetWidth || 200;
		const left = Math.min(Math.max(12, rect.right - width), window.innerWidth - width - 12);
		const bottom = window.innerHeight - rect.top + 8;
		el.style.inset = `auto auto ${bottom}px ${left}px`;
	}
});

function toggleTheme() {
	if (!browser) return;
	const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
	if (!meta) return;
	const target = renderedDark ? 'light' : 'dark';
	const system = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
	try {
		if (target === system) {
			localStorage.removeItem('erez-color-scheme');
			meta.content = 'light dark';
		} else {
			localStorage.setItem('erez-color-scheme', target);
			meta.content = target;
		}
	} catch {
		meta.content = target;
	}
	renderedDark = target === 'dark';
}

async function copyEmail() {
	if (!browser) return;
	let copied = false;
	try {
		await navigator.clipboard.writeText(publicEmail);
		copied = true;
	} catch {
		// Clipboard API may be blocked in insecure contexts
	}
	toastError = !copied;
	toastMessage = copied ? copy.copiedEmail : copy.copyEmailFailed;
	clearTimeout(toastTimer);
	toastTimer = setTimeout(() => {
		toastMessage = '';
	}, 2200);
}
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
					checked={renderedDark}
					themeDriven={true}
					label={copy.darkModeLabel}
					onclick={toggleTheme}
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
						<Icon width={18} height={18} />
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
				<span class="brand-icon" aria-hidden="true">
					<GithubMonoIcon width={15} height={15} />
				</span>
				GitHub
			</a>
			{#if hasLinkedinProfile}
				<a class="social-pill" href={profile.linkedinUrl} target="_blank" rel="me noopener">
					<span class="brand-icon" aria-hidden="true">
						<LinkedinMonoIcon width={15} height={15} class="brand-mono" />
						<LinkedinColorIcon width={15} height={15} class="brand-color" />
					</span>
					LinkedIn
				</a>
			{/if}
		</div>

		<button
			type="button"
			class="social-pill copy-email-btn"
			bind:this={copyBtnEl}
			onclick={copyEmail}
		>
			<CopyIcon width={14} height={14} aria-hidden="true" />
			{publicEmail}
		</button>
	</footer>
</aside>

<div
	bind:this={toastEl}
	popover="manual"
	class="copy-toast"
	class:is-open={Boolean(toastMessage)}
	class:is-error={toastError}
	role="status"
	aria-live="polite"
>
	{#if toastMessage}
		{#if !toastError}
			<CheckIcon width={14} height={14} class="toast-icon" aria-hidden="true" />
		{/if}
		<span>{toastMessage}</span>
	{/if}
</div>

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

	.chapter-card:hover {
		color: var(--slab-ink);
		background: var(--slab-hover);
		border-color: var(--accent);
	}

	.chapter-card:hover:not([aria-current='page']) .chapter-icon {
		color: var(--slab-ink);
	}

	.chapter-card[aria-current='page'] {
		color: var(--slab-ink);
		background: var(--slab-active);
		border-color: var(--accent);
	}

	.chapter-icon {
		margin-block-start: 0.1rem;
		color: var(--slab-muted);
		transition: color 0.14s ease;
	}

	.chapter-card[aria-current='page'] .chapter-icon {
		color: var(--accent);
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

	/* Mono mark by default; full-colour logo on hover/focus. GitHub's brand mark has no colour,
	   so it only brightens to ink. */
	.brand-icon {
		display: inline-grid;
		place-items: center;
	}

	.brand-icon > :global(*) {
		grid-area: 1 / 1;
		transition: opacity 0.14s ease;
	}

	.brand-icon :global(.brand-color) {
		opacity: 0;
	}

	.social-pill:hover .brand-icon :global(.brand-mono),
	.social-pill:focus-visible .brand-icon :global(.brand-mono) {
		opacity: 0;
	}

	.social-pill:hover .brand-icon :global(.brand-color),
	.social-pill:focus-visible .brand-icon :global(.brand-color) {
		opacity: 1;
	}

	@media (prefers-reduced-motion: reduce) {
		.brand-icon > :global(*) {
			transition: none;
		}
	}

	.copy-email-btn {
		anchor-name: --copy-email-anchor;
	}

	.copy-toast {
		position: fixed;
		margin: 0;
		padding: 0.45rem 0.75rem;
		background: var(--surface);
		color: var(--ink);
		border: 1px solid var(--accent-on-surface);
		border-radius: 8px;
		box-shadow: 0 6px 20px light-dark(rgba(21, 24, 29, 0.16), rgba(0, 0, 0, 0.45));
		font-family: var(--font-mono);
		font-size: 0.74rem;
		line-height: 1.3;
		white-space: nowrap;
		align-items: center;
		gap: 0.4rem;
		z-index: 120;
	}

	.copy-toast:popover-open {
		display: inline-flex;
		opacity: 1;
		transform: translateY(0);
		transition: opacity 0.16s ease, transform 0.16s ease;
	}

	@starting-style {
		.copy-toast:popover-open {
			opacity: 0;
			transform: translateY(4px);
		}
	}

	@supports not selector(:popover-open) {
		.copy-toast:not(.is-open) {
			display: none;
		}
		.copy-toast.is-open {
			display: inline-flex;
		}
	}

	@supports (anchor-name: --copy-email-anchor) and (position-area: block-start) {
		.copy-toast {
			inset: auto;
			position-anchor: --copy-email-anchor;
			position-area: block-start span-inline-start;
			position-try-fallbacks: flip-inline, flip-block;
			margin-block-end: 0.5rem;
		}
	}

	.copy-toast.is-error {
		border-color: var(--status-err);
	}

	.copy-toast :global(.toast-icon) {
		color: var(--status-ok);
	}

	@media (prefers-reduced-motion: reduce) {
		.copy-toast:popover-open {
			transition: none;
		}
	}
</style>
