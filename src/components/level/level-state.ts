/**
 * Level mode.
 *
 * The document is the file. Turning the mode on shows it in the game with the
 * level tools; turning it off removes that preview and leaves the stage's own
 * entities alone. Stage updates are not written back. Undo while the mode is
 * on rewinds the document, not the live scene.
 *
 * A host with editor modes keeps the document in the game outside level mode
 * too (see {@link setLevelShown}). There the level tools are off: the preview
 * is on screen and Select can pick it, and nothing else edits it.
 */

import {
	applyTerrainBrush,
	type BridgeVec3,
	type BrushShape,
	type BrushSurface,
	builtinTextureKey,
	copySurface,
	createTerrainPlane,
	DEFAULT_DRAW_SHAPE,
	DEFAULT_TERRAIN_BRUSH,
	DEFAULT_TERRAIN_CELLS,
	DEFAULT_TILE_BRUSH,
	decodeTileCell,
	type GameToEditorMessages,
	type LevelDocument,
	type LevelDrawShape,
	type LevelElementMode,
	type LevelElementRef,
	type LevelGesture,
	type LevelLayerId,
	type LevelNavigation,
	type LevelParallaxLayer,
	type LevelPlacementArm,
	type LevelSelectPayload,
	type LevelTexture,
	MAX_TERRAIN_CELLS,
	rotateTileFlagsCW,
	type TerrainBrushSettings,
	type TileAtlasCollisionSpec,
	type TileBrushSettings,
	type TileCollision,
} from '@zylem/bridge';
import { proxy } from 'valtio/vanilla';
import { sendLevelClose, sendLevelPlay, sendLevelSync } from '../../bridge/commands';
import { mirrorProxy } from '../common/proxy-mirror';
import { setGridVisible } from '../transform/transform-state';
import {
	addLevelTexture,
	applyLevelGesture,
	cloneLevelDocument,
	createLevelDocument,
	createLevelId,
	deleteObjects,
	duplicateObjects,
	type EntityFieldPatch,
	facesOfSolids,
	type LevelEdit,
	layerOf,
	paintFaces,
	removeLevelTexture,
	resetLevelIds,
	resizeSectors,
	subdivideSolids,
	withEntityFields,
} from './level-document';
import { ownersOf, pickElements, pickObjects } from './level-selection';
import {
	addTileCollision,
	addTileLayer,
	deleteTileCollisions,
	hasTileCollision,
	removeTileLayer,
	reorderTileLayer,
	resizeTilemap,
	setAtlasTileCollision,
	type TileCollisionPatch,
	type TilemapLayerPatch,
	updateTileCollision,
	updateTileLayer,
} from './tilemap-document';

export type {
	LevelDocument,
	LevelDrawShape,
	LevelElementMode,
	LevelElementRef,
	LevelGesture,
	LevelLayerId,
	LevelPlacementArm,
	LevelSpawnKind as SpawnKind,
} from '@zylem/bridge';
export { layerOf } from './level-document';
export { isTilemapLevel } from './tilemap-document';

const MAX_LEVEL_HISTORY = 100;
export const DEFAULT_SUBDIVIDE_TILE = 4;

export interface LevelState {
	/** Level mode: the level tools are on, and undo, shortcuts, and panels follow the document. */
	active: boolean;
	/** Editing plane chosen by the mode, remembered for the Build shortcut. */
	authoringDimension: '2d' | '3d';
	/** The document stays in the game while level mode is off. See {@link setLevelShown}. */
	shown: boolean;
	/** Outside level mode, the game plays the document instead of previewing it. */
	playing: boolean;
	document: LevelDocument;
	/** Layers left out of the edit preview. Play streams every layer. */
	hiddenLayers: LevelLayerId[];
	/** Sector keys (`x:z`) whose solids are left out of the edit preview. */
	hiddenSectors: string[];
	/** Tint each solid by its sector in the edit preview. */
	showSectorTint: boolean;
	activeLayer: LevelLayerId;
	/** In an element mode, the solids that own the selected elements. */
	selectedIds: string[];
	/** What a click on a solid picks. */
	elementMode: LevelElementMode;
	/** Selected vertices, edges, or faces while an element mode is on. */
	selectedElements: LevelElementRef[];
	placement: LevelPlacementArm | null;
	/** The primitive the brush tool draws. */
	drawShape: LevelDrawShape;
	/** World units between the grid lines Subdivide cuts on. */
	subdivideTile: number;
	/** What the UV brush lays on a face. `null` takes the texture off. */
	paintSurface: BrushSurface | null;
	terrainBrush: TerrainBrushSettings;
	/** Active 2D tile brush (layer, GID, and orthogonal flip flags). */
	tileBrush: TileBrushSettings;
	/** Background selection is separate from both the tile brush and scene picking. */
	selectedParallaxId: string | null;
	/** Show edit-time 2D tilemap collision & passability overlay. */
	showTileCollision: boolean;
	undoDepth: number;
	redoDepth: number;
	undoLabel: string | null;
	redoLabel: string | null;
}

export interface LevelSnapshot {
	document: LevelDocument;
}

interface LevelHistoryEntry {
	label: string;
	document: LevelDocument;
	selectedParallaxId: string | null;
	elementMode: LevelElementMode;
	selectedIds: string[];
	selectedElements: LevelElementRef[];
}

const INITIAL_TERRAIN_BRUSH = {
	...DEFAULT_TERRAIN_BRUSH,
	cells: DEFAULT_TERRAIN_CELLS,
	tag: 'grass',
};

export const levelState = proxy<LevelState>({
	active: false,
	authoringDimension: '3d',
	shown: false,
	playing: false,
	document: createLevelDocument(),
	hiddenLayers: [],
	hiddenSectors: [],
	showSectorTint: false,
	activeLayer: 'solid',
	selectedIds: [],
	elementMode: 'object',
	selectedElements: [],
	placement: null,
	drawShape: { ...DEFAULT_DRAW_SHAPE },
	subdivideTile: DEFAULT_SUBDIVIDE_TILE,
	paintSurface: null,
	terrainBrush: { ...INITIAL_TERRAIN_BRUSH },
	tileBrush: { ...DEFAULT_TILE_BRUSH },
	selectedParallaxId: null,
	showTileCollision: true,
	undoDepth: 0,
	redoDepth: 0,
	undoLabel: null,
	redoLabel: null,
});

/** Solid-reactive view of {@link levelState}, for components. */
export const levelStore = mirrorProxy(levelState);

const undoStack: LevelHistoryEntry[] = [];
const redoStack: LevelHistoryEntry[] = [];

/** Whether a sync or a play has gone out since the last close, so the game holds this document. */
let mirrored = false;
let lastPreviewDocument: LevelDocument | null = null;
let stageSource: GameToEditorMessages['level:source'] | null = null;
let hasProjectDocument = false;

/** Every edit replaces the document object, so its JSON only changes when the object does. */
let fingerprintedDocument: LevelDocument | null = null;
let documentFingerprint = '';
/** {@link levelDocumentFingerprint} at the last save or load. */
let savedFingerprint = JSON.stringify(levelState.document);

function publishHistory(): void {
	levelState.undoDepth = undoStack.length;
	levelState.redoDepth = redoStack.length;
	levelState.undoLabel = undoStack[undoStack.length - 1]?.label ?? null;
	levelState.redoLabel = redoStack[redoStack.length - 1]?.label ?? null;
}

function cloneElements(elements: readonly LevelElementRef[]): LevelElementRef[] {
	return elements.map((element) => ({
		brushId: element.brushId,
		kind: element.kind,
		planes: [...element.planes],
	}));
}

/** The document and selection as they are now, for an undo or redo entry. */
function currentEntry(label: string): LevelHistoryEntry {
	return {
		label,
		document: cloneLevelDocument(levelState.document),
		selectedParallaxId: levelState.selectedParallaxId,
		elementMode: levelState.elementMode,
		selectedIds: [...levelState.selectedIds],
		selectedElements: cloneElements(levelState.selectedElements),
	};
}

/** The element mode comes back too, so restored elements are read in the mode that picked them. */
function restoreEntry(entry: LevelHistoryEntry): void {
	levelState.document = entry.document;
	levelState.selectedParallaxId = entry.selectedParallaxId;
	levelState.elementMode = entry.elementMode;
	levelState.selectedIds = entry.selectedIds;
	levelState.selectedElements = entry.selectedElements;
}

function pushUndo(entry: LevelHistoryEntry): void {
	undoStack.push(entry);
	if (undoStack.length > MAX_LEVEL_HISTORY) undoStack.shift();
	redoStack.length = 0;
	publishHistory();
}

/** Whether level mode is on. Undo and redo read this and stay on the document. */
export function isLevelEditorActive(): boolean {
	return levelState.active;
}

/** Whether level mode is on with objects or elements selected. */
export function hasLevelSelection(): boolean {
	return (
		levelState.active &&
		(levelState.selectedIds.length > 0 || levelState.selectedElements.length > 0)
	);
}

export function levelCanUndo(): boolean {
	return undoStack.length > 0;
}

export function levelCanRedo(): boolean {
	return redoStack.length > 0;
}

export function levelUndoLabel(): string | null {
	return levelState.undoLabel;
}

export function levelRedoLabel(): string | null {
	return levelState.redoLabel;
}

/**
 * Enter or leave level mode. Entering shows the current document and turns
 * the construction grid on.
 *
 * Leaving removes the preview, unless the document is kept shown: then the
 * preview stays with the level tools off, and the level selection, which only
 * those tools act on, is dropped.
 */
export function setLevelEditorActive(active: boolean): void {
	if (levelState.active === active) return;
	levelState.active = active;
	if (active) {
		setGridVisible(true);
		syncLevelDocument();
		return;
	}
	levelState.placement = null;
	if (!levelState.shown) {
		closeLevelPreview();
		return;
	}
	levelState.selectedIds = [];
	levelState.selectedElements = [];
	levelState.elementMode = 'object';
	syncLevelDocument();
}

export function toggleLevelEditor(): void {
	setLevelEditorActive(!levelState.active);
}

/**
 * Keep the document in the game while level mode is off, or stop keeping it.
 * Editor modes turn this on, so the level is on screen in every one of them.
 */
export function setLevelShown(shown: boolean): void {
	if (levelState.shown === shown) return;
	levelState.shown = shown;
	if (levelState.active) return;
	if (shown) syncLevelDocument();
	else closeLevelPreview();
}

/**
 * Outside level mode, have the game play the document (merged mesh, collision,
 * live triggers) rather than preview it. Level mode has its own Play.
 */
export function setLevelPlaying(playing: boolean): void {
	if (levelState.playing === playing) return;
	levelState.playing = playing;
	if (!levelState.active) syncLevelDocument();
}

function closeLevelPreview(): void {
	mirrored = false;
	lastPreviewDocument = null;
	sendLevelClose();
}

function isEmptyLevel(document: LevelDocument): boolean {
	return (
		!('tilemap' in document && document.tilemap) &&
		!document.parallaxLayers?.length &&
		document.solids.length === 0 &&
		!document.terrain?.length &&
		document.doodads.length === 0 &&
		document.entities.length === 0
	);
}

/**
 * Push the document to the game: the edit preview, or the played level where
 * {@link setLevelPlaying} asked for that. No-op while the document is neither
 * being edited nor kept shown.
 */
export function syncLevelDocument(): void {
	if (!levelState.active && !levelState.shown) return;
	// An empty document has nothing to show, and sending one would replace a
	// level the game is playing from its own code. Level mode still sends it:
	// there the user asked to work on this document.
	if (!levelState.active && !mirrored && isEmptyLevel(levelState.document)) return;
	mirrored = true;
	if (levelState.playing && !levelState.active) {
		lastPreviewDocument = null;
		sendLevelPlay(cloneLevelDocument(levelState.document));
		return;
	}
	// Hidden layers, hidden sectors, and the sector tint are aids of the level
	// tools. Without the tools the whole level is shown, as it plays.
	const tools = levelState.active;
	const documentChange =
		lastPreviewDocument === levelState.document
			? 'none'
			: lastPreviewDocument || levelHasUnsavedChanges()
				? 'edit'
				: 'load';
	lastPreviewDocument = levelState.document;
	sendLevelSync({
		document: cloneLevelDocument(levelState.document),
		documentChange,
		hiddenLayers: tools ? [...levelState.hiddenLayers] : [],
		hiddenSectors: tools ? [...levelState.hiddenSectors] : [],
		showSectorTint: tools && levelState.showSectorTint,
		selectedIds: [...levelState.selectedIds],
		elementMode: levelState.elementMode,
		elements: cloneElements(levelState.selectedElements),
		activeLayer: levelState.activeLayer,
		...(tools && { authoringDimension: levelState.authoringDimension }),
		placement: levelState.placement ? clonePlacement(levelState.placement) : null,
		drawShape: { ...levelState.drawShape },
		paintSurface: tools ? levelPaintSurface() : null,
		terrainBrush: { ...levelState.terrainBrush, tag: levelState.terrainBrush.tag?.trim() || null },
		tileBrush: { ...levelState.tileBrush },
		showTileCollision: tools && levelState.showTileCollision,
		selectedCollisionId:
			levelState.selectedIds.find((id) => hasTileCollision(levelState.document, id)) ?? null,
		tools,
	});
}

/** Whether the level can draw this texture: a built-in, or an image in its library. */
export function levelHasTexture(document: LevelDocument, textureId: string): boolean {
	if (builtinTextureKey(textureId)) return true;
	return (document.textures ?? []).some((texture) => texture.id === textureId);
}

/**
 * What the UV brush paints right now. A brush whose image has left the
 * library (removed, or its upload undone) erases instead.
 */
export function levelPaintSurface(): BrushSurface | null {
	const surface = levelState.paintSurface;
	if (!surface || !levelHasTexture(levelState.document, surface.textureId)) return null;
	return copySurface(surface);
}

/** Set what the UV brush paints. Not an undo step. */
export function setLevelPaintSurface(surface: BrushSurface | null): void {
	levelState.paintSurface = surface ? copySurface(surface) : null;
	if (levelState.active) syncLevelDocument();
}

/** Switch what a click on a solid picks. Leaving an element mode drops the element selection. */
export function setLevelElementMode(mode: LevelElementMode): void {
	if (levelState.elementMode === mode) return;
	levelState.elementMode = mode;
	levelState.selectedElements = [];
	syncLevelDocument();
}

/** Ask the game to spawn collision and live trigger zones from the document. */
export function playLevelDocument(): void {
	if (!levelState.active) return;
	sendLevelPlay(cloneLevelDocument(levelState.document));
}

export function setActiveLayer(layer: LevelLayerId): void {
	levelState.activeLayer = layer;
	if (levelState.active) syncLevelDocument();
}

export function toggleLevelLayerHidden(layer: LevelLayerId): void {
	const hidden = new Set(levelState.hiddenLayers);
	if (hidden.has(layer)) hidden.delete(layer);
	else hidden.add(layer);
	levelState.hiddenLayers = [...hidden];
	syncLevelDocument();
}

/** Show or hide one sector's solids in the edit preview. Not an undo step. */
export function toggleLevelSectorHidden(key: string): void {
	const hidden = new Set(levelState.hiddenSectors);
	if (hidden.has(key)) hidden.delete(key);
	else hidden.add(key);
	levelState.hiddenSectors = [...hidden];
	syncLevelDocument();
}

/** Tint solids by sector in the edit preview. Not an undo step. */
export function setLevelSectorTint(show: boolean): void {
	if (levelState.showSectorTint === show) return;
	levelState.showSectorTint = show;
	syncLevelDocument();
}

export function setLevelPlacement(placement: LevelPlacementArm | null): void {
	levelState.placement = placement;
	if (levelState.active) syncLevelDocument();
}

/** The primitive the brush draws. */
export function setLevelDrawShape(shape: BrushShape): void {
	if (levelState.drawShape.shape === shape) return;
	levelState.drawShape.shape = shape;
	syncLevelDocument();
}

type DrawOption = Exclude<keyof LevelDrawShape, 'shape'>;

function setDrawOption(option: DrawOption, value: number | null): void {
	if (value === null || levelState.drawShape[option] === value) return;
	levelState.drawShape[option] = value;
	syncLevelDocument();
}

function wholeIn(value: number, min: number, max: number): number | null {
	return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : null;
}

/** Cylinder side count, 3-64. */
export function setLevelDrawSides(sides: number): void {
	setDrawOption('sides', wholeIn(sides, 3, 64));
}

/** Arch segment count, 2-32. */
export function setLevelDrawSegments(segments: number): void {
	setDrawOption('segments', wholeIn(segments, 2, 32));
}

/** Arch ring thickness. Anything but a positive number is ignored. */
export function setLevelDrawThickness(thickness: number): void {
	setDrawOption('thickness', Number.isFinite(thickness) && thickness > 0 ? thickness : null);
}

/** Quarter turns, wrapped to 0-3. */
export function setLevelDrawTurn(turn: number): void {
	setDrawOption('turn', Number.isFinite(turn) ? ((Math.round(turn) % 4) + 4) % 4 : null);
}

/** Turn the wedge a quarter. */
export function turnLevelDrawShape(): void {
	setLevelDrawTurn(levelState.drawShape.turn + 1);
}

/** World units between Subdivide's grid lines. Anything but a positive number is ignored. */
export function setLevelSubdivideTile(tile: number): void {
	if (Number.isFinite(tile) && tile > 0) levelState.subdivideTile = tile;
}

export function setTerrainBrushSize(key: 'cells' | 'radius' | 'strength', value: number): void {
	if (!Number.isFinite(value)) return;
	const settings = levelState.terrainBrush;
	if (key === 'cells') settings.cells = Math.min(MAX_TERRAIN_CELLS, Math.max(1, Math.round(value)));
	else settings[key] = Math.max(key === 'radius' ? 0.75 : 0.01, value);
	syncLevelDocument();
}

export function setTerrainTag(value: string): void {
	const previous = levelState.terrainBrush.tag?.trim() ?? '';
	levelState.terrainBrush.tag = value || null;
	if (previous !== value.trim()) syncLevelDocument();
}

function pickLevelObjects(payload: LevelSelectPayload): void {
	levelState.selectedIds = pickObjects(levelState.document, levelState.selectedIds, payload);
	const { id } = payload;
	const layer = id && levelState.selectedIds.includes(id) ? layerOf(levelState.document, id) : null;
	if (layer) levelState.activeLayer = layer;
}

/** Select a document object. Empty clears. Not an undo step. */
export function selectLevelObject(id: string | null): void {
	levelState.selectedIds = id ? [id] : [];
	if (id) {
		const layer = layerOf(levelState.document, id);
		if (layer) levelState.activeLayer = layer;
	}
	syncLevelDocument();
}

/**
 * A click on a row of the level panel: that object alone, or toggled with
 * Shift. A row is a whole object, so an element mode ends. Not an undo step.
 */
export function selectLevelRow(id: string, additive = false): void {
	if (levelState.elementMode !== 'object') {
		levelState.elementMode = 'object';
		levelState.selectedElements = [];
	}
	pickLevelObjects({ id, additive, ungroup: true });
	syncLevelDocument();
}

/**
 * A click in the game's level preview. Objects follow their group and Shift
 * toggles; in an element mode the owning solids follow the elements. Not an
 * undo step.
 */
export function applyLevelSelect(payload: LevelSelectPayload): void {
	const mode = levelState.elementMode;
	if (mode === 'object') {
		pickLevelObjects(payload);
	} else {
		const elements = pickElements(levelState.document, mode, levelState.selectedElements, payload);
		levelState.selectedElements = elements;
		levelState.selectedIds = ownersOf(elements);
	}
	syncLevelDocument();
}

/**
 * Drop the selection, objects and elements, while the document is in the game.
 *
 * @returns Whether anything was selected.
 */
export function clearLevelSelection(): boolean {
	if (!levelState.active && !levelState.shown) return false;
	if (levelState.selectedIds.length === 0 && levelState.selectedElements.length === 0) return false;
	levelState.selectedIds = [];
	levelState.selectedElements = [];
	syncLevelDocument();
	return true;
}

const GESTURE_LABELS: Record<
	Exclude<
		LevelGesture['kind'],
		| 'primitive'
		| 'element-move'
		| 'element-delete'
		| 'transform'
		| 'paint'
		| 'terrain-stroke'
		| 'tile-paint'
	>,
	string
> = {
	clip: 'Clip brush',
	'terrain-plane': 'Add terrain plane',
	'face-move': 'Move face',
	'face-extrude': 'Extrude face',
	shear: 'Shear face',
	doodad: 'Place doodad',
	catalog: 'Place catalog actor',
	spawn: 'Place spawn',
	trigger: 'Place trigger',
	delete: 'Delete',
	'tile-eyedropper': 'Sample tile',
	'collision-add': 'Add collision bound',
	'collision-update': 'Edit collision bound',
	'collision-delete': 'Delete collision bound',
};

const PRIMITIVE_LABELS = {
	box: 'Draw box',
	wedge: 'Draw wedge',
	cylinder: 'Draw cylinder',
	arch: 'Draw arch',
};
const ELEMENT_LABELS = { vertex: 'Move vertex', edge: 'Move edge', face: 'Move face' };
const TRANSFORM_LABELS = { translate: 'Move', rotate: 'Rotate', scale: 'Scale' };

/** The undo label for a gesture. */
export function levelGestureLabel(gesture: LevelGesture): string {
	switch (gesture.kind) {
		case 'terrain-stroke':
			if (gesture.brush.kind === 'sculpt')
				return gesture.brush.delta > 0 ? 'Raise terrain' : 'Lower terrain';
			if (gesture.brush.kind === 'tag')
				return gesture.brush.tag ? 'Paint terrain tag' : 'Clear terrain tag';
			return gesture.brush.surface ? 'Paint terrain texture' : 'Clear terrain texture';
		case 'primitive':
			return PRIMITIVE_LABELS[gesture.shape.shape];
		case 'element-move': {
			const kinds = new Set(gesture.elements.map((element) => element.kind));
			const [only] = kinds;
			return kinds.size === 1 && only ? ELEMENT_LABELS[only] : 'Move elements';
		}
		case 'element-delete': {
			const kind = gesture.elements[0]?.kind;
			if (kind === 'vertex') return 'Delete vertex';
			if (kind === 'edge') return 'Delete edge';
			return 'Delete face';
		}
		case 'transform':
			return TRANSFORM_LABELS[gesture.transform.kind];
		case 'paint':
			return gesture.surface ? 'Paint texture' : 'Clear texture';
		case 'tile-paint':
			return gesture.cells.length > 0 && gesture.cells.every((cell) => cell.gid === 0)
				? 'Erase tiles'
				: 'Paint tiles';
		default:
			return GESTURE_LABELS[gesture.kind];
	}
}

/** Record an edit as one undo step, then show its document and selection in `mode`. */
function commitEdit(
	label: string,
	edit: LevelEdit,
	mode: LevelElementMode = levelState.elementMode
): void {
	pushUndo(currentEntry(label));
	levelState.document = edit.document;
	levelState.elementMode = mode;
	levelState.selectedIds = edit.selectIds;
	levelState.selectedElements = edit.selectElements ?? [];
	syncLevelDocument();
}

function nextDocumentId(): string {
	let id = createLevelId();
	while (layerOf(levelState.document, id)) id = createLevelId();
	return id;
}

/** Start a world without replacing a tilemap, placements, or the existing undo history. */
export function ensureWorldMesh(): boolean {
	const { document } = levelState;
	if (document.solids.length || document.terrain?.length) return false;
	const plane = createTerrainPlane(nextDocumentId(), { x: 0, y: 0, z: 0 });
	commitEdit(
		'Create world mesh',
		{
			document: { ...document, terrain: [plane] },
			selectIds: [plane.id],
		},
		'object'
	);
	return true;
}

/** A rejected gesture syncs the document back to restore the preview. */
export function applyIncomingGesture(gesture: LevelGesture): boolean {
	if (!levelState.active) return false;
	if (gesture.kind === 'tile-eyedropper') {
		return sampleTileFromLayer(gesture.layerIndex, gesture.col, gesture.row);
	}
	const edit = applyLevelGesture(
		levelState.document,
		gesture,
		nextDocumentId,
		levelState.selectedIds,
		levelState.selectedElements
	);
	if (!edit) {
		syncLevelDocument();
		return false;
	}
	commitEdit(levelGestureLabel(gesture), edit);
	return true;
}

function sampleTileFromLayer(layerIndex: number, col: number, row: number): boolean {
	const layer = levelState.document.tilemap?.layers[layerIndex];
	if (!layer || col < 0 || row < 0 || col >= layer.width || row >= layer.height) return false;
	const raw = layer.cells[row * layer.width + col] ?? 0;
	const decoded = decodeTileCell(raw);
	if (decoded.gid <= 0) return false;
	levelState.tileBrush = {
		layerIndex,
		gid: decoded.gid,
		flipH: decoded.flipH,
		flipV: decoded.flipV,
		flipD: decoded.flipD,
	};
	syncLevelDocument();
	return true;
}

/**
 * Copy the selection `offset` away and select the copies. In an element mode
 * the owning solids are copied, and the copies are selected as objects.
 */
export function duplicateLevelSelection(offset: BridgeVec3): boolean {
	const edit = duplicateObjects(
		levelState.document,
		levelState.selectedIds,
		offset,
		nextDocumentId
	);
	if (!edit) return false;
	commitEdit('Duplicate', edit, 'object');
	return true;
}

/**
 * Cut the selected solids on the {@link LevelState.subdivideTile} grid. The
 * pieces are selected as objects.
 */
export function subdivideLevelSelection(): boolean {
	const edit = subdivideSolids(
		levelState.document,
		levelState.selectedIds,
		levelState.subdivideTile,
		nextDocumentId
	);
	if (!edit) return false;
	commitEdit('Subdivide', edit, 'object');
	return true;
}

/** Remove every selected object in one step. In an element mode the owning solids go. */
export function deleteLevelSelection(): boolean {
	const edit = deleteObjects(levelState.document, levelState.selectedIds);
	if (!edit) return false;
	commitEdit('Delete', edit);
	return true;
}

/** The selected faces in face mode, else every face of the selected solids. */
function paintTargets(): LevelElementRef[] {
	const faces = levelState.selectedElements.filter((element) => element.kind === 'face');
	if (levelState.elementMode === 'face' && faces.length > 0) return cloneElements(faces);
	return facesOfSolids(levelState.document, levelState.selectedIds);
}

/**
 * Paint the selection with `surface`, or take its textures off with `null`.
 *
 * @returns `false` when nothing changed.
 */
export function paintLevelSelection(surface: BrushSurface | null): boolean {
	let edit = paintFaces(
		levelState.document,
		paintTargets(),
		surface,
		levelState.selectedIds,
		levelState.selectedElements
	);
	if (levelState.elementMode === 'object' && levelState.document.terrain?.length) {
		const document = edit?.document ?? levelState.document;
		let changed = false;
		const terrain = document.terrain!.map((plane) => {
			if (!levelState.selectedIds.includes(plane.id)) return plane;
			const weights = Array.from({ length: plane.cells ** 2 }, (_, cell): [number, number] => [
				cell,
				1,
			]);
			const painted = applyTerrainBrush(plane, { kind: 'texture', surface }, weights);
			if (painted !== plane) changed = true;
			return painted;
		});
		if (changed)
			edit = { document: { ...document, terrain }, selectIds: [...levelState.selectedIds] };
	}
	if (!edit) return false;
	commitEdit(surface ? 'Paint texture' : 'Clear texture', edit);
	return true;
}

/** Add an image to the level's texture library, as an undo step. */
export function addLevelTextureEntry(texture: LevelTexture): void {
	commitEdit('Add texture', {
		document: addLevelTexture(levelState.document, texture),
		selectIds: [...levelState.selectedIds],
		selectElements: cloneElements(levelState.selectedElements),
	});
}

/**
 * Remove an image from the library and from every face that shows it, as one
 * undo step.
 *
 * @returns `false` when the level has no such texture.
 */
export function removeLevelTextureEntry(id: string): boolean {
	const document = removeLevelTexture(levelState.document, id);
	if (!document) return false;
	commitEdit('Remove texture', {
		document,
		selectIds: [...levelState.selectedIds],
		selectElements: cloneElements(levelState.selectedElements),
	});
	return true;
}

/** Resize the sector grid, 1 unit at the least, as an undo step. */
export function setLevelSectorSize(size: number): boolean {
	const edit = resizeSectors(
		levelState.document,
		size,
		levelState.selectedIds,
		levelState.selectedElements
	);
	if (!edit) return false;
	commitEdit('Sector size', edit);
	return true;
}

/** Document as it is now, for an inspector edit that commits on blur. */
export function captureLevelEdit(): LevelDocument {
	return cloneLevelDocument(levelState.document);
}

/** Write inspector fields immediately. Undo is {@link commitLevelEdit} on blur. */
export function patchLevelEntity(id: string, patch: EntityFieldPatch): void {
	const entities = levelState.document.entities.map((entity) =>
		entity.id === id ? withEntityFields(entity, patch) : entity
	);
	levelState.document = { ...levelState.document, entities };
	syncLevelDocument();
}

/** Record an inspector edit that already changed the document, if it differs from `before`. */
export function commitLevelEdit(before: LevelDocument, label: string): void {
	if (JSON.stringify(before) === JSON.stringify(cloneLevelDocument(levelState.document))) return;
	pushUndo({ ...currentEntry(label), document: before });
}

export function undoLevel(): boolean {
	const entry = undoStack.pop();
	if (!entry) return false;
	redoStack.push(currentEntry(entry.label));
	restoreEntry(entry);
	publishHistory();
	syncLevelDocument();
	return true;
}

export function redoLevel(): boolean {
	const entry = redoStack.pop();
	if (!entry) return false;
	undoStack.push(currentEntry(entry.label));
	restoreEntry(entry);
	publishHistory();
	syncLevelDocument();
	return true;
}

/** A plain copy of the document, safe to write to a file. */
export function snapshotLevelDocument(): LevelSnapshot {
	return { document: cloneLevelDocument(levelState.document) };
}

/** The document as JSON, for comparing against the saved one. */
export function levelDocumentFingerprint(): string {
	if (levelState.document !== fingerprintedDocument) {
		fingerprintedDocument = levelState.document;
		documentFingerprint = JSON.stringify(levelState.document);
	}
	return documentFingerprint;
}

/** Record the document with this fingerprint as saved. Defaults to the document as it is now. */
export function markLevelSaved(fingerprint: string = levelDocumentFingerprint()): void {
	savedFingerprint = fingerprint;
}

/** Whether the document differs from the saved one. Undoing back to it reads as saved. */
export function levelHasUnsavedChanges(): boolean {
	return levelDocumentFingerprint() !== savedFingerprint;
}

/** Replace the document. Drops undo. Syncs when the document is in the game. The loaded document counts as saved. */
export function loadLevelDocument(document: LevelDocument): void {
	if (document.version !== 2) return;
	hasProjectDocument = true;
	replaceLevelDocument(document);
	syncLevelDocument();
}

/** Standalone editors follow the stage. A file opened by a host owns its working copy. */
export function receiveLevelSource(source: GameToEditorMessages['level:source']): void {
	if (stageSource?.stageId === source.stageId && stageSource.document === source.document) return;
	const initialSource = !stageSource;
	stageSource = source;
	if (hasProjectDocument || (initialSource && !source.document)) return;
	mirrored = false;
	replaceLevelDocument(source.document ?? createLevelDocument());
	// The game has already mounted its document. Only send an edit overlay when it is in use.
	if (levelState.active) syncLevelDocument();
}

function replaceLevelDocument(document: LevelDocument): void {
	lastPreviewDocument = null;
	if (!levelState.active) {
		levelState.authoringDimension =
			document.tilemap || document.parallaxLayers?.length ? '2d' : '3d';
	}
	levelState.document = cloneLevelDocument(document);
	levelState.selectedParallaxId = document.parallaxLayers?.[0]?.id ?? null;
	levelState.selectedIds = [];
	levelState.selectedElements = [];
	normalizeTileBrush(levelState.document);
	undoStack.length = 0;
	redoStack.length = 0;
	markLevelSaved();
	publishHistory();
}

function normalizeTileBrush(document: LevelDocument): void {
	const map = document.tilemap;
	if (!map) return;
	const maxLayer = Math.max(0, map.layers.length - 1);
	const layerIndex = Math.min(maxLayer, Math.max(0, levelState.tileBrush.layerIndex));
	const firstAtlas = map.atlases[0];
	const validGid = map.atlases.some(
		(atlas) =>
			levelState.tileBrush.gid >= atlas.firstGid &&
			levelState.tileBrush.gid < atlas.firstGid + atlas.count
	);
	levelState.tileBrush = {
		...levelState.tileBrush,
		layerIndex,
		gid: validGid ? levelState.tileBrush.gid : (firstAtlas?.firstGid ?? 1),
	};
}

/** Test hook. Does not talk to the game. */
export function resetLevelEditor(): void {
	lastPreviewDocument = null;
	stageSource = null;
	hasProjectDocument = false;
	levelState.active = false;
	levelState.authoringDimension = '3d';
	levelState.shown = false;
	levelState.playing = false;
	mirrored = false;
	levelState.document = createLevelDocument();
	levelState.hiddenLayers = [];
	levelState.hiddenSectors = [];
	levelState.showSectorTint = false;
	levelState.activeLayer = 'solid';
	levelState.selectedIds = [];
	levelState.elementMode = 'object';
	levelState.selectedElements = [];
	levelState.placement = null;
	levelState.drawShape = { ...DEFAULT_DRAW_SHAPE };
	levelState.subdivideTile = DEFAULT_SUBDIVIDE_TILE;
	levelState.paintSurface = null;
	levelState.terrainBrush = { ...INITIAL_TERRAIN_BRUSH };
	levelState.tileBrush = { ...DEFAULT_TILE_BRUSH };
	levelState.selectedParallaxId = null;
	levelState.showTileCollision = true;
	undoStack.length = 0;
	redoStack.length = 0;
	markLevelSaved();
	publishHistory();
	resetLevelIds();
}

function clonePlacement(placement: LevelPlacementArm): LevelPlacementArm {
	return JSON.parse(JSON.stringify(placement)) as LevelPlacementArm;
}

/** Navigation authoring and baked bytes travel with level saves and history. */
export function setLevelNavigation(navigation: LevelNavigation, label = 'Edit navigation'): void {
	commitEdit(label, {
		document: {
			...cloneLevelDocument(levelState.document),
			navigation: JSON.parse(JSON.stringify(navigation)),
		},
		selectIds: [...levelState.selectedIds],
		selectElements: cloneElements(levelState.selectedElements),
	});
}

/** Update the active 2D tile brush (layer, GID, or flip flags). Not an undo step. */
export function setTileBrush(patch: Partial<TileBrushSettings>): void {
	const map = levelState.document.tilemap;
	const maxLayer = map ? Math.max(0, map.layers.length - 1) : 0;
	const nextLayer =
		patch.layerIndex !== undefined
			? Math.min(maxLayer, Math.max(0, Math.round(patch.layerIndex)))
			: levelState.tileBrush.layerIndex;
	levelState.tileBrush = {
		...levelState.tileBrush,
		...patch,
		layerIndex: nextLayer,
	};
	if (levelState.active) syncLevelDocument();
}

export function toggleTileBrushFlip(axis: 'flipH' | 'flipV'): void {
	setTileBrush({ [axis]: !levelState.tileBrush[axis] });
}

export function rotateTileBrushCW(): void {
	const rotated = rotateTileFlagsCW(
		levelState.tileBrush.flipH,
		levelState.tileBrush.flipV,
		levelState.tileBrush.flipD
	);
	setTileBrush(rotated);
}

export function setShowTileCollision(show: boolean): void {
	if (levelState.showTileCollision === show) return;
	levelState.showTileCollision = show;
	if (levelState.active) syncLevelDocument();
}

export function toggleShowTileCollision(): void {
	setShowTileCollision(!levelState.showTileCollision);
}

export function setAtlasCollisionEntry(
	atlasIndex: number,
	localId: number,
	spec: TileAtlasCollisionSpec
): boolean {
	const next = setAtlasTileCollision(levelState.document, atlasIndex, localId, spec);
	if (!next) return false;
	commitEdit('Edit tile collision', {
		document: next,
		selectIds: [...levelState.selectedIds],
		selectElements: cloneElements(levelState.selectedElements),
	});
	return true;
}

/** Keep background changes on the level's existing undo stack, without affecting scene selection. */
function commitParallax(
	label: string,
	layers: LevelParallaxLayer[],
	selectedId = levelState.selectedParallaxId
): void {
	const document = { ...levelState.document };
	if (layers.length) document.parallaxLayers = layers;
	else delete document.parallaxLayers;
	commitEdit(label, {
		document,
		selectIds: [...levelState.selectedIds],
		selectElements: cloneElements(levelState.selectedElements),
	});
	levelState.selectedParallaxId = selectedId;
}

export function addParallaxLayer(
	image: string,
	name: string,
	width: number,
	height: number
): string | null {
	if (!image.trim() || ![width, height].every((value) => Number.isFinite(value) && value > 0))
		return null;
	const { tilemap, parallaxLayers = [] } = levelState.document;
	const scale = tilemap?.pixelsPerUnit ?? 32;
	let id: string;
	do {
		id = `parallax-${createLevelId()}`;
	} while (parallaxLayers.some((layer) => layer.id === id));
	const layer: LevelParallaxLayer = {
		id,
		name: name.trim() || `Background ${parallaxLayers.length + 1}`,
		image,
		x: 0,
		y: 0,
		tileWidth: width / scale,
		tileHeight: height / scale,
		factorX: 0.5,
		factorY: 1,
		repeatX: 'repeat',
		repeatY: 'none',
		opacity: 1,
		visible: true,
	};
	commitParallax('Add parallax layer', [...parallaxLayers, layer], id);
	return id;
}

export function updateParallaxLayer(
	id: string,
	patch: Partial<Omit<LevelParallaxLayer, 'id'>>,
	label = 'Edit parallax layer'
): boolean {
	const layers = levelState.document.parallaxLayers ?? [];
	const layer = layers.find((entry) => entry.id === id);
	if (!layer) return false;
	const next = { ...layer, ...patch, name: (patch.name ?? layer.name).trim() };
	if (
		!next.name ||
		!next.image.trim() ||
		next.tileWidth <= 0 ||
		next.tileHeight <= 0 ||
		![
			next.x,
			next.y,
			next.tileWidth,
			next.tileHeight,
			next.factorX,
			next.factorY,
			next.opacity,
		].every(Number.isFinite)
	)
		return false;
	next.opacity = Math.max(0, Math.min(1, next.opacity));
	if ((Object.keys(patch) as (keyof typeof patch)[]).every((key) => layer[key] === next[key]))
		return false;
	commitParallax(
		label,
		layers.map((entry) => (entry.id === id ? next : entry))
	);
	return true;
}

export function moveParallaxLayer(id: string, direction: -1 | 1): boolean {
	const layers = [...(levelState.document.parallaxLayers ?? [])];
	const from = layers.findIndex((entry) => entry.id === id);
	const to = from + direction;
	if (from < 0 || to < 0 || to >= layers.length) return false;
	[layers[from], layers[to]] = [layers[to], layers[from]];
	commitParallax('Reorder parallax layers', layers);
	return true;
}

export function removeParallaxLayer(id: string): boolean {
	const layers = [...(levelState.document.parallaxLayers ?? [])];
	const index = layers.findIndex((entry) => entry.id === id);
	if (index < 0) return false;
	layers.splice(index, 1);
	const selected =
		levelState.selectedParallaxId === id
			? ((layers[index] ?? layers[index - 1])?.id ?? null)
			: levelState.selectedParallaxId;
	commitParallax('Remove parallax layer', layers, selected);
	return true;
}

export function addTilemapLayer(options?: { name?: string }): boolean {
	const next = addTileLayer(levelState.document, options);
	if (!next) return false;
	const newIndex = Math.max(0, (next.tilemap?.layers.length ?? 1) - 1);
	levelState.tileBrush = { ...levelState.tileBrush, layerIndex: newIndex };
	commitEdit('Add tile layer', {
		document: next,
		selectIds: [...levelState.selectedIds],
		selectElements: cloneElements(levelState.selectedElements),
	});
	return true;
}

export function removeTilemapLayer(layerIndex: number): boolean {
	const next = removeTileLayer(levelState.document, layerIndex);
	if (!next) return false;
	const maxLayer = Math.max(0, (next.tilemap?.layers.length ?? 1) - 1);
	if (levelState.tileBrush.layerIndex > maxLayer) {
		levelState.tileBrush = { ...levelState.tileBrush, layerIndex: maxLayer };
	}
	commitEdit('Remove tile layer', {
		document: next,
		selectIds: [...levelState.selectedIds],
		selectElements: cloneElements(levelState.selectedElements),
	});
	return true;
}

export function reorderTilemapLayer(fromIndex: number, toIndex: number): boolean {
	const next = reorderTileLayer(levelState.document, fromIndex, toIndex);
	if (!next) return false;
	if (levelState.tileBrush.layerIndex === fromIndex) {
		levelState.tileBrush = { ...levelState.tileBrush, layerIndex: toIndex };
	}
	commitEdit('Reorder tile layer', {
		document: next,
		selectIds: [...levelState.selectedIds],
		selectElements: cloneElements(levelState.selectedElements),
	});
	return true;
}

export function updateTilemapLayer(
	layerIndex: number,
	patch: TilemapLayerPatch,
	label = 'Edit tile layer'
): boolean {
	const next = updateTileLayer(levelState.document, layerIndex, patch);
	if (!next) return false;
	commitEdit(label, {
		document: next,
		selectIds: [...levelState.selectedIds],
		selectElements: cloneElements(levelState.selectedElements),
	});
	return true;
}

export function resizeTilemapGrid(width: number, height: number): boolean {
	const next = resizeTilemap(levelState.document, width, height);
	if (!next) return false;
	commitEdit('Resize tilemap', {
		document: next,
		selectIds: [...levelState.selectedIds],
		selectElements: cloneElements(levelState.selectedElements),
	});
	return true;
}

export function addTilemapCollision(shape: TileCollision): boolean {
	const added = addTileCollision(levelState.document, shape, nextDocumentId);
	if (!added) return false;
	commitEdit('Add collision bound', {
		document: added.document,
		selectIds: [added.id],
	});
	return true;
}

export function updateTilemapCollision(
	id: string,
	patch: TileCollisionPatch,
	label = 'Edit collision bound'
): boolean {
	const next = updateTileCollision(levelState.document, id, patch);
	if (!next) return false;
	commitEdit(label, {
		document: next,
		selectIds: [id],
	});
	return true;
}

export function deleteTilemapCollision(id: string): boolean {
	const tilemap = deleteTileCollisions(levelState.document, new Set([id]));
	if (!tilemap) return false;
	commitEdit('Delete collision bound', {
		document: { ...levelState.document, tilemap },
		selectIds: levelState.selectedIds.filter((selected) => selected !== id),
	});
	return true;
}
