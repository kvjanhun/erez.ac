/**
 * Reset the underlying native `<form>` element so browsers clear each control's
 * internal user-interacted flag (`:user-invalid` / `:user-valid`) whenever
 * `sveltekit-superforms` resets its reactive form store after a valid submit.
 */
export function resetNativeForm(formElement: HTMLFormElement): void {
	// Invoke via prototype to avoid DOM clobbering if a control is named "reset".
	HTMLFormElement.prototype.reset.call(formElement);
}
