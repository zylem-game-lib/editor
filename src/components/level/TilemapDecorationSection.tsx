import { atlasForGid } from '@zylem/bridge';
import {
	Badge,
	Button,
	Checkbox,
	PropertyList,
	Select,
	Separator,
	ToolGroup,
} from '@zylem/ui/components';
import RotateCw from 'lucide-solid/icons/rotate-cw';
import FlipVertical2 from 'lucide-solid/icons/triangles-centerline-dashed-horizontal';
import FlipHorizontal2 from 'lucide-solid/icons/triangles-centerline-dashed-vertical';
import { type Component, createMemo, createSignal, Show } from 'solid-js';
import { PropertyRow } from '../common/PropertyRow';
import { armTilemapTool } from '../toolbar/toolbar-actions';
import {
	levelStore,
	rotateTileBrushCW,
	setTileBrush,
	toggleTileBrushFlip,
	updateTilemapLayer,
} from './level-state';
import { TilemapAtlasGrid, tileFlipTransform } from './TilemapAtlasGrid';

/**
 * 2D Decoration panel: active tile layer picker, armed tile brush preview &
 * orthogonal transforms, and interactive tileset atlas palette.
 */
export const TilemapDecorationSection: Component = () => {
	const tilemap = () => levelStore.document.tilemap;
	const [atlasIndex, setAtlasIndex] = createSignal(0);

	const activeAtlas = () => {
		const atlases = tilemap()?.atlases ?? [];
		const idx = Math.min(Math.max(0, atlasIndex()), Math.max(0, atlases.length - 1));
		return { atlas: atlases[idx], index: idx };
	};

	const activeLayer = () => tilemap()?.layers[levelStore.tileBrush.layerIndex];

	const armedPreviewStyle = createMemo(() => {
		const map = tilemap();
		const brush = levelStore.tileBrush;
		if (!map || brush.gid <= 0) return null;
		const atlas = atlasForGid(map.atlases, brush.gid);
		if (!atlas) return null;
		const localId = brush.gid - atlas.firstGid;
		const cols = Math.max(1, atlas.columns);
		const col = localId % cols;
		const row = Math.floor(localId / cols);
		const previewSize = 40;
		const scaleX = previewSize / Math.max(1, atlas.width);
		const scaleY = previewSize / Math.max(1, atlas.height);
		const srcX = atlas.margin + col * (atlas.width + atlas.spacing);
		const srcY = atlas.margin + row * (atlas.height + atlas.spacing);
		return {
			'background-image': `url("${atlas.image}")`,
			'background-size': `${atlas.imageWidth * scaleX}px ${atlas.imageHeight * scaleY}px`,
			'background-position': `${-srcX * scaleX}px ${-srcY * scaleY}px`,
			'background-repeat': 'no-repeat',
			transform: tileFlipTransform(brush.flipH, brush.flipV, brush.flipD),
		};
	});

	const handleSelectTile = (_localId: number, gid: number) => {
		setTileBrush({ gid });
		armTilemapTool('tile-paint');
	};

	return (
		<div class="panel-content">
			<section class="zylem-level-layer">
				<header class="zylem-level-layer__head">
					<span class="zylem-level-layer__name">Active Tile Layer</span>
					<Badge tone="neutral">{tilemap()?.layers.length ?? 0}</Badge>
				</header>
				<PropertyList>
					<PropertyRow label="Layer">
						<Select
							aria-label="Active tile layer"
							value={String(levelStore.tileBrush.layerIndex)}
							options={(tilemap()?.layers ?? []).map((layer, index) => ({
								value: String(index),
								label: `${layer.name} (z:${layer.order})`,
							}))}
							onChange={(value) => {
								if (value !== null) setTileBrush({ layerIndex: Number(value) });
							}}
						/>
					</PropertyRow>
					<Show when={activeLayer()}>
						{(layer) => (
							<PropertyRow label="Visibility">
								<Checkbox
									label={layer().visible ? 'Visible' : 'Hidden'}
									checked={layer().visible}
									onChange={(visible) =>
										updateTilemapLayer(
											levelStore.tileBrush.layerIndex,
											{ visible },
											'Toggle tile layer'
										)
									}
								/>
							</PropertyRow>
						)}
					</Show>
				</PropertyList>
			</section>

			<Separator />

			<section class="zylem-level-layer">
				<header class="zylem-level-layer__head">
					<span class="zylem-level-layer__name">Tile Brush</span>
					<Badge tone="info">GID {levelStore.tileBrush.gid}</Badge>
				</header>
				<div class="zylem-tilemap-brush-bar">
					<div class="zylem-tilemap-brush-preview">
						<Show when={armedPreviewStyle()}>
							{(style) => <span class="zylem-tilemap-cell__sprite" style={style()} />}
						</Show>
					</div>
					<ToolGroup label="Tile transform">
						<Button
							size="sm"
							variant={levelStore.tileBrush.flipH ? 'active' : 'default'}
							aria-label="Flip horizontally"
							onClick={() => toggleTileBrushFlip('flipH')}
						>
							<FlipHorizontal2 size={14} aria-hidden="true" />
						</Button>
						<Button
							size="sm"
							variant={levelStore.tileBrush.flipV ? 'active' : 'default'}
							aria-label="Flip vertically"
							onClick={() => toggleTileBrushFlip('flipV')}
						>
							<FlipVertical2 size={14} aria-hidden="true" />
						</Button>
						<Button
							size="sm"
							variant={levelStore.tileBrush.flipD ? 'active' : 'default'}
							aria-label="Rotate 90 degrees"
							onClick={rotateTileBrushCW}
						>
							<RotateCw size={14} aria-hidden="true" />
						</Button>
						<Button
							size="sm"
							variant="ghost"
							onClick={() => setTileBrush({ flipH: false, flipV: false, flipD: false })}
						>
							Reset
						</Button>
					</ToolGroup>
				</div>
			</section>

			<Separator />

			<section class="zylem-level-layer">
				<header class="zylem-level-layer__head">
					<span class="zylem-level-layer__name">Tileset Palette</span>
					<Badge tone="neutral">{activeAtlas().atlas?.count ?? 0} tiles</Badge>
				</header>
				<Show when={(tilemap()?.atlases.length ?? 0) > 1}>
					<PropertyList>
						<PropertyRow label="Atlas">
							<Select
								aria-label="Tileset atlas"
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
					</PropertyList>
				</Show>
				<Show when={activeAtlas().atlas}>
					{(atlas) => (
						<TilemapAtlasGrid
							atlas={atlas()}
							mode="palette"
							selectedGid={levelStore.tileBrush.gid}
							onSelectTile={handleSelectTile}
						/>
					)}
				</Show>
			</section>
		</div>
	);
};
