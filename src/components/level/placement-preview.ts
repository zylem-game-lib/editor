import type { EntityPlacement, LevelSpawnKind } from '@zylem/bridge';

export const ZONE_ACTION_OPTIONS = [
	{ value: '', label: 'None' },
	{ value: 'hurt', label: 'Hurt / Hazard' },
	{ value: 'finish', label: 'Stage Finish' },
	{ value: 'checkpoint', label: 'Checkpoint' },
	{ value: 'preload', label: 'Preload' },
];

export const SPAWN_KIND_OPTIONS: Array<{ value: LevelSpawnKind; label: string }> = [
	{ value: 'player', label: 'Player' },
	{ value: 'enemy', label: 'Enemy' },
	{ value: 'item', label: 'Item' },
];

function dimension(value: unknown): number {
	return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 2;
}

/** The card and its inspector read the same authored values, even before a live actor exists. */
export function placementPreview(entity: EntityPlacement) {
	const name = entity.name?.trim() || entity.id;
	if (entity.typeId === 'zone') {
		const action = String(entity.props.action ?? '');
		const size = entity.props.size as Partial<Record<'x' | 'y' | 'z', number>> | undefined;
		const detail = action
			? (ZONE_ACTION_OPTIONS.find((option) => option.value === action)?.label ?? action)
			: 'Trigger zone';
		return {
			kind: 'zone' as const,
			name,
			detail,
			bounds: { width: dimension(size?.x), height: dimension(size?.y), depth: dimension(size?.z) },
		};
	}
	if (entity.typeId === 'spawn') {
		const kind = String(entity.props.spawnKind ?? 'player');
		const label = SPAWN_KIND_OPTIONS.find((option) => option.value === kind)?.label ?? kind;
		const archetype = String(entity.props.archetype ?? '').trim();
		return { kind: 'spawn' as const, name, detail: archetype ? `${label} · ${archetype}` : label };
	}
	return { kind: 'actor' as const, name, detail: entity.catalog?.typeId ?? entity.typeId };
}
