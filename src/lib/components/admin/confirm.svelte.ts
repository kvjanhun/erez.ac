import type { ActionResult, SubmitFunction } from '@sveltejs/kit';

export interface AdminFeedback {
	saved?: string;
	error?: string;
	updatedAt?: string;
}

/**
 * Extracts a user-facing error message from an ActionResult `error` OR a raw JSON
 * error response (such as SvelteKit's 403 CSRF `{ message }` where `result.type` is undefined).
 */
export function getUnexpectedActionError(result: ActionResult, fallback: string): string | null {
	if (result.type === 'success' || result.type === 'failure' || result.type === 'redirect') {
		return null;
	}
	if (result.type === 'error') {
		return result.error?.message || fallback;
	}
	const raw = result as { message?: unknown };
	return typeof raw.message === 'string' && raw.message ? raw.message : fallback;
}

export interface ConfirmPrompt {
	title: string;
	message: string;
	confirmLabel?: string;
}

export interface PendingConfirm extends ConfirmPrompt {
	form: HTMLFormElement;
}

type SubmitCallback = ReturnType<SubmitFunction>;

/**
 * Always takes a thunk `() => ConfirmPrompt` because SvelteKit's `use:enhance` action
 * binds its parameter once on mount and does not expose an `update()` hook.
 */
export type ConfirmEnhance = (
	prompt: () => ConfirmPrompt,
	onConfirmed?: () => SubmitCallback
) => SubmitFunction;

export function createConfirmState() {
	let pending = $state<PendingConfirm | null>(null);
	let confirmedForm = $state<HTMLFormElement | null>(null);

	const enhance: ConfirmEnhance = (prompt, onConfirmed) => {
		return ({ formElement, cancel }) => {
			if (confirmedForm === formElement) {
				confirmedForm = null;
				return onConfirmed?.();
			}
			cancel();
			pending = { ...prompt(), form: formElement };
		};
	};

	return {
		get pending() {
			return pending;
		},
		enhance,
		confirm() {
			const target = pending?.form;
			pending = null;
			if (target) {
				confirmedForm = target;
				target.requestSubmit();
			}
		},
		cancel() {
			pending = null;
		}
	};
}
