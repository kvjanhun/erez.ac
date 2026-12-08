import type { SubmitFunction } from '@sveltejs/kit';

export interface ConfirmPrompt {
	title: string;
	message: string;
	confirmLabel?: string;
}

export interface PendingConfirm extends ConfirmPrompt {
	form: HTMLFormElement;
}

type SubmitCallback = ReturnType<SubmitFunction>;

export interface ConfirmEnhance {
	(title: string, message: string, onConfirmed?: () => SubmitCallback): SubmitFunction;
	(prompt: () => ConfirmPrompt, onConfirmed?: () => SubmitCallback): SubmitFunction;
}

export function createConfirmState() {
	let pending = $state<PendingConfirm | null>(null);
	let confirmedForm = $state<HTMLFormElement | null>(null);

	function enhance(
		titleOrPrompt: string | (() => ConfirmPrompt),
		messageOrCallback?: string | (() => SubmitCallback),
		maybeCallback?: () => SubmitCallback
	): SubmitFunction {
		return ({ formElement, cancel }) => {
			const onConfirmed =
				typeof titleOrPrompt === 'function'
					? (messageOrCallback as (() => SubmitCallback) | undefined)
					: maybeCallback;

			if (confirmedForm === formElement) {
				confirmedForm = null;
				return onConfirmed?.();
			}
			cancel();
			const prompt: ConfirmPrompt =
				typeof titleOrPrompt === 'function'
					? titleOrPrompt()
					: { title: titleOrPrompt, message: String(messageOrCallback ?? '') };
			pending = { ...prompt, form: formElement };
		};
	}

	return {
		get pending() {
			return pending;
		},
		enhance: enhance as ConfirmEnhance,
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
