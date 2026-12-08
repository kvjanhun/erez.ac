import type { SubmitFunction } from '@sveltejs/kit';
import { type AdminFeedback, getUnexpectedActionError } from './confirm.svelte';

/**
 * Coalesces rapid switch toggles without letting in-flight `invalidateAll()` responses
 * snap the optimistic checkbox state back before the newest toggle persists.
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
		return async ({ result, update }) => {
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
				await update({ reset: false });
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
