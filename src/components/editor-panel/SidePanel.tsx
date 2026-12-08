import { Badge, Panel, TitleBar, useLayer } from '@zylem/ui/components';
import ChevronLeft from 'lucide-solid/icons/chevron-left';
import { type Accessor, type Component, createMemo, createSignal, Show } from 'solid-js';
import { currentToolbarMode } from '../../dev/harness-modes';
import { PANEL_RANK } from '../common/layer-ranks';
import { viewportSize } from '../common/viewport';
import {
	debugStore,
	SIDE_PANEL_MAX_WIDTH,
	SIDE_PANEL_MIN_WIDTH,
	setSidePanelCollapsed,
	setSidePanelWidth,
} from '../editor-store';
import { levelStore } from '../level/level-state';
import { navigationStore } from '../navigation/navigation-state';
import { resolveSidePanelView } from './context-view';
import { SidePanelViewContent } from './context-views';
import { FpsHost } from './FpsHost';

export interface SidePanelProps {
	/** Top inset below the OptionsToolbar strip. */
	topInset: Accessor<number>;
	/** Bottom inset above the BottomDock window. */
	bottomInset: Accessor<number>;
}

/**
 * Fixed right-edge contextual sidepanel.
 *
 * Content is resolved purely from the active mode and armed tool.
 * Slides off the right viewport edge when collapsed, leaving a protruding
 * pull-tab on the edge to slide it back in.
 */
export const SidePanel: Component<SidePanelProps> = (props) => {
	const layer = useLayer('panel', PANEL_RANK.mainPanel);
	const [resizing, setResizing] = createSignal(false);

	const collapsed = () => debugStore.sidePanelCollapsed;

	const effectiveWidth = createMemo(() => {
		const maxAllowed = Math.max(SIDE_PANEL_MIN_WIDTH, viewportSize().width - 80);
		return Math.min(debugStore.sidePanelWidth, maxAllowed);
	});

	const view = createMemo(() =>
		resolveSidePanelView({
			mode: currentToolbarMode(),
			tool: debugStore.tool,
			navigationTool: navigationStore.tool,
			placement: levelStore.placement,
			elementMode: levelStore.elementMode,
		})
	);

	const toggleCollapsed = () => setSidePanelCollapsed(!collapsed());

	const startResize = (event: PointerEvent) => {
		event.preventDefault();
		const startX = event.clientX;
		const startWidth = effectiveWidth();
		setResizing(true);

		const onMove = (moveEvent: PointerEvent) => {
			const maxAllowed = Math.min(
				SIDE_PANEL_MAX_WIDTH,
				Math.max(SIDE_PANEL_MIN_WIDTH, viewportSize().width - 80)
			);
			const next = Math.min(
				maxAllowed,
				Math.max(SIDE_PANEL_MIN_WIDTH, startWidth - (moveEvent.clientX - startX))
			);
			setSidePanelWidth(next);
		};

		const onUp = () => {
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointerup', onUp);
			setResizing(false);
		};

		window.addEventListener('pointermove', onMove);
		window.addEventListener('pointerup', onUp);
	};

	return (
		<aside
			class="zylem-editor-sidepanel"
			classList={{
				'zylem-editor-sidepanel--collapsed': collapsed(),
				'zylem-editor-sidepanel--resizing': resizing(),
			}}
			data-zylem-sidepanel
			aria-label={view().title}
			style={{
				top: `${props.topInset()}px`,
				bottom: `${props.bottomInset()}px`,
				width: `${effectiveWidth()}px`,
				'z-index': layer.zIndex(),
			}}
		>
			<Panel
				flush
				class="zylem-editor-sidepanel__panel"
				bodyClass="zylem-editor-sidepanel__shell"
				aria-hidden={collapsed() || undefined}
				inert={collapsed() || undefined}
			>
				<TitleBar
					compact
					controlsPosition="start"
					collapseDirection="right"
					collapsed={collapsed()}
					onCollapse={toggleCollapsed}
					title={view().title}
				>
					<Show when={view().isToolOverride}>
						<Badge tone="info">{view().modeLabel}</Badge>
					</Show>
				</TitleBar>
				<div class="zylem-editor-sidepanel__body">
					<FpsHost />
					<SidePanelViewContent viewId={view().id} />
				</div>
				<div class="zylem-editor-sidepanel__resize" onPointerDown={startResize} />
			</Panel>

			<Show when={collapsed()}>
				<button
					type="button"
					class="zylem-editor-sidepanel__edge-tab"
					onClick={() => setSidePanelCollapsed(false)}
					aria-label={`Expand ${view().title}`}
					title={`Expand ${view().title}`}
				>
					<ChevronLeft size={14} strokeWidth={2.25} aria-hidden="true" />
				</button>
			</Show>
		</aside>
	);
};
