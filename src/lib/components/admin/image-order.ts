/**
 * Returns a new array with the item at `fromIndex` moved to `toIndex`.
 * Leaves the array order unchanged if indexes match or are out of bounds.
 */
export function moveItem<T>(items: readonly T[], fromIndex: number, toIndex: number): T[] {
	if (
		fromIndex === toIndex ||
		fromIndex < 0 ||
		toIndex < 0 ||
		fromIndex >= items.length ||
		toIndex >= items.length
	) {
		return [...items];
	}
	const next = [...items];
	const [moved] = next.splice(fromIndex, 1);
	if (moved === undefined) return [...items];
	next.splice(toIndex, 0, moved);
	return next;
}

/**
 * Finds the insertion slot `0..midpoints.length` for a vertical pointer coordinate.
 * Returns the index of the first item whose vertical midpoint is strictly below `pointerY`.
 */
export function resolveVerticalDropSlot(midpoints: readonly number[], pointerY: number): number {
	for (let i = 0; i < midpoints.length; i += 1) {
		const mid = midpoints[i];
		if (mid !== undefined && pointerY < mid) {
			return i;
		}
	}
	return midpoints.length;
}

/**
 * Converts a gap insertion slot into the item's resulting array index after removal.
 * Both `slot === fromIndex` and `slot === fromIndex + 1` map back to `fromIndex` (no-op).
 */
export function insertionSlotToTargetIndex(fromIndex: number, slot: number): number {
	return slot > fromIndex ? slot - 1 : slot;
}

/**
 * Ensures submitted IDs are an exact 1:1 permutation of the current IDs (no additions, drops, or duplicates).
 */
export function isExactIdPermutation(
	currentIds: readonly string[],
	submittedIds: readonly string[]
): boolean {
	if (currentIds.length !== submittedIds.length) return false;
	const currentSet = new Set(currentIds);
	if (currentSet.size !== currentIds.length) return false;
	const seen = new Set<string>();
	for (const id of submittedIds) {
		if (!currentSet.has(id) || seen.has(id)) return false;
		seen.add(id);
	}
	return true;
}

/**
 * Swaps an item one step `'up'` or `'down'` and normalizes `sortOrder` to contiguous `0..N-1`.
 * Returns `null` when the item is missing or already at the boundary.
 */
export function reorderByDirection<T extends { id: string; sortOrder: number }>(
	items: readonly T[],
	id: string,
	direction: 'up' | 'down'
): T[] | null {
	const index = items.findIndex((item) => item.id === id);
	if (index < 0) return null;
	const targetIndex = direction === 'up' ? index - 1 : index + 1;
	if (targetIndex < 0 || targetIndex >= items.length) return null;
	return moveItem(items, index, targetIndex).map((item, sortOrder) => ({
		...item,
		sortOrder
	}));
}
