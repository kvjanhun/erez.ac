<script lang="ts">
import { browser } from '$app/environment';
import { UI_COPY, localePath, pickLocale, switchLocalePath } from '$lib/i18n/ui';
import type { Locale, Profile } from '$lib/schemas/content';
import CopyIcon from '~icons/hugeicons/copy-01';
import GithubIcon from '~icons/hugeicons/github';
import ImageIcon from '~icons/hugeicons/image-02';
import LayersIcon from '~icons/hugeicons/layers-01';
import LinkedinIcon from '~icons/hugeicons/linkedin-01';
import MoonIcon from '~icons/hugeicons/moon-02';
import SendIcon from '~icons/hugeicons/sent';
import SunIcon from '~icons/hugeicons/sun-03';
import UserIcon from '~icons/hugeicons/user';

interface Props {
	profile: Profile;
	locale: Locale;
	pathname: string;
}

const { profile, locale, pathname }: Props = $props();

const copy = $derived(UI_COPY[locale]);
const publicEmail = $derived(pickLocale(profile.email, locale));
const targetLocale: Locale = $derived(locale === 'en' ? 'fi' : 'en');
const langHref = $derived(switchLocalePath(pathname, targetLocale));

const strippedPath = $derived(
	pathname === '/fi' ? '/' : pathname.replace(/^\/fi(?=\/)/, '') || '/'
);

const chapters = $derived([
	{
		key: 'overview',
		href: localePath('/', locale),
		active: strippedPath === '/',
		title: copy.tabs.overview.title,
		hint: copy.tabs.overview.hint,
		icon: UserIcon
	},
	{
		key: 'projects',
		href: localePath('/projects', locale),
		active: strippedPath.startsWith('/projects'),
		title: copy.tabs.projects.title,
		hint: copy.tabs.projects.hint,
		icon: ImageIcon
	},
	{
		key: 'stack',
		href: localePath('/stack', locale),
		active: strippedPath.startsWith('/stack'),
		title: copy.tabs.stack.title,
		hint: copy.tabs.stack.hint,
		icon: LayersIcon
	},
	{
		key: 'contact',
		href: localePath('/contact', locale),
		active: strippedPath.startsWith('/contact'),
		title: copy.tabs.contact.title,
		hint: copy.tabs.contact.hint,
		icon: SendIcon
	}
]);

let renderedDark = $state(false);
let toastMessage = $state('');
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
	const onChange = () => syncThemeFromDom();
	mq.addEventListener('change', onChange);
	window.addEventListener('storage', onChange);
	return () => {
		mq.removeEventListener('change', onChange);
		window.removeEventListener('storage', onChange);
	};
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
			<a href={localePath('/', locale)} class="domain-tag">{profile.domain}</a>

			<div class="top-controls">
				<a href={langHref} class="icon-ctrl" aria-label={copy.switchLangLabel} data-sveltekit-noscroll>
					{copy.switchLangText}
				</a>

				<button
					type="button"
					class="icon-ctrl"
					onclick={toggleTheme}
					aria-label={renderedDark ? copy.switchToLight : copy.switchToDark}
				>
					{#if renderedDark}
						<SunIcon width={14} height={14} aria-hidden="true" />
						<span>{copy.lightLabel}</span>
					{:else}
						<MoonIcon width={14} height={14} aria-hidden="true" />
						<span>{copy.darkLabel}</span>
					{/if}
				</button>
			</div>
		</div>

		<header class="identity">
			<h1 class="identity-name">{profile.name}</h1>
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
			<a class="social-pill" href={profile.githubUrl} target="_blank" rel="noreferrer">
				<GithubIcon width={15} height={15} aria-hidden="true" />
				GitHub
			</a>
			<a class="social-pill" href={profile.linkedinUrl} target="_blank" rel="noreferrer">
				<LinkedinIcon width={15} height={15} aria-hidden="true" />
				LinkedIn
			</a>
		</div>

		<button type="button" class="social-pill" onclick={copyEmail}>
			<CopyIcon width={14} height={14} aria-hidden="true" />
			{publicEmail}
		</button>
	</footer>
</aside>

{#if toastMessage}
	<div class="toast" role="status" aria-live="polite">{toastMessage}</div>
{/if}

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

	.top-controls {
		display: flex;
		align-items: center;
		gap: 0.6rem;
	}

	.icon-ctrl {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		background: transparent;
		border: 1px solid var(--slab-border);
		border-radius: 6px;
		padding: 0.28rem 0.55rem;
		min-block-size: 28px;
		color: var(--slab-muted);
		cursor: pointer;
		font-size: 0.72rem;
		text-transform: uppercase;
		text-decoration: none;
		transition: color 0.14s ease, border-color 0.14s ease;
	}
	.icon-ctrl:hover {
		color: var(--accent);
		border-color: var(--accent);
	}

	.identity-name {
		font-family: var(--font-head);
		font-weight: 500;
		font-size: clamp(1.75rem, 2.7vw, 2.35rem);
		line-height: 1.12;
		letter-spacing: -0.03em;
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
	}

	.chapter-card {
		display: flex;
		align-items: flex-start;
		gap: 0.85rem;
		padding: 0.82rem 0.95rem;
		background: transparent;
		border: 1px solid var(--slab-border);
		border-radius: 10px;
		text-decoration: none;
		color: var(--slab-ink);
		transition: background-color 0.15s ease, border-color 0.15s ease;
	}

	.chapter-card:hover {
		background: var(--slab-hover);
	}

	.chapter-card[aria-current='page'] {
		background: var(--slab-active);
		border-color: var(--accent);
	}

	.chapter-icon {
		margin-block-start: 0.1rem;
		color: var(--slab-muted);
		transition: color 0.15s ease;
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
		border-block-start: 1px solid var(--slab-border);
		padding-block-start: 1.1rem;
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
		transition: color 0.14s ease, background-color 0.14s ease;
	}
	.social-pill:hover {
		color: var(--accent);
		background: var(--slab-hover);
	}

	.toast {
		position: fixed;
		inset-block-end: 1.25rem;
		inset-inline-end: 1.25rem;
		padding: 0.55rem 0.95rem;
		background: var(--slab);
		color: var(--accent);
		border: 1px solid var(--accent);
		border-radius: 8px;
		font-family: var(--font-mono);
		font-size: 0.75rem;
		z-index: 120;
	}
</style>
