export interface PendingConfirm {
	title: string;
	message: string;
	form: HTMLFormElement;
}

export type ConfirmEnhance = (
	title: string,
	message: string
) => (input: { formElement: HTMLFormElement; cancel: () => void }) => void;

export function createConfirmState() {
	let pending = $state<PendingConfirm | null>(null);
	let confirmedForm = $state<HTMLFormElement | null>(null);

	return {
		get pending() {
			return pending;
		},
		enhance(title: string, message: string) {
			return ({ formElement, cancel }: { formElement: HTMLFormElement; cancel: () => void }) => {
				if (confirmedForm === formElement) {
					confirmedForm = null;
					return;
				}
				cancel();
				pending = { title, message, form: formElement };
			};
		},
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
