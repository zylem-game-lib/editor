import { encodeTileCell, type LevelDocument, type LevelTilemap } from '@zylem/bridge';
import { beforeEach, describe, expect, it } from 'vitest';
import { applyLevelSelect } from '../../src/bridge/sync-editing';
import {
	applyLevelGesture,
	deleteObjects,
	duplicateObjects,
	layerOf,
} from '../../src/components/level/level-document';
import {
	addTilemapLayer,
	applyIncomingGesture,
	levelCanRedo,
	levelCanUndo,
	levelState,
	loadLevelDocument,
	redoLevel,
	removeTilemapLayer,
	reorderTilemapLayer,
	resetLevelEditor,
	resizeTilemapGrid,
	rotateTileBrushCW,
	setAtlasCollisionEntry,
	setLevelEditorActive,
	toggleTileBrushFlip,
	undoLevel,
	updateTilemapCollision,
} from '../../src/components/level/level-state';
import {
	addTileCollision,
	paintTileCells,
	resizeTilemap,
	setAtlasTileCollision,
	transformTileCollisions,
} from '../../src/components/level/tilemap-document';
import {
	cameraIdForPreset,
	setViewPreset,
	viewState,
} from '../../src/components/toolbar/view-state';
import {
	applyHarnessMode,
	harnessModeState,
	onHarnessModeChange,
	selectAuthoringMode,
} from '../../src/dev/harness-modes';

function makeTilemap(): LevelTilemap {
	return {
		source: 'stage-3.tmj',
		pixelsPerUnit: 32,
		tileWidth: 32,
		tileHeight: 32,
		renderOrder: 'right-down',
		atlases: [
			{
				firstGid: 1,
				count: 16,
				columns: 4,
				image: 'tiles.png',
				imageWidth: 128,
				imageHeight: 128,
				width: 32,
				height: 32,
				margin: 0,
				spacing: 0,
				offset: { x: 0, y: 0 },
				collision: { 0: { full: 'solid' } },
			},
		],
		layers: [
			{
				name: 'Background',
				width: 3,
				height: 2,
				cells: [0, 0, 0, 1, 2, 3],
				offset: { x: 0, y: 0 },
				visible: true,
				opacity: 1,
				tint: '#ffffff',
				order: -2,
			},
			{
				name: 'Terrain',
				width: 3,
				height: 2,
				cells: [0, 0, 0, 0, 1, 0],
				offset: { x: 0, y: 0 },
				visible: true,
				opacity: 1,
				tint: '#ffffff',
				order: -1,
			},
		],
		collision: [
			{
				id: 'bound-1',
				points: [
					{ x: 0, y: 0 },
					{ x: 32, y: 0 },
					{ x: 32, y: 32 },
					{ x: 0, y: 32 },
				],
			},
		],
	};
}

function makeDoc(): LevelDocument {
	return {
		version: 2,
		solids: [],
		doodads: [],
		entities: [],
		tilemap: makeTilemap(),
	};
}

describe('tilemap-document', () => {
	it('paints cells immutably and ignores out-of-bounds or unchanged cells', () => {
		const doc = makeDoc();
		const painted = paintTileCells(doc, 1, [
			{ col: 0, row: 0, gid: encodeTileCell(4, true, false, false) },
			{ col: 99, row: 0, gid: 2 },
		]);
		expect(painted).not.toBeNull();
		expect(painted?.tilemap?.layers[1]?.cells[0]).toBe(encodeTileCell(4, true, false, false));
		expect(doc.tilemap?.layers[1]?.cells[0]).toBe(0);
		expect(
			paintTileCells(painted!, 1, [{ col: 0, row: 0, gid: encodeTileCell(4, true, false, false) }])
		).toBeNull();
	});

	it('updates per-tile atlas collision specs', () => {
		const doc = makeDoc();
		const oneWay = setAtlasTileCollision(doc, 0, 2, 'oneWay');
		expect(oneWay?.tilemap?.atlases[0]?.collision[2]).toEqual({ full: 'oneWay' });
		const cleared = setAtlasTileCollision(oneWay!, 0, 0, 'none');
		expect(cleared?.tilemap?.atlases[0]?.collision[0]).toBeUndefined();
	});

	it('resizes every tile layer while preserving top-left cells', () => {
		const doc = makeDoc();
		const larger = resizeTilemap(doc, 4, 3);
		expect(larger?.tilemap?.layers[0]?.width).toBe(4);
		expect(larger?.tilemap?.layers[0]?.height).toBe(3);
		expect(larger?.tilemap?.layers[0]?.cells).toEqual([0, 0, 0, 0, 1, 2, 3, 0, 0, 0, 0, 0]);
	});

	it('adds, transforms, duplicates, and deletes collision bounds on the solid layer', () => {
		const doc = makeDoc();
		expect(layerOf(doc, 'bound-1')).toBe('solid');

		const added = addTileCollision(
			doc,
			{
				points: [
					{ x: 32, y: 0 },
					{ x: 64, y: 0 },
					{ x: 64, y: 32 },
					{ x: 32, y: 32 },
				],
				oneWay: true,
			},
			() => 'bound-2'
		);
		expect(added?.id).toBe('bound-2');
		expect(added?.document.tilemap?.collision).toHaveLength(2);

		const moved = transformTileCollisions(added!.document, new Set(['bound-1']), {
			kind: 'translate',
			delta: { x: 1, y: -1, z: 0 },
		});
		expect(moved?.collision[0]?.points[0]).toEqual({ x: 32, y: 32 });

		const dup = duplicateObjects(
			added!.document,
			['bound-1'],
			{ x: 2, y: 0, z: 0 },
			() => 'bound-3'
		);
		expect(dup?.selectIds).toEqual(['bound-3']);
		expect(dup?.document.tilemap?.collision).toHaveLength(3);

		const deleted = deleteObjects(dup!.document, ['bound-2', 'bound-3']);
		expect(deleted?.document.tilemap?.collision).toHaveLength(1);

		const gestureEdit = applyLevelGesture(doc, {
			kind: 'collision-update',
			id: 'bound-1',
			points: [
				{ x: 0, y: 0 },
				{ x: 64, y: 0 },
				{ x: 64, y: 32 },
				{ x: 0, y: 32 },
			],
			oneWay: true,
		});
		expect(gestureEdit?.document.tilemap?.collision[0]?.oneWay).toBe(true);
		expect(gestureEdit?.document.tilemap?.collision[0]?.points[1]).toEqual({ x: 64, y: 0 });
	});
});

describe('level-state tilemap integration', () => {
	beforeEach(() => {
		resetLevelEditor();
		loadLevelDocument(makeDoc());
		setLevelEditorActive(true);
	});

	it('records tile paint, atlas collision, layer, resize, and collision edits in undo/redo history', () => {
		expect(
			applyIncomingGesture({
				kind: 'tile-paint',
				layerIndex: 1,
				cells: [{ col: 0, row: 0, gid: encodeTileCell(3, true, false, false) }],
			})
		).toBe(true);
		expect(levelState.document.tilemap?.layers[1]?.cells[0]).toBe(
			encodeTileCell(3, true, false, false)
		);
		expect(levelCanUndo()).toBe(true);

		// Eyedropper updates brush without pushing undo
		const depthBeforeSample = levelState.undoDepth;
		expect(applyIncomingGesture({ kind: 'tile-eyedropper', layerIndex: 1, col: 0, row: 0 })).toBe(
			true
		);
		expect(levelState.tileBrush.gid).toBe(3);
		expect(levelState.tileBrush.flipH).toBe(true);
		expect(levelState.undoDepth).toBe(depthBeforeSample);

		toggleTileBrushFlip('flipV');
		rotateTileBrushCW();
		expect(levelState.tileBrush.flipD).toBe(true);

		expect(setAtlasCollisionEntry(0, 3, 'oneWay')).toBe(true);
		expect(addTilemapLayer({ name: 'Foreground' })).toBe(true);
		expect(levelState.document.tilemap?.layers).toHaveLength(3);
		expect(reorderTilemapLayer(2, 0)).toBe(true);
		expect(levelState.document.tilemap?.layers[0]?.name).toBe('Foreground');
		expect(removeTilemapLayer(0)).toBe(true);
		expect(resizeTilemapGrid(5, 4)).toBe(true);
		expect(updateTilemapCollision('bound-1', { oneWay: true })).toBe(true);
		expect(levelState.document.tilemap?.collision[0]?.oneWay).toBe(true);

		expect(undoLevel()).toBe(true);
		expect(levelState.document.tilemap?.collision[0]?.oneWay).toBeUndefined();
		expect(levelCanRedo()).toBe(true);
		expect(redoLevel()).toBe(true);
		expect(levelState.document.tilemap?.collision[0]?.oneWay).toBe(true);
	});

	it('routes 2D collision, marker and catalog actor picks to the Level Editor', () => {
		applyHarnessMode('entity-editor');
		const doc = makeDoc();
		doc.entities = ['spawn', 'zone', 'catalog'].map((typeId) => ({
			id: typeId,
			name: typeId,
			typeId,
			...(typeId === 'catalog' && { catalog: { typeId: 'runner' } }),
			pose: { position: { x: 5, y: -1, z: 0 } },
			props: {},
		}));
		loadLevelDocument(doc);
		for (const id of ['spawn', 'zone', 'catalog']) {
			applyHarnessMode('tile-editor');
			applyLevelSelect({ id: 'bound-1' });
			expect(harnessModeState.id).toBe('level-2d');
			expect(levelState.activeLayer).toBe('solid');
			applyHarnessMode('tile-editor');
			applyLevelSelect({ id });
			expect(harnessModeState.id).toBe('level-2d');
			expect(levelState.activeLayer).toBe('entity');
			expect(levelState.selectedIds).toEqual([id]);
		}
	});

	it('switches between both dimensions without losing a loaded tilemap or locking the mode', () => {
		harnessModeState.id = null;
		applyHarnessMode('entity-editor');
		setViewPreset('free');
		selectAuthoringMode('level-2d');
		expect(viewState.preset).toBe('front');
		expect(cameraIdForPreset(viewState.preset)).toBe('editor:front');
		applyHarnessMode('tile-editor');
		expect(viewState.preset).toBe('front');
		expect(levelState.activeLayer).toBe('doodad');
		const seen: string[] = [];
		const stop = onHarnessModeChange((id) => seen.push(id));
		selectAuthoringMode('world-mesh');
		expect(viewState.preset).toBe('isometric');
		applyHarnessMode('material-decorator');
		expect(levelState.document.tilemap).toEqual(makeTilemap());
		expect(harnessModeState.id).toBe('material-decorator');
		loadLevelDocument({ version: 2, solids: [], doodads: [], entities: [] });
		applyHarnessMode('tile-editor');
		expect(seen).toEqual(['world-mesh', 'material-decorator', 'tile-editor']);
		stop();
	});

	it('shows the new world from an angle when opened from a tilemap gameplay camera', () => {
		applyHarnessMode('entity-editor', { resetView: true });
		loadLevelDocument(makeDoc());
		selectAuthoringMode('world-mesh');
		expect(viewState.preset).toBe('isometric');
		expect(levelState.document.tilemap).toEqual(makeTilemap());
		expect(levelState.document.terrain).toHaveLength(1);
		expect(undoLevel()).toBe(true);
		expect(levelState.document).toEqual(makeDoc());
	});

	it('distinguishes 2D collision from world geometry and decoration in the same level', () => {
		const doc = makeDoc();
		const pose = { position: { x: 1, y: 2, z: 3 } };
		doc.doodads.push({ id: 'crate', typeId: 'box', pose, props: {} });
		doc.solids.push({ id: 'wall', planes: [] });
		loadLevelDocument(doc);
		applyHarnessMode('tile-editor');
		applyLevelSelect({ id: 'wall' });
		expect(harnessModeState.id).toBe('world-mesh');
		applyLevelSelect({ id: 'crate' });
		expect(harnessModeState.id).toBe('material-decorator');
		applyLevelSelect({ id: 'bound-1' });
		expect(harnessModeState.id).toBe('level-2d');
	});
});
