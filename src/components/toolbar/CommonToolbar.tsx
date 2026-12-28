import { Separator, Toolbar, ToolbarButton } from '@zylem/ui/components';
import Box from 'lucide-solid/icons/box';
import FolderOpen from 'lucide-solid/icons/folder-open';
import Grid2x2 from 'lucide-solid/icons/grid-2x2';
import MapIcon from 'lucide-solid/icons/map';
import Paintbrush from 'lucide-solid/icons/paintbrush';
import PanelsTopLeft from 'lucide-solid/icons/panels-top-left';
import ScanSearch from 'lucide-solid/icons/scan-search';
import { type Component, For, Show } from 'solid-js';
import {
	AUTHORING_MODES,
	type AuthoringModeId,
	COMMON_ACTIONS,
	currentToolbarMode,
	type HarnessMainAction,
	harnessModeProfile,
	modeDividerBefore,
	modeUnavailableReason,
	selectAuthoringMode,
} from '../../dev/harness-modes';
import { levelStore } from '../level/level-state';
import { CameraMenu } from './CameraMenu';
import { DebugButton } from './DebugButton';
import { PanelsButton } from './PanelsButton';
import { SaveButton } from './SaveButton';
import { SelectButton } from './SelectButton';
import { toolbarModeFor } from './toolbar-mode';

const MODE_ICONS = {
	'level-2d': MapIcon,
	'tile-editor': Grid2x2,
	'world-mesh': Box,
	'material-decorator': Paintbrush,
	'hud-view': PanelsTopLeft,
	'entity-editor': ScanSearch,
} satisfies Record<AuthoringModeId, Component<{ class?: string }>>;

interface CommonToolbarProps {
	panelsOpen: boolean;
	onTogglePanels: () => void;
}

const CommonButton: Component<CommonToolbarProps & { action: HarnessMainAction }> = (props) => {
	const action = props.action;
	switch (action) {
		case 'save':
			return <SaveButton />;
		case 'load':
			return (
				<ToolbarButton label="Load (not yet available)" disabled>
					<FolderOpen class="zylem-icon" />
				</ToolbarButton>
			);
		case 'debug':
			return <DebugButton />;
		case 'select':
			return <SelectButton />;
		case 'camera':
			return <CameraMenu />;
		case 'panel':
			return <PanelsButton open={props.panelsOpen} onToggle={props.onTogglePanels} />;
		default: {
			const Icon = MODE_ICONS[action];
			const name = harnessModeProfile(action).label;
			const reason = () => modeUnavailableReason(action, levelStore.document);
			return (
				<ToolbarButton
					class={`zylem-mode-button zylem-mode-${toolbarModeFor(action)}`}
					label={reason() ? `${name} (${reason()})` : name}
					disabled={!!reason()}
					on={currentToolbarMode() === action}
					onClick={() => selectAuthoringMode(action)}
				>
					<Icon class="zylem-icon" />
				</ToolbarButton>
			);
		}
	}
};

export const CommonToolbar: Component<CommonToolbarProps> = (props) => (
	<Toolbar aria-label="Common toolbar" class="zylem-common-toolbar" orientation="vertical">
		<For each={COMMON_ACTIONS}>
			{(action) => (
				<>
					<Show when={action === 'debug' || action === AUTHORING_MODES[0]}>
						<Separator orientation="horizontal" />
					</Show>
					<Show when={modeDividerBefore(action)}>
						{(label) => (
							<div class="zylem-mode-divider">
								<hr aria-label={label()} />
								<span aria-hidden="true">{label()}</span>
							</div>
						)}
					</Show>
					<CommonButton {...props} action={action} />
				</>
			)}
		</For>
	</Toolbar>
);
