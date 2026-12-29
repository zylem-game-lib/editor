import { Accordion, Button, EmptyState } from '@zylem/ui/components';
import { type Component, createSignal, For, onMount, Show } from 'solid-js';
import { Dynamic } from 'solid-js/web';
import { sendEntityFocus, sendEntitySelect } from '../../bridge/editor-bridge';
import type { BaseEntityInterface } from '../../types';
import { printToConsole } from '..';
import { useEditor } from '../EditorContext';
import { setDebugStore } from '../editor-store';
import { EntitiesSection } from '../entities/EntitiesSection';
import { EntityThumbnail } from '../entities/EntityThumbnail';
import { setSelectedEntityId } from '../entities/entities-state';
import { getEntityThumbnail } from '../entities/thumbnail-store';
import { GameSection } from '../game/GameSection';
import {
	DoodadsListView,
	DrawBrushView,
	LevelPlacementView,
	LevelSection,
	MeshElementsView,
	TerrainBrushView,
} from '../level/LevelSection';
import { levelStore } from '../level/level-state';
import { ParallaxSection } from '../level/ParallaxSection';
import { parallaxPanel, setTilePanelSections } from '../level/parallax-panel';
import { TilemapDecorationSection } from '../level/TilemapDecorationSection';
import { TilemapLayersSection, TilemapMeshSection } from '../level/TilemapMeshSection';
import {
	TilemapObjectsSection,
	TilemapPassabilitySection,
	TilemapSelectedEntity,
} from '../level/TilemapNavigationSection';
import {
	NavigationSection,
	NavigationToolView,
	TerrainTagBrushView,
} from '../navigation/NavigationSection';
import { StageSection } from '../stages/StageSection';
import { TexturingSection } from '../texturing/TexturingSection';
import { TransformSection } from '../transform/TransformSection';
import type { SidePanelViewId } from './context-view';

const EntityInspectorView: Component = () => (
	<>
		<TransformSection />
		<Accordion
			stack
			items={[{ id: 'stage', title: 'Stage Details', content: () => <StageSection /> }]}
		/>
		<EntitiesSection />
	</>
);

const Collision2DView: Component = () => (
	<div class="panel-content zylem-tilemap-panel">
		<Show
			when={levelStore.document.tilemap}
			fallback={
				<EmptyState title="No tilemap">
					Load a tilemap to draw collision shapes and edit passability.
				</EmptyState>
			}
		>
			<TilemapPassabilitySection />
			<TilemapMeshSection />
		</Show>
	</div>
);

const Level2DView: Component = () => (
	<>
		<TilemapSelectedEntity />
		<Accordion
			stack
			multiple
			defaultValue={['collision', 'objects']}
			items={[
				{ id: 'collision', title: 'Collision & Passability', content: () => <Collision2DView /> },
				{
					id: 'objects',
					title: 'Spawns, Triggers & Actors',
					content: () => <TilemapObjectsSection />,
				},
			]}
		/>
	</>
);

const TileEditorView: Component = () => (
	<Show
		when={levelStore.document.tilemap}
		fallback={
			<>
				<div class="panel-content">
					<h4 class="zylem-section-title">Parallax Layers</h4>
					<ParallaxSection />
				</div>
				<EmptyState title="No tilemap">
					Load a tilemap and tileset to paint tiles and edit map layers.
				</EmptyState>
			</>
		}
	>
		<Accordion
			stack
			multiple
			value={parallaxPanel.sections}
			onChange={setTilePanelSections}
			items={[
				{ id: 'brush', title: 'Tile Painting', content: () => <TilemapDecorationSection /> },
				{ id: 'layers', title: 'Map Size & Layers', content: () => <TilemapLayersSection /> },
				{ id: 'parallax', title: 'Parallax Layers', content: () => <ParallaxSection /> },
			]}
		/>
	</Show>
);

const WorldMeshView: Component = () => (
	<Accordion
		multiple
		defaultValue={['mesh', 'navigation']}
		items={[
			{ id: 'mesh', title: 'Mesh', content: () => <LevelSection /> },
			{ id: 'navigation', title: 'Navigation', content: () => <NavigationSection /> },
		]}
	/>
);

const MaterialDecoratorView: Component = () => (
	<>
		<TexturingSection />
		<DoodadsListView />
	</>
);

function selectHudEntity(entity: Partial<BaseEntityInterface>): void {
	if (!entity.uuid) return;
	printToConsole(`HUD Entity: ${JSON.stringify(entity, null, 2)}`);
	setSelectedEntityId(entity.uuid);
	sendEntitySelect(entity.uuid);
	sendEntityFocus(entity.uuid);
	setDebugStore('debug', true);
}

const HudView: Component = () => {
	const { stage } = useEditor();
	const hudEntities = () => stage.entities.filter((entity) => entity.hud === true);
	let panel!: HTMLDivElement;
	const [canEdit, setCanEdit] = createSignal(false);
	onMount(() => {
		const root = panel.getRootNode();
		setCanEdit(root instanceof ShadowRoot && root.host.hasAttribute('enable-hud-editor'));
	});
	const edit = () =>
		panel.dispatchEvent(new CustomEvent('zylem-editor-hud', { bubbles: true, composed: true }));

	return (
		<div ref={panel} class="panel-content">
			<Show when={canEdit()}>
				<Button onClick={edit}>Arrange and animate</Button>
			</Show>
			<Show
				when={hudEntities().length > 0}
				fallback={
					<EmptyState title="No HUD elements">
						HUD elements pinned to the viewport appear here.
					</EmptyState>
				}
			>
				<section class="zylem-section">
					<h4 class="zylem-section-title">HUD Elements ({hudEntities().length})</h4>
					<div class="entity-grid">
						<For each={hudEntities()}>
							{(entity) => (
								<button
									class="entity-grid-item"
									type="button"
									title={entity.name ? `${entity.name} (${entity.uuid})` : entity.uuid}
									onClick={() => selectHudEntity(entity)}
								>
									<EntityThumbnail
										type={entity.type ?? 'HUD'}
										name={entity.name}
										thumbnail={getEntityThumbnail(entity.uuid)?.url}
										bounds={getEntityThumbnail(entity.uuid)?.bounds ?? entity.bounds}
									/>
								</button>
							)}
						</For>
					</div>
				</section>
			</Show>
		</div>
	);
};

const VIEW_COMPONENTS: Record<SidePanelViewId, Component> = {
	'game-preview': GameSection,
	'entity-editor': EntityInspectorView,
	'hud-view': HudView,
	'level-2d': Level2DView,
	'tile-editor': TileEditorView,
	'world-mesh': WorldMeshView,
	'material-decorator': MaterialDecoratorView,
	transform: TransformSection,
	'draw-brush': DrawBrushView,
	'terrain-brush': TerrainBrushView,
	'uv-brush': TexturingSection,
	'terrain-tag': TerrainTagBrushView,
	'navigation-tool': NavigationToolView,
	'level-placement': LevelPlacementView,
	'mesh-elements': MeshElementsView,
};

/** Render the active contextual sidepanel view by resolved view id. */
export const SidePanelViewContent: Component<{ viewId: SidePanelViewId }> = (props) => (
	<Dynamic component={VIEW_COMPONENTS[props.viewId]} />
);
