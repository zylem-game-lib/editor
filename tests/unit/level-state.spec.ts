import {
	boxBrush,
	createSurface,
	DEFAULT_DRAW_SHAPE,
	getZylemBridge,
	type LevelDocument,
	type LevelElementRef,
	type LevelSyncPayload,
} from '@zylem/bridge';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
	addLevelTextureEntry,
	applyLevelSelect,
	clearLevelSelection,
	ensureWorldMesh,
	levelHasTexture,
	levelState,
	loadLevelDocument,
	patchLevelEntity,
	receiveLevelSource,
	resetLevelEditor,
	selectLevelRow,
	setLevelDrawSegments,
	setLevelDrawShape,
	setLevelDrawSides,
	setLevelDrawThickness,
	setLevelDrawTurn,
	setLevelEditorActive,
	setLevelElementMode,
	setLevelPaintSurface,
	setLevelPlaying,
	setLevelSectorTint,
	setLevelShown,
	snapshotLevelDocument,
	toggleLevelLayerHidden,
	toggleLevelSectorHidden,
	turnLevelDrawShape,
	undoLevel,
} from '../../src/components/level/level-state';
import { setGridVisible, transformState } from '../../src/components/transform/transform-state';

let syncs: LevelSyncPayload[];
let stopCapture: () => void = () => {};

/** Solid `a` alone, `b` and `c` in group `arch`, doodad `d`, spawn `e`. */
function scene(): LevelDocument {
	const box = (x: number) => boxBrush({ x, y: 0, z: 0 }, { x: x + 1, y: 1, z: 1 });
	return {
		version: 2,
		solids: [
			{ id: 'a', planes: box(0) },
			{ id: 'b', planes: box(4), groupId: 'arch' },
			{ id: 'c', planes: box(6), groupId: 'arch' },
		],
		doodads: [{ id: 'd', typeId: 'box', pose: { position: { x: 1, y: 0, z: 0 } }, props: {} }],
		entities: [
			{
				id: 'e',
				typeId: 'spawn',
				name: 'spawn-1',
				pose: { position: { x: 0, y: 1, z: 0 } },
				props: { spawnKind: 'player', archetype: '' },
			},
		],
	};
}

function face(brushId: string, plane: number): LevelElementRef {
	return { brushId, kind: 'face', planes: [plane] };
}

const lastSync = () => syncs[syncs.length - 1];

beforeEach(() => {
	const { channel } = getZylemBridge();
	channel.reset();
	resetLevelEditor();
	loadLevelDocument(scene());
	setLevelEditorActive(true);
	syncs = [];
	stopCapture = channel.on('level:sync', (payload) => syncs.push(payload));
});

afterEach(() => {
	stopCapture();
});

describe('the level supplied by a running stage', () => {
	it('keeps a new mesh on the same stage and clears it on a different empty stage', () => {
		resetLevelEditor();
		receiveLevelSource({ stageId: 'first', document: null });
		setLevelEditorActive(true);
		ensureWorldMesh();
		receiveLevelSource({ stageId: 'first', document: null });
		expect(levelState.document.terrain).toHaveLength(1);
		receiveLevelSource({ stageId: 'second', document: null });
		expect(lastSync().document.terrain).toBeUndefined();
		expect(levelState.undoDepth).toBe(0);
	});

	it('leaves a world made from solid brushes unchanged', () => {
		const before = snapshotLevelDocument();
		ensureWorldMesh();
		expect(snapshotLevelDocument()).toEqual(before);
		expect(levelState.undoDepth).toBe(0);
	});

	it('opens the stage document, keeps edits on backfill and follows the next course', () => {
		resetLevelEditor();
		const harbor = {
			stageId: 'harbor',
			document: JSON.parse(JSON.stringify(scene())) as LevelDocument,
		};
		receiveLevelSource(harbor);
		expect(syncs).toHaveLength(0);
		setLevelEditorActive(true);
		expect(lastSync().document).toEqual(harbor.document);
		expect(lastSync().documentChange).toBe('load');
		levelState.selectedIds = ['a'];
		patchLevelEntity('e', { name: 'cliff-entry' });
		expect(lastSync().documentChange).toBe('edit');
		receiveLevelSource(harbor);
		expect(levelState.selectedIds).toEqual(['a']);
		expect(levelState.document.entities[0]?.name).toBe('cliff-entry');
		expect(harbor.document.entities[0]?.name).toBe('spawn-1');

		const coast = { ...scene(), solids: [] };
		receiveLevelSource({ stageId: 'coast', document: coast });
		expect(lastSync().document).toEqual(coast);
		expect(levelState.selectedIds).toEqual([]);
		receiveLevelSource({ stageId: 'title', document: null });
		expect(lastSync().document.entities).toEqual([]);
	});

	it('keeps the document explicitly opened by Creator', () => {
		const opened = snapshotLevelDocument();
		receiveLevelSource({ stageId: 'running', document: { ...scene(), entities: [] } });
		expect(snapshotLevelDocument()).toEqual(opened);
	});
});

describe('applyLevelSelect: objects', () => {
	it('replaces the selection with the hit, and syncs without an undo step', () => {
		levelState.selectedIds = ['a'];
		applyLevelSelect({ id: 'd' });
		expect(levelState.selectedIds).toEqual(['d']);
		expect(levelState.activeLayer).toBe('doodad');
		expect(lastSync()?.selectedIds).toEqual(['d']);
		expect(lastSync()?.documentChange).toBe('none');
		expect(levelState.undoDepth).toBe(0);
	});

	it('clears on empty space, unless Shift is held', () => {
		levelState.selectedIds = ['a'];
		applyLevelSelect({ id: null, additive: true });
		expect(levelState.selectedIds).toEqual(['a']);
		applyLevelSelect({ id: null });
		expect(levelState.selectedIds).toEqual([]);
	});

	it('picks a grouped solid with its whole group', () => {
		applyLevelSelect({ id: 'c' });
		expect(levelState.selectedIds).toEqual(['b', 'c']);
	});

	it('picks one member of a group on a double-click', () => {
		applyLevelSelect({ id: 'c', ungroup: true });
		expect(levelState.selectedIds).toEqual(['c']);
	});

	it('adds a Shift-clicked hit, and takes it out once it is wholly selected', () => {
		applyLevelSelect({ id: 'a' });
		applyLevelSelect({ id: 'b', additive: true });
		expect(levelState.selectedIds).toEqual(['a', 'b', 'c']);
		applyLevelSelect({ id: 'e', additive: true });
		expect(levelState.selectedIds).toEqual(['a', 'b', 'c', 'e']);
		applyLevelSelect({ id: 'c', additive: true });
		expect(levelState.selectedIds).toEqual(['a', 'e']);
		applyLevelSelect({ id: 'a', additive: true });
		expect(levelState.selectedIds).toEqual(['e']);
	});

	it('adds the rest of a group that is only partly selected', () => {
		applyLevelSelect({ id: 'b', ungroup: true });
		applyLevelSelect({ id: 'c', additive: true });
		expect(levelState.selectedIds).toEqual(['b', 'c']);
		applyLevelSelect({ id: 'b', additive: true, ungroup: true });
		expect(levelState.selectedIds).toEqual(['c']);
	});

	it('treats an id the document does not have as empty space', () => {
		levelState.selectedIds = ['a'];
		applyLevelSelect({ id: 'gone', additive: true });
		expect(levelState.selectedIds).toEqual(['a']);
		applyLevelSelect({ id: 'gone' });
		expect(levelState.selectedIds).toEqual([]);
	});
});

describe('applyLevelSelect: elements', () => {
	beforeEach(() => {
		setLevelElementMode('face');
	});

	it('replaces the elements and selects the solids that own them', () => {
		applyLevelSelect({ id: 'a', elements: [face('a', 2), face('b', 0)] });
		expect(levelState.selectedElements).toEqual([face('a', 2), face('b', 0)]);
		expect(levelState.selectedIds).toEqual(['a', 'b']);
		expect(lastSync()).toMatchObject({
			elementMode: 'face',
			elements: [face('a', 2), face('b', 0)],
			selectedIds: ['a', 'b'],
		});

		applyLevelSelect({ id: 'c', elements: [face('c', 1)] });
		expect(levelState.selectedElements).toEqual([face('c', 1)]);
		expect(levelState.selectedIds).toEqual(['c']);
	});

	it('toggles Shift-clicked elements across solids', () => {
		applyLevelSelect({ id: 'a', elements: [face('a', 2)] });
		applyLevelSelect({ id: 'b', elements: [face('b', 2)], additive: true });
		applyLevelSelect({ id: 'a', elements: [face('a', 3)], additive: true });
		expect(levelState.selectedElements).toEqual([face('a', 2), face('b', 2), face('a', 3)]);
		expect(levelState.selectedIds).toEqual(['a', 'b']);

		applyLevelSelect({ id: 'a', elements: [face('a', 2)], additive: true });
		expect(levelState.selectedElements).toEqual([face('b', 2), face('a', 3)]);
		expect(levelState.selectedIds).toEqual(['b', 'a']);
	});

	it('tells elements apart by solid, kind, and every plane', () => {
		setLevelElementMode('edge');
		const edge = (brushId: string, planes: number[]): LevelElementRef => ({
			brushId,
			kind: 'edge',
			planes,
		});
		applyLevelSelect({ id: 'a', elements: [edge('a', [0, 2])] });
		applyLevelSelect({ id: 'a', elements: [edge('a', [0, 3])], additive: true });
		applyLevelSelect({ id: 'b', elements: [edge('b', [0, 2])], additive: true });
		expect(levelState.selectedElements).toHaveLength(3);
		applyLevelSelect({ id: 'a', elements: [edge('a', [0, 2])], additive: true });
		expect(levelState.selectedElements).toEqual([edge('a', [0, 3]), edge('b', [0, 2])]);
	});

	it('clears on a click with no element, unless Shift is held', () => {
		applyLevelSelect({ id: 'a', elements: [face('a', 2)] });
		applyLevelSelect({ id: null, additive: true });
		expect(levelState.selectedElements).toEqual([face('a', 2)]);
		applyLevelSelect({ id: 'a', elements: [], additive: true });
		expect(levelState.selectedElements).toEqual([face('a', 2)]);

		applyLevelSelect({ id: 'a' });
		expect(levelState.selectedElements).toEqual([]);
		expect(levelState.selectedIds).toEqual([]);
		applyLevelSelect({ id: 'a', elements: [face('a', 2)] });
		applyLevelSelect({ id: null, elements: [] });
		expect(levelState.selectedElements).toEqual([]);
	});

	it('keeps only elements of the current kind on solids that exist', () => {
		applyLevelSelect({
			id: 'a',
			elements: [
				face('a', 2),
				{ brushId: 'a', kind: 'vertex', planes: [0, 2, 4] },
				face('gone', 1),
			],
		});
		expect(levelState.selectedElements).toEqual([face('a', 2)]);
		expect(levelState.selectedIds).toEqual(['a']);
	});
});

describe('selectLevelRow', () => {
	it('selects the row alone, ungrouped, and toggles it with Shift', () => {
		selectLevelRow('b');
		expect(levelState.selectedIds).toEqual(['b']);
		selectLevelRow('e', true);
		expect(levelState.selectedIds).toEqual(['b', 'e']);
		expect(levelState.activeLayer).toBe('entity');
		selectLevelRow('b', true);
		expect(levelState.selectedIds).toEqual(['e']);
	});

	it('leaves an element mode, since a row is a whole object', () => {
		setLevelElementMode('face');
		applyLevelSelect({ id: 'a', elements: [face('a', 2)] });
		selectLevelRow('c');
		expect(levelState.elementMode).toBe('object');
		expect(levelState.selectedElements).toEqual([]);
		expect(levelState.selectedIds).toEqual(['c']);
	});
});

describe('clearLevelSelection', () => {
	it('drops objects and elements, and reports whether anything was selected', () => {
		setLevelElementMode('face');
		applyLevelSelect({ id: 'a', elements: [face('a', 2)] });
		expect(clearLevelSelection()).toBe(true);
		expect(levelState.selectedIds).toEqual([]);
		expect(levelState.selectedElements).toEqual([]);
		expect(lastSync()?.elements).toEqual([]);
		expect(clearLevelSelection()).toBe(false);
	});

	it('does nothing while level mode is off', () => {
		levelState.selectedIds = ['a'];
		setLevelEditorActive(false);
		expect(clearLevelSelection()).toBe(false);
		expect(levelState.selectedIds).toEqual(['a']);
	});
});

describe('draw shape', () => {
	it('starts as the default box and rides on every sync', () => {
		expect(levelState.drawShape).toEqual(DEFAULT_DRAW_SHAPE);
		setLevelSectorTint(true);
		expect(lastSync()?.drawShape).toEqual(DEFAULT_DRAW_SHAPE);

		setLevelDrawShape('arch');
		expect(lastSync()?.drawShape).toEqual({ ...DEFAULT_DRAW_SHAPE, shape: 'arch' });
	});

	it('clamps the cylinder sides and arch segments to whole counts', () => {
		setLevelDrawSides(2);
		expect(levelState.drawShape.sides).toBe(3);
		setLevelDrawSides(100);
		expect(levelState.drawShape.sides).toBe(64);
		setLevelDrawSides(7.6);
		expect(levelState.drawShape.sides).toBe(8);

		setLevelDrawSegments(1);
		expect(levelState.drawShape.segments).toBe(2);
		setLevelDrawSegments(40);
		expect(levelState.drawShape.segments).toBe(32);
		setLevelDrawSegments(Number.NaN);
		expect(levelState.drawShape.segments).toBe(32);
	});

	it('keeps the arch thickness positive', () => {
		setLevelDrawThickness(0.5);
		expect(levelState.drawShape.thickness).toBe(0.5);
		setLevelDrawThickness(0);
		setLevelDrawThickness(-1);
		setLevelDrawThickness(Number.NaN);
		expect(levelState.drawShape.thickness).toBe(0.5);
	});

	it('wraps the turn, and turns a quarter at a time', () => {
		setLevelDrawTurn(5);
		expect(levelState.drawShape.turn).toBe(1);
		setLevelDrawTurn(-1);
		expect(levelState.drawShape.turn).toBe(3);
		turnLevelDrawShape();
		expect(levelState.drawShape.turn).toBe(0);
		turnLevelDrawShape();
		expect(levelState.drawShape.turn).toBe(1);
		expect(lastSync()?.drawShape?.turn).toBe(1);
	});

	it('is editor state, not an undo step', () => {
		setLevelDrawShape('wedge');
		turnLevelDrawShape();
		expect(levelState.undoDepth).toBe(0);
	});
});

describe('paint surface', () => {
	const BRICK = { ...createSurface('builtin:brick'), rotation: 0.5 };

	it('starts erasing, and rides on the sync once set, without an undo step', () => {
		toggleLevelLayerHidden('doodad');
		expect(lastSync()?.paintSurface).toBeNull();

		setLevelPaintSurface(BRICK);
		expect(lastSync()?.paintSurface).toEqual(BRICK);
		expect(levelState.paintSurface).not.toBe(BRICK);
		expect(levelState.undoDepth).toBe(0);

		setLevelPaintSurface(null);
		expect(lastSync()?.paintSurface).toBeNull();
	});

	it('knows the built-ins and the images in the library', () => {
		expect(levelHasTexture(levelState.document, 'builtin:grid')).toBe(true);
		expect(levelHasTexture(levelState.document, 'builtin:lava')).toBe(false);
		expect(levelHasTexture(levelState.document, 'tex-1')).toBe(false);
	});

	it('erases while the brush holds an image the library has lost', () => {
		addLevelTextureEntry({ id: 'tex-1', name: 'Moss', dataUrl: 'data:,', width: 1, height: 1 });
		setLevelPaintSurface(createSurface('tex-1'));
		expect(lastSync()?.paintSurface?.textureId).toBe('tex-1');

		undoLevel();
		expect(lastSync()?.paintSurface).toBeNull();
	});

	it('is left out while the level tools are off', () => {
		setLevelPaintSurface(BRICK);
		setLevelShown(true);
		setLevelEditorActive(false);
		expect(lastSync()?.tools).toBe(false);
		expect(lastSync()?.paintSurface).toBeNull();
	});
});

describe('sectors', () => {
	it('hides and shows sectors and tints them in the sync, without an undo step', () => {
		toggleLevelSectorHidden('0:0');
		toggleLevelSectorHidden('-1:2');
		expect(lastSync()?.hiddenSectors).toEqual(['0:0', '-1:2']);
		toggleLevelSectorHidden('0:0');
		expect(levelState.hiddenSectors).toEqual(['-1:2']);

		expect(lastSync()?.showSectorTint).toBe(false);
		setLevelSectorTint(true);
		expect(lastSync()?.showSectorTint).toBe(true);
		expect(levelState.undoDepth).toBe(0);
	});
});

describe('level editing grid', () => {
	it('turns the grid on when editing starts, and leaves a later hide alone', () => {
		setLevelEditorActive(false);
		setGridVisible(false);
		setLevelEditorActive(true);
		expect(transformState.gridVisible).toBe(true);

		setGridVisible(false);
		expect(transformState.gridVisible).toBe(false);

		setLevelEditorActive(false);
		setLevelEditorActive(true);
		expect(transformState.gridVisible).toBe(true);
	});
});

describe('level tools and the kept preview', () => {
	it('marks every sync in level mode as having the tools on', () => {
		setLevelSectorTint(true);
		expect(lastSync()?.tools).toBe(true);
	});

	it('removes the preview when level mode ends and nothing keeps it shown', () => {
		const { channel } = getZylemBridge();
		let closes = 0;
		const stop = channel.on('level:close', () => {
			closes += 1;
		});
		levelState.selectedIds = ['a'];
		setLevelEditorActive(false);
		stop();

		expect(closes).toBe(1);
		expect(syncs).toEqual([]);
		// Without modes the selection waits for level mode to come back, as before.
		expect(levelState.selectedIds).toEqual(['a']);
	});

	it('keeps the preview with the tools off when it is kept shown', () => {
		const { channel } = getZylemBridge();
		let closes = 0;
		const stop = channel.on('level:close', () => {
			closes += 1;
		});
		setLevelShown(true);
		setLevelElementMode('face');
		applyLevelSelect({ id: 'a', elements: [face('a', 2)] });
		levelState.placement = { kind: 'spawn' };
		syncs = [];

		setLevelEditorActive(false);
		expect(closes).toBe(0);
		expect(syncs).toHaveLength(1);
		expect(lastSync()).toMatchObject({
			tools: false,
			selectedIds: [],
			elements: [],
			elementMode: 'object',
			placement: null,
		});

		// Edits that reach the document still show.
		applyLevelSelect({ id: 'a' });
		expect(lastSync()).toMatchObject({ tools: false, selectedIds: ['a'] });
		expect(clearLevelSelection()).toBe(true);

		setLevelShown(false);
		stop();
		expect(closes).toBe(1);
	});

	it('shows the whole level, untinted, while the tools are off', () => {
		setLevelShown(true);
		toggleLevelLayerHidden('doodad');
		toggleLevelSectorHidden('0:0');
		setLevelSectorTint(true);
		expect(lastSync()).toMatchObject({
			hiddenLayers: ['doodad'],
			hiddenSectors: ['0:0'],
			showSectorTint: true,
		});

		setLevelEditorActive(false);
		expect(lastSync()).toMatchObject({
			hiddenLayers: [],
			hiddenSectors: [],
			showSectorTint: false,
		});

		// The choices are kept for when the tools come back.
		setLevelEditorActive(true);
		expect(lastSync()).toMatchObject({
			hiddenLayers: ['doodad'],
			hiddenSectors: ['0:0'],
			showSectorTint: true,
		});
	});

	it('plays the document outside level mode when asked, and never inside it', () => {
		const { channel } = getZylemBridge();
		const plays: number[] = [];
		const stop = channel.on('level:play', ({ document }) => plays.push(document.solids.length));

		setLevelShown(true);
		setLevelPlaying(true);
		expect(plays).toEqual([]);
		setLevelSectorTint(true);
		expect(lastSync()?.tools).toBe(true);

		syncs = [];
		setLevelEditorActive(false);
		expect(plays).toEqual([3]);
		expect(syncs).toEqual([]);

		loadLevelDocument({ ...scene(), solids: [] });
		expect(plays).toEqual([3, 0]);

		setLevelPlaying(false);
		stop();
		expect(lastSync()).toMatchObject({ tools: false });
	});

	it('loads and plays a tile-only course when the editor tools are closed', () => {
		resetLevelEditor();
		setLevelShown(true);
		setLevelPlaying(true);
		const course = {
			version: 2 as const,
			solids: [],
			doodads: [],
			entities: [],
			tilemap: {
				source: 'test.tmj',
				pixelsPerUnit: 16,
				tileWidth: 16,
				tileHeight: 16,
				renderOrder: 'right-down' as const,
				atlases: [
					{
						firstGid: 1,
						count: 1,
						columns: 1,
						image: '/tiles.png',
						imageWidth: 16,
						imageHeight: 16,
						width: 16,
						height: 16,
						margin: 0,
						spacing: 0,
						offset: { x: 0, y: 0 },
						collision: {},
					},
				],
				layers: [
					{
						name: 'Ground',
						width: 2,
						height: 1,
						cells: [0, 0x80000001],
						offset: { x: 0, y: 0 },
						visible: true,
						opacity: 1,
						tint: '#ffffff',
						order: 0,
					},
				],
				collision: [],
			},
		};
		const plays: LevelDocument[] = [];
		const stop = getZylemBridge().channel.on('level:play', ({ document }) => plays.push(document));
		loadLevelDocument(course);
		stop();
		expect(plays).toEqual([course]);
		expect(snapshotLevelDocument().document).toEqual(course);
	});
});
