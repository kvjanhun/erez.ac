import { describe, expect, it } from 'vitest';
import {
	insertionSlotToTargetIndex,
	isExactIdPermutation,
	moveItem,
	reorderByDirection,
	resolveVerticalDropSlot
} from './image-order';

describe('image-order helpers', () => {
	it('moves items forward, backward, and leaves no-op/out-of-range moves unchanged', () => {
		const list = ['a', 'b', 'c', 'd'];
		expect(moveItem(list, 0, 2)).toEqual(['b', 'c', 'a', 'd']);
		expect(moveItem(list, 3, 1)).toEqual(['a', 'd', 'b', 'c']);
		expect(moveItem(list, 1, 1)).toEqual(['a', 'b', 'c', 'd']);
		expect(moveItem(list, -1, 2)).toEqual(['a', 'b', 'c', 'd']);
		expect(moveItem(list, 1, 4)).toEqual(['a', 'b', 'c', 'd']);
		expect(list).toEqual(['a', 'b', 'c', 'd']);
	});

	it('resolves vertical drop slots from item midpoints', () => {
		const midpoints = [50, 150, 250];
		expect(resolveVerticalDropSlot(midpoints, 0)).toBe(0);
		expect(resolveVerticalDropSlot(midpoints, 49)).toBe(0);
		expect(resolveVerticalDropSlot(midpoints, 50)).toBe(1);
		expect(resolveVerticalDropSlot(midpoints, 149)).toBe(1);
		expect(resolveVerticalDropSlot(midpoints, 150)).toBe(2);
		expect(resolveVerticalDropSlot(midpoints, 250)).toBe(3);
		expect(resolveVerticalDropSlot(midpoints, 999)).toBe(3);
	});

	it('maps insertion slots to final indexes and treats adjacent slots as no-ops', () => {
		expect(insertionSlotToTargetIndex(1, 0)).toBe(0);
		expect(insertionSlotToTargetIndex(1, 1)).toBe(1);
		expect(insertionSlotToTargetIndex(1, 2)).toBe(1);
		expect(insertionSlotToTargetIndex(1, 3)).toBe(2);
		expect(insertionSlotToTargetIndex(3, 0)).toBe(0);
		expect(insertionSlotToTargetIndex(0, 4)).toBe(3);
	});

	it('accepts only exact 1:1 permutations of current IDs', () => {
		const current = ['img-1', 'img-2', 'img-3'];
		expect(isExactIdPermutation(current, ['img-3', 'img-1', 'img-2'])).toBe(true);
		expect(isExactIdPermutation(current, ['img-1', 'img-2'])).toBe(false);
		expect(isExactIdPermutation(current, ['img-1', 'img-2', 'img-3', 'img-4'])).toBe(false);
		expect(isExactIdPermutation(current, ['img-1', 'img-1', 'img-3'])).toBe(false);
		expect(isExactIdPermutation(current, ['img-1', 'img-2', 'unknown'])).toBe(false);
	});

	it('swaps items by direction and normalizes sortOrder to contiguous 0..N-1', () => {
		const items = [
			{ id: 'a', sortOrder: 10 },
			{ id: 'b', sortOrder: 10 },
			{ id: 'c', sortOrder: 42 }
		];
		expect(reorderByDirection(items, 'b', 'up')).toEqual([
			{ id: 'b', sortOrder: 0 },
			{ id: 'a', sortOrder: 1 },
			{ id: 'c', sortOrder: 2 }
		]);
		expect(reorderByDirection(items, 'b', 'down')).toEqual([
			{ id: 'a', sortOrder: 0 },
			{ id: 'c', sortOrder: 1 },
			{ id: 'b', sortOrder: 2 }
		]);
		expect(reorderByDirection(items, 'a', 'up')).toBeNull();
		expect(reorderByDirection(items, 'c', 'down')).toBeNull();
		expect(reorderByDirection(items, 'missing', 'up')).toBeNull();
	});
});
