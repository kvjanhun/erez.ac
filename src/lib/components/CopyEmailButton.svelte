<script lang="ts">
import { browser } from '$app/environment';
import CheckIcon from '~icons/solar/check-circle-line-duotone';
import CopyIcon from '~icons/solar/copy-line-duotone';

interface Props {
	email: string;
	copiedText: string;
	failedText: string;
}

const { email, copiedText, failedText }: Props = $props();

let copyBtnEl = $state<HTMLButtonElement | undefined>();
let toastEl = $state<HTMLDivElement | undefined>();
let toastMessage = $state('');
let toastError = $state(false);
let toastTimer: ReturnType<typeof setTimeout> | undefined;

$effect(() => {
	return () => {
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

async function copyEmail() {
	if (!browser) return;
	let copied = false;
	try {
		await navigator.clipboard.writeText(email);
		copied = true;
	} catch {
		// Clipboard API may be blocked in insecure contexts
	}
	toastError = !copied;
	toastMessage = copied ? copiedText : failedText;
	clearTimeout(toastTimer);
	toastTimer = setTimeout(() => {
		toastMessage = '';
	}, 2200);
}
</script>

<button
	type="button"
	class="social-pill copy-email-btn"
	bind:this={copyBtnEl}
	onclick={copyEmail}
>
	<CopyIcon width={14} height={14} aria-hidden="true" />
	{email}
</button>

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
		.social-pill,
		.copy-toast:popover-open {
			transition: none;
		}
	}
</style>
