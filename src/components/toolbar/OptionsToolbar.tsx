import { atlasForGid } from '@zylem/bridge';
import { Toolbar as CommandStrip, Separator, ToolbarButton } from '@zylem/ui/components';
import Box from 'lucide-solid/icons/box';
import BrickWall from 'lucide-solid/icons/brick-wall';
import Camera from 'lucide-solid/icons/camera';
import Crosshair from 'lucide-solid/icons/crosshair';
import Eraser from 'lucide-solid/icons/eraser';
import Eye from 'lucide-solid/icons/eye';
import Image from 'lucide-solid/icons/image';
import Link from 'lucide-solid/icons/link';
import MapIcon from 'lucide-solid/icons/map';
import MoveHorizontal from 'lucide-solid/icons/move-horizontal';
import MoveRight from 'lucide-solid/icons/move-right';
import MoveVertical from 'lucide-solid/icons/move-vertical';
import PaintBucket from 'lucide-solid/icons/paint-bucket';
import Paintbrush from 'lucide-solid/icons/paintbrush';
import Palette from 'lucide-solid/icons/palette';
import Pentagon from 'lucide-solid/icons/pentagon';
import Pipette from 'lucide-solid/icons/pipette';
import RectangleHorizontal from 'lucide-solid/icons/rectangle-horizontal';
import RotateCw from 'lucide-solid/icons/rotate-cw';
import Route from 'lucide-solid/icons/route';
import Shield from 'lucide-solid/icons/shield';
import SprayCan from 'lucide-solid/icons/spray-can';
import Square from 'lucide-solid/icons/square';
import Stamp from 'lucide-solid/icons/stamp';
import Tags from 'lucide-solid/icons/tags';
import FlipVertical2 from 'lucide-solid/icons/triangles-centerline-dashed-horizontal';
import FlipHorizontal2 from 'lucide-solid/icons/triangles-centerline-dashed-vertical';
import { type Component, For, Show } from 'solid-js';
import {
	currentToolbarMode,
	HARNESS_SLOT_LABELS,
	type HarnessContextAction,
	harnessModeProfile,
} from '../../dev/harness-modes';
import { debugStore } from '../editor-store';
import {
	levelStore,
	rotateTileBrushCW,
	toggleShowTileCollision,
	toggleTileBrushFlip,
} from '../level/level-state';
import { openParallaxPanel } from '../level/parallax-panel';
import {
	armNavigationTool,
	bakeNavigation,
	navigationDisplayState,
	navigationStore,
} from '../navigation/navigation-state';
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
import { togglePaintTool, toggleTerrainTool, toggleTilemapTool } from './toolbar-actions';
import { toolbarModeFor } from './toolbar-mode';

const OptionButton: Component<{ action: HarnessContextAction }> = (props) => {
	const hasLayer = () => !!levelStore.document.tilemap?.layers[levelStore.tileBrush.layerIndex];
	const hasTile = () => {
		const map = levelStore.document.tilemap;
		return !!map && !!atlasForGid(map.atlases, levelStore.tileBrush.gid);
	};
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
		case 'test-path': {
			const ready = () => navigationDisplayState(navigationStore, levelStore.document) === 'ready';
			return (
				<ToolbarButton
					label={ready() ? 'Test path' : 'Test path (bake a current navmesh first)'}
					disabled={!ready()}
					selected={navigationStore.tool === 'path'}
					onClick={() => armNavigationTool('path')}
				>
					<Route class="zylem-icon" />
				</ToolbarButton>
			);
		}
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
		case 'place-actor':
			return <AddButton label="Place catalog actor or sprite" />;
		case 'parallax-x':
			return (
				<ToolbarButton label="Horizontal parallax" onClick={() => openParallaxPanel('x')}>
					<MoveHorizontal class="zylem-icon" />
				</ToolbarButton>
			);
		case 'parallax-y':
			return (
				<ToolbarButton label="Vertical parallax" onClick={() => openParallaxPanel('y')}>
					<MoveVertical class="zylem-icon" />
				</ToolbarButton>
			);
		case 'delete':
			return <DeleteButton />;
		case 'snap':
			return <SnapButton />;
		case 'undo':
			return <UndoButton />;
		case 'redo':
			return <RedoButton />;
		case 'draw-collision-box':
			return (
				<ToolbarButton
					label="Draw collision box"
					disabled={!levelStore.document.tilemap}
					selected={debugStore.tool === 'collision-box'}
					onClick={() => toggleTilemapTool('collision-box')}
				>
					<Square class="zylem-icon" />
				</ToolbarButton>
			);
		case 'draw-collision-polygon':
			return (
				<ToolbarButton
					label="Draw collision polygon"
					disabled={!levelStore.document.tilemap}
					selected={debugStore.tool === 'collision-polygon'}
					onClick={() => toggleTilemapTool('collision-polygon')}
				>
					<Pentagon class="zylem-icon" />
				</ToolbarButton>
			);
		case 'collision-vertex':
			return (
				<ToolbarButton
					label="Edit collision vertices"
					disabled={!levelStore.document.tilemap}
					selected={debugStore.tool === 'collision-vertex'}
					onClick={() => toggleTilemapTool('collision-vertex')}
				>
					<Crosshair class="zylem-icon" />
				</ToolbarButton>
			);
		case 'toggle-collision-overlay':
			return (
				<ToolbarButton
					label="Toggle collision overlay"
					disabled={!levelStore.document.tilemap}
					selected={!!levelStore.document.tilemap && levelStore.showTileCollision}
					onClick={toggleShowTileCollision}
				>
					<Eye class="zylem-icon" />
				</ToolbarButton>
			);
		case 'tile-paint':
			return (
				<ToolbarButton
					label="Paint tiles"
					disabled={!hasLayer() || !hasTile()}
					selected={debugStore.tool === 'tile-paint'}
					onClick={() => toggleTilemapTool('tile-paint')}
				>
					<Paintbrush class="zylem-icon" />
				</ToolbarButton>
			);
		case 'tile-erase':
			return (
				<ToolbarButton
					label="Erase tiles"
					disabled={!hasLayer()}
					selected={debugStore.tool === 'tile-erase'}
					onClick={() => toggleTilemapTool('tile-erase')}
				>
					<Eraser class="zylem-icon" />
				</ToolbarButton>
			);
		case 'tile-eyedropper':
			return (
				<ToolbarButton
					label="Pick tile (eyedropper)"
					disabled={!hasLayer()}
					selected={debugStore.tool === 'tile-eyedropper'}
					onClick={() => toggleTilemapTool('tile-eyedropper')}
				>
					<Pipette class="zylem-icon" />
				</ToolbarButton>
			);
		case 'tile-fill':
			return (
				<ToolbarButton
					label="Flood fill tiles"
					disabled={!hasLayer() || !hasTile()}
					selected={debugStore.tool === 'tile-fill'}
					onClick={() => toggleTilemapTool('tile-fill')}
				>
					<PaintBucket class="zylem-icon" />
				</ToolbarButton>
			);
		case 'tile-flip-h':
			return (
				<ToolbarButton
					label="Flip tile horizontally"
					disabled={!hasLayer() || !hasTile()}
					selected={levelStore.tileBrush.flipH}
					onClick={() => toggleTileBrushFlip('flipH')}
				>
					<FlipHorizontal2 class="zylem-icon" />
				</ToolbarButton>
			);
		case 'tile-flip-v':
			return (
				<ToolbarButton
					label="Flip tile vertically"
					disabled={!hasLayer() || !hasTile()}
					selected={levelStore.tileBrush.flipV}
					onClick={() => toggleTileBrushFlip('flipV')}
				>
					<FlipVertical2 class="zylem-icon" />
				</ToolbarButton>
			);
		case 'tile-rotate':
			return (
				<ToolbarButton
					label="Rotate tile 90°"
					disabled={!hasLayer() || !hasTile()}
					selected={levelStore.tileBrush.flipD}
					onClick={rotateTileBrushCW}
				>
					<RotateCw class="zylem-icon" />
				</ToolbarButton>
			);
		default: {
			const Icon = PLANNED_TOOL_ICONS[props.action];
			return (
				<ToolbarButton label={`${HARNESS_SLOT_LABELS[props.action]} (not yet available)`} disabled>
					<Icon class="zylem-icon" />
				</ToolbarButton>
			);
		}
	}
};

const PLANNED_TOOL_ICONS = {
	'navigation-2d': Route,
	'place-camera': Camera,
	'stamp-maker': Stamp,
	'material-editor': Palette,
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
