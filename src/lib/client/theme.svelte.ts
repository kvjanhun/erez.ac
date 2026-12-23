import { browser } from '$app/environment';

const STORAGE_KEY = 'erez-color-scheme';

function readMetaScheme(): string {
	return (
		document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')?.content ?? 'light dark'
	);
}

function computeRenderedDark(): boolean {
	if (!browser) return false;
	const content = readMetaScheme();
	if (content === 'dark' || content === 'light') {
		return content === 'dark';
	}
	return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/**
 * Reactive controller synchronized with `<meta name="color-scheme">`,
 * `localStorage`, OS media changes, and cross-tab storage events.
 */
export function createThemeState() {
	let dark = $state(false);

	function syncFromDom() {
		dark = computeRenderedDark();
	}

	$effect(() => {
		if (!browser) return;
		syncFromDom();
		const mq = window.matchMedia('(prefers-color-scheme: dark)');
		const onMediaChange = () => syncFromDom();
		const onStorage = (event: StorageEvent) => {
			if (event.key !== null && event.key !== STORAGE_KEY) return;
			const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
			if (meta) {
				const saved = event.newValue;
				meta.content = saved === 'light' || saved === 'dark' ? saved : 'light dark';
			}
			syncFromDom();
		};
		mq.addEventListener('change', onMediaChange);
		window.addEventListener('storage', onStorage);
		return () => {
			mq.removeEventListener('change', onMediaChange);
			window.removeEventListener('storage', onStorage);
		};
	});

	function toggle() {
		if (!browser) return;
		const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
		if (!meta) return;
		const target = dark ? 'light' : 'dark';
		const system = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
		try {
			if (target === system) {
				localStorage.removeItem(STORAGE_KEY);
				meta.content = 'light dark';
			} else {
				localStorage.setItem(STORAGE_KEY, target);
				meta.content = target;
			}
		} catch {
			meta.content = target;
		}
		dark = target === 'dark';
	}

	return {
		get dark() {
			return dark;
		},
		toggle
	};
}
