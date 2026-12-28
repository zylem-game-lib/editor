// Import bundled CSS (single file with all tokens and component styles).
// Resolves via the `./styles.css` export in `@zylem/ui/package.json`.
import zylemCSS from '@zylem/ui/styles.css?raw';
import { render } from 'solid-js/web';
import App, { type EditorController, type EditorLauncherMode } from '../App';
import { connectEditorBridge } from '../bridge/editor-bridge';
import { bridgePanelCSS } from '../components/bridge/bridge-panel.css';
import { DOCK_SIDES, type DockPanelId, type DockSide } from '../components/common/dock-layout';
import { EditorProvider } from '../components/EditorContext';
import { bottomDockCSS } from '../components/editor-panel/bottom-dock.css';
import { sidePanelCSS } from '../components/editor-panel/side-panel.css';
import type { EditorDockDefaults } from '../components/editor-store';
import { entityPreviewCSS } from '../components/entities/entity-preview.css';
import { installHistoryShortcuts } from '../components/history/history-shortcuts';
import {
	connectSaveTracking,
	EDITOR_SAVE_EVENT,
	type EditorSave,
	type EditorSaveEventDetail,
	setSaveEnabled,
} from '../components/save/save-state';
import { addPaletteCSS } from '../components/toolbar/add-palette.css';
import { installToolShortcuts } from '../components/toolbar/tool-shortcuts';
import { installToolbarShortcuts } from '../components/toolbar/toolbar-shortcuts';
import { installTransformToolGuard } from '../components/toolbar/transform-tool-guard';
import { connectViewState } from '../components/toolbar/view-state';
import { connectTransformState } from '../components/transform/transform-state';
import {
	applyHarnessMode,
	type HarnessModeApplyOptions,
	type HarnessModeId,
	harnessCapturesKeys,
	installModeGuard,
	type LegacyModeId,
	onHarnessModeChange,
} from '../dev/harness-modes';

/** Fired on `<zylem-editor>` when Game Preview's toolbar close dismisses the editor. */
export const EDITOR_DISMISS_EVENT = 'zylem-editor-dismiss';

/**
 * Fired on `<zylem-editor>` when the mode changes, with the new mode in
 * `detail.mode`. A pick in the scene changes the mode as well as `setMode`,
 * so a host that shows which mode is on listens for this.
 */
export const EDITOR_MODE_EVENT = 'zylem-editor-mode';

/** `detail` of {@link EDITOR_MODE_EVENT}. */
export interface EditorModeEventDetail {
	mode: HarnessModeId;
}

/**
 * Configuration options for the ZylemEditorElement
 */
export interface ZylemEditorConfig {
	/**
	 * External debug state to sync with.
	 * If provided, the editor will use this state instead of its internal state.
	 */
	debugState?: any;
	/**
	 * External game state to sync with.
	 */
	gameState?: any;
	/**
	 * External stage state to sync with.
	 */
	stageState?: any;
	/**
	 * Whether to include default styles.
	 * @default true
	 */
	includeStyles?: boolean;
	/**
	 * Controls whether the internal floating launcher is rendered.
	 * @default 'floating'
	 */
	launcherMode?: EditorLauncherMode;
	/**
	 * Dock layout to seed the first time the editor runs in this browser, keyed
	 * by viewport edge. Use `'main'` for the editor panel itself; any other id is
	 * a section (for example `'console'`), which gets detached from the accordion
	 * so it can hold a dock slot.
	 *
	 * Ignored once the user has a saved layout, so it sets a starting point
	 * rather than forcing one.
	 */
	defaultDocks?: EditorDockDefaults;
	/**
	 * Whether the editor claims cmd/ctrl+z for its own undo stack.
	 *
	 * Disable it when embedding the editor in an app with its own history, and
	 * call the exported `undo()` / `redo()` from that app's handler instead.
	 * @default true
	 */
	enableUndoShortcut?: boolean;
	/**
	 * Whether Escape disarms the active tool.
	 * @default true
	 */
	enableEscapeShortcut?: boolean;
	/**
	 * Whether the toolbar's keys are installed: Q/W/E/R for the tools, A to arm
	 * placement, X for delete, D/S/G for debug, snap and grid, Cmd/Ctrl+Enter for
	 * play/pause, and Cmd/Ctrl+S to save when `enableSave` is on. They are live
	 * while the editor panel is open, whether the simulation is playing or
	 * paused, and are stopped before the game's own key bindings see them; with
	 * the panel closed the keys are the game's.
	 *
	 * Disable it to bind the keys yourself; the actions are exported as
	 * `selectTool`, `selectTransformTool`, `togglePlayback` and friends.
	 * @default true
	 */
	enableToolbarShortcuts?: boolean;
	/**
	 * Whether the common toolbar's Save button and Cmd/Ctrl+S can save. Each save fires
	 * `zylem-editor-save` (`EDITOR_SAVE_EVENT`) on this element with the stage
	 * and level document; the host stores them. Also set by the `enable-save`
	 * attribute. Off by default. The button stays visible while disabled.
	 * @default false
	 */
	enableSave?: boolean;
}

const normalizeLauncherMode = (value: unknown): EditorLauncherMode =>
	value === 'hidden' ? 'hidden' : 'floating';

/**
 * Tolerant parse so a malformed attribute degrades to "no defaults".
 * `single` is the section band; a section listed on `bottom` is repaired later.
 */
const normalizeDockDefaults = (value: unknown): EditorDockDefaults | undefined => {
	let source = value;
	if (typeof source === 'string') {
		try {
			source = JSON.parse(source);
		} catch {
			return undefined;
		}
	}
	if (!source || typeof source !== 'object') return undefined;

	const defaults: EditorDockDefaults = {};
	for (const side of DOCK_SIDES) {
		const panels = (source as Record<string, unknown>)[side];
		if (!Array.isArray(panels)) continue;
		const ids = panels.filter((id): id is DockPanelId => typeof id === 'string' && id.length > 0);
		if (ids.length > 0) defaults[side] = ids;
	}

	return Object.keys(defaults).length > 0 ? defaults : undefined;
};

/**
 * ZylemEditorElement - A web component that wraps the Zylem Editor.
 *
 * This component is fully self-contained with bundled styles.
 * It can be imported and used in any project without additional CSS configuration.
 *
 * @example
 * ```html
 * <!-- Standalone usage -->
 * <zylem-editor></zylem-editor>
 * ```
 *
 * @example
 * ```js
 * // Configured usage
 * const editor = document.querySelector('zylem-editor');
 * editor.config = {
 *   debugState: myGame.debugState,
 *   gameState: myGame.gameState,
 *   stageState: myGame.stageState,
 * };
 * ```
 *
 * @example
 * ```js
 * // Manual registration in another project
 * import { ZylemEditorElement } from '@zylem/editor';
 *
 * // Optionally customize before registering
 * customElements.define('my-editor', ZylemEditorElement);
 * ```
 */
export class ZylemEditorElement extends HTMLElement {
	private dispose: (() => void) | null = null;
	private _config: ZylemEditorConfig = {};
	private _initialized = false;
	private controller: EditorController | null = null;
	/** Releases this element's bridge subscription (reference-counted). */
	private releaseBridge: (() => void) | null = null;
	/** Keyboard shortcuts and the snap/grid mirror, torn down with the element. */
	private teardownHooks: (() => void)[] = [];

	constructor() {
		super();
		this.attachShadow({ mode: 'open' });
	}

	/**
	 * Set configuration for the editor.
	 * Must be set before the element is connected to the DOM, or call `reinitialize()` after.
	 */
	set config(value: ZylemEditorConfig) {
		this._config = value;
		if (this._initialized) {
			this.reinitialize();
		}
	}

	get config(): ZylemEditorConfig {
		return this._config;
	}

	set launcherMode(value: EditorLauncherMode) {
		const normalized = normalizeLauncherMode(value);
		if (this._config.launcherMode === normalized) {
			return;
		}

		this._config.launcherMode = normalized;
		if (this._initialized) {
			this.reinitialize();
		}
	}

	get launcherMode(): EditorLauncherMode {
		return normalizeLauncherMode(this._config.launcherMode);
	}

	/**
	 * Observed attributes for the web component
	 */
	static get observedAttributes() {
		return ['include-styles', 'launcher-mode', 'default-docks', 'enable-save'];
	}

	attributeChangedCallback(name: string, _oldValue: string | null, newValue: string | null) {
		if (name === 'include-styles') {
			this._config.includeStyles = newValue !== 'false';
			return;
		}

		if (name === 'enable-save') {
			// Removing the attribute turns saving off; `enable-save="false"` does too.
			this._config.enableSave = newValue !== null && newValue !== 'false';
			if (this._initialized) setSaveEnabled(this._config.enableSave);
			return;
		}

		if (name === 'launcher-mode') {
			this.launcherMode = normalizeLauncherMode(newValue);
			return;
		}

		if (name === 'default-docks') {
			// Only consulted on first run, so a late change needs no reinitialize.
			const defaults = normalizeDockDefaults(newValue);
			if (defaults) {
				this._config.defaultDocks = defaults;
			} else {
				delete this._config.defaultDocks;
			}
		}
	}

	connectedCallback() {
		this.initialize();
	}

	private initialize() {
		if (this._initialized) return;
		this._initialized = true;

		// Subscribing here rather than at module load means a game with no editor
		// mounted publishes nothing, and the game can skip editor-only work.
		this.releaseBridge = connectEditorBridge();

		this.teardownHooks = [
			// Pushes the editor's snap increments and grid visibility to the game, so
			// the gizmo snaps to whatever the toolbar shows.
			connectTransformState(),
			connectViewState(),
			installModeGuard(),
			installHistoryShortcuts({ enabled: this._config.enableUndoShortcut !== false }),
			installToolShortcuts({ enabled: this._config.enableEscapeShortcut !== false }),
			// Read per keystroke: the controller arrives after the first render, and
			// the panel opens and closes underneath the listener.
			installToolbarShortcuts({
				enabled: this._config.enableToolbarShortcuts !== false,
				isActive: () => this.isPanelOpen() && harnessCapturesKeys(),
			}),
			// The gizmo mode buttons hide with the selection, so an active tool has to
			// be released with it or it becomes unreachable.
			installTransformToolGuard(),
			this.connectSaving(),
			onHarnessModeChange((mode) => {
				this.dispatchEvent(
					new CustomEvent<EditorModeEventDetail>(EDITOR_MODE_EVENT, {
						bubbles: true,
						composed: true,
						detail: { mode },
					})
				);
			}),
		];

		// Add bundled styles unless explicitly disabled
		if (this._config.includeStyles !== false) {
			const styleElement = document.createElement('style');

			styleElement.textContent = `${zylemCSS}\n${entityPreviewCSS}\n${bridgePanelCSS}\n${addPaletteCSS}\n${sidePanelCSS}\n${bottomDockCSS}`;
			this.shadowRoot!.appendChild(styleElement);
		}

		const div = document.createElement('div');
		div.style.width = '100%';
		div.style.height = '100%';
		this.shadowRoot!.appendChild(div);

		this.dispose = render(
			() => (
				<EditorProvider>
					<App
						launcherMode={this.launcherMode}
						defaultDocks={normalizeDockDefaults(this._config.defaultDocks)}
						onControllerReady={(controller) => {
							this.controller = controller;
						}}
						onDismiss={() => {
							this.dispatchEvent(
								new CustomEvent(EDITOR_DISMISS_EVENT, { bubbles: true, composed: true })
							);
						}}
					/>
				</EditorProvider>
			),
			div
		);
	}

	private connectSaving(): () => void {
		setSaveEnabled(this._config.enableSave === true);
		const disconnect = connectSaveTracking((save) => this.dispatchSave(save));
		return () => {
			disconnect();
			setSaveEnabled(false);
		};
	}

	/** Fire the save event and wait for whatever the listeners handed to `waitUntil`. */
	private async dispatchSave(save: EditorSave): Promise<void> {
		const pending: PromiseLike<unknown>[] = [];
		let dispatching = true;
		this.dispatchEvent(
			new CustomEvent<EditorSaveEventDetail>(EDITOR_SAVE_EVENT, {
				bubbles: true,
				composed: true,
				detail: {
					save,
					waitUntil: (promise) => {
						if (!dispatching) {
							throw new Error('waitUntil() must be called while the save event is dispatched.');
						}
						pending.push(promise);
					},
				},
			})
		);
		dispatching = false;
		await Promise.all(pending);
	}

	openPanel() {
		this.controller?.openPanel();
	}

	closePanel() {
		this.controller?.closePanel();
	}

	togglePanel() {
		this.controller?.togglePanel();
	}

	/** Whether the editor toolbars are open, independently of the side panel. */
	isPanelOpen(): boolean {
		return this.controller?.isPanelOpen() ?? false;
	}

	/**
	 * Dock a panel to a viewport edge, or pass `null` to float it again.
	 * Defaults to the main editor panel.
	 */
	dockPanel(side: DockSide | null, panelId?: DockPanelId) {
		this.controller?.dockPanel(side, panelId);
	}

	/**
	 * Apply a harness mode: level editing and the toolbar profile. The camera
	 * and the debug flag stay as they are after the first mode, unless
	 * `resetView` is set. The common toolbar and scene picks use the same modes.
	 * `zylem-editor-mode` (`EDITOR_MODE_EVENT`) keeps host controls in sync.
	 */
	setMode(mode: HarnessModeId | LegacyModeId, options?: HarnessModeApplyOptions) {
		applyHarnessMode(mode, options);
	}

	/**
	 * Reinitialize the editor with new configuration.
	 * Call this after changing the `config` property if the element is already connected.
	 */
	reinitialize() {
		this.teardown();
		// Clear shadow root
		while (this.shadowRoot!.firstChild) {
			this.shadowRoot!.removeChild(this.shadowRoot!.firstChild);
		}
		this.initialize();
	}

	disconnectedCallback() {
		this.teardown();
	}

	private teardown() {
		if (this.dispose) {
			this.dispose();
			this.dispose = null;
		}
		for (const teardown of this.teardownHooks) teardown();
		this.teardownHooks = [];
		this.releaseBridge?.();
		this.releaseBridge = null;
		this.controller = null;
		this._initialized = false;
	}
}

/**
 * Register the ZylemEditorElement as a custom element.
 * Call this function to use the default 'zylem-editor' tag name.
 *
 * @example
 * ```js
 * import { registerZylemEditor } from '@zylem/editor';
 * registerZylemEditor();
 * // Now you can use <zylem-editor> in your HTML
 * ```
 */
export function registerZylemEditor(tagName = 'zylem-editor') {
	if (!customElements.get(tagName)) {
		customElements.define(tagName, ZylemEditorElement);
	}
}

// Auto-register with default tag name for convenience
if (typeof window !== 'undefined' && !customElements.get('zylem-editor')) {
	customElements.define('zylem-editor', ZylemEditorElement);
}
