import { WindowControls } from '@zylem/ui/components';
import GripHorizontal from 'lucide-solid/icons/grip-horizontal';
import { type Accessor, type Component, type JSX, Show } from 'solid-js';
import { COMMON_TOOLBAR_ID, type DockPanelId, type DockSide } from './dock-layout';
import { dockSideFromWindow, toWindowDock, windowDockOptions } from './window-dock';

export interface PanelChromeProps {
	chrome: 'bar' | 'inline';
	title?: string | undefined;
	hideTitle?: boolean | undefined;
	dockedSide: Accessor<DockSide | null>;
	isCollapsed: Accessor<boolean>;
	onCollapse?: (() => void) | undefined;
	onClose?: (() => void) | undefined;
	onSettings?: (() => void) | undefined;
	onDock: (side: DockSide | null) => void;
	/** Registry id, so the dock switch only offers zones this window can use. */
	panelId: DockPanelId;
	onTitlePointerDown?: (event: PointerEvent) => void;
	onChromeRef?: ((element: HTMLDivElement) => void) | undefined;
	body: () => JSX.Element;
}

/** Title bar or inline strip, including the window controls. */
export const PanelChrome: Component<PanelChromeProps> = (props) => {
	// The common toolbar has a grab handle above its two columns.
	const stacked = () => props.chrome === 'inline' && props.dockedSide() === null;
	const dockOptions = windowDockOptions(props.panelId);

	const headerControls = () => (
		<div
			class="floating-panel-controls"
			// Free mode uses this block as the grab header. Buttons still
			// decline the drag. A docked strip keeps the whole cluster still.
			data-no-drag={stacked() ? undefined : ''}
			onPointerDown={stacked() ? props.onTitlePointerDown : undefined}
		>
			<Show when={props.panelId === COMMON_TOOLBAR_ID}>
				<GripHorizontal class="zylem-toolbar-grip" aria-hidden="true" />
			</Show>
			<WindowControls
				dock={toWindowDock(props.dockedSide())}
				dockOptions={dockOptions}
				onDock={
					dockOptions.length
						? (position) => {
								const side = dockSideFromWindow(props.panelId, position);
								if (position !== 'float' && side === null) return;
								props.onDock(side);
							}
						: undefined
				}
				collapsed={props.isCollapsed()}
				onCollapse={props.onCollapse}
				onSettings={props.onSettings}
				onClose={props.onClose}
				closeTestId="floating-panel-close"
			/>
		</div>
	);

	return (
		<Show
			when={props.chrome === 'inline'}
			fallback={
				<>
					<div
						class="floating-panel-titlebar"
						style={{
							cursor: 'grab',
							display: 'flex',
							'align-items': 'center',
							'justify-content': props.hideTitle ? 'flex-start' : 'space-between',
							'user-select': 'none',
							'touch-action': 'none',
							'border-radius': props.dockedSide() ? '0' : undefined,
						}}
						onPointerDown={props.onTitlePointerDown}
					>
						<Show when={!props.hideTitle}>
							<span class="floating-panel-title">{props.title ?? 'Panel'}</span>
						</Show>
						{headerControls()}
					</div>
					<div
						class="floating-panel-content"
						style={{
							flex: 1,
							overflow: 'hidden',
							display: 'flex',
							'flex-direction': 'column',
						}}
					>
						{props.body()}
					</div>
				</>
			}
		>
			<div
				ref={(element) => props.onChromeRef?.(element)}
				class="zylem-chrome-inline"
				classList={{ 'zylem-chrome-inline--column': stacked() }}
				style={{
					// A docked top or bottom strip stretches so the controls sit
					// on the far end. Free, the grid hugs the buttons.
					width: !stacked() && props.dockedSide() ? '100%' : 'max-content',
				}}
				onPointerDown={stacked() ? undefined : props.onTitlePointerDown}
			>
				<Show when={stacked()}>{headerControls()}</Show>
				<Show when={!props.isCollapsed()}>{props.body()}</Show>
				<Show when={!stacked()}>{headerControls()}</Show>
			</div>
		</Show>
	);
};
