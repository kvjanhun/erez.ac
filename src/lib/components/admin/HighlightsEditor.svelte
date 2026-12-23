<script lang="ts">
import type { HighlightItem } from '$lib/schemas/content';
import ArrowDownIcon from '~icons/hugeicons/arrow-down-02';
import ArrowUpIcon from '~icons/hugeicons/arrow-up-02';
import TrashIcon from '~icons/hugeicons/delete-02';
import PlusIcon from '~icons/hugeicons/plus-sign';
import { moveItem } from './image-order';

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
	items.push({
		id: nextHighlightId(),
		icon: 'layout',
		title: { en: '', fi: '' },
		description: { en: '', fi: '' }
	});
}

function removeHighlight(index: number) {
	items.splice(index, 1);
}

function moveHighlight(index: number, delta: -1 | 1) {
	items = moveItem(items, index, index + delta);
}
</script>

<fieldset class="fieldset-box">
	<legend>Overview Highlights ({items.length}/4)</legend>
	<input type="hidden" name="highlights" value={JSON.stringify(items)} />

	{#each items as item, i (i)}
		<div class="sub-card">
			<div class="three-col">
				<div class="field">
					<label for={`hl-id-${i}`}>Key</label>
					<input id={`hl-id-${i}`} type="text" bind:value={item.id} required />
				</div>
				<div class="field">
					<label for={`hl-icon-${i}`}>Icon</label>
					<select id={`hl-icon-${i}`} bind:value={item.icon}>
						<option value="layout">layout</option>
						<option value="link">link</option>
						<option value="layers">layers</option>
						<option value="server">server</option>
						<option value="shield">shield</option>
					</select>
				</div>
				<div class="btn-row">
					{#if items.length > 1}
						<button
							type="button"
							class="btn-ghost tiny"
							disabled={i === 0}
							aria-label={`Move highlight ${i + 1} up`}
							onclick={() => moveHighlight(i, -1)}
						>
							<ArrowUpIcon width={13} height={13} aria-hidden="true" />
							<span>Up</span>
						</button>
						<button
							type="button"
							class="btn-ghost tiny"
							disabled={i === items.length - 1}
							aria-label={`Move highlight ${i + 1} down`}
							onclick={() => moveHighlight(i, 1)}
						>
							<ArrowDownIcon width={13} height={13} aria-hidden="true" />
							<span>Down</span>
						</button>
					{/if}
					<button type="button" class="btn-ghost tiny" onclick={() => removeHighlight(i)}>
						<TrashIcon width={13} height={13} aria-hidden="true" />
						<span>Remove</span>
					</button>
				</div>
			</div>

			<div class="two-col">
				<div class="field">
					<label for={`hl-ten-${i}`}>Title (EN)</label>
					<input id={`hl-ten-${i}`} type="text" bind:value={item.title.en} required />
				</div>
				<div class="field">
					<label for={`hl-tfi-${i}`}>Title (FI)</label>
					<input id={`hl-tfi-${i}`} type="text" bind:value={item.title.fi} required />
				</div>
			</div>

			<div class="two-col">
				<div class="field">
					<label for={`hl-den-${i}`}>Description (EN)</label>
					<textarea id={`hl-den-${i}`} rows="2" bind:value={item.description.en} required></textarea>
				</div>
				<div class="field">
					<label for={`hl-dfi-${i}`}>Description (FI)</label>
					<textarea id={`hl-dfi-${i}`} rows="2" bind:value={item.description.fi} required></textarea>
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
