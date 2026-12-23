<script lang="ts">
interface Props {
	open: boolean;
	title: string;
	message: string;
	confirmLabel?: string;
	cancelLabel?: string;
	onConfirm: () => void;
	onCancel: () => void;
}

const {
	open,
	title,
	message,
	confirmLabel = 'Delete',
	cancelLabel = 'Cancel',
	onConfirm,
	onCancel
}: Props = $props();

const titleId = $props.id();
let dialogEl: HTMLDialogElement | undefined = $state();
let cancelBtn: HTMLButtonElement | undefined = $state();

$effect(() => {
	if (!dialogEl) return;
	if (open && !dialogEl.open) {
		dialogEl.showModal();
		cancelBtn?.focus();
	} else if (!open && dialogEl.open) {
		dialogEl.close();
	}
});

function handleClose() {
	if (!dialogEl) return;
	const choice = dialogEl.returnValue;
	dialogEl.returnValue = '';
	if (choice === 'confirm') {
		onConfirm();
	} else {
		onCancel();
	}
}
</script>

<dialog
	bind:this={dialogEl}
	class="confirm-dialog"
	aria-labelledby={titleId}
	onclose={handleClose}
>
	{#if open}
		<div class="confirm-body">
			<h1 id={titleId} class="confirm-title">{title}</h1>
			<p class="confirm-msg">{message}</p>
			<form method="dialog" class="confirm-actions">
				<button type="submit" value="confirm" class="btn-solid danger-btn">{confirmLabel}</button>
				<!-- svelte-ignore a11y_autofocus -->
				<button type="submit" value="cancel" class="btn-ghost" autofocus bind:this={cancelBtn}>
					{cancelLabel}
				</button>
			</form>
		</div>
	{/if}
</dialog>

<style>
	dialog.confirm-dialog {
		margin: auto;
		inline-size: min(26rem, calc(100vw - 2rem));
		background: var(--surface);
		color: var(--ink);
		border: 1px solid var(--border);
		border-radius: var(--radius-card);
		padding: 0;
		box-shadow: 0 24px 64px rgba(0, 0, 0, 0.35);
	}

	dialog.confirm-dialog:modal {
		overscroll-behavior: contain;
	}

	dialog.confirm-dialog::backdrop {
		background: rgba(8, 10, 12, 0.65);
		backdrop-filter: blur(4px);
		overflow: hidden;
		overscroll-behavior: contain;
	}

	.confirm-body {
		padding: 1.4rem 1.5rem;
		display: grid;
		gap: 0.9rem;
	}

	.confirm-title {
		font-family: var(--font-head);
		font-size: 1.1rem;
		font-weight: 500;
		letter-spacing: -0.015em;
	}

	.confirm-msg {
		font-size: 0.9rem;
		color: var(--ink-muted);
	}

	.confirm-actions {
		display: flex;
		justify-content: flex-end;
		gap: 0.6rem;
		padding-block-start: 0.35rem;
	}

	.danger-btn {
		background: var(--status-err);
		color: var(--status-err-ink);
	}
</style>
