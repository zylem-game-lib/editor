import type { EntityPlacement, LevelSpawnKind } from '@zylem/bridge';
import {
	Badge,
	Checkbox,
	NumberField,
	PropertyList,
	Select,
	SidebarItem,
	TextField,
} from '@zylem/ui/components';
import { type Component, createMemo, createSignal, For, Show } from 'solid-js';
import { PropertyRow } from '../common/PropertyRow';
import {
	captureLevelEdit,
	commitLevelEdit,
	levelStore,
	patchLevelEntity,
	selectLevelRow,
	setShowTileCollision,
} from './level-state';

const ZONE_ACTION_OPTIONS = [
	{ value: '', label: 'None' },
	{ value: 'hurt', label: 'Hurt / Hazard' },
	{ value: 'finish', label: 'Stage Finish' },
	{ value: 'checkpoint', label: 'Checkpoint' },
	{ value: 'preload', label: 'Preload' },
];

const SPAWN_KIND_OPTIONS: Array<{ value: LevelSpawnKind; label: string }> = [
	{ value: 'player', label: 'Player' },
	{ value: 'enemy', label: 'Enemy' },
	{ value: 'item', label: 'Item' },
];

function entityCategory(entity: EntityPlacement): 'zone' | 'spawn' | 'catalog' {
	if (entity.typeId === 'zone') return 'zone';
	if (entity.typeId === 'spawn') return 'spawn';
	return 'catalog';
}

function entitySummary(entity: EntityPlacement): string {
	if (entity.typeId === 'zone') {
		const action = String(entity.props.action ?? '');
		return action ? `zone · ${action}` : 'trigger zone';
	}
	if (entity.typeId === 'spawn') {
		return String(entity.props.spawnKind ?? 'spawn');
	}
	return entity.catalog?.typeId ?? entity.typeId;
}

/** Passability in the 2D Level Editor is determined by tile and custom collision. */
export const TilemapPassabilitySection: Component = () => {
	const tilemap = () => levelStore.document.tilemap;
	const atlasCollisionCounts = createMemo(() => {
		const map = tilemap();
		let solid = 0;
		let oneWay = 0;
		for (const atlas of map?.atlases ?? []) {
			for (const entry of Object.values(atlas.collision)) {
				if (entry.full === 'solid') solid += 1;
				else if (entry.full === 'oneWay') oneWay += 1;
			}
		}
		return { solid, oneWay };
	});

	const mapDimensions = createMemo(() => {
		const map = tilemap();
		const layer = map?.layers[0];
		if (!map || !layer) return null;
		const worldW = ((layer.width * map.tileWidth) / map.pixelsPerUnit).toFixed(1);
		const worldH = ((layer.height * map.tileHeight) / map.pixelsPerUnit).toFixed(1);
		return { tiles: `${layer.width} × ${layer.height}`, world: `${worldW} × ${worldH} u` };
	});

	return (
		<section class="zylem-level-layer">
			<header class="zylem-level-layer__head">
				<span class="zylem-level-layer__name">Passability</span>
			</header>
			<PropertyList labelWidth="64px">
				<PropertyRow label="Overlay">
					<Checkbox
						label="Show collision"
						checked={levelStore.showTileCollision}
						onChange={setShowTileCollision}
					/>
				</PropertyRow>
				<PropertyRow label="Tiles" valueClass="zylem-mono">
					{mapDimensions()?.tiles ?? '—'}
				</PropertyRow>
				<PropertyRow label="World" valueClass="zylem-mono">
					{mapDimensions()?.world ?? '—'}
				</PropertyRow>
				<PropertyRow label="Atlas">
					<span style={{ display: 'flex', 'flex-wrap': 'wrap', gap: '4px' }}>
						<Badge tone="info">{atlasCollisionCounts().solid} solid</Badge>
						<Badge tone="warning">{atlasCollisionCounts().oneWay} 1-way</Badge>
					</span>
				</PropertyRow>
			</PropertyList>
		</section>
	);
};

/** The selected placement stays visible even when the object list is collapsed. */
export const TilemapSelectedEntity: Component = () => {
	const selectedEntity = createMemo(() => {
		const [only, ...rest] = levelStore.selectedIds;
		if (!only || rest.length > 0) return null;
		return levelStore.document.entities.find((entity) => entity.id === only) ?? null;
	});

	return (
		<Show when={selectedEntity()}>
			{(entity) => (
				<div class="panel-content zylem-tilemap-panel">
					<TilemapEntityInspector entity={entity()} />
				</div>
			)}
		</Show>
	);
};

export const TilemapObjectsSection: Component = () => {
	const entities = () => levelStore.document.entities;
	const selectedIds = createMemo(() => new Set(levelStore.selectedIds));
	const grouped = createMemo(() => ({
		zones: entities().filter((entity) => entityCategory(entity) === 'zone'),
		spawns: entities().filter((entity) => entityCategory(entity) === 'spawn'),
		actors: entities().filter((entity) => entityCategory(entity) === 'catalog'),
	}));

	return (
		<div class="panel-content zylem-tilemap-panel">
			<EntityGroupList title="Trigger Zones" entities={grouped().zones} selected={selectedIds()} />
			<EntityGroupList title="Spawns" entities={grouped().spawns} selected={selectedIds()} />
			<EntityGroupList title="Stage Actors" entities={grouped().actors} selected={selectedIds()} />
		</div>
	);
};

const EntityGroupList: Component<{
	title: string;
	entities: EntityPlacement[];
	selected: ReadonlySet<string>;
}> = (props) => (
	<section class="zylem-level-layer">
		<header class="zylem-level-layer__head">
			<span class="zylem-level-layer__name">{props.title}</span>
			<Badge tone="neutral">{props.entities.length}</Badge>
		</header>
		<Show
			when={props.entities.length > 0}
			fallback={<p class="zylem-transform-empty">None in this stage.</p>}
		>
			<ul class="zylem-level-list">
				<For each={props.entities}>
					{(entity) => (
						<li>
							<SidebarItem
								class="zylem-level-row"
								active={props.selected.has(entity.id)}
								onClick={(event) => selectLevelRow(entity.id, event.shiftKey)}
							>
								<span class="zylem-level-row__type">{entity.name || entity.id}</span>
								<span class="zylem-level-row__role">{entitySummary(entity)}</span>
							</SidebarItem>
						</li>
					)}
				</For>
			</ul>
		</Show>
	</section>
);

const TilemapEntityInspector: Component<{ entity: EntityPlacement }> = (props) => {
	const [before, setBefore] = createSignal(captureLevelEdit());
	const size = () => {
		const raw = props.entity.props.size as { x?: number; y?: number; z?: number } | undefined;
		return { x: raw?.x ?? 2, y: raw?.y ?? 2, z: raw?.z ?? 2 };
	};
	const pos = () => props.entity.pose.position ?? { x: 0, y: 0, z: 0 };

	const commitPatch = (patch: Parameters<typeof patchLevelEntity>[1], label: string) => {
		const snap = captureLevelEdit();
		patchLevelEntity(props.entity.id, patch);
		commitLevelEdit(snap, label);
	};

	return (
		<section class="zylem-level-layer">
			<header class="zylem-level-layer__head">
				<span class="zylem-level-layer__name">Selected Entity</span>
				<Badge tone="info">{props.entity.typeId}</Badge>
			</header>
			<PropertyList labelWidth="80px">
				<PropertyRow label="Name">
					<TextField
						aria-label="Entity name"
						value={props.entity.name ?? ''}
						onInput={(event) => {
							setBefore(captureLevelEdit());
							patchLevelEntity(props.entity.id, { name: event.currentTarget.value });
						}}
						onBlur={() => commitLevelEdit(before(), 'Rename entity')}
					/>
				</PropertyRow>
				<PropertyRow label="Position" valueClass="zylem-mono">
					({pos().x.toFixed(2)}, {pos().y.toFixed(2)})
				</PropertyRow>

				<Show when={props.entity.typeId === 'zone'}>
					<PropertyRow label="Action">
						<Select
							aria-label="Zone action"
							placeholder="None"
							value={String(props.entity.props.action ?? '')}
							options={ZONE_ACTION_OPTIONS}
							onChange={(value) => commitPatch({ action: value ?? '' }, 'Edit zone action')}
						/>
					</PropertyRow>
					<PropertyRow label="Width (X)">
						<NumberField
							aria-label="Zone width"
							value={size().x}
							minValue={0.25}
							step={0.25}
							onCommit={(x) => commitPatch({ size: { ...size(), x } }, 'Resize trigger zone')}
						/>
					</PropertyRow>
					<PropertyRow label="Height (Y)">
						<NumberField
							aria-label="Zone height"
							value={size().y}
							minValue={0.25}
							step={0.25}
							onCommit={(y) => commitPatch({ size: { ...size(), y } }, 'Resize trigger zone')}
						/>
					</PropertyRow>
				</Show>

				<Show when={props.entity.typeId === 'spawn'}>
					<PropertyRow label="Kind">
						<Select
							aria-label="Spawn kind"
							value={String(props.entity.props.spawnKind ?? 'player')}
							options={SPAWN_KIND_OPTIONS}
							onChange={(value) => {
								if (value) commitPatch({ spawnKind: value }, 'Edit spawn kind');
							}}
						/>
					</PropertyRow>
					<PropertyRow label="Archetype">
						<TextField
							aria-label="Spawn archetype"
							value={String(props.entity.props.archetype ?? '')}
							onInput={(event) => {
								setBefore(captureLevelEdit());
								patchLevelEntity(props.entity.id, { archetype: event.currentTarget.value });
							}}
							onBlur={() => commitLevelEdit(before(), 'Edit spawn archetype')}
						/>
					</PropertyRow>
				</Show>

				<Show when={props.entity.typeId === 'catalog' && props.entity.catalog}>
					{(catalog) => (
						<PropertyRow label="Catalog">
							<Badge tone="neutral">{catalog().typeId}</Badge>
						</PropertyRow>
					)}
				</Show>
			</PropertyList>
		</section>
	);
};
