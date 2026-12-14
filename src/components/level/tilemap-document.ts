/**
 * Pure immutable edits for 2D tilemaps inside a {@link LevelDocument}.
 *
 * Every helper takes a document and returns a new document (or `null` when
 * nothing changed or an invariant such as polygon convexity would break).
 */

import {
	type BridgeVec3,
	ensureCollisionIds,
	isConvexTilePolygon,
	type LevelDocument,
	type LevelTileLayer,
	type LevelTilemap,
	type LevelTransform,
	type TileAtlasCollisionSpec,
	type TileCellPatch,
	type TileCollision,
	type TilePoint,
	tileCollisionId,
	tilePixelToWorld,
	worldToTilePixel,
} from '@zylem/bridge';

export const MIN_TILEMAP_DIM = 1;
export const MAX_TILEMAP_DIM = 256;

export interface TilemapLayerPatch {
	name?: string;
	visible?: boolean;
	opacity?: number;
	order?: number;
	tint?: string;
}

export interface TileCollisionPatch {
	points?: readonly TilePoint[];
	oneWay?: boolean;
}

export function isTilemapLevel(document: LevelDocument): boolean {
	return Boolean(document.tilemap);
}

export function findTileCollisionIndex(map: LevelTilemap, id: string): number {
	return map.collision.findIndex((shape, index) => tileCollisionId(shape, index) === id);
}

export function hasTileCollision(document: LevelDocument, id: string): boolean {
	return document.tilemap ? findTileCollisionIndex(document.tilemap, id) >= 0 : false;
}

function roundPixel(value: number): number {
	const rounded = Math.round(value * 100) / 100;
	return rounded === 0 ? 0 : rounded;
}

function normalizePoints(points: readonly TilePoint[]): TilePoint[] {
	return points.map((p) => ({ x: roundPixel(p.x), y: roundPixel(p.y) }));
}

function samePoints(a: readonly TilePoint[], b: readonly TilePoint[]): boolean {
	if (a.length !== b.length) return false;
	return a.every((pt, i) => pt.x === b[i]?.x && pt.y === b[i]?.y);
}

/**
 * Paint a batch of `(col, row, gid)` patches onto one tile layer.
 * Returns `null` when every patch is out of bounds or already matches.
 */
export function paintTileCells(
	document: LevelDocument,
	layerIndex: number,
	patches: readonly TileCellPatch[]
): LevelDocument | null {
	const map = document.tilemap;
	if (!map) return null;
	const layer = map.layers[layerIndex];
	if (!layer || patches.length === 0) return null;

	let cells: number[] | null = null;
	for (const patch of patches) {
		if (
			!Number.isInteger(patch.col) ||
			!Number.isInteger(patch.row) ||
			patch.col < 0 ||
			patch.row < 0 ||
			patch.col >= layer.width ||
			patch.row >= layer.height
		) {
			continue;
		}
		const index = patch.row * layer.width + patch.col;
		const current = (cells ?? layer.cells)[index] ?? 0;
		const nextGid = patch.gid >>> 0;
		if (current === nextGid) continue;
		if (!cells) cells = [...layer.cells];
		cells[index] = nextGid;
	}
	if (!cells) return null;

	const layers = map.layers.map((entry, idx) => (idx === layerIndex ? { ...entry, cells } : entry));
	return { ...document, tilemap: { ...map, layers } };
}

/**
 * Set per-tile collision metadata (`none` / `solid` / `oneWay`) on a tileset atlas.
 */
export function setAtlasTileCollision(
	document: LevelDocument,
	atlasIndex: number,
	localId: number,
	spec: TileAtlasCollisionSpec
): LevelDocument | null {
	const map = document.tilemap;
	if (!map) return null;
	const atlas = map.atlases[atlasIndex];
	if (!atlas || !Number.isInteger(localId) || localId < 0 || localId >= atlas.count) return null;

	const current = atlas.collision[localId];
	const currentKind: TileAtlasCollisionSpec =
		current?.full === 'solid' || current?.full === 'oneWay' ? current.full : 'none';
	if (currentKind === spec && !current?.shapes?.length) return null;

	const nextCollision = { ...atlas.collision };
	if (spec === 'none') {
		delete nextCollision[localId];
	} else {
		nextCollision[localId] = { full: spec };
	}

	const atlases = map.atlases.map((entry, idx) =>
		idx === atlasIndex ? { ...entry, collision: nextCollision } : entry
	);
	return { ...document, tilemap: { ...map, atlases } };
}

export function addTileLayer(
	document: LevelDocument,
	options?: { name?: string; order?: number }
): LevelDocument | null {
	const map = document.tilemap;
	if (!map) return null;
	const template = map.layers[0];
	const width = template?.width ?? 16;
	const height = template?.height ?? 12;
	const maxOrder = map.layers.reduce((max, layer) => Math.max(max, layer.order), -2);
	const order = options?.order ?? maxOrder + 1;
	const name = options?.name?.trim() || `Layer ${map.layers.length + 1}`;
	const layer: LevelTileLayer = {
		name,
		width,
		height,
		cells: new Array(width * height).fill(0),
		offset: { x: 0, y: 0 },
		visible: true,
		opacity: 1,
		tint: '#ffffff',
		order,
	};
	return {
		...document,
		tilemap: { ...map, layers: [...map.layers, layer] },
	};
}

export function removeTileLayer(document: LevelDocument, layerIndex: number): LevelDocument | null {
	const map = document.tilemap;
	if (!map || map.layers.length <= 1) return null;
	if (layerIndex < 0 || layerIndex >= map.layers.length) return null;
	const layers = map.layers.filter((_, idx) => idx !== layerIndex);
	return { ...document, tilemap: { ...map, layers } };
}

/**
 * Reorder a tile layer in the stack and re-index layer `order` values so the
 * visual Z stacking follows the list order (bottom -> top).
 */
export function reorderTileLayer(
	document: LevelDocument,
	fromIndex: number,
	toIndex: number
): LevelDocument | null {
	const map = document.tilemap;
	if (!map) return null;
	if (
		fromIndex === toIndex ||
		fromIndex < 0 ||
		toIndex < 0 ||
		fromIndex >= map.layers.length ||
		toIndex >= map.layers.length
	) {
		return null;
	}
	const orders = map.layers.map((layer) => layer.order).sort((a, b) => a - b);
	const moved = [...map.layers];
	const [entry] = moved.splice(fromIndex, 1);
	if (!entry) return null;
	moved.splice(toIndex, 0, entry);
	const layers = moved.map((layer, idx) => ({
		...layer,
		order: orders[idx] ?? idx - moved.length,
	}));
	return { ...document, tilemap: { ...map, layers } };
}

export function updateTileLayer(
	document: LevelDocument,
	layerIndex: number,
	patch: TilemapLayerPatch
): LevelDocument | null {
	const map = document.tilemap;
	if (!map) return null;
	const layer = map.layers[layerIndex];
	if (!layer) return null;

	const next: LevelTileLayer = {
		...layer,
		...(patch.name !== undefined && { name: patch.name }),
		...(patch.visible !== undefined && { visible: patch.visible }),
		...(patch.opacity !== undefined &&
			Number.isFinite(patch.opacity) && {
				opacity: Math.max(0, Math.min(1, patch.opacity)),
			}),
		...(patch.order !== undefined && Number.isFinite(patch.order) && { order: patch.order }),
		...(patch.tint !== undefined && { tint: patch.tint }),
	};
	if (
		next.name === layer.name &&
		next.visible === layer.visible &&
		next.opacity === layer.opacity &&
		next.order === layer.order &&
		next.tint === layer.tint
	) {
		return null;
	}

	const layers = map.layers.map((entry, idx) => (idx === layerIndex ? next : entry));
	return { ...document, tilemap: { ...map, layers } };
}

/**
 * Resize every tile layer to `width x height`, preserving existing cells in
 * the top-left overlap and zero-filling newly added columns or rows.
 */
export function resizeTilemap(
	document: LevelDocument,
	width: number,
	height: number
): LevelDocument | null {
	const map = document.tilemap;
	if (!map || !Number.isFinite(width) || !Number.isFinite(height)) return null;
	const nextW = Math.min(MAX_TILEMAP_DIM, Math.max(MIN_TILEMAP_DIM, Math.round(width)));
	const nextH = Math.min(MAX_TILEMAP_DIM, Math.max(MIN_TILEMAP_DIM, Math.round(height)));
	if (map.layers.every((layer) => layer.width === nextW && layer.height === nextH)) {
		return null;
	}

	const layers = map.layers.map((layer) => {
		const cells = new Array<number>(nextW * nextH).fill(0);
		const copyW = Math.min(layer.width, nextW);
		const copyH = Math.min(layer.height, nextH);
		for (let row = 0; row < copyH; row += 1) {
			for (let col = 0; col < copyW; col += 1) {
				cells[row * nextW + col] = layer.cells[row * layer.width + col] ?? 0;
			}
		}
		return { ...layer, width: nextW, height: nextH, cells };
	});
	return { ...document, tilemap: { ...map, layers } };
}

export function addTileCollision(
	document: LevelDocument,
	shape: TileCollision,
	nextId: () => string
): { document: LevelDocument; id: string } | null {
	const map = document.tilemap;
	if (!map) return null;
	const points = normalizePoints(shape.points);
	if (!isConvexTilePolygon(points)) return null;

	const existing = ensureCollisionIds(map.collision);
	const id = shape.id?.trim() || nextId();
	const entry: TileCollision = {
		id,
		points,
		...(shape.oneWay ? { oneWay: true } : {}),
	};
	return {
		id,
		document: {
			...document,
			tilemap: { ...map, collision: [...existing, entry] },
		},
	};
}

export function updateTileCollision(
	document: LevelDocument,
	id: string,
	patch: TileCollisionPatch
): LevelDocument | null {
	const map = document.tilemap;
	if (!map) return null;
	const index = findTileCollisionIndex(map, id);
	const current = index >= 0 ? map.collision[index] : undefined;
	if (!current) return null;

	const nextPoints = patch.points ? normalizePoints(patch.points) : current.points;
	if (patch.points && !isConvexTilePolygon(nextPoints)) return null;
	const nextOneWay = patch.oneWay !== undefined ? patch.oneWay : Boolean(current.oneWay);

	if (samePoints(nextPoints, current.points) && nextOneWay === Boolean(current.oneWay)) {
		return null;
	}

	const existing = ensureCollisionIds(map.collision);
	const existingId = existing[index]?.id ?? tileCollisionId(current, index);
	const updated: TileCollision = {
		id: existingId,
		points: nextPoints,
		...(nextOneWay ? { oneWay: true } : {}),
	};
	const collision = existing.map((entry, idx) => (idx === index ? updated : entry));
	return { ...document, tilemap: { ...map, collision } };
}

export function deleteTileCollisions(
	document: LevelDocument,
	ids: ReadonlySet<string>
): LevelTilemap | null {
	const map = document.tilemap;
	if (!map || ids.size === 0) return null;
	const existing = ensureCollisionIds(map.collision);
	const remaining = existing.filter((entry, index) => !ids.has(tileCollisionId(entry, index)));
	if (remaining.length === existing.length) return null;
	return { ...map, collision: remaining };
}

function transformTilePoint(
	map: LevelTilemap,
	point: TilePoint,
	transform: LevelTransform
): TilePoint {
	const world = tilePixelToWorld(map, point, 0);
	let nextX = world.x;
	let nextY = world.y;
	switch (transform.kind) {
		case 'translate':
			nextX += transform.delta.x;
			nextY += transform.delta.y;
			break;
		case 'scale':
			nextX = transform.pivot.x + (world.x - transform.pivot.x) * transform.factor.x;
			nextY = transform.pivot.y + (world.y - transform.pivot.y) * transform.factor.y;
			break;
		case 'rotate': {
			const sign = transform.axis.z < 0 ? -1 : 1;
			const angle = transform.angle * sign;
			const cos = Math.cos(angle);
			const sin = Math.sin(angle);
			const dx = world.x - transform.pivot.x;
			const dy = world.y - transform.pivot.y;
			nextX = transform.pivot.x + dx * cos - dy * sin;
			nextY = transform.pivot.y + dx * sin + dy * cos;
			break;
		}
	}
	const pixel = worldToTilePixel(map, { x: nextX, y: nextY });
	return { x: roundPixel(pixel.x), y: roundPixel(pixel.y) };
}

export function transformTileCollisions(
	document: LevelDocument,
	ids: ReadonlySet<string>,
	transform: LevelTransform
): LevelTilemap | null {
	const map = document.tilemap;
	if (!map) return null;
	const existing = ensureCollisionIds(map.collision);
	let changed = false;
	const nextCollision: TileCollision[] = [];
	for (let i = 0; i < existing.length; i += 1) {
		const shape = existing[i];
		if (!shape) continue;
		const id = tileCollisionId(shape, i);
		if (!ids.has(id)) {
			nextCollision.push(shape);
			continue;
		}
		const points = shape.points.map((pt) => transformTilePoint(map, pt, transform));
		if (!isConvexTilePolygon(points)) return null;
		if (!samePoints(points, shape.points)) changed = true;
		nextCollision.push({ ...shape, id, points });
	}
	return changed ? { ...map, collision: nextCollision } : null;
}

export function duplicateTileCollisions(
	document: LevelDocument,
	ids: ReadonlySet<string>,
	offset: BridgeVec3,
	nextId: () => string
): { tilemap: LevelTilemap; selectIds: string[] } | null {
	const map = document.tilemap;
	if (!map) return null;
	const existing = ensureCollisionIds(map.collision);
	const copies: TileCollision[] = [];
	const move: LevelTransform = { kind: 'translate', delta: offset };
	for (let i = 0; i < existing.length; i += 1) {
		const shape = existing[i];
		if (!shape) continue;
		const id = tileCollisionId(shape, i);
		if (!ids.has(id)) continue;
		copies.push({
			id: nextId(),
			points: shape.points.map((pt) => transformTilePoint(map, pt, move)),
			...(shape.oneWay ? { oneWay: true } : {}),
		});
	}
	if (copies.length === 0) return null;
	return {
		tilemap: { ...map, collision: [...existing, ...copies] },
		selectIds: copies.map((copy) => copy.id ?? ''),
	};
}
