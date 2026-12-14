import {
	isConvexTilePolygon,
	type TileAtlasCollisionSpec,
	type TileCollision,
	type TilePoint,
	tileCollisionBounds,
	tileCollisionId,
} from '@zylem/bridge';
import {
	Badge,
	Button,
	Callout,
	Checkbox,
	NumberField,
	PropertyList,
	Select,
	Separator,
	SidebarItem,
} from '@zylem/ui/components';
import ArrowDown from 'lucide-solid/icons/arrow-down';
import ArrowUp from 'lucide-solid/icons/arrow-up';
import Plus from 'lucide-solid/icons/plus';
import Trash from 'lucide-solid/icons/trash';
import { type Component, createMemo, createSignal, For, Show } from 'solid-js';
import { PropertyRow } from '../common/PropertyRow';
import { debugStore } from '../editor-store';
import {
	addTilemapCollision,
	addTilemapLayer,
	deleteTilemapCollision,
	levelStore,
	removeTilemapLayer,
	reorderTilemapLayer,
	resizeTilemapGrid,
	selectLevelRow,
	setAtlasCollisionEntry,
	setShowTileCollision,
	setTileBrush,
	updateTilemapCollision,
	updateTilemapLayer,
} from './level-state';
import { TilemapAtlasGrid, tileCollisionSpecOf } from './TilemapAtlasGrid';

type AtlasPaintMode = 'cycle' | TileAtlasCollisionSpec;

const COLLISION_MODE_OPTIONS: Array<{ value: AtlasPaintMode; label: string }> = [
	{ value: 'cycle', label: 'Cycle (None / Solid / 1-Way)' },
	{ value: 'solid', label: 'Paint Solid' },
	{ value: 'oneWay', label: 'Paint One-Way' },
	{ value: 'none', label: 'Clear Collision' },
];

function nextCycledSpec(current: TileAtlasCollisionSpec): TileAtlasCollisionSpec {
	if (current === 'none') return 'solid';
	if (current === 'solid') return 'oneWay';
	return 'none';
}

function toolHint(tool: string): string | null {
	if (tool === 'collision-box') return 'Click and drag on the canvas to draw a collision box.';
	if (tool === 'collision-polygon')
		return 'Click points on the canvas to trace a convex polygon. Click the first point or press Enter to close.';
	if (tool === 'collision-vertex')
		return 'Drag handles to move vertices. Alt+click an edge to insert a vertex; Shift+Alt+click a vertex to remove it.';
	return null;
}

/**
 * 2D Level Mesh panel: map-space collision bounds, per-tile atlas collision,
 * tile layer stack, and map dimensions.
 */
export const TilemapMeshSection: Component = () => {
	const tilemap = () => levelStore.document.tilemap;
	const selectedIds = createMemo(() => new Set(levelStore.selectedIds));
	const [atlasIndex, setAtlasIndex] = createSignal(0);
	const [atlasPaintMode, setAtlasPaintMode] = createSignal<AtlasPaintMode>('cycle');

	const activeAtlas = () => {
		const atlases = tilemap()?.atlases ?? [];
		const idx = Math.min(Math.max(0, atlasIndex()), Math.max(0, atlases.length - 1));
		return { atlas: atlases[idx], index: idx };
	};

	const collisionEntries = createMemo(() => {
		const map = tilemap();
		if (!map) return [];
		return map.collision.map((shape, index) => ({
			id: tileCollisionId(shape, index),
			shape,
			index,
		}));
	});

	const selectedCollision = createMemo(() => {
		const selected = selectedIds();
		return collisionEntries().find((entry) => selected.has(entry.id)) ?? null;
	});

	const firstLayer = () => tilemap()?.layers[0];

	const addDefaultBox = () => {
		const map = tilemap();
		if (!map) return;
		const tw = map.tileWidth;
		const th = map.tileHeight;
		addTilemapCollision({
			points: [
				{ x: tw, y: th },
				{ x: tw * 4, y: th },
				{ x: tw * 4, y: th * 2 },
				{ x: tw, y: th * 2 },
			],
		});
	};

	const handleAtlasTileClick = (localId: number) => {
		const { atlas, index } = activeAtlas();
		if (!atlas) return;
		const mode = atlasPaintMode();
		const spec = mode === 'cycle' ? nextCycledSpec(tileCollisionSpecOf(atlas, localId)) : mode;
		setAtlasCollisionEntry(index, localId, spec);
	};

	return (
		<div class="panel-content">
			<PropertyList>
				<PropertyRow label="Overlay">
					<Checkbox
						label="Show collision bounds"
						checked={levelStore.showTileCollision}
						onChange={setShowTileCollision}
					/>
				</PropertyRow>
			</PropertyList>

			<Show when={toolHint(debugStore.tool)}>
				{(hint) => <Callout tone="info">{hint()}</Callout>}
			</Show>

			<Separator />

			<section class="zylem-level-layer">
				<header class="zylem-level-layer__head">
					<span class="zylem-level-layer__name">Collision Bounds</span>
					<Badge tone="neutral">{collisionEntries().length}</Badge>
					<Button size="sm" variant="ghost" onClick={addDefaultBox}>
						<Plus size={12} aria-hidden="true" /> Box
					</Button>
				</header>
				<Show
					when={collisionEntries().length > 0}
					fallback={
						<p class="zylem-transform-empty">
							No custom bounds. Use Box or Polygon on the toolbar to draw one.
						</p>
					}
				>
					<ul class="zylem-level-list">
						<For each={collisionEntries()}>
							{(entry) => {
								const bounds = () => tileCollisionBounds(entry.shape);
								return (
									<li>
										<SidebarItem
											class="zylem-level-row"
											active={selectedIds().has(entry.id)}
											onClick={(event) => selectLevelRow(entry.id, event.shiftKey)}
										>
											<span class="zylem-level-row__type">{entry.id}</span>
											<Badge tone={entry.shape.oneWay ? 'warning' : 'success'}>
												{entry.shape.oneWay ? '1-Way' : 'Solid'}
											</Badge>
											<span class="zylem-level-row__role">
												{entry.shape.points.length} pts ·{' '}
												{Math.round(bounds().maxX - bounds().minX)}×
												{Math.round(bounds().maxY - bounds().minY)}px
											</span>
										</SidebarItem>
									</li>
								);
							}}
						</For>
					</ul>
				</Show>

				<Show when={selectedCollision()}>
					{(entry) => <CollisionBoundInspector id={entry().id} shape={entry().shape} />}
				</Show>
			</section>

			<Separator />

			<section class="zylem-level-layer">
				<header class="zylem-level-layer__head">
					<span class="zylem-level-layer__name">Per-Tile Atlas Collision</span>
					<Badge tone="info">
						{Object.keys(activeAtlas().atlas?.collision ?? {}).length} tiles
					</Badge>
				</header>
				<PropertyList>
					<Show when={(tilemap()?.atlases.length ?? 0) > 1}>
						<PropertyRow label="Atlas">
							<Select
								aria-label="Collision atlas"
								value={String(activeAtlas().index)}
								options={(tilemap()?.atlases ?? []).map((atlas, idx) => ({
									value: String(idx),
									label: atlas.image.split('/').pop() ?? `Atlas ${idx + 1}`,
								}))}
								onChange={(value) => {
									if (value !== null) setAtlasIndex(Number(value));
								}}
							/>
						</PropertyRow>
					</Show>
					<PropertyRow label="Click sets">
						<Select
							aria-label="Atlas collision brush"
							value={atlasPaintMode()}
							options={COLLISION_MODE_OPTIONS}
							onChange={(value) => {
								if (value) setAtlasPaintMode(value as AtlasPaintMode);
							}}
						/>
					</PropertyRow>
				</PropertyList>
				<Show when={activeAtlas().atlas}>
					{(atlas) => (
						<TilemapAtlasGrid
							atlas={atlas()}
							mode="collision"
							onSelectTile={handleAtlasTileClick}
						/>
					)}
				</Show>
			</section>

			<Separator />

			<section class="zylem-level-layer">
				<header class="zylem-level-layer__head">
					<span class="zylem-level-layer__name">Map Size & Layers</span>
					<Badge tone="neutral">{tilemap()?.layers.length ?? 0}</Badge>
					<Button size="sm" variant="ghost" onClick={() => addTilemapLayer()}>
						<Plus size={12} aria-hidden="true" /> Layer
					</Button>
				</header>
				<Show when={firstLayer()}>
					{(layer) => (
						<PropertyList>
							<PropertyRow label="Width (tiles)">
								<NumberField
									aria-label="Map width in tiles"
									value={layer().width}
									minValue={1}
									maxValue={256}
									step={1}
									onCommit={(width) => resizeTilemapGrid(width, layer().height)}
								/>
							</PropertyRow>
							<PropertyRow label="Height (tiles)">
								<NumberField
									aria-label="Map height in tiles"
									value={layer().height}
									minValue={1}
									maxValue={256}
									step={1}
									onCommit={(height) => resizeTilemapGrid(layer().width, height)}
								/>
							</PropertyRow>
						</PropertyList>
					)}
				</Show>
				<ul class="zylem-level-list">
					<For each={tilemap()?.layers ?? []}>
						{(layer, index) => {
							const isActive = () => levelStore.tileBrush.layerIndex === index();
							const total = () => tilemap()?.layers.length ?? 1;
							return (
								<li class="zylem-tilemap-layer-item">
									<SidebarItem
										class="zylem-level-row"
										active={isActive()}
										onClick={() => setTileBrush({ layerIndex: index() })}
									>
										<span class="zylem-level-row__type">{layer.name}</span>
										<span class="zylem-level-row__role">
											z:{layer.order} · {Math.round(layer.opacity * 100)}%
										</span>
									</SidebarItem>
									<div class="zylem-tilemap-layer-controls">
										<Checkbox
											label="Visible"
											checked={layer.visible}
											onChange={(visible) =>
												updateTilemapLayer(index(), { visible }, 'Toggle tile layer')
											}
										/>
										<NumberField
											aria-label={`${layer.name} opacity`}
											value={Math.round(layer.opacity * 100)}
											minValue={0}
											maxValue={100}
											step={5}
											onCommit={(pct) =>
												updateTilemapLayer(index(), { opacity: pct / 100 }, 'Edit layer opacity')
											}
										/>
										<Button
											size="icon"
											variant="ghost"
											aria-label={`Move ${layer.name} up`}
											disabled={index() === 0}
											onClick={() => reorderTilemapLayer(index(), index() - 1)}
										>
											<ArrowUp size={12} aria-hidden="true" />
										</Button>
										<Button
											size="icon"
											variant="ghost"
											aria-label={`Move ${layer.name} down`}
											disabled={index() >= total() - 1}
											onClick={() => reorderTilemapLayer(index(), index() + 1)}
										>
											<ArrowDown size={12} aria-hidden="true" />
										</Button>
										<Button
											size="icon"
											variant="ghost"
											aria-label={`Remove ${layer.name}`}
											disabled={total() <= 1}
											onClick={() => removeTilemapLayer(index())}
										>
											<Trash size={12} aria-hidden="true" />
										</Button>
									</div>
								</li>
							);
						}}
					</For>
				</ul>
			</section>
		</div>
	);
};

const CollisionBoundInspector: Component<{ id: string; shape: TileCollision }> = (props) => {
	const updatePoint = (vertexIndex: number, axis: 'x' | 'y', value: number) => {
		const next: TilePoint[] = props.shape.points.map((pt, idx) =>
			idx === vertexIndex ? { ...pt, [axis]: value } : pt
		);
		if (!isConvexTilePolygon(next)) return;
		updateTilemapCollision(props.id, { points: next }, 'Edit collision vertex');
	};

	const removeVertex = (vertexIndex: number) => {
		if (props.shape.points.length <= 3) return;
		const next = props.shape.points.filter((_, idx) => idx !== vertexIndex);
		if (!isConvexTilePolygon(next)) return;
		updateTilemapCollision(props.id, { points: next }, 'Remove collision vertex');
	};

	return (
		<div class="zylem-tilemap-inspector">
			<PropertyList>
				<PropertyRow label="Behavior">
					<Checkbox
						label="One-way ledge"
						checked={Boolean(props.shape.oneWay)}
						onChange={(oneWay) =>
							updateTilemapCollision(props.id, { oneWay }, 'Toggle one-way collision')
						}
					/>
				</PropertyRow>
			</PropertyList>
			<div class="zylem-tilemap-vertices">
				<For each={props.shape.points}>
					{(pt, index) => (
						<div class="zylem-tilemap-vertex-row">
							<span class="zylem-mono">#{index() + 1}</span>
							<NumberField
								aria-label={`Vertex ${index() + 1} X`}
								value={pt.x}
								step={4}
								onCommit={(x) => updatePoint(index(), 'x', x)}
							/>
							<NumberField
								aria-label={`Vertex ${index() + 1} Y`}
								value={pt.y}
								step={4}
								onCommit={(y) => updatePoint(index(), 'y', y)}
							/>
							<Button
								size="icon"
								variant="ghost"
								aria-label={`Remove vertex ${index() + 1}`}
								disabled={props.shape.points.length <= 3}
								onClick={() => removeVertex(index())}
							>
								<Trash size={12} aria-hidden="true" />
							</Button>
						</div>
					)}
				</For>
			</div>
			<Button size="sm" variant="danger" onClick={() => deleteTilemapCollision(props.id)}>
				<Trash size={12} aria-hidden="true" /> Delete bound
			</Button>
		</div>
	);
};
