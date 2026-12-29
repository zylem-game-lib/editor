import { LayerProvider } from '@zylem/ui/components';
import {
	type Component,
	createEffect,
	createMemo,
	createSignal,
	onCleanup,
	onMount,
	Show,
} from 'solid-js';
import { render } from 'solid-js/web';
import { applyHarnessMode, harnessModeState, harnessModeStore } from '../dev/harness-modes';
import {
	applyDefaultDocks,
	COMMON_TOOLBAR_ID,
	type DockPanelId,
	type DockSide,
	debugStore,
	type EditorDockDefaults,
	EditorProvider,
	MAIN_PANEL_ID,
	setBottomDockCollapsed,
	setBottomDockTab,
	setCommonToolbarPosition,
	setSidePanelCollapsed,
	TOOLBAR_PANEL_ID,
	TOOLBAR_STRIP_THICKNESS,
} from '.';
import { FloatingPanel } from './common/FloatingPanel';
import { viewportSize } from './common/viewport';
import { EditorToggleButton } from './EditorToggleButton';
import { BottomDock, bottomDockOccupiedHeight } from './editor-panel/BottomDock';
import { SidePanel } from './editor-panel/SidePanel';
import { levelStore } from './level/level-state';
import { CommonToolbar } from './toolbar/CommonToolbar';
import { OptionsToolbar } from './toolbar/OptionsToolbar';

const PANEL_MARGIN = 20;

export type EditorLauncherMode = 'floating' | 'hidden';

export interface EditorController {
	openPanel: () => void;
	closePanel: () => void;
	togglePanel: () => void;
	/** Whether the editor overlay (toolbars, sidepanel, and bottom dock) is open. */
	isPanelOpen: () => boolean;
	/**
	 * Focus or reveal a docked editor surface.
	 * The options toolbar stays on `top`, the contextual sidepanel slides on the
	 * right, and `console` / `bridge` live as tabs in the bottom dock.
	 */
	dockPanel: (side: DockSide | null, panelId?: DockPanelId) => void;
}

interface EditorProps {
	launcherMode?: EditorLauncherMode | undefined;
	/** First-run dock layout; ignored once the user has their own. */
	defaultDocks?: EditorDockDefaults | undefined;
	onControllerReady?: ((controller: EditorController | null) => void) | undefined;
	/** Game Preview's toolbar close. Other modes have no toolbar close button. */
	onDismiss?: (() => void) | undefined;
}

/**
 * Editor root component. Handles open/close state and layout.
 * Renders the top OptionsToolbar, floating CommonToolbar, fixed right
 * contextual SidePanel, and tabbed Console/Bridge BottomDock.
 */
export const Editor: Component<EditorProps> = (props) => {
	const launcherMode = () => props.launcherMode ?? 'floating';
	// Hosts with a hidden launcher open the editor explicitly.
	const [editorOpen, setEditorOpen] = createSignal(launcherMode() !== 'hidden');

	// A standalone editor has no host to choose the opening mode.
	createEffect(() => {
		if (editorOpen() && harnessModeState.id === null && !levelStore.active) {
			applyHarnessMode('entity-editor');
		}
	});

	// Reserve the top dock for the options toolbar.
	applyDefaultDocks(props.defaultDocks);

	const openEditor = () => {
		setEditorOpen(true);
	};

	// Entering build mode expands the contextual sidepanel.
	createEffect(() => {
		if (editorOpen() && levelStore.active) {
			setSidePanelCollapsed(false);
		}
	});

	const closeEditor = () => {
		setEditorOpen(false);
	};
	const toggleEditor = () => {
		if (editorOpen()) closeEditor();
		else openEditor();
	};

	const topInset = createMemo(() => debugStore.docks.top.thickness || TOOLBAR_STRIP_THICKNESS);
	// The Console and Bridge dock is only shown while the game is in debug mode.
	const bottomInset = createMemo(() =>
		debugStore.debug ? bottomDockOccupiedHeight(topInset()) : 0
	);

	const controller: EditorController = {
		openPanel: openEditor,
		closePanel: closeEditor,
		togglePanel: toggleEditor,
		isPanelOpen: editorOpen,
		dockPanel: (side, panelId = MAIN_PANEL_ID) => {
			if (panelId === COMMON_TOOLBAR_ID || panelId === TOOLBAR_PANEL_ID) {
				if (panelId === COMMON_TOOLBAR_ID || side === 'top') setEditorOpen(true);
				return;
			}

			if (panelId === MAIN_PANEL_ID) {
				setEditorOpen(true);
				setSidePanelCollapsed(false);
				return;
			}

			if (panelId === 'console' || panelId === 'bridge') {
				setEditorOpen(true);
				setBottomDockTab(panelId);
				setBottomDockCollapsed(false);
			}
		},
	};

	onMount(() => {
		props.onControllerReady?.(controller);
	});

	onCleanup(() => {
		props.onControllerReady?.(null);
	});

	return (
		// The provider resolves the editor's shadow root once and owns the container
		// every overlay portals into. Without it each overlay resolves its own, and
		// more importantly they would land in `document.body`, outside the tree the
		// editor's styles are injected into.
		<LayerProvider>
			<div
				data-zylem-editor-open={editorOpen() ? 'true' : undefined}
				style={{
					display: 'flex',
					height: '100vh',
					width: '100vw',
					position: 'absolute',
					'--zylem-options-height': `${topInset()}px`,
					// The overlay must never swallow input meant for the game underneath;
					// interactive children opt back in with pointer-events: auto.
					'pointer-events': 'none',
				}}
			>
				<Show when={launcherMode() !== 'hidden'}>
					<EditorToggleButton onToggle={toggleEditor} />
				</Show>
				<Show when={editorOpen()}>
					<FloatingPanel
						panelId={TOOLBAR_PANEL_ID}
						label="Options"
						hideTitle
						chrome="inline"
						resizable={false}
						fitDockThickness
						initialPosition={{ x: 0, y: 0 }}
						initialSize={{ width: viewportSize().width, height: TOOLBAR_STRIP_THICKNESS }}
						minSize={{ width: 36, height: 36 }}
						onClose={
							harnessModeStore.id === 'game-preview'
								? () => {
										closeEditor();
										props.onDismiss?.();
									}
								: undefined
						}
					>
						<OptionsToolbar />
					</FloatingPanel>
					<FloatingPanel
						panelId={COMMON_TOOLBAR_ID}
						label="Common tools"
						hideTitle
						chrome="inline"
						resizable={false}
						hugContent
						initialPosition={
							debugStore.commonToolbarPosition ?? {
								x: PANEL_MARGIN,
								y: topInset() + PANEL_MARGIN,
							}
						}
						minSize={{ width: 36, height: 36 }}
						onMove={setCommonToolbarPosition}
					>
						<CommonToolbar
							panelsOpen={!debugStore.sidePanelCollapsed}
							onTogglePanels={() => setSidePanelCollapsed(!debugStore.sidePanelCollapsed)}
						/>
					</FloatingPanel>
					<SidePanel topInset={topInset} bottomInset={bottomInset} />
					<Show when={debugStore.debug}>
						<BottomDock topInset={topInset} />
					</Show>
				</Show>

				{/* Center area reserved for the game viewport */}
				<div style={{ flex: 1 }} />
			</div>
		</LayerProvider>
	);
};

// Only render if we're not in a test environment and the container exists
if (typeof window !== 'undefined' && !import.meta.env.VITEST) {
	const container = document.getElementById('zylem-editor-container');
	if (container) {
		render(
			() => (
				<EditorProvider>
					<Editor />
				</EditorProvider>
			),
			container
		);
	}
}
