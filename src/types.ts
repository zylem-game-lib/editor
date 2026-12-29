/**
 * Shared types for the editor store.
 * These mirror types from game-lib to avoid direct dependencies.
 */

import type { EntitySummaryPayload, StageMetadata } from '@zylem/bridge';

export interface Vector3Like {
	x: number;
	y: number;
	z: number;
}

export interface BaseEntityInterface {
	uuid: string;
	name: string;
	type?: string | undefined;
	/** Runtime link from a catalog actor to its level placement. */
	levelPlacement?: EntitySummaryPayload['levelPlacement'];
	position?: Vector3Like | undefined;
	rotation?: Vector3Like | undefined;
	scale?: Vector3Like | undefined;
	/**
	 * World-space AABB size for thumbnail rulers. Preview images themselves
	 * live in the thumbnail side-channel store, keyed by uuid, so entity state
	 * stays small enough to diff cheaply.
	 */
	bounds?: { width: number; height: number; depth: number } | undefined;
	/** Pinned to the viewport (text, rect, cooldown icon) rather than placed in the world. */
	hud?: boolean | undefined;
}

export interface StageConfigState {
	id: string;
	uuid?: string;
	name?: string;
	metadata?: StageMetadata;
	backgroundColor: string;
	backgroundImage: string | null;
	gravity: Vector3Like;
	inputs: Record<string, string[]>;
	variables: Record<string, unknown>;
}

export interface StageStateInterface {
	config: StageConfigState | null;
	backgroundColor: any; // Color type from three.js, kept as any for flexibility
	backgroundImage: string | null;
	inputs: Record<string, string[]>;
	variables: Record<string, any>;
	gravity: Vector3Like;
	entities: Partial<BaseEntityInterface>[];
}
