/**
 * SolidJS store for debug UI state.
 * Syncs with the valtio-based debug-state for reactivity in Solid components.
 * Persists layout state to localStorage.
 */

import { createStore } from 'solid-js/store';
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

/** Registry id of the options toolbar and sidepanel. */
export { MAIN_PANEL_ID, TOOLBAR_PANEL_ID };

export const SIDE_PANEL_DEFAULT_WIDTH = 340;
export const SIDE_PANEL_MIN_WIDTH = 260;
export const SIDE_PANEL_MAX_WIDTH = 560;

export const BOTTOM_DOCK_DEFAULT_HEIGHT = 200;
export const BOTTOM_DOCK_MIN_HEIGHT = 120;
export const BOTTOM_DOCK_MAX_HEIGHT = 500;
export const BOTTOM_DOCK_COLLAPSED_HEIGHT = 34;

export type BottomDockTab = 'console' | 'bridge';

/** First-run dock assignments a host can request; see `applyDefaultDocks`. */
export type EditorDockDefaults = Partial<Record<DockSide, DockPanelId[]>>;

// State that gets persisted to localStorage
interface PersistedState {
	toggleButtonPosition: { x: number; y: number };
	docks: DockRegistry;
	dockDefaultsApplied: boolean;
	commonToolbarPosition: { x: number; y: number } | null;
	sidePanelCollapsed: boolean;
	sidePanelWidth: number;
	bottomDockCollapsed: boolean;
	bottomDockTab: BottomDockTab;
	bottomDockHeight: number;
}

const clampNumber = (value: unknown, min: number, max: number, fallback: number): number => {
	if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
	return Math.round(Math.min(max, Math.max(min, value)));
};

const sanitizeBottomDockTab = (value: unknown): BottomDockTab =>
	value === 'bridge' ? 'bridge' : 'console';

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
	toggleButtonPosition: persisted.toggleButtonPosition ?? { x: 0, y: 0 },
	// Dock registry (primarily manages the top options toolbar strip).
	docks: normalizeDockRegistry(persisted.docks),
	dockDefaultsApplied: persisted.dockDefaultsApplied ?? false,
	commonToolbarPosition: persisted.commonToolbarPosition ?? null,
	sidePanelCollapsed: persisted.sidePanelCollapsed ?? false,
	sidePanelWidth: clampNumber(
		persisted.sidePanelWidth,
		SIDE_PANEL_MIN_WIDTH,
		SIDE_PANEL_MAX_WIDTH,
		SIDE_PANEL_DEFAULT_WIDTH
	),
	bottomDockCollapsed: persisted.bottomDockCollapsed ?? true,
	bottomDockTab: sanitizeBottomDockTab(persisted.bottomDockTab),
	bottomDockHeight: clampNumber(
		persisted.bottomDockHeight,
		BOTTOM_DOCK_MIN_HEIGHT,
		BOTTOM_DOCK_MAX_HEIGHT,
		BOTTOM_DOCK_DEFAULT_HEIGHT
	),
});

// Helper to save current persisted state
const persistState = () => {
	savePersistedState({
		toggleButtonPosition: debugStore.toggleButtonPosition,
		docks: debugStore.docks,
		dockDefaultsApplied: debugStore.dockDefaultsApplied,
		commonToolbarPosition: debugStore.commonToolbarPosition,
		sidePanelCollapsed: debugStore.sidePanelCollapsed,
		sidePanelWidth: debugStore.sidePanelWidth,
		bottomDockCollapsed: debugStore.bottomDockCollapsed,
		bottomDockTab: debugStore.bottomDockTab,
		bottomDockHeight: debugStore.bottomDockHeight,
	});
};

export const setToggleButtonPosition = (pos: { x: number; y: number }) => {
	setDebugStore('toggleButtonPosition', pos);
	persistState();
};

export const setCommonToolbarPosition = (position: { x: number; y: number }) => {
	setDebugStore('commonToolbarPosition', position);
	persistState();
};

export const setSidePanelCollapsed = (collapsed: boolean) => {
	setDebugStore('sidePanelCollapsed', collapsed);
	persistState();
};

export const setSidePanelWidth = (width: number) => {
	setDebugStore(
		'sidePanelWidth',
		clampNumber(width, SIDE_PANEL_MIN_WIDTH, SIDE_PANEL_MAX_WIDTH, SIDE_PANEL_DEFAULT_WIDTH)
	);
	persistState();
};

export const setBottomDockCollapsed = (collapsed: boolean) => {
	setDebugStore('bottomDockCollapsed', collapsed);
	persistState();
};

export const setBottomDockTab = (tab: BottomDockTab) => {
	setDebugStore('bottomDockTab', tab);
	persistState();
};

export const setBottomDockHeight = (height: number) => {
	setDebugStore(
		'bottomDockHeight',
		clampNumber(height, BOTTOM_DOCK_MIN_HEIGHT, BOTTOM_DOCK_MAX_HEIGHT, BOTTOM_DOCK_DEFAULT_HEIGHT)
	);
	persistState();
};

// Dock registry actions.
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
};

const initialDockRegistry = (defaults: EditorDockDefaults): DockRegistry => {
	let docks = createEmptyDockRegistry();

	for (const side of DOCK_SIDES) {
		for (const panelId of defaults[side] ?? []) {
			if (panelId === COMMON_TOOLBAR_ID || panelId === MAIN_PANEL_ID) continue;
			docks = insertIntoZone(docks, panelId, side);
		}
	}

	return repairDockRegistry(docks);
};

/** Restore the user's panel layout and reserve the top dock for options. */
export const applyDefaultDocks = (defaults: EditorDockDefaults | undefined) => {
	if (debugStore.dockDefaultsApplied) {
		dockPanelToSide(TOOLBAR_PANEL_ID, 'top');
		return;
	}
	const docks = initialDockRegistry(defaults ?? BUILTIN_DOCK_DEFAULTS);
	setDebugStore('docks', placeInDock(docks, TOOLBAR_PANEL_ID, 'top').registry);
	setDebugStore('dockDefaultsApplied', true);
	persistState();
};

// Sync valtio state to SolidJS store (not persisted - these are runtime state)
subscribe(debugState, () => {
	setDebugStore('tool', debugState.tool);
	setDebugStore('paused', debugState.paused);
	setDebugStore('hovered', debugState.hoveredEntityId);
	setDebugStore('selected', [...debugState.selectedEntityIds]);
	setDebugStore('lastTouched', debugState.lastTouchedEntityId);
});
