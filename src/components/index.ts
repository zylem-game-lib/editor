/**
 * Store exports for the editor package.
 */

// Types
export type { BaseEntityInterface, StageStateInterface, Vector3Like } from '../types';
// Bridge debug panel
export {
	type BridgeLogEntry,
	type BridgePanelState,
	type BridgeStatsRow,
	bridgePanelState,
	clearBridgeLog,
	MAX_BRIDGE_LOG_ENTRIES,
	setBridgeCapturePaused,
	startBridgeCapture,
	stopBridgeCapture,
} from './bridge/bridge-panel-state';
// Dock layout geometry
export {
	allowedDockSides,
	COMMON_TOOLBAR_ID,
	clampThickness,
	computeDockLayout,
	DOCK_SIDES,
	type DockPanelId,
	type DockPlacement,
	type DockRect,
	type DockRegistry,
	type DockRole,
	type DockSide,
	type DockZoneState,
	dockRole,
	dockSlotIndex,
	findDockedSide,
	innerEdgeFor,
	isHorizontalSide,
	placeInDock,
	previewDockRect,
	repairDockRegistry,
	resolveThickness,
	TOOLBAR_PANEL_ID,
	TOOLBAR_STRIP_THICKNESS,
	type Viewport,
} from './common/dock-layout';
// Console
export {
	clearConsole,
	consoleState,
	getConsoleContent,
	MAX_CONSOLE_MESSAGES,
	printToConsole,
} from './console/console-state';
export { type EditorContextValue, EditorProvider, useEditor } from './EditorContext';

// SolidJS integration
export {
	applyDefaultDocks,
	BOTTOM_DOCK_COLLAPSED_HEIGHT,
	BOTTOM_DOCK_DEFAULT_HEIGHT,
	BOTTOM_DOCK_MAX_HEIGHT,
	BOTTOM_DOCK_MIN_HEIGHT,
	type BottomDockTab,
	debugStore,
	dockPanelToSide,
	type EditorDockDefaults,
	getDockedSide,
	MAIN_PANEL_ID,
	SIDE_PANEL_DEFAULT_WIDTH,
	SIDE_PANEL_MAX_WIDTH,
	SIDE_PANEL_MIN_WIDTH,
	setBottomDockCollapsed,
	setBottomDockHeight,
	setBottomDockTab,
	setCommonToolbarPosition,
	setDebugStore,
	setDockThickness,
	setSidePanelCollapsed,
	setSidePanelWidth,
	setToggleButtonPosition,
	undockPanelFromSides,
} from './editor-store';
// State modules - re-exported from UI section directories
export {
	type DebugState,
	type DebugTools,
	debugState,
	getDebugTool,
	getHoveredEntityId,
	getSelectedEntityId,
	getSelectedEntityIds,
	isPaused,
	resetHoveredEntity,
	setDebugTool,
	setHoveredEntityId,
	setPaused,
	setSelectedEntityId,
	setSelectedEntityIds,
} from './entities/entities-state';
// Event bus for external state sync
export { type EditorEvent, type EditorEventType, editorEvents } from './events';
export { gameState, getGlobal, getGlobalState, setGlobal, state } from './game/game-state';
export { stageState, stageStateToString } from './stages/stage-state';
