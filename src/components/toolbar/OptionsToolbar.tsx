import { Toolbar as CommandStrip, Separator, ToolbarButton } from '@zylem/ui/components';
import Box from 'lucide-solid/icons/box';
import BrickWall from 'lucide-solid/icons/brick-wall';
import Image from 'lucide-solid/icons/image';
import Link from 'lucide-solid/icons/link';
import MapIcon from 'lucide-solid/icons/map';
import MoveRight from 'lucide-solid/icons/move-right';
import Paintbrush from 'lucide-solid/icons/paintbrush';
import RectangleHorizontal from 'lucide-solid/icons/rectangle-horizontal';
import Shield from 'lucide-solid/icons/shield';
import SprayCan from 'lucide-solid/icons/spray-can';
import Tags from 'lucide-solid/icons/tags';
import { type Component, For, Show } from 'solid-js';
import {
	currentToolbarMode,
	HARNESS_SLOT_LABELS,
	type HarnessContextAction,
	harnessModeProfile,
} from '../../dev/harness-modes';
import { debugStore } from '../editor-store';
import { armNavigationTool, bakeNavigation, navigationStore } from '../navigation/navigation-state';
import { AddButton } from './AddButton';
import { startsOptionsGroup } from './context-actions';
import { DeleteButton } from './DeleteButton';
import { GridButton, SnapButton } from './GridButton';
import { RedoButton, UndoButton } from './HistoryButtons';
import {
	AddSpawnButton,
	ClipBrushButton,
	DuplicateSelectionButton,
	EdgeModeButton,
	FaceModeButton,
	MeshBrushMenu,
	ShearBrushButton,
	SubdivideBrushButton,
	TerrainPlaneMenu,
	TriggerMenu,
	VertexModeButton,
} from './LevelToolButtons';
import { PlayPauseButton } from './PlayPauseButton';
import { RotateButton, ScaleButton, TranslateButton } from './TransformButtons';
import { togglePaintTool, toggleTerrainTool } from './toolbar-actions';
import { toolbarModeFor } from './toolbar-mode';

const OptionButton: Component<{ action: HarnessContextAction }> = (props) => {
	switch (props.action) {
		case 'navmesh':
			return (
				<ToolbarButton
					label="Bake navmesh"
					disabled={navigationStore.state === 'building'}
					onClick={bakeNavigation}
				>
					<MapIcon class="zylem-icon" />
				</ToolbarButton>
			);
		case 'directional-vector':
			return (
				<ToolbarButton
					label="Traversal link"
					selected={navigationStore.tool === 'link'}
					onClick={() => armNavigationTool('link')}
				>
					<MoveRight class="zylem-icon" />
				</ToolbarButton>
			);
		case 'obstacle-brush':
			return (
				<ToolbarButton
					label="Obstacle volume"
					selected={navigationStore.tool === 'obstacle'}
					onClick={() => armNavigationTool('obstacle')}
				>
					<BrickWall class="zylem-icon" />
				</ToolbarButton>
			);
		case 'uv-brush':
			return (
				<ToolbarButton
					label="UV brush"
					selected={debugStore.tool === 'paint'}
					onClick={() => togglePaintTool()}
				>
					<Paintbrush class="zylem-icon" />
				</ToolbarButton>
			);
		case 'translate':
			return <TranslateButton />;
		case 'rotate':
			return <RotateButton />;
		case 'scale':
			return <ScaleButton />;
		case 'grid':
			return <GridButton />;
		case 'draw-brush':
			return <MeshBrushMenu />;
		case 'terrain-plane':
			return <TerrainPlaneMenu />;
		case 'terrain-tag':
			return (
				<ToolbarButton
					label="Paint terrain tags"
					selected={debugStore.tool === 'terrain-tag'}
					onClick={() => toggleTerrainTool('terrain-tag')}
				>
					<Tags class="zylem-icon" />
				</ToolbarButton>
			);
		case 'clip-brush':
			return <ClipBrushButton />;
		case 'vertex-brush':
			return <VertexModeButton />;
		case 'edge-brush':
			return <EdgeModeButton />;
		case 'face-brush':
			return <FaceModeButton />;
		case 'shear-brush':
			return <ShearBrushButton />;
		case 'subdivide-brush':
			return <SubdivideBrushButton />;
		case 'duplicate-selection':
			return <DuplicateSelectionButton />;
		case 'play':
			return <PlayPauseButton />;
		case 'add-doodad':
			return <AddButton label="Add doodad" />;
		case 'add-object':
			return <AddButton label="Add object" />;
		case 'add-spawn':
			return <AddSpawnButton />;
		case 'add-trigger':
			return <TriggerMenu />;
		case 'delete':
			return <DeleteButton />;
		case 'snap':
			return <SnapButton />;
		case 'undo':
			return <UndoButton />;
		case 'redo':
			return <RedoButton />;
		default: {
			const Icon = PLANNED_TOOL_ICONS[props.action];
			return (
				<ToolbarButton label={HARNESS_SLOT_LABELS[props.action]} disabled>
					<Icon class="zylem-icon" />
				</ToolbarButton>
			);
		}
	}
};

const PLANNED_TOOL_ICONS = {
	decal: Image,
	splat: SprayCan,
	'place-hud': RectangleHorizontal,
	'bind-variable': Link,
	geometry: Box,
	collision: Shield,
};

/** Grid, transforms, the current mode's tools, then history. */
export const OptionsToolbar: Component = () => {
	const actions = () => harnessModeProfile(currentToolbarMode()).context;
	const color = () => toolbarModeFor(currentToolbarMode());
	return (
		<CommandStrip
			aria-label="Options toolbar"
			class={`zylem-options-toolbar zylem-mode-${color()}`}
			mode={color() === 'black' ? 'black' : undefined}
		>
			<For each={actions()}>
				{(action, index) => (
					<>
						<Show when={startsOptionsGroup(action, actions()[index() - 1])}>
							<Separator orientation="vertical" />
						</Show>
						<OptionButton action={action} />
					</>
				)}
			</For>
		</CommandStrip>
	);
};
