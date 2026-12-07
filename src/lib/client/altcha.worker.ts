import { type Challenge, solveChallenge } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/web/pbkdf2';

self.onmessage = async (event: MessageEvent<{ challenge: Challenge }>) => {
	try {
		const solution = await solveChallenge({
			challenge: event.data.challenge,
			deriveKey
		});
		if (!solution) {
			self.postMessage({ error: 'ALTCHA solver timed out.' });
			return;
		}
		self.postMessage({ solution });
	} catch (err) {
		self.postMessage({
			error: err instanceof Error ? err.message : 'ALTCHA worker failed.'
		});
	}
};
