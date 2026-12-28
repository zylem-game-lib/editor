/**
 * Stage export.
 *
 * Capture the current stage and its metadata for JSON export or the host's
 * save handler. The host decides how to persist the edits.
 *
 * Built from the editor's own bridge state rather than `@zylem/game-lib/schema`,
 * because the editor has no game-lib dependency at runtime and the entity
 * blueprint schema stores 2D positions, which would drop the Z of every
 * transform this feature exists to preserve.
 */

import type { StageMetadata } from '@zylem/bridge';
import { snapshot } from 'valtio/vanilla';
import type { Vector3Like } from '../../types';
import { stageState } from './stage-state';

export interface StageExportEntity {
	uuid: string;
	name?: string;
	type?: string;
	position?: Vector3Like;
	/** Euler angles in radians, matching the game's own representation. */
	rotation?: Vector3Like;
	scale?: Vector3Like;
}

export interface StageExport {
	/** Bumped when the shape changes, so an old file is recognisable. */
	version: 1;
	exportedAt: string;
	stage: {
		id: string;
		uuid?: string;
		name?: string;
		metadata?: StageMetadata;
		backgroundColor: string;
		backgroundImage: string | null;
		gravity: Vector3Like;
		variables: Record<string, unknown>;
	} | null;
	entities: StageExportEntity[];
}

/** Snapshot the current stage as a plain, serializable object. */
export function buildStageExport(): StageExport {
	const config = stageState.config;
	const entities: StageExportEntity[] = [];

	for (const entity of stageState.entities) {
		if (!entity.uuid) continue;
		const record: StageExportEntity = { uuid: entity.uuid };
		if (entity.name !== undefined) record.name = entity.name;
		if (entity.type !== undefined) record.type = entity.type;
		if (entity.position) record.position = { ...entity.position };
		if (entity.rotation) record.rotation = { ...entity.rotation };
		if (entity.scale) record.scale = { ...entity.scale };
		entities.push(record);
	}

	return {
		version: 1,
		exportedAt: new Date().toISOString(),
		stage: config
			? {
					id: config.id,
					uuid: config.uuid,
					name: config.name,
					metadata: config.metadata && snapshot(config.metadata),
					backgroundColor: config.backgroundColor,
					backgroundImage: config.backgroundImage,
					gravity: { ...config.gravity },
					variables: { ...config.variables },
				}
			: null,
		entities,
	};
}

/** The export as formatted JSON. */
export function stageExportToString(): string {
	return JSON.stringify(buildStageExport(), null, 2);
}

/**
 * Copy the export to the clipboard.
 *
 * @returns The serialized stage when the copy succeeded, or `null` when the
 * clipboard was unavailable — over plain HTTP, or without a user gesture, the
 * API is either missing or rejects, and the caller falls back to the console.
 */
export async function copyStageExport(): Promise<string | null> {
	const json = stageExportToString();
	if (!navigator.clipboard?.writeText) return null;
	try {
		await navigator.clipboard.writeText(json);
		return json;
	} catch {
		return null;
	}
}
