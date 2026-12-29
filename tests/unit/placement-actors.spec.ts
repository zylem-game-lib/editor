import type { EntityPlacement, EntitySummaryPayload } from '@zylem/bridge';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	applyEntityRemoved,
	applyEntityUpsert,
	applyThumbnails,
} from '../../src/bridge/sync-entities';
import { applyStageSnapshot } from '../../src/bridge/sync-stage';
import {
	levelHasUnsavedChanges,
	loadLevelDocument,
	resetLevelEditor,
	snapshotLevelDocument,
} from '../../src/components/level/level-state';
import {
	indexPlacementActors,
	placementActorPreview,
} from '../../src/components/level/placement-actors';
import { buildStageExport } from '../../src/components/stages/stage-export';
import { stageState } from '../../src/components/stages/stage-state';

const placement: EntityPlacement = {
	id: 'tiled-2',
	typeId: 'catalog',
	name: 'Coin',
	catalog: { typeId: 'coin' },
	pose: { position: { x: 2, y: 3, z: 0 } },
	props: {},
};
const link = { id: placement.id, catalogTypeId: 'coin' };
const bounds = { width: 1, height: 2, depth: 0.5 };
const summary: EntitySummaryPayload = {
	uuid: 'live-coin',
	name: placement.name,
	type: 'Sprite',
	position: { x: 2, y: 3, z: 0 },
	rotation: { x: 0, y: 0, z: 0 },
	scale: { x: 1, y: 1, z: 1 },
};

afterEach(() => {
	applyStageSnapshot({ stage: null, entities: [] });
	resetLevelEditor();
});

describe('placement actor previews', () => {
	const index = () => indexPlacementActors(stageState.entities);
	const preview = () => placementActorPreview(index(), placement);

	it('hydrates inline previews, then reads later images without reindexing actors', () => {
		applyStageSnapshot({
			stage: null,
			entities: [{ ...summary, levelPlacement: link, thumbnail: 'initial', bounds }],
		});
		const actors = index();
		expect(placementActorPreview(actors, placement)).toEqual({ url: 'initial', bounds });
		const updated = { ...bounds, width: 3 };
		applyThumbnails([{ uuid: summary.uuid, url: 'updated', bounds: updated }]);
		expect(placementActorPreview(actors, placement)).toEqual({ url: 'updated', bounds: updated });
	});

	it('uses summary dimensions until the image arrives, including after a new snapshot', () => {
		const entity = { ...summary, levelPlacement: link, bounds };
		applyEntityUpsert([entity]);
		const actors = index();
		expect(placementActorPreview(actors, placement)).toEqual({ bounds });
		applyThumbnails([{ uuid: summary.uuid, url: 'ready', bounds }]);
		expect(placementActorPreview(actors, placement)?.url).toBe('ready');
		applyStageSnapshot({ stage: null, entities: [entity] });
		expect(preview()).toEqual({ bounds });
		applyThumbnails([{ uuid: summary.uuid, url: 'refetched', bounds }]);
		expect(preview()?.url).toBe('refetched');
	});

	it('keeps a cached blob usable across repeated snapshots and releases it on replacement', () => {
		const revoke = vi.spyOn(URL, 'revokeObjectURL');
		try {
			const actor = { ...summary, levelPlacement: link, thumbnail: 'blob:live-actor' };
			applyStageSnapshot({ stage: null, entities: [actor] });
			applyStageSnapshot({ stage: null, entities: [actor] });
			expect(revoke).not.toHaveBeenCalled();
			expect(preview()?.url).toBe(actor.thumbnail);
			applyStageSnapshot({ stage: null, entities: [{ ...actor, thumbnail: 'replacement' }] });
			expect(revoke).toHaveBeenCalledExactlyOnceWith(actor.thumbnail);
			expect(preview()?.url).toBe('replacement');
		} finally {
			revoke.mockRestore();
		}
	});

	it('requires an exact catalog link even if names or UUIDs match', () => {
		applyEntityUpsert([{ ...summary, uuid: placement.id, thumbnail: 'unrelated' }]);
		expect(preview()).toBeUndefined();
		applyEntityUpsert([{ ...summary, levelPlacement: link, thumbnail: 'actor' }]);
		const actors = index();
		expect(placementActorPreview(actors, placement)?.url).toBe('actor');
		for (const candidate of [
			{ ...placement, id: 'different' },
			{ ...placement, catalog: { typeId: 'barrel' } },
			{ ...placement, catalog: undefined },
			{ ...placement, typeId: 'spawn' },
			{ ...placement, typeId: 'zone' },
		]) {
			expect(placementActorPreview(actors, candidate)).toBeUndefined();
		}
	});

	it('waits for a single owner during replacements and ignores late images for removed actors', () => {
		const original = { ...summary, levelPlacement: link, thumbnail: 'original' };
		applyEntityUpsert([original, { ...original, uuid: 'new-coin', thumbnail: 'replacement' }]);
		expect(preview()).toBeUndefined();
		applyEntityRemoved([summary.uuid]);
		expect(preview()?.url).toBe('replacement');
		applyThumbnails([{ uuid: summary.uuid, url: 'too-late', bounds }]);
		expect(preview()?.url).toBe('replacement');
		applyEntityRemoved(['new-coin']);
		expect(preview()).toBeUndefined();
	});

	it('does not reuse a stale lookup after a live actor changes placements', () => {
		applyEntityUpsert([{ ...summary, levelPlacement: link, thumbnail: 'coin' }]);
		const previous = index();
		const next = { ...link, id: 'tiled-3' };
		applyEntityUpsert([{ ...summary, levelPlacement: next }]);
		expect(placementActorPreview(previous, placement)).toBeUndefined();
		expect(placementActorPreview(index(), { ...placement, id: next.id })?.url).toBe('coin');
	});
});

describe('level actor identity', () => {
	it('keeps the snapshot association through pose updates and accepts a replacement', () => {
		applyStageSnapshot({ stage: null, entities: [{ ...summary, levelPlacement: link }] });
		applyEntityUpsert([{ ...summary, position: { x: 7, y: 3, z: 0 } }]);
		expect(stageState.entities[0]).toMatchObject({ levelPlacement: link, position: { x: 7 } });
		const next = { id: 'tiled-3', catalogTypeId: 'power-up' };
		applyEntityUpsert([{ ...summary, levelPlacement: next }]);
		expect(stageState.entities[0]?.levelPlacement).toEqual(next);
		applyStageSnapshot({ stage: null, entities: [summary] });
		expect(stageState.entities[0]?.levelPlacement).toBeUndefined();
	});

	it('keeps links and thumbnails out of stage exports and level saves', () => {
		loadLevelDocument({ version: 2, entities: [placement], solids: [], doodads: [] });
		applyEntityUpsert([
			{ ...summary, levelPlacement: link, thumbnail: 'data:image/png;base64,AA==' },
		]);
		expect(stageState.entities[0]?.levelPlacement).toEqual(link);
		expect(buildStageExport().entities).toEqual([summary]);
		expect(snapshotLevelDocument().document.entities).toEqual([placement]);
		expect(levelHasUnsavedChanges()).toBe(false);
	});
});
