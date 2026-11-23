/**
 * SolidJS store for debug UI state.
 * Syncs with the valtio-based debug-state for reactivity in Solid components.
 * Persists layout state to localStorage.
 */

import { createStore, reconcile } from 'solid-js/store';
import { subscribe } from 'valtio/vanilla';
import {
	COMMON_TOOLBAR_ID,
	createEmptyDockRegistry,
	DOCK_SIDES,
	type DockPanelId,
	type DockRegistry,
	type DockSide,
	findDockedSide,
	insertIntoZone,
	MAIN_PANEL_ID,
	normalizeDockRegistry,
	placeInDock,
	removeFromZones,
	repairDockRegistry,
	TOOLBAR_PANEL_ID,
} from './common/dock-layout';
import { type DebugTools, debugState } from './entities/entities-state';

// localStorage key for persisted state
const STORAGE_KEY = 'zylem-editor-state';

/** Registry id of the main editor panel; detached sections use their panel id. */
export { MAIN_PANEL_ID, TOOLBAR_PANEL_ID };

// Default panel order
const DEFAULT_PANEL_ORDER = [
	'game-config',
	'stage-config',
	'entities',
	'transform',
	'level',
	'navigation',
	'texturing',
	'console',
	'bridge',
];

/**
 * Merge panels added since a user's layout was persisted. Without this, an
 * existing localStorage `panelOrder` would permanently hide new panels.
 */
const withNewPanels = (stored: string[] | undefined): string[] => {
	if (!stored) return [...DEFAULT_PANEL_ORDER];
	const missing = DEFAULT_PANEL_ORDER.filter((id) => !stored.includes(id));
	return missing.length > 0 ? [...stored, ...missing] : stored;
};

export interface DetachedPanelState {
	position: { x: number; y: number };
	size: { width: number; height: number };
}

/** First-run dock assignments a host can request; see `applyDefaultDocks`. */
export type EditorDockDefaults = Partial<Record<DockSide, DockPanelId[]>>;

// State that gets persisted to localStorage
interface PersistedState {
	panelPosition: { x: number; y: number } | null;
	panelSize: { width: number; height: number } | null;
	toggleButtonPosition: { x: number; y: number };
	panelOrder: string[];
	detachedPanels: Record<string, DetachedPanelState>;
	openSections: string[];
	panelZOrder: string[];
	docks: DockRegistry;
	dockDefaultsApplied: boolean;
	commonToolbarPosition: { x: number; y: number } | null;
	mainCollapsed: boolean;
	/** Manual show or hide. A missing id follows the current mode. */
	panelOverrides: Record<string, PanelOverride>;
}

/** A checkbox choice that wins over the mode. Absent means follow the mode. */
export type PanelOverride = 'show' | 'hide';

const sanitizePanelOverrides = (value: unknown): Record<string, PanelOverride> => {
	if (!value || typeof value !== 'object') return {};
	const overrides: Record<string, PanelOverride> = {};
	for (const [id, choice] of Object.entries(value)) {
		if (choice === 'show' || choice === 'hide') overrides[id] = choice;
	}
	return overrides;
};

// Load persisted state from localStorage
const loadPersistedState = (): Partial<PersistedState> => {
	if (typeof window === 'undefined') return {};
	try {
		const stored = localStorage.getItem(STORAGE_KEY);
		if (stored) {
			return JSON.parse(stored);
		}
	} catch (e) {
		console.warn('Failed to load editor state from localStorage:', e);
	}
	return {};
};

// Save state to localStorage
const savePersistedState = (state: PersistedState) => {
	if (typeof window === 'undefined') return;
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
	} catch (e) {
		console.warn('Failed to save editor state to localStorage:', e);
	}
};

// Load initial state
const persisted = loadPersistedState();

export const [debugStore, setDebugStore] = createStore({
	debug: false,
	tool: 'none' as DebugTools,
	paused: false,
	hovered: null as string | null,
	selected: [] as string[],
	/** Fallback target for the gizmo tools; see `DebugState.lastTouchedEntityId`. */
	lastTouched: null as string | null,
	panelPosition: persisted.panelPosition ?? null,
	/** Main panel's floating size; its docked size comes from the registry. */
	panelSize: persisted.panelSize ?? null,
	toggleButtonPosition: persisted.toggleButtonPosition ?? { x: 0, y: 0 },
	// Detachable panel state
	panelOrder: withNewPanels(persisted.panelOrder),
	detachedPanels: persisted.detachedPanels ?? ({} as Record<string, DetachedPanelState>),
	openSections: persisted.openSections ?? ['console'],
	// Z-index ordering (last item = on top)
	panelZOrder: persisted.panelZOrder ?? [],
	// Which panels are docked to which viewport edge, and how thick each edge is
	docks: normalizeDockRegistry(persisted.docks),
	dockDefaultsApplied: persisted.dockDefaultsApplied ?? false,
	commonToolbarPosition: persisted.commonToolbarPosition ?? null,
	mainCollapsed: persisted.mainCollapsed ?? false,
	panelOverrides: sanitizePanelOverrides(persisted.panelOverrides),
	// Drag-to-reattach state (not persisted)
	draggingPanelId: null as string | null,
	dropTargetIndex: null as number | null,
});

// Helper to save current persisted state
const persistState = () => {
	savePersistedState({
		panelPosition: debugStore.panelPosition,
		panelSize: debugStore.panelSize,
		toggleButtonPosition: debugStore.toggleButtonPosition,
		panelOrder: debugStore.panelOrder,
		detachedPanels: debugStore.detachedPanels,
		openSections: debugStore.openSections,
		panelZOrder: debugStore.panelZOrder,
		docks: debugStore.docks,
		dockDefaultsApplied: debugStore.dockDefaultsApplied,
		commonToolbarPosition: debugStore.commonToolbarPosition,
		mainCollapsed: debugStore.mainCollapsed,
		panelOverrides: debugStore.panelOverrides,
	});
};

// Panel position actions
export const setPanelPosition = (pos: { x: number; y: number }) => {
	setDebugStore('panelPosition', pos);
	persistState();
};

export const setPanelSize = (size: { width: number; height: number }) => {
	setDebugStore('panelSize', size);
	persistState();
};

export const setToggleButtonPosition = (pos: { x: number; y: number }) => {
	setDebugStore('toggleButtonPosition', pos);
	persistState();
};

// Detachable panel actions
export const detachPanel = (panelId: string, position: { x: number; y: number }) => {
	setDebugStore('detachedPanels', panelId, {
		position,
		size: { width: 350, height: 300 },
	});
	// Remove from open sections since it's now floating
	setDebugStore('openSections', (sections) => sections.filter((s) => s !== panelId));
	// Add to z-order (on top)
	setDebugStore('panelZOrder', [...debugStore.panelZOrder.filter((id) => id !== panelId), panelId]);
	persistState();
};

export const reattachPanel = (panelId: string, insertIndex?: number) => {
	// Remove from detached panels
	setDebugStore('detachedPanels', panelId, undefined!);
	// Remove from z-order
	setDebugStore(
		'panelZOrder',
		debugStore.panelZOrder.filter((id) => id !== panelId)
	);
	// A panel living back in the accordion can't also hold a dock slot.
	setDebugStore('docks', removeFromZones(debugStore.docks, panelId));

	// Add back to panel order if not already present
	const currentOrder = debugStore.panelOrder;
	if (!currentOrder.includes(panelId)) {
		if (insertIndex !== undefined) {
			setDebugStore('panelOrder', [
				...currentOrder.slice(0, insertIndex),
				panelId,
				...currentOrder.slice(insertIndex),
			]);
		} else {
			setDebugStore('panelOrder', [...currentOrder, panelId]);
		}
	}
	persistState();
};

export const bringPanelToFront = (panelId: string) => {
	// Move panel to end of z-order (highest z-index)
	setDebugStore('panelZOrder', [...debugStore.panelZOrder.filter((id) => id !== panelId), panelId]);
	persistState();
};

export const updateDetachedPanelPosition = (
	panelId: string,
	position: { x: number; y: number }
) => {
	setDebugStore('detachedPanels', panelId, 'position', position);
	persistState();
};

export const updateDetachedPanelSize = (
	panelId: string,
	size: { width: number; height: number }
) => {
	setDebugStore('detachedPanels', panelId, 'size', size);
	persistState();
};

export const reorderPanels = (newOrder: string[]) => {
	setDebugStore('panelOrder', newOrder);
	persistState();
};

export const setOpenSections = (sections: string[]) => {
	setDebugStore('openSections', sections);
	persistState();
};

export const setCommonToolbarPosition = (position: { x: number; y: number }) => {
	setDebugStore('commonToolbarPosition', position);
	persistState();
};

export const setMainCollapsed = (collapsed: boolean) => {
	setDebugStore('mainCollapsed', collapsed);
	persistState();
};

/** Store a manual choice, or drop it so the section follows the mode again. */
export const setPanelOverride = (id: string, override: PanelOverride | null) => {
	if (override === null) {
		if (debugStore.panelOverrides[id] === undefined) return;
		const next = { ...debugStore.panelOverrides };
		delete next[id];
		// A plain object merges, which would leave the deleted id in place.
		setDebugStore('panelOverrides', reconcile(next));
	} else if (debugStore.panelOverrides[id] === override) {
		return;
	} else {
		setDebugStore('panelOverrides', id, override);
	}
	persistState();
};

/** Drop every manual choice. Sections follow the mode again. */
export const resetPanelOverrides = () => {
	if (Object.keys(debugStore.panelOverrides).length === 0) return;
	setDebugStore('panelOverrides', reconcile({}));
	persistState();
};

export const isPanelDetached = (panelId: string): boolean => {
	return panelId in debugStore.detachedPanels;
};

// Dock registry actions. Rects are derived from this by `computeDockLayout`,
// so moving a panel between zones relayouts every other docked panel too.
/** Place a window in a zone it is allowed to use. An illegal pair leaves the registry alone. */
export const dockPanelToSide = (panelId: DockPanelId, side: DockSide, index?: number): boolean => {
	const placement = placeInDock(debugStore.docks, panelId, side, index);
	if (placement.registry === debugStore.docks) return false;
	setDebugStore('docks', placement.registry);
	persistState();
	return true;
};

export const undockPanelFromSides = (panelId: DockPanelId) => {
	if (panelId === TOOLBAR_PANEL_ID) return;
	if (!findDockedSide(debugStore.docks, panelId)) return;
	setDebugStore('docks', removeFromZones(debugStore.docks, panelId));
	persistState();
};

export const setDockThickness = (side: DockSide, thickness: number) => {
	setDebugStore('docks', side, 'thickness', Math.max(1, Math.round(thickness)));
	persistState();
};

export const getDockedSide = (panelId: DockPanelId): DockSide | null =>
	findDockedSide(debugStore.docks, panelId);

/** First-run layout when a host does not request one. */
const BUILTIN_DOCK_DEFAULTS: EditorDockDefaults = {
	top: [TOOLBAR_PANEL_ID],
	right: [MAIN_PANEL_ID],
	single: ['console'],
};

/** A host that omits the main panel still gets it on the right. */
const withMainDock = (defaults: EditorDockDefaults): EditorDockDefaults => {
	const placed = DOCK_SIDES.some((side) => defaults[side]?.includes(MAIN_PANEL_ID));
	if (placed) return defaults;
	return { ...defaults, right: [MAIN_PANEL_ID, ...(defaults.right ?? [])] };
};

const hasSavedLayout = (): boolean => {
	if (debugStore.panelPosition) return true;
	if (Object.keys(debugStore.detachedPanels).length > 0) return true;
	return DOCK_SIDES.some((side) => debugStore.docks[side].panels.length > 0);
};

/** Detach sections listed by the host so they can occupy their initial dock. */
const initialDockRegistry = (defaults: EditorDockDefaults): DockRegistry => {
	const resolved = withMainDock(defaults);
	let docks = createEmptyDockRegistry();

	for (const side of DOCK_SIDES) {
		for (const panelId of resolved[side] ?? []) {
			if (panelId === COMMON_TOOLBAR_ID) continue;
			if (panelId !== MAIN_PANEL_ID && panelId !== TOOLBAR_PANEL_ID && !isPanelDetached(panelId)) {
				setDebugStore('detachedPanels', panelId, {
					position: { x: 100, y: 100 },
					size: { width: 350, height: 300 },
				});
				setDebugStore('openSections', (sections) => sections.filter((s) => s !== panelId));
				setDebugStore('panelZOrder', [
					...debugStore.panelZOrder.filter((id) => id !== panelId),
					panelId,
				]);
			}
			docks = insertIntoZone(docks, panelId, side);
		}
	}

	return repairDockRegistry(docks);
};

/** Restore the user's panel layout and reserve the top dock for options. */
export const applyDefaultDocks = (defaults: EditorDockDefaults | undefined) => {
	if (debugStore.dockDefaultsApplied) {
		// Also handles earlier versions that saved the only toolbar floating.
		dockPanelToSide(TOOLBAR_PANEL_ID, 'top');
		return;
	}
	const docks =
		!defaults && hasSavedLayout()
			? debugStore.docks
			: initialDockRegistry(defaults ?? BUILTIN_DOCK_DEFAULTS);
	setDebugStore('docks', placeInDock(docks, TOOLBAR_PANEL_ID, 'top').registry);
	setDebugStore('dockDefaultsApplied', true);
	persistState();
};

// Drag-to-reattach state management (not persisted)
export const setDraggingPanel = (panelId: string | null) => {
	setDebugStore('draggingPanelId', panelId);
};

export const setDropTargetIndex = (index: number | null) => {
	setDebugStore('dropTargetIndex', index);
};

export const clearDragState = () => {
	setDebugStore('draggingPanelId', null);
	setDebugStore('dropTargetIndex', null);
};

// Sync valtio state to SolidJS store (not persisted - these are runtime state)
subscribe(debugState, () => {
	setDebugStore('tool', debugState.tool);
	setDebugStore('paused', debugState.paused);
	setDebugStore('hovered', debugState.hoveredEntityId);
	setDebugStore('selected', [...debugState.selectedEntityIds]);
	setDebugStore('lastTouched', debugState.lastTouchedEntityId);
});
