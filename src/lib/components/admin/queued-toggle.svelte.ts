import { invalidateAll } from '$app/navigation';
import type { SubmitFunction } from '@sveltejs/kit';
import { type AdminFeedback, getUnexpectedActionError } from './confirm.svelte';

/**
 * Coalesces rapid switch toggles and reorder submits without letting in-flight
 * `invalidateAll()` responses snap optimistic UI state back — and without calling
 * SvelteKit's `applyAction(success)` focus reset, so keyboard focus stays on the
 * active switch or move button.
 */
export function createQueuedToggle(options: {
	getForm: () => HTMLFormElement | undefined;
	fallbackError: string;
	onFeedback?: (fb: AdminFeedback) => void;
}) {
	let saving = $state(false);
	let pendingSubmit = false;

	function submit() {
		if (saving) {
			pendingSubmit = true;
			return;
		}
		options.getForm()?.requestSubmit();
	}

	const enhance: SubmitFunction = () => {
		saving = true;
		return async ({ result }) => {
			const formEl = options.getForm();
			if (pendingSubmit && formEl) {
				pendingSubmit = false;
				formEl.requestSubmit();
				return;
			}

			const unexpectedErr = getUnexpectedActionError(result, options.fallbackError);
			if (unexpectedErr) {
				saving = false;
				options.onFeedback?.({ error: unexpectedErr });
				return;
			}

			let requeued = false;
			try {
				if (result.type === 'success') {
					await invalidateAll();
				}
			} finally {
				const latestForm = options.getForm();
				if (pendingSubmit && latestForm) {
					pendingSubmit = false;
					requeued = true;
					latestForm.requestSubmit();
				} else {
					saving = false;
				}
			}

			if (requeued) return;

			if (result.type === 'success' && result.data) {
				options.onFeedback?.(result.data as AdminFeedback);
			} else if (result.type === 'failure') {
				const data = result.data as AdminFeedback | undefined;
				options.onFeedback?.({ error: data?.error ?? options.fallbackError });
			}
		};
	};

	return {
		get isBusy() {
			return saving || pendingSubmit;
		},
		submit,
		enhance
	};
}
