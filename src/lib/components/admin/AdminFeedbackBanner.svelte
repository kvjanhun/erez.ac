<script lang="ts">
import { browser } from '$app/environment';
import CheckIcon from '~icons/hugeicons/tick-02';
import type { AdminFeedback } from './confirm.svelte';

interface Props {
	feedback: AdminFeedback | null;
	actionForm?: Record<string, unknown> | null;
	overrideOk?: string;
	overrideError?: string;
}

const { feedback, actionForm = null, overrideOk, overrideError }: Props = $props();

const formSaved = $derived(
	actionForm && typeof actionForm.saved === 'string' && actionForm.saved
		? actionForm.saved
		: undefined
);
const formError = $derived(
	actionForm && typeof actionForm.error === 'string' && actionForm.error
		? actionForm.error
		: undefined
);

const errorText = $derived(overrideError ?? feedback?.error ?? formError);
const savedText = $derived(errorText ? undefined : (overrideOk ?? feedback?.saved ?? formSaved));

let errorEl = $state<HTMLDivElement | undefined>();

$effect(() => {
	if (!browser || !errorText || !errorEl) return;
	const rect = errorEl.getBoundingClientRect();
	const inView = rect.top >= 0 && rect.bottom <= window.innerHeight;
	if (!inView) {
		const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		errorEl.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
	}
});
</script>

{#if savedText}
	<div class="stage-banner ok" role="status" aria-live="polite">
		<CheckIcon width={16} height={16} aria-hidden="true" />
		<span>{savedText}</span>
	</div>
{/if}
{#if errorText}
	<div class="stage-banner err" role="alert" bind:this={errorEl}>{errorText}</div>
{/if}
