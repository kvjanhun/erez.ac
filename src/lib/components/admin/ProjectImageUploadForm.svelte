<script lang="ts">
import { enhance } from '$app/forms';
import { optimizeImageForUpload } from '$lib/client/image-optimize';
import UploadIcon from '~icons/hugeicons/upload-04';
import { createAdminFormEnhance } from './admin-form.svelte';
import type { AdminFeedback } from './confirm.svelte';

interface Props {
	projectId: string;
	hasExisting: boolean;
	onFeedback: (fb: AdminFeedback | null) => void;
}

const { projectId, hasExisting, onFeedback }: Props = $props();

let uploading = $state(false);
let optimizeUpload = $state(true);
let optimizeInputEl = $state<HTMLInputElement | undefined>();
</script>

<form
	method="POST"
	action="?/uploadImage"
	enctype="multipart/form-data"
	class="grid upload-form"
	class:has-existing={hasExisting}
	use:enhance={createAdminFormEnhance({
		fallbackError: 'Image upload failed.',
		reset: 'on-success',
		setSaving: (active) => (uploading = active),
		beforeSubmit: async ({ formData }) => {
			if (!optimizeUpload) return;
			const raw = formData.get('image');
			if (raw instanceof File && raw.size > 0) {
				const optimized = await optimizeImageForUpload(raw);
				if (optimized !== raw) {
					formData.set('image', optimized);
				}
			}
		},
		onFeedback,
		onSuccess: () => {
			if (optimizeInputEl) optimizeInputEl.checked = optimizeUpload;
		}
	})}
>
	<input type="hidden" name="projectId" value={projectId} />
	<div class="field">
		<label for={`img-file-${projectId}`}>Image (WebP/PNG/JPEG/AVIF, max 5 MiB)</label>
		<input
			id={`img-file-${projectId}`}
			name="image"
			type="file"
			accept="image/webp,image/png,image/jpeg,image/avif"
			required
		/>
	</div>
	<label class="check-label">
		<input
			type="checkbox"
			bind:this={optimizeInputEl}
			checked={optimizeUpload}
			onchange={(e) => (optimizeUpload = e.currentTarget.checked)}
		/>
		Optimize before upload (WebP, max 2400px)
	</label>
	<div class="two-col">
		<div class="field">
			<label for={`alt-en-${projectId}`}>Alt Text (EN)</label>
			<input id={`alt-en-${projectId}`} name="altEn" type="text" />
		</div>
		<div class="field">
			<label for={`alt-fi-${projectId}`}>Alt Text (FI)</label>
			<input id={`alt-fi-${projectId}`} name="altFi" type="text" />
		</div>
	</div>
	<div class="two-col">
		<div class="field">
			<label for={`cap-en-${projectId}`}>Caption (EN)</label>
			<input id={`cap-en-${projectId}`} name="captionEn" type="text" />
		</div>
		<div class="field">
			<label for={`cap-fi-${projectId}`}>Caption (FI)</label>
			<input id={`cap-fi-${projectId}`} name="captionFi" type="text" />
		</div>
	</div>
	<div class="btn-row">
		<button type="submit" class="btn-ghost" disabled={uploading} aria-busy={uploading}>
			<UploadIcon width={14} height={14} aria-hidden="true" />
			Upload Image
		</button>
	</div>
</form>

<style>
	.upload-form.has-existing {
		border-block-start: 1px solid var(--border);
		padding-block-start: 0.85rem;
	}
</style>
