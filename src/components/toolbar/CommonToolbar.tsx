import { Separator, Toolbar, ToolbarButton } from '@zylem/ui/components';
import Box from 'lucide-solid/icons/box';
import FolderOpen from 'lucide-solid/icons/folder-open';
import Layers from 'lucide-solid/icons/layers';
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
	selectAuthoringMode,
} from '../../dev/harness-modes';
import { CameraMenu } from './CameraMenu';
import { DebugButton } from './DebugButton';
import { PanelsButton } from './PanelsButton';
import { SaveButton } from './SaveButton';
import { SelectButton } from './SelectButton';
import { toolbarModeFor } from './toolbar-mode';

const MODE_ICONS = {
	'stage-editor': Layers,
	'level-builder-mesh': Box,
	'level-builder-navigation': MapIcon,
	'level-builder-decoration': Paintbrush,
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
				<ToolbarButton label="Load" disabled>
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
			return (
				<ToolbarButton
					class={`zylem-mode-button zylem-mode-${toolbarModeFor(action)}`}
					label={harnessModeProfile(action).label}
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
					<CommonButton {...props} action={action} />
				</>
			)}
		</For>
	</Toolbar>
);
