/**
 * Modes for the dev harness and the creator toolbox.
 *
 * The common toolbar, the harness gear, and Creator's mode tiles pick one.
 * Applying it chooses the tools in the options dock and whether the editor
 * keeps the keyboard. The first mode sets the debug flag and applies its
 * camera preference. Level builders keep the view already in use. Tools
 * that do not exist yet are slots: they render with a label and do nothing.
 */

import type { LevelDocument, LevelLayerId } from '@zylem/bridge';
import { proxy } from 'valtio/vanilla';
import { sendDebugEnabled, sendTool } from '../bridge/commands';
import { mirrorProxy } from '../components/common/proxy-mirror';
import { setDebugStore } from '../components/editor-store';
import { debugState, setDebugTool } from '../components/entities/entities-state';
import {
	isTilemapLevel,
	levelState,
	levelStore,
	setActiveLayer,
	setLevelEditorActive,
	setLevelPlacement,
	setLevelPlaying,
	setLevelShown,
} from '../components/level/level-state';
import { resetNavigationTool } from '../components/navigation/navigation-state';
import {
	type ModeTool,
	optionsToolbarActions,
	type SharedOption,
} from '../components/toolbar/context-actions';
import { resetLevelTools, selectTool } from '../components/toolbar/toolbar-actions';
import { setViewPreset, type ViewPreset, viewState } from '../components/toolbar/view-state';

export const AUTHORING_MODES = [
	'stage-editor',
	'level-builder-mesh',
	'level-builder-navigation',
	'level-builder-decoration',
	'hud-view',
	'entity-editor',
] as const;
export type AuthoringModeId = (typeof AUTHORING_MODES)[number];
export type HarnessModeId = 'game-preview' | AuthoringModeId;

export const LEVEL_MODE_BY_LAYER = {
	solid: 'level-builder-mesh',
	entity: 'level-builder-navigation',
	doodad: 'level-builder-decoration',
} as const satisfies Record<LevelLayerId, AuthoringModeId>;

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

/**
 * Mode tools named apart from the shared context actions. The toolbar wires
 * up the ones that exist; the rest are labeled and do not change the scene.
 */
export type HarnessSlotId =
	| 'navmesh'
	| 'decal'
	| 'uv-brush'
	| 'splat'
	| 'directional-vector'
	| 'obstacle-brush'
	| 'place-hud'
	| 'bind-variable'
	| 'geometry'
	| 'collision';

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
		id: 'stage-editor',
		label: 'Stage Editor',
		camera: 'game',
		cameraLayer: false,
		debug: true,
		level: false,
		captureKeys: true,
		layer: null,
		main: COMMON_ACTIONS,
		context: optionsToolbarActions(['add-object', 'delete', 'play']),
	},
	levelBuilderMode('level-builder-mesh', 'Level Mesh', 'solid', [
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
	]),
	levelBuilderMode('level-builder-navigation', 'Map Navigation', 'entity', [
		'add-spawn',
		'add-trigger',
		'delete',
		'navmesh',
		'terrain-tag',
		'directional-vector',
		'obstacle-brush',
	]),
	levelBuilderMode('level-builder-decoration', 'Decoration', 'doodad', [
		'add-doodad',
		'delete',
		'uv-brush',
		'decal',
		'splat',
	]),
	{
		id: 'hud-view',
		label: 'HUD Creator',
		camera: 'game',
		cameraLayer: false,
		debug: false,
		level: false,
		captureKeys: false,
		layer: null,
		main: COMMON_ACTIONS,
		context: optionsToolbarActions(['place-hud', 'delete', 'bind-variable']),
	},
	{
		id: 'entity-editor',
		label: 'Entity Inspector',
		camera: 'free',
		cameraLayer: false,
		debug: true,
		level: false,
		captureKeys: true,
		layer: null,
		main: COMMON_ACTIONS,
		context: optionsToolbarActions(['add-object', 'delete', 'geometry', 'collision']),
	},
];

/** The three level modes edit different layers of the same document. */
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

export const HARNESS_SLOT_LABELS: Record<HarnessSlotId, string> = {
	navmesh: 'Bake navmesh',
	decal: 'Environment decal',
	'uv-brush': 'UV brush',
	splat: 'Splat',
	'directional-vector': 'Traversal link',
	'obstacle-brush': 'Obstacle volume',
	'place-hud': 'Place HUD',
	'bind-variable': 'Bind variable',
	geometry: 'Geometry',
	collision: 'Collision',
};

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

const TILEMAP_MODE_CONTEXTS: Partial<Record<HarnessModeId, HarnessContextAction[]>> = {
	'level-builder-mesh': optionsToolbarActions([
		'draw-collision-box',
		'draw-collision-polygon',
		'collision-vertex',
		'duplicate-selection',
		'delete',
	]),
	'level-builder-navigation': optionsToolbarActions([
		'add-spawn',
		'add-trigger',
		'toggle-collision-overlay',
		'delete',
	]),
	'level-builder-decoration': optionsToolbarActions([
		'tile-paint',
		'tile-erase',
		'tile-eyedropper',
		'tile-fill',
		'tile-flip-h',
		'tile-flip-v',
		'tile-rotate',
		'add-doodad',
		'delete',
	]),
};

/** Context toolbar actions for `id`, adapted for 2D tilemap documents when present. */
export function resolvedModeContext(
	id: HarnessModeId,
	document: LevelDocument
): HarnessContextAction[] {
	if (isTilemapLevel(document)) {
		const adapted = TILEMAP_MODE_CONTEXTS[id];
		if (adapted) return adapted;
	}
	return harnessModeProfile(id).context;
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
		(levelStore.active ? LEVEL_MODE_BY_LAYER[levelStore.activeLayer] : 'stage-editor')
	);
}

/** Clicking an already selected mode leaves its current tool and selection in place. */
export function selectAuthoringMode(id: AuthoringModeId): void {
	if (harnessModeState.id !== id) applyHarnessMode(id);
}

/** The Build shortcut enters the last level layer or returns to Stage Editor. */
export function toggleLevelEditor(): void {
	if (levelState.active) {
		const tool = debugState.tool;
		applyHarnessMode('stage-editor');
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
		applyHarnessMode(LEVEL_MODE_BY_LAYER[levelState.activeLayer]);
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

/**
 * Apply a harness mode to the level editor and the toolbar.
 *
 * The first mode applies its camera preference and the debug flag. Changing mode
 * leaves both where they are, so a view and a debug choice survive the
 * switch, unless `resetView` is set. A level-builder mode opens with nothing
 * armed. Any other mode releases the armed tool when it has no button for it.
 *
 * The level document is in the game in every mode. The level-builder modes
 * edit it, Game Preview plays it, and the rest show it for Select to pick.
 */
export function applyHarnessMode(id: HarnessModeId, options?: HarnessModeApplyOptions): void {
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

	// Entering a 2D tilemap level-builder mode from the gameplay camera opens
	// the orthographic XY pan/zoom view; returning to Game Preview restores the
	// gameplay follow camera.
	if (isTilemapLevel(levelState.document)) {
		if (profile.level && viewState.preset === 'game') {
			setViewPreset('front');
		} else if (id === 'game-preview' && viewState.preset === 'front') {
			setViewPreset('game');
		}
	}

	if (!options?.keepTool) {
		if (profile.level) resetLevelTools();
		else
			releaseArmedToolOutside(
				id === 'game-preview' ? [] : resolvedModeContext(id, levelState.document)
			);
	}
	if (profile.level && profile.layer) {
		if (levelState.active) setActiveLayer(profile.layer);
		else levelState.activeLayer = profile.layer;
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
	setDebugTool('none');
	sendTool('none');
	setLevelPlacement(null);
}
