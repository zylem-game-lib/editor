// @vitest-environment happy-dom

import { boxBrush, getZylemBridge, type LevelDocument } from '@zylem/bridge';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { debugStore, setDebugStore } from '../../src/components/editor-store';
import { getDebugTool, setDebugTool } from '../../src/components/entities/entities-state';
import {
	deleteLevelSelection,
	levelHasUnsavedChanges,
	levelState,
	loadLevelDocument,
	redoLevel,
	resetLevelEditor,
	selectLevelObject,
	snapshotLevelDocument,
	undoLevel,
} from '../../src/components/level/level-state';
import {
	catalogState,
	setArmedType,
	setEntityCatalog,
} from '../../src/components/toolbar/catalog-state';
import { togglePaintTool } from '../../src/components/toolbar/toolbar-actions';
import { setViewPreset, viewState } from '../../src/components/toolbar/view-state';
import {
	applyHarnessMode,
	HARNESS_MODES,
	harnessModeProfile,
	harnessModeState,
	isHarnessSlot,
	onHarnessModeChange,
	selectAuthoringMode,
} from '../../src/dev/harness-modes';

const LEVEL_MODES = ['level-2d', 'tile-editor', 'world-mesh', 'material-decorator'] as const;

describe('harness modes', () => {
	it('lists the two shared modes first, followed by 2D and 3D modes', () => {
		expect(HARNESS_MODES.map((mode) => mode.id)).toEqual([
			'game-preview',
			'entity-editor',
			'hud-view',
			'level-2d',
			'tile-editor',
			'world-mesh',
			'material-decorator',
		]);
	});

	it('gives Game Preview play, debug, and the game camera', () => {
		expect(harnessModeProfile('game-preview')).toMatchObject({
			label: 'Game Preview',
			camera: 'game',
			debug: false,
			level: false,
			captureKeys: false,
			layer: null,
			context: ['snap', 'grid', 'translate', 'rotate', 'scale', 'play', 'undo', 'redo'],
		});
	});

	it('gives Entity Inspector debug, select, a camera menu, play, and the stage tools', () => {
		expect(harnessModeProfile('entity-editor')).toMatchObject({
			camera: 'game',
			cameraLayer: false,
			debug: true,
			level: false,
			captureKeys: true,
			layer: null,
			context: [
				'snap',
				'grid',
				'translate',
				'rotate',
				'scale',
				'add-object',
				'delete',
				'play',
				'geometry',
				'collision',
				'undo',
				'redo',
			],
		});
	});

	it('gives World Mesh Editor the solid layer and the geometry tools', () => {
		expect(harnessModeProfile('world-mesh')).toMatchObject({
			label: 'World Mesh Editor',
			camera: null,
			cameraLayer: false,
			debug: true,
			level: true,
			layer: 'solid',
			context: [
				'snap',
				'grid',
				'translate',
				'rotate',
				'scale',
				'draw-brush',
				'terrain-plane',
				'delete',
				'clip-brush',
				'vertex-brush',
				'edge-brush',
				'face-brush',
				'shear-brush',
				'subdivide-brush',
				'duplicate-selection',
				'add-spawn',
				'add-trigger',
				'navmesh',
				'test-path',
				'terrain-tag',
				'directional-vector',
				'obstacle-brush',
				'undo',
				'redo',
			],
		});
	});

	it('makes Edge, Face, and Shear real buttons rather than slots', () => {
		for (const action of ['edge', 'face', 'shear', 'edge-brush', 'face-brush', 'shear-brush']) {
			expect(isHarnessSlot(action)).toBe(false);
		}
		expect(isHarnessSlot('navmesh')).toBe(false);
	});

	it('groups 2D placement with collision and parallax with tile painting', () => {
		const level = harnessModeProfile('level-2d');
		const tiles = harnessModeProfile('tile-editor');
		expect(level.layer).toBe('solid');
		expect(tiles.layer).toBe('doodad');
		for (const action of ['draw-collision-box', 'add-spawn', 'add-trigger', 'place-actor']) {
			expect(level.context).toContain(action);
			expect(tiles.context).not.toContain(action);
		}
		for (const action of ['tile-paint', 'parallax-x', 'parallax-y']) {
			expect(tiles.context).toContain(action);
			expect(level.context).not.toContain(action);
		}
		expect(level.context.filter(isHarnessSlot)).toEqual(['navigation-2d', 'place-camera']);
		expect(tiles.context.filter(isHarnessSlot)).toEqual(['stamp-maker']);
	});

	it('gives Material Decorator the doodad layer and the look tools', () => {
		expect(harnessModeProfile('material-decorator')).toMatchObject({
			label: 'Material Decorator',
			layer: 'doodad',
			context: [
				'snap',
				'grid',
				'translate',
				'rotate',
				'scale',
				'add-doodad',
				'delete',
				'uv-brush',
				'material-editor',
				'decal',
				'splat',
				'undo',
				'redo',
			],
		});
	});

	it('keeps both toolbars available across all modes', () => {
		for (const profile of HARNESS_MODES) {
			expect(profile.main).toEqual([
				'save',
				'load',
				'debug',
				'select',
				'camera',
				'panel',
				'entity-editor',
				'hud-view',
				...LEVEL_MODES,
			]);
			expect(profile.cameraLayer).toBe(false);
			expect(profile.context.slice(0, 5)).toEqual(['snap', 'grid', 'translate', 'rotate', 'scale']);
			expect(profile.context.slice(-2)).toEqual(['undo', 'redo']);
			expect(new Set(profile.context).size).toBe(profile.context.length);
		}
		for (const id of LEVEL_MODES) {
			expect(harnessModeProfile(id).context).not.toEqual(
				expect.arrayContaining(['view-game', 'view-side', 'view-top', 'view-free'])
			);
		}
	});

	it('gives HUD View and Entity Inspector their slots', () => {
		expect(harnessModeProfile('hud-view')).toMatchObject({
			label: 'HUD',
			camera: 'game',
			captureKeys: false,
			layer: null,
			context: [
				'snap',
				'grid',
				'translate',
				'rotate',
				'scale',
				'place-hud',
				'delete',
				'bind-variable',
				'undo',
				'redo',
			],
		});
		expect(harnessModeProfile('entity-editor').label).toBe('Entity Inspector');
		expect(harnessModeProfile('entity-editor').context).toEqual([
			'snap',
			'grid',
			'translate',
			'rotate',
			'scale',
			'add-object',
			'delete',
			'play',
			'geometry',
			'collision',
			'undo',
			'redo',
		]);
	});
});

describe('applyHarnessMode', () => {
	let toolMessages: string[];
	let addTypeMessages: Array<string | null>;
	let stopCapture: Array<() => void> = [];

	beforeEach(() => {
		const { channel } = getZylemBridge();
		channel.reset();
		resetLevelEditor();
		setDebugTool('none');
		setEntityCatalog([{ id: 'box', label: 'Box' }]);
		setArmedType(null);
		toolMessages = [];
		addTypeMessages = [];
		stopCapture = [
			channel.on('tool:set', ({ tool }) => toolMessages.push(tool)),
			channel.on('add:type:set', ({ typeId }) => addTypeMessages.push(typeId)),
		];
	});

	afterEach(() => {
		for (const stop of stopCapture) stop();
		stopCapture = [];
	});

	it('opens both 2D modes without a tilemap and switches the editing plane with the mode', () => {
		applyHarnessMode('entity-editor');
		const { channel } = getZylemBridge();
		for (const mode of ['level-2d', 'tile-editor', 'material-decorator'] as const) {
			selectAuthoringMode(mode);
			expect(harnessModeState.id).toBe(mode);
			expect(levelState.active).toBe(true);
			expect(channel.getState('level:sync')?.authoringDimension).toBe(
				mode === 'material-decorator' ? '3d' : '2d'
			);
		}
		expect(viewState.preset).not.toBe('front');
	});

	it('creates one editable world on demand and preserves it across undo, redo and reload', () => {
		applyHarnessMode('entity-editor', { resetView: true });
		const empty = snapshotLevelDocument();
		selectAuthoringMode('world-mesh');
		expect(viewState.preset).toBe('isometric');
		const created = snapshotLevelDocument();
		expect(created.document.terrain).toMatchObject([
			{ cells: 16, pose: { position: { x: 0, y: 0, z: 0 } } },
		]);
		expect(levelHasUnsavedChanges()).toBe(true);
		selectAuthoringMode('world-mesh');
		expect(levelState.selectedIds).toEqual([created.document.terrain?.[0]?.id]);
		selectAuthoringMode('level-2d');
		expect(levelState.selectedIds).toEqual([]);
		selectAuthoringMode('entity-editor');
		selectAuthoringMode('world-mesh');
		expect(levelState.undoDepth).toBe(1);
		expect(undoLevel()).toBe(true);
		expect(snapshotLevelDocument()).toEqual(empty);
		expect(levelHasUnsavedChanges()).toBe(false);
		expect(redoLevel()).toBe(true);
		expect(snapshotLevelDocument()).toEqual(created);
		selectAuthoringMode('entity-editor');
		loadLevelDocument(created.document);
		selectAuthoringMode('world-mesh');
		expect(snapshotLevelDocument()).toEqual(created);
		expect(levelHasUnsavedChanges()).toBe(false);
	});

	it('opens World Mesh Editor with nothing armed', () => {
		applyHarnessMode('entity-editor');
		setDebugTool('add');
		setArmedType('box');
		toolMessages = [];

		applyHarnessMode('world-mesh');
		expect(levelState.active).toBe(true);
		expect(levelState.activeLayer).toBe('solid');
		expect(getDebugTool()).toBe('none');
		expect(toolMessages).toEqual(['none']);
		expect(catalogState.armedTypeId).toBeNull();
		expect(addTypeMessages).toEqual([null]);
		expect(levelState.placement).toBeNull();
	});

	it('keeps an armed brush when its common mode button is pressed again', () => {
		selectAuthoringMode('world-mesh');
		setDebugTool('brush');
		toolMessages = [];
		selectAuthoringMode('world-mesh');
		expect(getDebugTool()).toBe('brush');
		expect(toolMessages).toEqual([]);
	});

	it('tells the game nothing is armed even when the editor already thought so', () => {
		applyHarnessMode('world-mesh');
		expect(toolMessages).toEqual(['none']);
	});

	it('disarms a level tool when switching between level modes', () => {
		applyHarnessMode('material-decorator');
		setDebugTool('add');
		levelState.placement = { kind: 'spawn' };
		levelState.elementMode = 'face';

		applyHarnessMode('world-mesh');
		expect(getDebugTool()).toBe('none');
		expect(levelState.placement).toBeNull();
		expect(levelState.elementMode).toBe('object');

		setDebugTool('brush');
		applyHarnessMode('material-decorator');
		expect(getDebugTool()).toBe('none');
		expect(levelState.activeLayer).toBe('doodad');
	});

	it('puts the UV brush down on the way out of Material Decorator', () => {
		applyHarnessMode('material-decorator');
		togglePaintTool();
		expect(getDebugTool()).toBe('paint');

		applyHarnessMode('world-mesh');
		expect(getDebugTool()).toBe('none');

		applyHarnessMode('material-decorator');
		togglePaintTool();
		toolMessages = [];
		applyHarnessMode('entity-editor');
		expect(getDebugTool()).toBe('none');
		expect(toolMessages).toEqual(['none']);
	});

	it('returns to Entity Inspector from the common toolbar and releases the level brush', () => {
		applyHarnessMode('world-mesh');
		setDebugTool('brush');
		toolMessages = [];

		selectAuthoringMode('entity-editor');
		expect(harnessModeState.id).toBe('entity-editor');
		expect(levelState.active).toBe(false);
		expect(getDebugTool()).toBe('none');
		expect(toolMessages).toEqual(['none']);
	});

	it('keeps the camera and the debug flag when the mode changes', () => {
		harnessModeState.id = null;
		applyHarnessMode('entity-editor');
		expect(viewState.preset).toBe('game');
		expect(debugStore.debug).toBe(true);

		setViewPreset('perspective');
		viewState.camera = true;
		setDebugStore('debug', false);
		const { channel } = getZylemBridge();
		channel.reset();
		const debugMessages: boolean[] = [];
		const stop = channel.on('debug:set', ({ enabled }) => debugMessages.push(enabled));

		applyHarnessMode('world-mesh');
		expect(viewState.preset).toBe('perspective');
		expect(viewState.camera).toBe(true);
		expect(debugStore.debug).toBe(false);
		expect(debugMessages).toEqual([]);
		expect(levelState.active).toBe(true);
		stop();
	});

	it('keeps an already framed view when a level builder is the first or reset mode', () => {
		harnessModeState.id = null;
		setViewPreset('side');
		applyHarnessMode('world-mesh');
		expect(viewState.preset).toBe('side');
		applyHarnessMode('material-decorator', { resetView: true });
		expect(viewState.preset).toBe('side');
	});

	it('forces the game camera and debug off for the hidden fallback', () => {
		harnessModeState.id = null;
		applyHarnessMode('entity-editor');
		expect(viewState.preset).toBe('game');
		expect(debugStore.debug).toBe(true);

		setViewPreset('free');
		applyHarnessMode('game-preview', { resetView: true });
		expect(harnessModeState.id).toBe('game-preview');
		expect(harnessModeState.captureKeys).toBe(false);
		expect(viewState.preset).toBe('game');
		expect(viewState.camera).toBe(false);
		expect(debugStore.debug).toBe(false);
	});

	it('leaves the camera and debug flag when Game Preview is selected', () => {
		harnessModeState.id = null;
		applyHarnessMode('entity-editor');
		setViewPreset('perspective');
		setDebugStore('debug', true);

		applyHarnessMode('game-preview');
		expect(viewState.preset).toBe('perspective');
		expect(debugStore.debug).toBe(true);
		expect(harnessModeState.captureKeys).toBe(false);
	});

	it('keeps a tool the next mode still shows', () => {
		applyHarnessMode('world-mesh');
		setDebugTool('rotate');
		toolMessages = [];

		applyHarnessMode('entity-editor');
		expect(getDebugTool()).toBe('rotate');
		expect(toolMessages).toEqual([]);
	});
});

describe('the level document across modes', () => {
	/** What the game was last told to do with the level. */
	type LevelMessage =
		| { kind: 'sync'; tools: boolean | undefined; selectedIds: string[] }
		| { kind: 'play'; solids: number }
		| { kind: 'close' };

	let messages: LevelMessage[];
	let stopCapture: Array<() => void> = [];

	function oneSolid(): LevelDocument {
		return {
			version: 2,
			solids: [{ id: 'wall', planes: boxBrush({ x: 0, y: 0, z: 0 }, { x: 1, y: 1, z: 1 }) }],
			doodads: [],
			entities: [],
		};
	}

	beforeEach(() => {
		const { channel } = getZylemBridge();
		channel.reset();
		resetLevelEditor();
		harnessModeState.id = null;
		setDebugTool('none');
		messages = [];
		stopCapture = [
			channel.on('level:sync', ({ tools, selectedIds }) =>
				messages.push({ kind: 'sync', tools, selectedIds })
			),
			channel.on('level:play', ({ document }) =>
				messages.push({ kind: 'play', solids: document.solids.length })
			),
			channel.on('level:close', () => messages.push({ kind: 'close' })),
		];
	});

	afterEach(() => {
		for (const stop of stopCapture) stop();
		stopCapture = [];
		harnessModeState.id = null;
	});

	it('is shown by the first mode, with the level tools off outside the level builders', () => {
		loadLevelDocument(oneSolid());
		expect(messages).toEqual([]);

		applyHarnessMode('entity-editor');
		expect(messages).toEqual([{ kind: 'sync', tools: false, selectedIds: [] }]);
	});

	it('stays in the game through every mode', () => {
		loadLevelDocument(oneSolid());
		for (const { id } of HARNESS_MODES) {
			applyHarnessMode(id);
			const expected: LevelMessage =
				id === 'game-preview'
					? { kind: 'play', solids: 1 }
					: { kind: 'sync', tools: harnessModeProfile(id).level, selectedIds: [] };
			// What the game was last told still holds when a change of mode sends nothing new.
			expect(messages.at(-1), id).toEqual(expected);
		}
		expect(messages.map((message) => message.kind)).not.toContain('close');
	});

	it('is sent once when a mode outside the level builders is entered', () => {
		loadLevelDocument(oneSolid());
		for (const from of ['game-preview', 'world-mesh'] as const) {
			applyHarnessMode(from);
			messages = [];
			applyHarnessMode('entity-editor');
			expect(messages, from).toEqual([{ kind: 'sync', tools: false, selectedIds: [] }]);
		}
		harnessModeState.id = null;
		resetLevelEditor();
		loadLevelDocument(oneSolid());
		messages = [];
		applyHarnessMode('game-preview');
		expect(messages).toEqual([{ kind: 'play', solids: 1 }]);
	});

	it('keeps the preview when a level builder is left, and drops what its tools had selected', () => {
		loadLevelDocument(oneSolid());
		applyHarnessMode('world-mesh');
		selectLevelObject('wall');
		levelState.elementMode = 'face';
		messages = [];

		applyHarnessMode('entity-editor');
		expect(levelState.active).toBe(false);
		expect(levelState.shown).toBe(true);
		expect(levelState.selectedIds).toEqual([]);
		expect(levelState.elementMode).toBe('object');
		expect(messages).toEqual([{ kind: 'sync', tools: false, selectedIds: [] }]);
	});

	it('is played in Game Preview and previewed again on the way out', () => {
		loadLevelDocument(oneSolid());
		applyHarnessMode('entity-editor');
		messages = [];

		applyHarnessMode('game-preview');
		expect(messages).toEqual([{ kind: 'play', solids: 1 }]);

		applyHarnessMode('hud-view');
		expect(messages.at(-1)).toEqual({ kind: 'sync', tools: false, selectedIds: [] });
	});

	it('follows a document loaded after the mode was applied', () => {
		applyHarnessMode('game-preview');
		loadLevelDocument(oneSolid());
		expect(messages).toEqual([{ kind: 'play', solids: 1 }]);

		applyHarnessMode('entity-editor');
		messages = [];
		loadLevelDocument({
			...oneSolid(),
			solids: [],
			doodads: [
				{ id: 'crate', typeId: 'box', pose: { position: { x: 0, y: 0, z: 0 } }, props: {} },
			],
		});
		expect(messages).toEqual([{ kind: 'sync', tools: false, selectedIds: [] }]);
	});

	it('is not sent while empty, so a level the game plays itself is left alone', () => {
		applyHarnessMode('entity-editor');
		applyHarnessMode('game-preview');
		applyHarnessMode('entity-editor');
		expect(messages).toEqual([]);

		// A level builder is where an empty document gets its first solid.
		applyHarnessMode('world-mesh');
		expect(messages).toEqual([{ kind: 'sync', tools: true, selectedIds: [] }]);
	});

	it('is sent empty once the game holds it, so deleting the last solid shows', () => {
		loadLevelDocument(oneSolid());
		applyHarnessMode('world-mesh');
		selectLevelObject('wall');
		deleteLevelSelection();
		messages = [];

		applyHarnessMode('entity-editor');
		expect(messages).toEqual([{ kind: 'sync', tools: false, selectedIds: [] }]);
	});

	it('keeps the tool and the level selection when asked to', () => {
		loadLevelDocument(oneSolid());
		applyHarnessMode('entity-editor');
		setDebugTool('select');
		levelState.selectedIds = ['wall'];
		messages = [];

		applyHarnessMode('world-mesh', { keepTool: true });
		expect(getDebugTool()).toBe('select');
		expect(levelState.selectedIds).toEqual(['wall']);
		expect(messages).toEqual([{ kind: 'sync', tools: true, selectedIds: ['wall'] }]);
	});

	it('accepts old host commands and publishes only current mode ids', () => {
		const seen: string[] = [];
		const stop = onHarnessModeChange((id) => seen.push(id));
		applyHarnessMode('stage-editor');
		applyHarnessMode('level-builder-navigation');
		expect(levelState.activeLayer).toBe('entity');
		applyHarnessMode('level-builder-mesh');
		expect(levelState.activeLayer).toBe('solid');
		applyHarnessMode('level-builder-decoration');
		stop();
		expect(seen).toEqual(['entity-editor', 'world-mesh', 'material-decorator']);
	});

	it('announces a change of mode, and not the same mode again', () => {
		const seen: string[] = [];
		const stop = onHarnessModeChange((id) => seen.push(id));
		applyHarnessMode('entity-editor');
		applyHarnessMode('entity-editor');
		applyHarnessMode('hud-view');
		stop();
		applyHarnessMode('entity-editor');
		expect(seen).toEqual(['entity-editor', 'hud-view']);
	});
});
