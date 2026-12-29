import type { EntityPlacement } from '@zylem/bridge';
import { afterEach, describe, expect, it } from 'vitest';
import {
	captureLevelEdit,
	commitLevelEdit,
	deleteLevelSelection,
	levelState,
	loadLevelDocument,
	patchLevelEntity,
	redoLevel,
	resetLevelEditor,
	selectLevelRow,
	undoLevel,
} from '../../src/components/level/level-state';
import { placementPreview } from '../../src/components/level/placement-preview';

function placement(typeId: string, props: EntityPlacement['props'] = {}): EntityPlacement {
	return { id: 'entry-1', name: 'Harbor', typeId, pose: {}, props };
}

describe('placement previews', () => {
	it('uses the zone action and authored dimensions with the same defaults as the viewport', () => {
		const zone = placement('zone', { action: 'checkpoint', size: { x: 4, y: 0.5 } });
		expect(placementPreview(zone)).toMatchObject({
			kind: 'zone',
			name: 'Harbor',
			detail: 'Checkpoint',
			bounds: { width: 4, height: 0.5, depth: 2 },
		});
		expect(placementPreview(placement('zone'))).toMatchObject({
			detail: 'Trigger zone',
			bounds: { width: 2, height: 2, depth: 2 },
		});
	});

	it('labels spawns by kind and archetype and keeps catalog actors distinct', () => {
		const spawn = placement('spawn', { spawnKind: 'enemy', archetype: 'crab' });
		expect(placementPreview(spawn)).toEqual({
			kind: 'spawn',
			name: 'Harbor',
			detail: 'Enemy · crab',
		});
		expect(placementPreview(placement('spawn')).detail).toBe('Player');
		const actor = { ...placement('catalog'), name: '', catalog: { typeId: 'beacon-crab' } };
		expect(placementPreview(actor)).toEqual({
			kind: 'actor',
			name: 'entry-1',
			detail: 'beacon-crab',
		});
	});
});

describe('placement previews during level edits', () => {
	afterEach(() => resetLevelEditor());

	it('tracks edits, Shift selection, deletion and undo on the authored placements', () => {
		const zone = placement('zone', { action: 'checkpoint' });
		const spawn = { ...placement('spawn'), id: 'entry-2' };
		loadLevelDocument({ version: 2, solids: [], doodads: [], entities: [zone, spawn] });
		const cards = () => levelState.document.entities.map(placementPreview);
		const initial = cards();
		selectLevelRow(zone.id);
		const before = captureLevelEdit();
		patchLevelEntity(zone.id, { name: 'Exit', action: 'finish', size: { x: 6, y: 4, z: 1 } });
		patchLevelEntity(spawn.id, { spawnKind: 'item', archetype: 'coin' });
		expect(cards()).toMatchObject([
			{ name: 'Exit', detail: 'Stage Finish', bounds: { width: 6, height: 4, depth: 1 } },
			{ detail: 'Item · coin' },
		]);
		commitLevelEdit(before, 'Edit placements');
		const edited = cards();
		selectLevelRow(spawn.id, true);
		expect(levelState.selectedIds).toEqual([zone.id, spawn.id]);
		expect(deleteLevelSelection()).toBe(true);
		expect(cards()).toEqual([]);
		undoLevel();
		expect(cards()).toEqual(edited);
		undoLevel();
		expect(cards()).toEqual(initial);
		redoLevel();
		expect(cards()).toEqual(edited);
	});
});
