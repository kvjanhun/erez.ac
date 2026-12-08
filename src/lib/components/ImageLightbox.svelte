<script lang="ts">
import CloseIcon from '~icons/hugeicons/cancel-01';

export interface LightboxImage {
	title: string;
	caption: string;
	url?: string;
	alt: string;
}

interface Props {
	image: LightboxImage | null;
	closeLabel?: string;
	onClose: () => void;
}

const { image, closeLabel = 'Close', onClose }: Props = $props();
let dialogEl: HTMLDialogElement | undefined = $state();
const closedByAttr = { closedby: 'any' } as Record<string, string>;

$effect(() => {
	if (!dialogEl) return;
	if (image && !dialogEl.open) {
		dialogEl.showModal();
	} else if (!image && dialogEl.open) {
		dialogEl.close();
	}
});

// Fallback for browsers without native <dialog closedby="any"> support (e.g. Safari)
$effect(() => {
	if (!dialogEl || 'closedBy' in HTMLDialogElement.prototype) return;
	const dialog = dialogEl;
	const isOutside = (e: PointerEvent) => {
		const r = dialog.getBoundingClientRect();
		return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
	};
	let pressedOutside = false;
	const onPointerDown = (e: PointerEvent) => {
		pressedOutside = isOutside(e);
	};
	const onPointerUp = (e: PointerEvent) => {
		if (pressedOutside && isOutside(e)) {
			dialog.close();
		}
		pressedOutside = false;
	};
	dialog.addEventListener('pointerdown', onPointerDown);
	dialog.addEventListener('pointerup', onPointerUp);
	return () => {
		dialog.removeEventListener('pointerdown', onPointerDown);
		dialog.removeEventListener('pointerup', onPointerUp);
	};
});
</script>

<dialog
	bind:this={dialogEl}
	{...closedByAttr}
	class="lightbox"
	aria-labelledby="lightbox-title"
	onclose={onClose}
>
	{#if image}
		<div class="lb-head">
			<h1 id="lightbox-title" class="lb-title">{image.title}</h1>
			<button type="button" class="btn-ghost close-btn" onclick={() => dialogEl?.close()}>
				<CloseIcon width={15} height={15} aria-hidden="true" />
				<span>{closeLabel}</span>
			</button>
		</div>

		<div class="lb-stage">
			{#if image.url}
				<img src={image.url} alt={image.alt} class="lb-img" />
			{:else}
				<div class="lb-placeholder">
					<p>{image.title}</p>
				</div>
			{/if}
		</div>

		{#if image.caption}
			<p class="lb-cap">{image.caption}</p>
		{/if}
	{/if}
</dialog>

<style>
	dialog.lightbox {
		margin: auto;
		inline-size: min(56rem, calc(100vw - 2rem));
		max-block-size: calc(100dvh - 3rem);
		background: var(--surface);
		color: var(--ink);
		border: 1px solid var(--border);
		border-radius: var(--radius-card);
		padding: 0;
		overflow: auto;
		box-shadow: 0 30px 90px rgba(0, 0, 0, 0.45);
	}

	dialog.lightbox:modal {
		overscroll-behavior: contain;
	}

	dialog.lightbox::backdrop {
		background: rgba(8, 10, 12, 0.74);
		backdrop-filter: blur(5px);
		overflow: hidden;
		overscroll-behavior: contain;
	}

	.lb-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 0.85rem 1.25rem;
		border-block-end: 1px solid var(--border);
		font-family: var(--font-mono);
		font-size: 0.76rem;
	}

	.lb-title {
		font-family: var(--font-mono);
		font-size: 0.76rem;
		font-weight: 500;
	}

	.close-btn {
		min-block-size: 2rem;
		padding-inline: 0.7rem;
	}

	.lb-stage {
		padding: 1.25rem;
		background: var(--surface-recessed);
		color: var(--ink);
		display: grid;
		place-items: center;
		min-block-size: 18rem;
	}

	.lb-img {
		max-block-size: 68dvh;
		inline-size: auto;
		object-fit: contain;
		border-radius: var(--radius-control);
	}

	.lb-placeholder {
		font-family: var(--font-head);
		font-size: 1.35rem;
		padding: 3rem 1.5rem;
	}

	.lb-cap {
		padding: 1rem 1.25rem;
		font-size: 0.92rem;
		color: var(--ink-muted);
	}
</style>
