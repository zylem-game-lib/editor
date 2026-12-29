import type { EntityPlacement } from '@zylem/bridge';
import type { BaseEntityInterface } from '../../types';
import { type EntityThumbnailEntry, getEntityThumbnail } from '../entities/thumbnail-store';

/** Null marks a placement claimed by more than one live actor during a respawn. */
export type PlacementActorIndex = ReadonlyMap<string, Partial<BaseEntityInterface> | null>;

/** Memoize once for the list. Pose and thumbnail updates do not change actor identity. */
export function indexPlacementActors(
	entities: readonly Partial<BaseEntityInterface>[]
): PlacementActorIndex {
	const actors = new Map<string, Partial<BaseEntityInterface> | null>();
	for (const entity of entities) {
		const link = entity.levelPlacement;
		if (!entity.uuid || !link?.id || !link.catalogTypeId) continue;
		actors.set(link.id, actors.has(link.id) ? null : entity);
	}
	return actors;
}

/** Read the thumbnail in the card so only its own image update redraws it. */
export function placementActorPreview(
	index: PlacementActorIndex,
	placement: EntityPlacement
): Partial<EntityThumbnailEntry> | undefined {
	if (placement.typeId !== 'catalog' || !placement.catalog) return undefined;
	const actor = index.get(placement.id);
	const link = actor?.levelPlacement;
	if (!link || link.id !== placement.id || link.catalogTypeId !== placement.catalog.typeId)
		return undefined;
	const thumbnail = getEntityThumbnail(actor.uuid);
	const bounds = thumbnail?.bounds ?? actor.bounds;
	if (!thumbnail && !bounds) return undefined;
	return { url: thumbnail?.url, bounds };
}
