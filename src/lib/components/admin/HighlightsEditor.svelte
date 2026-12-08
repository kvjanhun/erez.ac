<script lang="ts">
import type { HighlightItem } from '$lib/schemas/content';
import TrashIcon from '~icons/hugeicons/delete-02';
import PlusIcon from '~icons/hugeicons/plus-sign';

let { items = $bindable() }: { items: HighlightItem[] } = $props();

function nextHighlightId(): string {
	let n = items.length + 1;
	while (items.some((item) => item.id === `highlight-${n}`)) {
		n += 1;
	}
	return `highlight-${n}`;
}

function addHighlight() {
	if (items.length >= 4) return;
	items = [
		...items,
		{
			id: nextHighlightId(),
			icon: 'layout',
			title: { en: '', fi: '' },
			description: { en: '', fi: '' }
		}
	];
}

function removeHighlight(index: number) {
	items = items.filter((_, i) => i !== index);
}

function updateItem(index: number, patch: Partial<HighlightItem>) {
	items = items.map((item, i) => (i === index ? { ...item, ...patch } : item));
}

function updateLocalized(
	index: number,
	field: 'title' | 'description',
	locale: 'en' | 'fi',
	value: string
) {
	items = items.map((item, i) =>
		i === index ? { ...item, [field]: { ...item[field], [locale]: value } } : item
	);
}
</script>

<fieldset class="fieldset-box">
	<legend>Overview Highlights ({items.length}/4)</legend>

	{#each items as item, i (i)}
		<div class="sub-card">
			<div class="three-col">
				<div class="field">
					<label for={`hl-id-${i}`}>Key</label>
					<input
						id={`hl-id-${i}`}
						type="text"
						bind:value={() => item.id, (v) => updateItem(i, { id: v })}
						required
					/>
				</div>
				<div class="field">
					<label for={`hl-icon-${i}`}>Icon</label>
					<select
						id={`hl-icon-${i}`}
						bind:value={() => item.icon, (v) => updateItem(i, { icon: v })}
					>
						<option value="layout">layout</option>
						<option value="link">link</option>
						<option value="layers">layers</option>
						<option value="server">server</option>
						<option value="shield">shield</option>
					</select>
				</div>
				<div class="btn-row">
					<button type="button" class="btn-ghost tiny" onclick={() => removeHighlight(i)}>
						<TrashIcon width={13} height={13} aria-hidden="true" />
						<span>Remove</span>
					</button>
				</div>
			</div>

			<div class="two-col">
				<div class="field">
					<label for={`hl-ten-${i}`}>Title (EN)</label>
					<input
						id={`hl-ten-${i}`}
						type="text"
						bind:value={() => item.title.en, (v) => updateLocalized(i, 'title', 'en', v)}
						required
					/>
				</div>
				<div class="field">
					<label for={`hl-tfi-${i}`}>Title (FI)</label>
					<input
						id={`hl-tfi-${i}`}
						type="text"
						bind:value={() => item.title.fi, (v) => updateLocalized(i, 'title', 'fi', v)}
						required
					/>
				</div>
			</div>

			<div class="two-col">
				<div class="field">
					<label for={`hl-den-${i}`}>Description (EN)</label>
					<textarea
						id={`hl-den-${i}`}
						rows="2"
						bind:value={() => item.description.en, (v) => updateLocalized(i, 'description', 'en', v)}
						required
					></textarea>
				</div>
				<div class="field">
					<label for={`hl-dfi-${i}`}>Description (FI)</label>
					<textarea
						id={`hl-dfi-${i}`}
						rows="2"
						bind:value={() => item.description.fi, (v) => updateLocalized(i, 'description', 'fi', v)}
						required
					></textarea>
				</div>
			</div>
		</div>
	{/each}

	{#if items.length < 4}
		<div class="btn-row">
			<button type="button" class="btn-ghost tiny" onclick={addHighlight}>
				<PlusIcon width={13} height={13} aria-hidden="true" />
				<span>Add Highlight</span>
			</button>
		</div>
	{/if}
</fieldset>
