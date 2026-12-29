/** Shared mode profiles for the editor, its development harness, and Creator. */

import type { LevelLayerId } from '@zylem/bridge';
import { proxy } from 'valtio/vanilla';
import { sendDebugEnabled, sendTool } from '../bridge/commands';
import { mirrorProxy } from '../components/common/proxy-mirror';
import { setDebugStore } from '../components/editor-store';
import { debugState, setDebugTool } from '../components/entities/entities-state';
import {
	clearLevelSelection,
	ensureWorldMesh,
	type LevelState,
	levelState,
	levelStore,
	setActiveLayer,
	setLevelEditorActive,
	setLevelPlacement,
	setLevelPlaying,
	setLevelShown,
} from '../components/level/level-state';
import { resetNavigationTool } from '../components/navigation/navigation-state';
import { setArmedType } from '../components/toolbar/catalog-state';
import {
	type ModeTool,
	optionsToolbarActions,
	type SharedOption,
} from '../components/toolbar/context-actions';
import { resetLevelTools, selectTool } from '../components/toolbar/toolbar-actions';
import { setViewPreset, type ViewPreset, viewState } from '../components/toolbar/view-state';

export const AUTHORING_MODES = [
	'entity-editor',
	'hud-view',
	'level-2d',
	'tile-editor',
	'world-mesh',
	'material-decorator',
] as const;
export type AuthoringModeId = (typeof AUTHORING_MODES)[number];
export type HarnessModeId = 'game-preview' | AuthoringModeId;

export function modeGroup(id: HarnessModeId): '2D' | '3D' | null {
	if (id === 'level-2d' || id === 'tile-editor') return '2D';
	if (id === 'world-mesh' || id === 'material-decorator') return '3D';
	return null;
}

export function modeForLayer(
	layer: LevelLayerId,
	dimension: LevelState['authoringDimension'] = levelState.authoringDimension
): AuthoringModeId {
	if (dimension === '2d') return layer === 'doodad' ? 'tile-editor' : 'level-2d';
	return layer === 'doodad' ? 'material-decorator' : 'world-mesh';
}

export const COMMON_ACTIONS = [
	'save',
	'load',
	'debug',
	'select',
	'camera',
	'panel',
	...AUTHORING_MODES,
] as const;
export type HarnessMainAction = (typeof COMMON_ACTIONS)[number];

export function modeDividerBefore(action: HarnessMainAction | 'game-preview') {
	return action === 'level-2d' || action === 'world-mesh' ? modeGroup(action) : null;
}

/** Planned actions are visible in the dock with no command or shortcut. */
export const HARNESS_SLOT_LABELS = {
	decal: 'Environment decal',
	splat: 'Splat',
	'material-editor': 'Advanced material editor',
	'place-hud': 'Place HUD',
	'bind-variable': 'Bind variable',
	geometry: 'Geometry',
	collision: 'Collision',
	'navigation-2d': '2D navigation authoring',
	'place-camera': 'Place camera',
	'stamp-maker': 'Stamp Maker',
};

export type HarnessSlotId = keyof typeof HARNESS_SLOT_LABELS;
export type HarnessContextAction = SharedOption | ModeTool | HarnessSlotId;

export interface HarnessModeProfile {
	id: HarnessModeId;
	label: string;
	/** Null keeps whichever camera is currently framing the scene. */
	camera: ViewPreset | null;
	/** Initial camera layer preference for hosts. All modes expose the camera menu. */
	cameraLayer: boolean;
	debug: boolean;
	level: boolean;
	/** When false, toolbar shortcuts leave the keyboard to the game. */
	captureKeys: boolean;
	/** Document layer a level-builder mode edits. Null for every other mode. */
	layer: LevelLayerId | null;
	/** Actions on the floating common toolbar, in display order. */
	main: readonly HarnessMainAction[];
	/** Actions on the top options toolbar, in display order. */
	context: HarnessContextAction[];
}

export const HARNESS_MODES: readonly HarnessModeProfile[] = [
	{
		id: 'game-preview',
		label: 'Game Preview',
		camera: 'game',
		cameraLayer: false,
		debug: false,
		level: false,
		captureKeys: false,
		layer: null,
		main: COMMON_ACTIONS,
		context: optionsToolbarActions(['play']),
	},
	{
		id: 'entity-editor',
		label: 'Entity Inspector',
		camera: 'game',
		cameraLayer: false,
		debug: true,
		level: false,
		captureKeys: true,
		layer: null,
		main: COMMON_ACTIONS,
		context: optionsToolbarActions(['add-object', 'delete', 'play', 'geometry', 'collision']),
	},
	{
		id: 'hud-view',
		label: 'HUD',
		camera: 'game',
		cameraLayer: false,
		debug: false,
		level: false,
		captureKeys: false,
		layer: null,
		main: COMMON_ACTIONS,
		context: optionsToolbarActions(['place-hud', 'delete', 'bind-variable']),
	},
	levelBuilderMode('level-2d', '2D Level Editor', 'solid', [
		'draw-collision-box',
		'draw-collision-polygon',
		'collision-vertex',
		'duplicate-selection',
		'delete',
		'toggle-collision-overlay',
		'add-spawn',
		'add-trigger',
		'place-actor',
		'navigation-2d',
		'place-camera',
	]),
	levelBuilderMode('tile-editor', '2D Tile Editor', 'doodad', [
		'tile-paint',
		'tile-erase',
		'tile-eyedropper',
		'tile-fill',
		'tile-flip-h',
		'tile-flip-v',
		'tile-rotate',
		'stamp-maker',
		'delete',
		'parallax-x',
		'parallax-y',
	]),
	levelBuilderMode('world-mesh', 'World Mesh Editor', 'solid', [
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
	]),
	levelBuilderMode('material-decorator', 'Material Decorator', 'doodad', [
		'add-doodad',
		'delete',
		'uv-brush',
		'material-editor',
		'decal',
		'splat',
	]),
];

function levelBuilderMode(
	id: HarnessModeId,
	label: string,
	layer: LevelLayerId,
	tools: (ModeTool | HarnessSlotId)[]
): HarnessModeProfile {
	return {
		id,
		label,
		camera: null,
		cameraLayer: false,
		debug: true,
		level: true,
		captureKeys: true,
		layer,
		main: COMMON_ACTIONS,
		context: optionsToolbarActions(tools),
	};
}

export function isHarnessSlot(action: string): action is HarnessSlotId {
	return Object.hasOwn(HARNESS_SLOT_LABELS, action);
}

export function harnessModeProfile(id: HarnessModeId): HarnessModeProfile {
	const profile = HARNESS_MODES.find((mode) => mode.id === id);
	if (!profile) {
		throw new Error(`Unknown harness mode "${id}"`);
	}
	return profile;
}

export const harnessModeState = proxy<{
	id: HarnessModeId | null;
	captureKeys: boolean;
}>({
	id: null,
	captureKeys: true,
});

/** Solid-reactive view of {@link harnessModeState}. */
export const harnessModeStore = mirrorProxy(harnessModeState);

/** Embeds can enter level editing before a host has chosen a mode. */
export function currentToolbarMode(): HarnessModeId {
	return (
		harnessModeStore.id ??
		(levelStore.active
			? modeForLayer(levelStore.activeLayer, levelStore.authoringDimension)
			: 'entity-editor')
	);
}

/** Only an explicit choice can create geometry. Following a pick or restoring a mode cannot. */
export function selectAuthoringMode(id: AuthoringModeId): void {
	if (harnessModeState.id !== id || (modeGroup(id) && !levelState.active)) applyHarnessMode(id);
	if (id === 'world-mesh') {
		const created = ensureWorldMesh();
		if (created && viewState.preset === 'game') setViewPreset('isometric');
	}
}

/** Both level editors handle solids and entity placements in one mode. */
export function selectLevelLayer(layer: LevelLayerId): void {
	const id = modeForLayer(layer);
	if (harnessModeState.id === id && levelState.activeLayer === layer && levelState.active) return;
	activateMode(id, undefined, layer);
}

/** The Build shortcut enters the last level layer or returns to Entity Inspector. */
export function toggleLevelEditor(): void {
	if (levelState.active) {
		const tool = debugState.tool;
		applyHarnessMode('entity-editor');
		if (
			tool === 'add' ||
			tool === 'brush' ||
			tool === 'clip' ||
			tool === 'shear' ||
			tool === 'paint' ||
			tool.startsWith('terrain-') ||
			tool.startsWith('tile-') ||
			tool.startsWith('collision-')
		) {
			selectTool('select');
		}
	} else {
		selectLevelLayer(levelState.activeLayer);
	}
}

/** Whether the editor should keep keyboard shortcuts. Unset mode keeps them. */
export function harnessCapturesKeys(): boolean {
	return harnessModeState.captureKeys;
}

export interface HarnessModeApplyOptions {
	/**
	 * Set this mode's camera and debug flag even when a mode is already
	 * applied. The hidden Game Preview fallback uses this. Selecting Game
	 * Preview does not.
	 */
	resetView?: boolean;
	/**
	 * Leave the armed tool and the level selection as they are. A pick that
	 * changes the mode uses this: the mode follows what Select just chose, and
	 * resetting the tools would drop both the tool and the choice.
	 */
	keepTool?: boolean;
}

type HarnessModeListener = (id: HarnessModeId) => void;

const modeListeners = new Set<HarnessModeListener>();

/**
 * Hear about every change of mode, whoever made it: the host, or a pick in
 * the scene (see `selection-mode.ts`).
 *
 * @returns An unsubscribe function.
 */
export function onHarnessModeChange(listener: HarnessModeListener): () => void {
	modeListeners.add(listener);
	return () => {
		modeListeners.delete(listener);
	};
}

export type LegacyModeId =
	| 'stage-editor'
	| 'level-builder-mesh'
	| 'level-builder-navigation'
	| 'level-builder-decoration';

/** Accept commands from older hosts. Mode events always use current IDs. */
export function applyHarnessMode(
	id: HarnessModeId | LegacyModeId,
	options?: HarnessModeApplyOptions
): void {
	if (id === 'stage-editor') id = 'entity-editor';
	if (id === 'level-builder-mesh') id = modeForLayer('solid');
	if (id === 'level-builder-navigation') {
		activateMode(modeForLayer('entity'), options, 'entity');
	} else if (id === 'level-builder-decoration') {
		activateMode(modeForLayer('doodad'), options, 'doodad');
	} else {
		activateMode(id, options);
	}
}

function activateMode(
	id: HarnessModeId,
	options?: HarnessModeApplyOptions,
	layer?: LevelLayerId
): void {
	resetNavigationTool();
	const profile = harnessModeProfile(id);
	const previous = harnessModeState.id;
	const opening = previous === null;
	harnessModeState.id = id;
	harnessModeState.captureKeys = profile.captureKeys;

	if (opening || options?.resetView) {
		setDebugStore('debug', profile.debug);
		sendDebugEnabled(profile.debug);
		if (profile.camera !== null) {
			viewState.camera = profile.cameraLayer;
			setViewPreset(profile.camera);
		}
	}

	// Both 2D modes share one orthographic view, including its pan and zoom.
	const group = modeGroup(id);
	if (group === '2D') {
		if (viewState.preset !== 'front') setViewPreset('front');
	} else if (
		group === '3D' &&
		(viewState.preset === 'front' || viewState.preset === 'game') &&
		levelState.authoringDimension === '2d'
	) {
		// A gameplay camera looking down Z would show the ground edge-on.
		setViewPreset('isometric');
	} else if (
		id === 'hud-view' ||
		(id === 'game-preview' &&
			viewState.preset === 'front' &&
			levelState.authoringDimension === '2d')
	) {
		setViewPreset('game');
	}

	if (group) {
		const dimension = group === '2D' ? '2d' : '3d';
		if (!options?.keepTool && dimension !== levelState.authoringDimension) clearLevelSelection();
		levelState.authoringDimension = dimension;
	}
	if (profile.level && !options?.keepTool) resetLevelTools();
	else releaseArmedToolOutside(id === 'game-preview' || id === 'hud-view' ? [] : profile.context);
	if (profile.level && profile.layer) {
		const target = layer ?? (options?.keepTool ? levelState.activeLayer : profile.layer);
		if (levelState.active) setActiveLayer(target);
		else levelState.activeLayer = target;
	}
	// Level mode first when entering it, last when leaving, so the game is
	// sent the document once, in the state the mode ends on.
	if (profile.level) setLevelEditorActive(true);
	setLevelPlaying(id === 'game-preview');
	setLevelShown(true);
	if (!profile.level) setLevelEditorActive(false);

	if (previous !== id) {
		for (const listener of [...modeListeners]) listener(id);
	}
}

/**
 * The toolbar action the current tool corresponds to.
 *
 * Select and the idle tool have no context button, so they stay put when the
 * mode changes. Add maps through the armed placement: a spawn is not the stage
 * Add button.
 */
function armedContextAction(): HarnessContextAction | null {
	const tool = debugState.tool;
	switch (tool) {
		case 'brush':
			return 'draw-brush';
		case 'terrain-plane':
		case 'terrain-raise':
		case 'terrain-lower':
			return 'terrain-plane';
		case 'terrain-tag':
			return 'terrain-tag';
		case 'clip':
			return 'clip-brush';
		case 'shear':
			return 'shear-brush';
		case 'paint':
			return 'uv-brush';
		case 'tile-paint':
		case 'tile-erase':
		case 'tile-eyedropper':
		case 'tile-fill':
			return tool;
		case 'collision-box':
			return 'draw-collision-box';
		case 'collision-polygon':
			return 'draw-collision-polygon';
		case 'collision-vertex':
			return 'collision-vertex';
		case 'translate':
		case 'rotate':
		case 'scale':
		case 'delete':
			return tool;
		case 'add': {
			const kind = levelState.placement?.kind;
			if (kind === 'spawn') return 'add-spawn';
			if (kind === 'trigger') return 'add-trigger';
			if (kind === 'catalog') return 'place-actor';
			if (kind === 'doodad') return 'add-doodad';
			return 'add-object';
		}
		default:
			return null;
	}
}

/** Return to no tool when the armed tool is absent from the mode being applied. */
function releaseArmedToolOutside(context: readonly HarnessContextAction[]): void {
	const armed = armedContextAction();
	if (!armed || context.includes(armed)) return;
	if (armed === 'place-actor') setArmedType(null);
	setDebugTool('none');
	sendTool('none');
	setLevelPlacement(null);
}
