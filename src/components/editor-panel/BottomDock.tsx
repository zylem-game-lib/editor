import {
	Panel,
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
	useLayer,
	WindowControls,
} from '@zylem/ui/components';
import { type Accessor, type Component, createMemo, Show } from 'solid-js';
import { BridgePanel } from '../bridge/BridgePanel';
import { PANEL_RANK } from '../common/layer-ranks';
import { viewportSize } from '../common/viewport';
import { Console } from '../console/Console';
import {
	BOTTOM_DOCK_COLLAPSED_HEIGHT,
	BOTTOM_DOCK_MAX_HEIGHT,
	BOTTOM_DOCK_MIN_HEIGHT,
	type BottomDockTab,
	debugStore,
	setBottomDockCollapsed,
	setBottomDockHeight,
	setBottomDockTab,
} from '../editor-store';

export interface BottomDockProps {
	/** Top inset claimed by the OptionsToolbar strip so the dock leaves room. */
	topInset: Accessor<number>;
}

/**
 * Compute the height currently occupied by the bottom dock so the right
 * sidepanel stays flush above it without overlapping.
 */
export function bottomDockOccupiedHeight(topInset: number): number {
	if (debugStore.bottomDockCollapsed) return BOTTOM_DOCK_COLLAPSED_HEIGHT;
	const maxAllowed = Math.max(
		BOTTOM_DOCK_MIN_HEIGHT,
		Math.min(BOTTOM_DOCK_MAX_HEIGHT, viewportSize().height - topInset - 80)
	);
	return Math.min(debugStore.bottomDockHeight, maxAllowed);
}

/**
 * Tabbed bottom dock housing the Console and Bridge inspection views.
 * Collapses to its slim tab strip at the bottom edge of the viewport.
 */
export const BottomDock: Component<BottomDockProps> = (props) => {
	const layer = useLayer('panel', PANEL_RANK.mainPanel);
	const collapsed = () => debugStore.bottomDockCollapsed;
	const height = createMemo(() => bottomDockOccupiedHeight(props.topInset()));

	const selectTab = (value: string) => {
		const tab: BottomDockTab = value === 'bridge' ? 'bridge' : 'console';
		setBottomDockTab(tab);
		if (collapsed()) setBottomDockCollapsed(false);
	};

	const startResize = (event: PointerEvent) => {
		event.preventDefault();
		const startY = event.clientY;
		const startHeight = height();

		const onMove = (moveEvent: PointerEvent) => {
			const maxAllowed = Math.max(
				BOTTOM_DOCK_MIN_HEIGHT,
				Math.min(BOTTOM_DOCK_MAX_HEIGHT, viewportSize().height - props.topInset() - 80)
			);
			const next = Math.min(
				maxAllowed,
				Math.max(BOTTOM_DOCK_MIN_HEIGHT, startHeight - (moveEvent.clientY - startY))
			);
			setBottomDockHeight(next);
		};

		const onUp = () => {
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointerup', onUp);
		};

		window.addEventListener('pointermove', onMove);
		window.addEventListener('pointerup', onUp);
	};

	return (
		<section
			class="zylem-bottom-dock"
			data-zylem-bottom-dock
			aria-label="Console and Bridge dock"
			style={{
				height: `${height()}px`,
				'z-index': layer.zIndex(),
			}}
		>
			<Panel flush class="zylem-bottom-dock__panel" bodyClass="zylem-bottom-dock__shell">
				<Show when={!collapsed()}>
					<div class="zylem-bottom-dock__resize" onPointerDown={startResize} />
				</Show>
				<Tabs
					aria-label="Bottom dock views"
					class="zylem-bottom-dock__tabs"
					value={debugStore.bottomDockTab}
					onChange={selectTab}
				>
					<div
						class="zylem-bottom-dock__bar"
						onPointerDown={(event) => {
							// Clicking the already-active tab while collapsed expands the dock.
							if (collapsed() && (event.target as HTMLElement).closest('[role="tab"]')) {
								setBottomDockCollapsed(false);
							}
						}}
					>
						<TabsList class="zylem-bottom-dock__tablist">
							<TabsTrigger value="console">Console</TabsTrigger>
							<TabsTrigger value="bridge">Bridge</TabsTrigger>
						</TabsList>
						<WindowControls
							collapsed={collapsed()}
							collapseDirection="vertical"
							onCollapse={() => setBottomDockCollapsed(!collapsed())}
						/>
					</div>
					<Show when={!collapsed()}>
						<TabsContent value="console" class="zylem-bottom-dock__content">
							<Console />
						</TabsContent>
						<TabsContent value="bridge" class="zylem-bottom-dock__content">
							<Show when={debugStore.bottomDockTab === 'bridge'}>
								<BridgePanel />
							</Show>
						</TabsContent>
					</Show>
				</Tabs>
			</Panel>
		</section>
	);
};
