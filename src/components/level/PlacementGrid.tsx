import type { EntityPlacement } from '@zylem/bridge';
import { type Component, createMemo, createSignal, For, Show } from 'solid-js';
import { useEditor } from '../EditorContext';
import { EntityIcon } from '../entities/EntityIcon';
import { EntityThumbnail } from '../entities/EntityThumbnail';
import { catalogStore } from '../toolbar/catalog-state';
import { levelStore, selectLevelRow } from './level-state';
import { indexPlacementActors, placementActorPreview } from './placement-actors';
import { placementPreview } from './placement-preview';

type Preview = ReturnType<typeof placementPreview>;
type ZoneBounds = Extract<Preview, { kind: 'zone' }>['bounds'];

/** Fit the projected box into the same frame as a flat trigger, preserving its proportions. */
const TriggerPreview: Component<{ bounds: ZoneBounds }> = (props) => {
	const box = createMemo(() => {
		const { width, height, depth } = props.bounds;
		const x = (width * Math.sqrt(3)) / 2;
		const z = (depth * Math.sqrt(3)) / 2;
		const half = (width + depth) / 2;
		const left = `0,${depth / 2}`;
		const right = `${x + z},${width / 2}`;
		const front = `${x},${half}`;
		const bottom = `${x},${height + half}`;
		return {
			viewBox: `0 0 ${x + z} ${height + half}`,
			top: `${left} ${z},0 ${right} ${front}`,
			left: `${left} ${front} ${bottom} 0,${height + depth / 2}`,
			right: `${front} ${right} ${x + z},${height + width / 2} ${bottom}`,
		};
	});
	const flat = () => levelStore.authoringDimension === '2d';
	return (
		<svg
			class="placement-marker placement-zone"
			viewBox={flat() ? `0 0 ${props.bounds.width} ${props.bounds.height}` : box().viewBox}
			aria-hidden="true"
		>
			<Show
				when={flat()}
				fallback={
					<>
						<polygon points={box().top} fill-opacity="0.32" />
						<polygon points={box().left} fill-opacity="0.18" />
						<polygon points={box().right} fill-opacity="0.08" />
					</>
				}
			>
				<rect width={props.bounds.width} height={props.bounds.height} fill-opacity="0.17" />
			</Show>
		</svg>
	);
};

/** The pink octahedron used for spawn markers in the viewport. */
const SpawnPreview: Component = () => (
	<svg class="placement-marker" viewBox="0 0 64 64" aria-hidden="true">
		<path fill="#e36ad4" d="M32 2 57 29 32 62 7 29Z" />
		<path fill="#ffb2f4" d="M32 2 32 35 7 29Z" />
		<path fill="#a941a3" d="M32 35 57 29 32 62Z" />
		<path
			fill="none"
			stroke="#ffcdfa"
			stroke-width="1.5"
			d="M32 2 57 29 32 62 7 29Z M7 29 32 35 57 29 M32 2V62"
		/>
	</svg>
);

function marker(preview: Preview, catalogTypeId?: string) {
	if (preview.kind === 'zone') return <TriggerPreview bounds={preview.bounds} />;
	if (preview.kind === 'spawn') return <SpawnPreview />;
	const icon = catalogStore.entities.find((type) => type.id === catalogTypeId)?.icon;
	if (!icon) return;
	// An inline palette icon needs an SVG namespace when used as a standalone image.
	const svg = icon.replace(
		/<svg\b(?![^>]*\sxmlns\s*=)/i,
		'<svg xmlns="http://www.w3.org/2000/svg"'
	);
	const [failed, setFailed] = createSignal(false);
	return (
		<Show when={!failed()} fallback={<EntityIcon type="Actor" />}>
			<img
				class="entity-icon placement-catalog-icon"
				src={`data:image/svg+xml,${encodeURIComponent(svg)}`}
				onError={() => setFailed(true)}
				alt=""
				draggable={false}
			/>
		</Show>
	);
}

/** Cards select authored placements. Live actors supply only their imagery and rulers. */
export const PlacementGrid: Component<{
	entities: readonly EntityPlacement[];
	selected: ReadonlySet<string>;
}> = (props) => {
	const { stage } = useEditor();
	const actors = createMemo(() =>
		props.entities.some((entity) => entity.catalog)
			? indexPlacementActors(stage.entities)
			: undefined
	);
	return (
		<div class="entity-grid placement-grid">
			<For each={props.entities}>
				{(entity) => {
					const preview = createMemo(() => placementPreview(entity));
					const actor = createMemo(() => {
						const index = actors();
						return index && placementActorPreview(index, entity);
					});
					const label = () => `${preview().name} · ${preview().detail}`;
					return (
						<button
							class="entity-grid-item placement-card"
							type="button"
							data-placement-id={entity.id}
							data-placement-kind={preview().kind}
							aria-pressed={props.selected.has(entity.id)}
							aria-label={label()}
							title={`${label()} (${entity.id})`}
							onClick={(event) => selectLevelRow(entity.id, event.shiftKey)}
						>
							<EntityThumbnail
								type="Actor"
								name={preview().name}
								thumbnail={actor()?.url}
								bounds={preview().bounds ?? actor()?.bounds}
								fallback={marker(preview(), entity.catalog?.typeId)}
							/>
							<span class="placement-detail">{preview().detail}</span>
						</button>
					);
				}}
			</For>
		</div>
	);
};
