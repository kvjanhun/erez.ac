import type { ActionResult, SubmitFunction } from '@sveltejs/kit';
import { untrack } from 'svelte';
import { type AdminFeedback, getUnexpectedActionError } from './confirm.svelte';

/**
 * Extracts a user-facing feedback payload from a SvelteKit action `result.data`.
 */
export function extractActionMessage(data: unknown): AdminFeedback | null {
	if (!data || typeof data !== 'object') return null;
	const raw = data as Record<string, unknown>;
	const saved = typeof raw.saved === 'string' && raw.saved ? raw.saved : undefined;
	const error = typeof raw.error === 'string' && raw.error ? raw.error : undefined;
	const updatedAt = typeof raw.updatedAt === 'string' && raw.updatedAt ? raw.updatedAt : undefined;
	if (!saved && !error && !updatedAt) return null;
	return { saved, error, updatedAt };
}

export interface AdminFormEnhanceOptions<TData = Record<string, unknown>> {
	fallbackError: string;
	reset?: boolean | 'on-success';
	setSaving?: (saving: boolean) => void;
	onStart?: () => void;
	beforeSubmit?: (input: Parameters<SubmitFunction>[0]) => void | Promise<void>;
	onFeedback?: (fb: AdminFeedback | null) => void;
	onSuccess?: (data: TData | undefined) => void;
	onFailure?: (data: TData | undefined) => void;
}

type SubmitCallback = ReturnType<SubmitFunction>;

/**
 * Builds the post-submit result handler for an admin form (usable directly or
 * inside `confirmAction(prompt, () => runAdminFormSubmit(options))`).
 */
export function runAdminFormSubmit<TData = Record<string, unknown>>(
	options: AdminFormEnhanceOptions<TData>
): SubmitCallback {
	options.onFeedback?.(null);
	options.onStart?.();
	options.setSaving?.(true);

	return async ({ result, update }) => {
		options.setSaving?.(false);

		const unexpectedErr = getUnexpectedActionError(result as ActionResult, options.fallbackError);
		if (unexpectedErr) {
			options.onFeedback?.({ error: unexpectedErr });
			return;
		}

		const shouldReset =
			options.reset === 'on-success'
				? result.type === 'success'
				: typeof options.reset === 'boolean'
					? options.reset
					: false;

		await update({ reset: shouldReset });

		if (result.type === 'success') {
			const fb = extractActionMessage(result.data);
			if (fb) options.onFeedback?.(fb);
			options.onSuccess?.(result.data as TData | undefined);
		} else if (result.type === 'failure') {
			const fb = extractActionMessage(result.data);
			options.onFeedback?.(fb ?? { error: options.fallbackError });
			options.onFailure?.(result.data as TData | undefined);
		}
	};
}

/**
 * Shared `use:enhance` handler for admin forms: manages busy state, safely catches
 * non-ActionResult errors (403 CSRF, 500s, network failures) without discarding
 * client state or filters, and surfaces action feedback consistently.
 */
export function createAdminFormEnhance<TData = Record<string, unknown>>(
	options: AdminFormEnhanceOptions<TData>
): SubmitFunction {
	return async (input) => {
		if (options.beforeSubmit) {
			try {
				await options.beforeSubmit(input);
			} catch (err) {
				input.cancel();
				options.onFeedback?.({
					error: err instanceof Error && err.message ? err.message : options.fallbackError
				});
				return;
			}
		}
		return runAdminFormSubmit(options);
	};
}

/**
 * Keeps an editable local form draft synchronized with its persisted server source,
 * resetting ONLY when the serialized server baseline for that entity actually changes.
 * Prevents sibling refreshes (e.g., uploading/reordering images or toggling section
 * visibility) from wiping unsaved edits in neighboring fields.
 */
export function createSyncedDraft<T>(getSource: () => T) {
	const initialJson = JSON.stringify(untrack(getSource));
	let lastJson = initialJson;
	let value = $state<T>(JSON.parse(initialJson) as T);

	$effect.pre(() => {
		const nextJson = JSON.stringify(getSource());
		if (nextJson !== lastJson) {
			lastJson = nextJson;
			value = JSON.parse(nextJson) as T;
		}
	});

	return {
		get value() {
			return value;
		},
		set value(next: T) {
			value = next;
		},
		reset(next: T) {
			const nextJson = JSON.stringify(next);
			lastJson = nextJson;
			value = JSON.parse(nextJson) as T;
		}
	};
}
