import type { BrushShape } from '@zylem/bridge';
import { MenuButton, ToolbarButton, ToolbarDropdownMenu } from '@zylem/ui/components';
import ArrowDownToLine from 'lucide-solid/icons/arrow-down-to-line';
import ArrowUpFromLine from 'lucide-solid/icons/arrow-up-from-line';
import Box from 'lucide-solid/icons/box';
import Circle from 'lucide-solid/icons/circle';
import Copy from 'lucide-solid/icons/copy';
import Crosshair from 'lucide-solid/icons/crosshair';
import Cylinder from 'lucide-solid/icons/cylinder';
import Grid2x2 from 'lucide-solid/icons/grid-2x2';
import Grid2x2Plus from 'lucide-solid/icons/grid-2x2-plus';
import Pyramid from 'lucide-solid/icons/pyramid';
import Scissors from 'lucide-solid/icons/scissors';
import Spline from 'lucide-solid/icons/spline';
import SplinePointer from 'lucide-solid/icons/spline-pointer';
import Square from 'lucide-solid/icons/square';
import SquareDashed from 'lucide-solid/icons/square-dashed';
import Torus from 'lucide-solid/icons/torus';
import UnfoldHorizontal from 'lucide-solid/icons/unfold-horizontal';
import { type Component, type JSX, Show } from 'solid-js';
import { debugStore } from '..';
import { levelStore, subdivideLevelSelection } from '../level/level-state';
import {
	canClip,
	canShear,
	isBrushArmed,
	isTriggerArmed,
	selectionHasSolid,
} from './level-tool-state';
import {
	armBrushShape,
	armSpawnTool,
	armTerrainTool,
	armTriggerTool,
	duplicateSelection,
	type ElementMode,
	toggleBrushTool,
	toggleClipTool,
	toggleElementMode,
	toggleShearTool,
	toggleTerrainTool,
} from './toolbar-actions';
import { type ToolbarShortcutId, withShortcut } from './toolbar-shortcuts';

const MESH_SHAPES: ReadonlyArray<{
	id: BrushShape;
	label: string;
	icon: Component<{ class?: string }>;
}> = [
	{ id: 'box', label: 'Add box brush', icon: Box },
	{ id: 'wedge', label: withShortcut('Add wedge brush. Turn it', 'turnWedge'), icon: Pyramid },
	{ id: 'cylinder', label: 'Add cylinder brush', icon: Cylinder },
	{ id: 'arch', label: 'Add arch brush', icon: Torus },
];

/**
 * Mesh brush. Picking a shape arms the brush with it; the face arms the
 * current shape or disarms, and is lit only while the brush is armed.
 */
export const MeshBrushMenu: Component = () => (
	<ToolbarDropdownMenu
		items={MESH_SHAPES}
		value={levelStore.drawShape.shape}
		selected={isBrushArmed(debugStore.tool)}
		onAction={toggleBrushTool}
		onChange={(id) => {
			const shape = MESH_SHAPES.find((item) => item.id === id);
			if (shape) armBrushShape(shape.id);
		}}
	/>
);

const PLANE_TOOLS = [
	{ id: 'terrain-plane', label: 'Add terrain plane', icon: Grid2x2Plus },
	{ id: 'terrain-raise', label: 'Raise terrain', icon: ArrowUpFromLine },
	{ id: 'terrain-lower', label: 'Lower terrain', icon: ArrowDownToLine },
] as const;

export const TerrainPlaneMenu: Component = () => {
	const active = () => PLANE_TOOLS.find((item) => item.id === debugStore.tool);
	return (
		<ToolbarDropdownMenu
			items={PLANE_TOOLS}
			value={active()?.id ?? 'terrain-plane'}
			selected={!!active()}
			onAction={() => toggleTerrainTool(active()?.id ?? 'terrain-plane')}
			onChange={(id) => {
				const item = PLANE_TOOLS.find((entry) => entry.id === id);
				if (item) armTerrainTool(item.id);
			}}
		/>
	);
};

/** Split the selected brushes. */
export const ClipBrushButton: Component = () => (
	<ToolbarButton
		label={withShortcut('Clip the selected brushes', 'clip')}
		selected={debugStore.tool === 'clip'}
		disabled={!canClip(debugStore.tool, levelStore.document, levelStore.selectedIds)}
		onClick={() => toggleClipTool()}
	>
		<Scissors class="zylem-icon" />
	</ToolbarButton>
);

interface ElementModeButtonProps {
	mode: ElementMode;
	label: string;
	shortcut: ToolbarShortcutId;
	children: JSX.Element;
}

/** Pick vertices, edges, or faces. Pressed while lit, it goes back to whole objects. */
const ElementModeButton: Component<ElementModeButtonProps> = (props) => {
	const active = () => levelStore.elementMode === props.mode;
	const label = () => {
		const own = withShortcut(props.label, props.shortcut);
		return active() ? `${own}. ${withShortcut('Back to objects', 'objectMode')}` : own;
	};
	return (
		<ToolbarButton
			label={label()}
			selected={active()}
			onClick={() => toggleElementMode(props.mode)}
		>
			{props.children}
		</ToolbarButton>
	);
};

export const VertexModeButton: Component = () => (
	<ElementModeButton mode="vertex" label="Vertex" shortcut="vertexMode">
		<Spline class="zylem-icon" />
	</ElementModeButton>
);

export const EdgeModeButton: Component = () => (
	<ElementModeButton mode="edge" label="Edge" shortcut="edgeMode">
		<SplinePointer class="zylem-icon" />
	</ElementModeButton>
);

export const FaceModeButton: Component = () => (
	<ElementModeButton mode="face" label="Face" shortcut="faceMode">
		<Square class="zylem-icon" />
	</ElementModeButton>
);

/** Slide the selected faces within their own planes. A shear that breaks a solid snaps back. */
export const ShearBrushButton: Component = () => (
	<ToolbarButton
		label="Shear the selected faces"
		selected={debugStore.tool === 'shear'}
		disabled={!canShear(debugStore.tool, levelStore.elementMode, levelStore.selectedElements)}
		onClick={() => toggleShearTool()}
	>
		<UnfoldHorizontal class="zylem-icon" />
	</ToolbarButton>
);

/** Cut the selected brushes on the subdivide grid set in the level panel. */
export const SubdivideBrushButton: Component = () => (
	<ToolbarButton
		label={`Subdivide the selected brushes into ${levelStore.subdivideTile}-unit tiles`}
		disabled={!selectionHasSolid(levelStore.document, levelStore.selectedIds)}
		onClick={() => subdivideLevelSelection()}
	>
		<Grid2x2 class="zylem-icon" />
	</ToolbarButton>
);

/** Copy the level selection one snap step along +X. */
export const DuplicateSelectionButton: Component = () => (
	<ToolbarButton
		label={withShortcut('Duplicate', 'duplicate')}
		disabled={levelStore.selectedIds.length === 0}
		onClick={() => duplicateSelection()}
	>
		<Copy class="zylem-icon" />
	</ToolbarButton>
);

/** Place a player, enemy, or item marker. The kind is edited in the level panel. */
export const AddSpawnButton: Component = () => (
	<ToolbarButton
		label="Add spawn point"
		selected={debugStore.tool === 'add' && levelStore.placement?.kind === 'spawn'}
		onClick={() => armSpawnTool()}
	>
		<Crosshair class="zylem-icon" />
	</ToolbarButton>
);

const BoxTrigger: Component<{ close?: () => void }> = (props) => (
	<ToolbarButton
		label="Add box trigger"
		selected={isTriggerArmed(debugStore.tool, levelStore.placement)}
		onClick={() => {
			armTriggerTool();
			props.close?.();
		}}
	>
		<SquareDashed class="zylem-icon" />
	</ToolbarButton>
);

/** A tilemap always uses a rectangular zone. Only box volumes are available in 3D. */
export const TriggerMenu: Component = () => (
	<Show when={!levelStore.document.tilemap} fallback={<BoxTrigger />}>
		<MenuButton
			label="Add box trigger"
			selected={isTriggerArmed(debugStore.tool, levelStore.placement)}
			onAction={armTriggerTool}
			menu={(close) => (
				<div class="zylem-menu-button__stack">
					<BoxTrigger close={close} />
					<ToolbarButton label="Sphere trigger (not yet available)" disabled>
						<Circle class="zylem-icon" />
					</ToolbarButton>
					<ToolbarButton label="Cylinder trigger (not yet available)" disabled>
						<Cylinder class="zylem-icon" />
					</ToolbarButton>
				</div>
			)}
		>
			<SquareDashed class="zylem-icon" />
		</MenuButton>
	</Show>
);
