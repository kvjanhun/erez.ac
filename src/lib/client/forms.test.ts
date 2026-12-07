import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetNativeForm } from './forms';

describe('resetNativeForm', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	it('calls HTMLFormElement.prototype.reset even when form.reset is shadowed by a control', () => {
		const protoReset = vi.fn();
		vi.stubGlobal('HTMLFormElement', {
			prototype: { reset: protoReset }
		});

		const clobberedForm = {
			reset: { tagName: 'INPUT', name: 'reset' }
		} as unknown as HTMLFormElement;

		resetNativeForm(clobberedForm);

		expect(protoReset).toHaveBeenCalledTimes(1);
		expect(protoReset).toHaveBeenCalledWith();
		expect(protoReset.mock.instances[0]).toBe(clobberedForm);
	});
});
