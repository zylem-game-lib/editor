import type { LevelTileAtlas, TileAtlasCollisionSpec } from '@zylem/bridge';
import { type Component, createMemo, For, Show } from 'solid-js';

export type AtlasGridMode = 'palette' | 'collision';

export interface TilemapAtlasGridProps {
	atlas: LevelTileAtlas;
	mode: AtlasGridMode;
	/** Highlighted GID when `mode === 'palette'`. */
	selectedGid?: number;
	/** Called with the clicked tile's 0-based local id and global id. */
	onSelectTile: (localId: number, gid: number) => void;
}

/** CSS transform string reproducing Tiled's orthogonal flip/diagonal bits. */
export function tileFlipTransform(flipH: boolean, flipV: boolean, flipD: boolean): string {
	// Tiled applies diagonal transpose (swap X/Y) before horizontal/vertical flips.
	const parts: string[] = [];
	if (flipH) parts.push('scaleX(-1)');
	if (flipV) parts.push('scaleY(-1)');
	if (flipD) parts.push('rotate(90deg) scaleY(-1)');
	return parts.length > 0 ? parts.join(' ') : 'none';
}

export function tileCollisionSpecOf(
	atlas: LevelTileAtlas,
	localId: number
): TileAtlasCollisionSpec {
	const entry = atlas.collision[localId];
	if (entry?.full === 'solid' || entry?.full === 'oneWay') return entry.full;
	return 'none';
}

/**
 * Renders one tileset atlas as a pixel-crisp interactive grid of sliced cells.
 */
export const TilemapAtlasGrid: Component<TilemapAtlasGridProps> = (props) => {
	const indices = createMemo(() =>
		Array.from({ length: Math.max(0, props.atlas.count) }, (_, index) => index)
	);
	const cellSize = () => {
		const cols = Math.max(1, props.atlas.columns);
		if (cols <= 6) return 38;
		if (cols <= 10) return 32;
		return 26;
	};

	const tileStyle = (localId: number) => {
		const atlas = props.atlas;
		const cols = Math.max(1, atlas.columns);
		const col = localId % cols;
		const row = Math.floor(localId / cols);
		const size = cellSize();
		const scaleX = size / Math.max(1, atlas.width);
		const scaleY = size / Math.max(1, atlas.height);
		const srcX = atlas.margin + col * (atlas.width + atlas.spacing);
		const srcY = atlas.margin + row * (atlas.height + atlas.spacing);
		const bgW = atlas.imageWidth * scaleX;
		const bgH = atlas.imageHeight * scaleY;
		return {
			'background-image': `url("${atlas.image}")`,
			'background-size': `${bgW}px ${bgH}px`,
			'background-position': `${-srcX * scaleX}px ${-srcY * scaleY}px`,
			'background-repeat': 'no-repeat',
		};
	};

	return (
		<div
			class="zylem-tilemap-grid"
			style={{
				'grid-template-columns': `repeat(auto-fill, minmax(${cellSize()}px, 1fr))`,
			}}
		>
			<For each={indices()}>
				{(localId) => {
					const gid = () => props.atlas.firstGid + localId;
					const collision = () => tileCollisionSpecOf(props.atlas, localId);
					const selected = () => props.mode === 'palette' && props.selectedGid === gid();
					const title = () => {
						if (props.mode === 'collision') {
							const label =
								collision() === 'solid' ? 'Solid' : collision() === 'oneWay' ? 'One-way' : 'None';
							return `Tile #${localId} (GID ${gid()}) — Collision: ${label}`;
						}
						return `Tile #${localId} (GID ${gid()})`;
					};
					return (
						<button
							type="button"
							class="zylem-tilemap-cell"
							classList={{
								'is-selected': selected(),
								'is-solid': props.mode === 'collision' && collision() === 'solid',
								'is-oneway': props.mode === 'collision' && collision() === 'oneWay',
							}}
							style={{ height: `${cellSize()}px` }}
							title={title()}
							aria-label={title()}
							aria-pressed={selected()}
							onClick={() => props.onSelectTile(localId, gid())}
						>
							<span class="zylem-tilemap-cell__sprite" style={tileStyle(localId)} />
							<Show when={props.mode === 'collision' && collision() !== 'none'}>
								<span
									class="zylem-tilemap-cell__badge"
									classList={{
										'is-solid': collision() === 'solid',
										'is-oneway': collision() === 'oneWay',
									}}
								>
									{collision() === 'solid' ? 'S' : '1W'}
								</span>
							</Show>
						</button>
					);
				}}
			</For>
		</div>
	);
};
