<script lang="ts">
import { enhance } from '$app/forms';
import UploadIcon from '~icons/hugeicons/upload-04';
import { type AdminFeedback, getUnexpectedActionError } from './confirm.svelte';

interface Props {
	projectId: string;
	hasExisting: boolean;
	onFeedback: (fb: AdminFeedback | null) => void;
}

const { projectId, hasExisting, onFeedback }: Props = $props();

let uploading = $state(false);

function extractActionMessage(data: unknown): AdminFeedback | null {
	if (!data || typeof data !== 'object') return null;
	if ('error' in data && typeof data.error === 'string') return { error: data.error };
	if ('saved' in data && typeof data.saved === 'string') return { saved: data.saved };
	return null;
}
</script>

<form
	method="POST"
	action="?/uploadImage"
	enctype="multipart/form-data"
	class="grid upload-form"
	class:has-existing={hasExisting}
	use:enhance={() => {
		onFeedback(null);
		uploading = true;
		return async ({ result, update }) => {
			uploading = false;
			const unexpectedErr = getUnexpectedActionError(result, 'Image upload failed.');
			if (unexpectedErr) {
				onFeedback({ error: unexpectedErr });
				return;
			}
			await update({ reset: result.type === 'success' });
			if (result.type === 'success' || result.type === 'failure') {
				const fb = extractActionMessage(result.data);
				if (fb) onFeedback(fb);
			}
		};
	}}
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
