/**
 * What each toolbar button does when pressed, as plain functions.
 *
 * Kept out of the components so the keyboard shortcuts run the same code. Where
 * a key and its button differ — the tool keys select, the tool buttons toggle —
 * both variants live here over one shared primitive, so the two cannot drift.
 * The components keep the reactive reads that drive `selected` and `disabled`,
 * and call in here on click.
 *
 * Everything reads the valtio proxies rather than their Solid mirrors. These run
 * outside any tracking scope — from a `keydown` on `window` as often as from a
 * click — and the mirrors lag the proxies by a microtask.
 */

import type { BrushShape, LevelElementMode, LevelPlacementArm } from '@zylem/bridge';
import { snapshot } from 'valtio/vanilla';
import {
	sendAddType,
	sendDebugEnabled,
	sendEntitySelect,
	sendPlayback,
	sendTool,
} from '../../bridge/editor-bridge';
import { debugStore, setDebugStore, setSidePanelCollapsed } from '../editor-store';
import {
	type DebugTools,
	debugState,
	setDebugTool,
	setPaused,
	setSelectedEntityId,
} from '../entities/entities-state';
import {
	duplicateLevelSelection,
	hasLevelSelection,
	levelState,
	playLevelDocument,
	setLevelDrawShape,
	setLevelElementMode,
	setLevelPlacement,
	syncLevelDocument,
} from '../level/level-state';
import { openNavigation, resetNavigationTool } from '../navigation/navigation-state';
import { stageState } from '../stages/stage-state';
import { openTexturing, publishBrush } from '../texturing/texturing-state';
import { setGridVisible, setSnapEnabled, transformState } from '../transform/transform-state';
import { resolvePlacementTarget } from './add-button-state';
import {
	catalogState,
	getEntityDescriptor,
	is2DPlacementType,
	setArmedType,
} from './catalog-state';
import { canClip, canShear } from './level-tool-state';
import { resolveTransformTarget } from './transform-button-state';
import { setViewPreset } from './view-state';

export type TransformTool = Extract<DebugTools, 'translate' | 'rotate' | 'scale'>;
export type ClickTool = Extract<DebugTools, 'select' | 'delete'>;
export type ElementMode = Exclude<LevelElementMode, 'object'>;

/**
 * Debug mode on or off, in the editor and the game.
 *
 * Turning it on selects the free camera. The game copies the gameplay camera
 * onto that view the first time it is shown, and leaves a later visit where
 * it was. Turning debug off leaves the camera alone.
 */
export function toggleDebug(): void {
	const enabled = !debugStore.debug;
	setDebugStore('debug', enabled);
	sendDebugEnabled(enabled);
	if (!enabled) resetNavigationTool();
	if (enabled) setViewPreset(levelState.authoringDimension === '2d' ? 'front' : 'free');
}

/**
 * Make a tool the active one, in the editor and the game.
 *
 * Leaving Add clears the level placement so the next click is not a doodad,
 * spawn, or trigger.
 */
function activateTool(tool: DebugTools): void {
	resetNavigationTool();
	setDebugTool(tool);
	sendTool(tool);
	if (tool !== 'add') {
		if (levelState.placement?.kind === 'catalog') setArmedType(null);
		setLevelPlacement(null);
	}
}

/**
 * Make a click tool the active one. Pressing the key of the tool already active
 * keeps it, so the keyboard behaves like a row of radio buttons; Escape is the
 * way out.
 */
export function selectTool(tool: ClickTool): void {
	if (debugState.tool !== tool) activateTool(tool);
}

/** Toggle a click tool from its button: a second press returns to the neutral tool. */
export function toggleTool(tool: ClickTool): void {
	activateTool(debugState.tool === tool ? 'none' : tool);
}

/** The entity a gizmo tool would act on right now, or null when there is none. */
export function transformTarget(): string | null {
	return resolveTransformTarget(
		debugState.selectedEntityIds,
		debugState.lastTouchedEntityId,
		stageState.entities.map((entity) => entity.uuid).filter((uuid): uuid is string => Boolean(uuid))
	);
}

/**
 * Enter a gizmo mode, or leave with `'none'`. Entering disarms the Add tool,
 * since a click would otherwise be ambiguous between placing and grabbing a
 * handle.
 *
 * @returns `false` when there is nothing to act on — the state the button is
 * disabled for.
 */
function applyTransformTool(next: TransformTool | 'none'): boolean {
	if (hasLevelSelection()) {
		activateTool(next);
		return true;
	}

	const uuid = transformTarget();
	if (!uuid) return false;

	setArmedType(null);
	sendAddType(null);

	/*
	 * Selection first, and both writes in one synchronous run. The transform
	 * guard drops a gizmo tool whose selection is empty, and it only ever sees
	 * the state a batch of `debugState` writes leaves behind — so what keeps
	 * this safe is that nothing awaits in between, rather than the order alone.
	 * Sent to the game as well as set here, because the gizmo's pivot is
	 * computed game-side from its own copy of the selection.
	 */
	if (next !== 'none' && debugState.selectedEntityIds.length === 0) {
		setSelectedEntityId(uuid);
		sendEntitySelect(uuid);
	}

	activateTool(next);
	return true;
}

/**
 * Enter a gizmo mode from its key. Pressing the key of the mode already active
 * keeps it — and still counts as handled, so the keystroke goes nowhere else.
 */
export function selectTransformTool(tool: TransformTool): boolean {
	if (debugState.tool === tool) return true;
	return applyTransformTool(tool);
}

/** Toggle a gizmo mode from its button: a second press returns to the neutral tool. */
export function toggleTransformTool(tool: TransformTool): boolean {
	return applyTransformTool(debugState.tool === tool ? 'none' : tool);
}

/**
 * Arm placement with a catalog type and the role those new entries are tagged
 * with. Arming an armed tool leaves it armed. The placement itself disarms it
 * (see `endToolAfterUse`), and Escape backs out without placing.
 *
 * @returns `false` when the catalog has no such type.
 */
export function armAddType(typeId: string): boolean {
	const descriptor = getEntityDescriptor(typeId);
	if (!descriptor) return false;

	const props = descriptor.defaultProps ? snapshot(descriptor.defaultProps) : undefined;
	if (levelState.active && levelState.authoringDimension === '2d') {
		// The tile editor has no entity placement tool, including for host shortcuts.
		if (levelState.activeLayer === 'doodad' || !is2DPlacementType(descriptor)) return false;
		armEntityPlacement({
			kind: 'catalog',
			typeId: descriptor.id,
			...(props ? { props } : {}),
		});
		return true;
	}
	setArmedType(descriptor.id);
	// Snapshotted: the props cross the bridge into the game, which should not
	// receive a live handle on the editor's store.
	sendAddType(descriptor.id, props);
	resetNavigationTool();
	setDebugTool('add');
	sendTool('add');
	if (levelState.active) {
		levelState.activeLayer = 'doodad';
		setLevelPlacement({
			kind: 'doodad',
			typeId: descriptor.id,
			...(props ? { props } : {}),
		});
	}
	return true;
}

/**
 * Arm placement with what the Add button's face shows.
 *
 * @returns `false` on an empty catalog, the one state with nothing to arm.
 */
export function armAddTool(): boolean {
	const types = catalogState.entities;
	const descriptor = resolvePlacementTarget(
		levelState.active && levelState.authoringDimension === '2d'
			? types.filter(is2DPlacementType)
			: types,
		catalogState.armedTypeId,
		catalogState.lastTypeId
	);
	return descriptor ? armAddType(descriptor.id) : false;
}

/** A finished click of a tool that one click spends. */
export type ToolUse = 'place' | 'delete' | 'draw';

/**
 * End Add after a placement and Delete after a deletion. The Add face keeps
 * showing the type it placed, so pressing it again places another.
 *
 * Only the tool that made the edit is spent: a keyboard delete while Move is
 * active leaves Move alone.
 *
 * @returns `true` when the tool changed.
 */
export function endToolAfterUse(use: ToolUse): boolean {
	const tool = debugState.tool;
	if (use === 'place' && tool === 'add') {
		setArmedType(null);
		sendAddType(null);
		activateTool('none');
		return true;
	}
	if (use === 'delete' && tool === 'delete') {
		activateTool('none');
		return true;
	}
	if (use === 'draw' && tool === 'brush') {
		activateTool('none');
		return true;
	}
	return false;
}

/*
 * The Add palette is component-owned UI rather than store state, so the
 * shortcut reaches it through a callback the button registers while mounted.
 * Nothing registered — the toolbar is closed — means nothing to open, and the
 * shortcut is inert. A flag in a store would instead pop the palette open the
 * moment a toolbar next appeared.
 */
let paletteOpener: (() => boolean) | null = null;

/**
 * Register the mounted Add button's palette. A later registration replaces an
 * earlier one, and the returned unregister function only clears its own.
 */
export function registerAddPaletteOpener(open: () => boolean): () => void {
	paletteOpener = open;
	return () => {
		if (paletteOpener === open) paletteOpener = null;
	};
}

/** Open the Add palette, if a toolbar is showing one. */
export function openAddPalette(): boolean {
	return paletteOpener?.() ?? false;
}

export function toggleSnap(): void {
	setSnapEnabled(!transformState.enabled);
}

export function toggleGrid(): void {
	setGridVisible(!transformState.gridVisible);
}

/** Select, and drop a placement the previous tool left armed. */
export function returnToSelect(): void {
	activateTool('select');
}

/** Arm draw, clip, or shear on the solids layer. */
export function armSolidTool(tool: 'brush' | 'clip' | 'shear'): void {
	levelState.activeLayer = 'solid';
	activateTool(tool);
}

/** Arm the brush with a shape. Every shape draws. */
export function armBrushShape(shape: BrushShape): void {
	setLevelDrawShape(shape);
	armSolidTool('brush');
}

export type TerrainTool = Extract<DebugTools, `terrain-${string}`>;

export function armTerrainTool(tool: TerrainTool): void {
	if (tool === 'terrain-tag') {
		openNavigation();
		levelState.activeLayer = 'entity';
	} else {
		setSidePanelCollapsed(false);
		levelState.activeLayer = 'solid';
	}
	setLevelElementMode('object');
	activateTool(tool);
}

export function toggleTerrainTool(tool: TerrainTool): void {
	if (debugState.tool === tool) activateTool('none');
	else armTerrainTool(tool);
}

export type TilemapTool = Extract<
	DebugTools,
	| 'tile-paint'
	| 'tile-erase'
	| 'tile-eyedropper'
	| 'tile-fill'
	| 'collision-box'
	| 'collision-polygon'
	| 'collision-vertex'
>;

export function armTilemapTool(tool: TilemapTool): void {
	if (catalogState.armedTypeId !== null) {
		setArmedType(null);
		sendAddType(null);
	}
	levelState.activeLayer = tool.startsWith('collision-') ? 'solid' : 'doodad';
	setLevelElementMode('object');
	setSidePanelCollapsed(false);
	activateTool(tool);
}

export function toggleTilemapTool(tool: TilemapTool): void {
	if (debugState.tool === tool) activateTool('none');
	else armTilemapTool(tool);
}

/** The Brush face: arm the brush with the current shape, or disarm it. */
export function toggleBrushTool(): void {
	if (debugState.tool === 'brush') activateTool('none');
	else armSolidTool('brush');
}

/**
 * Arm Clip from its key. Pressing it while armed keeps it.
 *
 * @returns `false` with no solid selected, since Clip cuts the selected solids.
 */
export function armClipTool(): boolean {
	if (!canClip(debugState.tool, levelState.document, levelState.selectedIds)) return false;
	if (debugState.tool !== 'clip') armSolidTool('clip');
	return true;
}

/** Toggle Clip from its button. */
export function toggleClipTool(): boolean {
	if (debugState.tool !== 'clip') return armClipTool();
	activateTool('none');
	return true;
}

/**
 * Toggle Shear, which slides faces within their own planes.
 *
 * @returns `false` outside face mode or with no face selected.
 */
export function toggleShearTool(): boolean {
	const tool = debugState.tool;
	if (!canShear(tool, levelState.elementMode, levelState.selectedElements)) return false;
	if (tool === 'shear') activateTool('none');
	else armSolidTool('shear');
	return true;
}

/**
 * Pick up the UV brush, or put it down. It stays armed from one stroke to the
 * next: Escape or a second press ends it. Picking it up shows the Level
 * Texture panel, where the brush is set.
 */
export function togglePaintTool(): void {
	if (debugState.tool === 'paint') {
		activateTool('none');
		return;
	}
	if (catalogState.armedTypeId !== null) {
		setArmedType(null);
		sendAddType(null);
	}
	openTexturing();
	publishBrush();
	activateTool('paint');
}

/**
 * Switch what a click on a solid picks. With nothing armed, an element mode
 * arms Select so the next click picks. Shear only works on faces, so leaving
 * face mode drops it.
 */
export function selectElementMode(mode: LevelElementMode): void {
	levelState.activeLayer = 'solid';
	setLevelElementMode(mode);
	const tool = debugState.tool;
	if (tool === 'none' || levelState.placement || (tool === 'shear' && mode !== 'face'))
		activateTool(mode === 'object' ? 'none' : 'select');
}

/** A mode button: enter its mode, or go back to whole objects when it is already on. */
export function toggleElementMode(mode: ElementMode): void {
	selectElementMode(levelState.elementMode === mode ? 'object' : mode);
}

/** How far a duplicate lands from its source along X: one snap step, or a unit with snap off. */
export function duplicateOffset(): number {
	return transformState.enabled && transformState.translate > 0 ? transformState.translate : 1;
}

/**
 * Duplicate the level selection {@link duplicateOffset} along +X.
 *
 * @returns `false` with nothing selected.
 */
export function duplicateSelection(): boolean {
	return duplicateLevelSelection({ x: duplicateOffset(), y: 0, z: 0 });
}

/**
 * Level mode's starting tools: nothing armed, whole objects picked. The
 * neutral tool is sent even when it is already set, so a game whose tool
 * drifted is brought back into line.
 */
export function resetLevelTools(): void {
	resetNavigationTool();
	if (catalogState.armedTypeId !== null) {
		setArmedType(null);
		sendAddType(null);
	}
	setDebugTool('none');
	sendTool('none');
	setLevelPlacement(null);
	setLevelElementMode('object');
}

/** These placements belong to the level. The stage's direct Add tool must stay disarmed. */
function armEntityPlacement(placement: Exclude<LevelPlacementArm, { kind: 'doodad' }>): void {
	levelState.activeLayer = 'entity';
	setLevelElementMode('object');
	setArmedType(placement.kind === 'catalog' ? placement.typeId : null);
	sendAddType(null);
	activateTool('add');
	setLevelPlacement(placement);
}

/** Arm a spawn marker on the entity layer. The click is recorded in the document. */
export function armSpawnTool(): void {
	armEntityPlacement({ kind: 'spawn' });
}

/** Arm a trigger volume on the entity layer. */
export function armTriggerTool(): void {
	armEntityPlacement({ kind: 'trigger', size: { x: 2, y: 2, z: 2 } });
}

/** Pause or resume the simulation, in the editor and the game. */
export function togglePlayback(): void {
	resetNavigationTool();
	const paused = !debugState.paused;
	setPaused(paused);
	sendPlayback(paused);
	if (!levelState.active) return;
	// Pausing returns to the edit preview. Resuming plays the document.
	if (paused) syncLevelDocument();
	else playLevelDocument();
}
