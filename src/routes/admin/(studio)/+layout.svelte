<script lang="ts">
import '$lib/styles/admin.css';
import { page } from '$app/state';
import { createThemeState } from '$lib/client/theme.svelte';
import LightSwitch from '$lib/components/LightSwitch.svelte';
import type { Snippet } from 'svelte';
import ArrowUpRightIcon from '~icons/hugeicons/arrow-up-right-01';
import LayoutGridIcon from '~icons/hugeicons/dashboard-square-01';
import ImageIcon from '~icons/hugeicons/image-02';
import InboxIcon from '~icons/hugeicons/inbox';
import LayersIcon from '~icons/hugeicons/layers-01';
import LogOutIcon from '~icons/hugeicons/logout-03';
import UserIcon from '~icons/hugeicons/user';
import MoonIcon from '~icons/solar/moon-line-duotone';
import SunIcon from '~icons/solar/sun-2-line-duotone';
import type { LayoutData } from './$types';

const { data, children }: { data: LayoutData; children: Snippet } = $props();
const theme = createThemeState();

const navItems = $derived([
	{ href: '/admin', label: 'Profile & Intro', icon: UserIcon, badge: 0, hidden: false },
	{
		href: '/admin/projects',
		label: 'Projects & Images',
		icon: LayoutGridIcon,
		badge: 0,
		hidden: !data.sections.projects
	},
	{
		href: '/admin/gallery',
		label: 'Gallery',
		icon: ImageIcon,
		badge: 0,
		hidden: !data.sections.projects
	},
	{
		href: '/admin/stack',
		label: 'Tech Stack',
		icon: LayersIcon,
		badge: 0,
		hidden: !data.sections.stack
	},
	{
		href: '/admin/messages',
		label: 'Messages',
		icon: InboxIcon,
		badge: data.unreadMessageCount,
		hidden: !data.sections.contact
	}
]);
</script>

<svelte:head>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<div class="admin-shell">
	<header class="admin-bar">
		<div class="bar-left">
			<span class="bar-brand">erez.ac / admin</span>
			<span class="bar-meta">{data.storageDriver} · {data.mediaDriver}</span>
		</div>

		<nav class="bar-nav" aria-label="Admin sections">
			{#each navItems as item (item.href)}
				{@const Icon = item.icon}
				<a
					href={item.href}
					class="bar-link"
					aria-current={page.url.pathname === item.href ? 'page' : undefined}
				>
					<Icon width={15} height={15} aria-hidden="true" />
					<span>{item.label}</span>
					{#if item.hidden}
						<span class="nav-pill-off">Hidden</span>
					{/if}
					{#if item.badge > 0}
						<span class="nav-badge" aria-label={`${item.badge} unread`}>{item.badge}</span>
					{/if}
				</a>
			{/each}
		</nav>

		<div class="bar-right">
			<LightSwitch
				checked={theme.dark}
				themeDriven={true}
				label="Toggle color theme"
				onclick={theme.toggle}
			>
				{#snippet start()}
					<SunIcon width={14} height={14} aria-hidden="true" />
				{/snippet}
				{#snippet end()}
					<MoonIcon width={14} height={14} aria-hidden="true" />
				{/snippet}
			</LightSwitch>
			<a href="/" class="bar-link" target="_blank" rel="noreferrer">
				<span>Live site</span>
				<ArrowUpRightIcon width={14} height={14} aria-hidden="true" />
			</a>
			<form method="POST" action="/admin/auth/logout">
				<button type="submit" class="bar-link logout-btn">
					<LogOutIcon width={14} height={14} aria-hidden="true" />
					<span>Sign out</span>
				</button>
			</form>
		</div>
	</header>

	<main class="admin-main">
		{@render children()}
	</main>
</div>

<style>
	.admin-shell {
		min-block-size: 100dvh;
		display: flex;
		flex-direction: column;
	}

	.admin-bar {
		background: var(--slab);
		color: var(--slab-ink);
		padding: 0.8rem clamp(1rem, 3vw, 2rem);
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem 1.25rem;
		border-block-end: 1px solid var(--slab-border);
	}

	.bar-left {
		display: flex;
		align-items: baseline;
		gap: 0.75rem;
		font-family: var(--font-mono);
	}

	.bar-brand {
		font-size: 0.88rem;
		font-weight: 500;
		color: var(--accent);
	}

	.bar-meta {
		font-size: 0.7rem;
		color: var(--slab-muted);
	}

	.bar-nav,
	.bar-right {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.35rem;
	}

	.bar-link {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		padding: 0.4rem 0.7rem;
		border-radius: var(--radius-control);
		border: 1px solid transparent;
		background: transparent;
		color: var(--slab-muted);
		text-decoration: none;
		font-family: var(--font-mono);
		font-size: 0.74rem;
		cursor: pointer;
		transition: color 0.14s ease, background-color 0.14s ease, border-color 0.14s ease;
	}
	.bar-link:hover {
		color: var(--slab-ink);
		background: var(--slab-hover);
		border-color: var(--accent);
	}
	.bar-link[aria-current='page'] {
		background: var(--slab-active);
		border-color: var(--accent);
		color: var(--slab-ink);
	}

	.nav-badge {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-inline-size: 1.25rem;
		padding-inline: 0.35rem;
		border-radius: 999px;
		background: var(--accent-on-surface);
		color: var(--accent-on-surface-ink);
		font-size: 0.66rem;
		font-weight: 600;
		line-height: 1.35;
	}

	.nav-pill-off {
		display: inline-flex;
		align-items: center;
		padding: 0.05rem 0.38rem;
		border-radius: 999px;
		background: var(--slab-deep);
		border: 1px solid var(--slab-border);
		color: var(--slab-ink);
		font-size: 0.62rem;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		line-height: 1.4;
	}

	.admin-main {
		max-inline-size: 62rem;
		inline-size: 100%;
		margin-inline: auto;
		padding: clamp(1.5rem, 3.5vw, 2.5rem) clamp(1rem, 3vw, 2rem) 4rem;
		box-sizing: border-box;
	}
</style>
