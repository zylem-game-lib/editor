import { Button, EmptyState, Separator } from '@zylem/ui/components';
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
import { isTilemapLevel, levelStore } from '../level/level-state';
import { TilemapDecorationSection } from '../level/TilemapDecorationSection';
import { TilemapMeshSection } from '../level/TilemapMeshSection';
import { TilemapNavigationSection } from '../level/TilemapNavigationSection';
import {
	NavigationSection,
	NavigationToolView,
	TerrainTagBrushView,
} from '../navigation/NavigationSection';
import { StageSection } from '../stages/StageSection';
import { TexturingSection } from '../texturing/TexturingSection';
import { TransformSection } from '../transform/TransformSection';
import type { SidePanelViewId } from './context-view';

const StageEditorView: Component = () => (
	<>
		<StageSection />
		<Separator />
		<EntitiesSection />
	</>
);

const LevelMeshView: Component = () => (
	<Show when={isTilemapLevel(levelStore.document)} fallback={<LevelSection />}>
		<TilemapMeshSection />
	</Show>
);

const MapNavigationView: Component = () => (
	<Show when={isTilemapLevel(levelStore.document)} fallback={<NavigationSection />}>
		<TilemapNavigationSection />
	</Show>
);

const DecorationView: Component = () => (
	<>
		<Show when={isTilemapLevel(levelStore.document)} fallback={<TexturingSection />}>
			<TilemapDecorationSection />
		</Show>
		<DoodadsListView />
	</>
);

const EntityInspectorView: Component = () => (
	<>
		<TransformSection />
		<Separator />
		<EntitiesSection />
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

const HudCreatorView: Component = () => {
	const { stage } = useEditor();
	const hudEntities = () => stage.entities.filter((entity) => entity.hud === true);
	let panel!: HTMLDivElement;
	const [canEdit, setCanEdit] = createSignal(false);
	onMount(() => {
		const root = panel.getRootNode();
		setCanEdit(root instanceof ShadowRoot && root.host.hasAttribute('enable-hud-editor'));
	});
	const edit = () => panel.dispatchEvent(new CustomEvent('zylem-editor-hud', { bubbles: true, composed: true }));

	return (
		<div ref={panel} class="panel-content">
			<Show when={canEdit()}>
				<Button onClick={edit}>Arrange and animate</Button>
			</Show>
			<Show
				when={hudEntities().length > 0}
				fallback={
					<EmptyState title="No HUD elements">
						HUD elements pinned to the viewport appear here for inspection and editing.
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
	game: GameSection,
	stage: StageEditorView,
	'level-mesh': LevelMeshView,
	navigation: MapNavigationView,
	decoration: DecorationView,
	hud: HudCreatorView,
	'entity-inspector': EntityInspectorView,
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
