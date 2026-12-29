/** The top dock keeps grid, transforms, and history in the same order in every mode. */
const GRID = ['snap', 'grid'] as const;
const TRANSFORMS = ['translate', 'rotate', 'scale'] as const;
const HISTORY = ['undo', 'redo'] as const;

export type SharedOption = (typeof GRID | typeof TRANSFORMS | typeof HISTORY)[number];

export type ModeTool =
	| 'play'
	| 'navmesh'
	| 'test-path'
	| 'directional-vector'
	| 'obstacle-brush'
	| 'uv-brush'
	| 'draw-brush'
	| 'terrain-plane'
	| 'terrain-tag'
	| 'clip-brush'
	| 'vertex-brush'
	| 'edge-brush'
	| 'face-brush'
	| 'shear-brush'
	| 'subdivide-brush'
	| 'duplicate-selection'
	| 'add-doodad'
	| 'add-object'
	| 'add-spawn'
	| 'add-trigger'
	| 'place-actor'
	| 'parallax-x'
	| 'parallax-y'
	| 'delete'
	| 'draw-collision-box'
	| 'draw-collision-polygon'
	| 'collision-vertex'
	| 'toggle-collision-overlay'
	| 'tile-paint'
	| 'tile-erase'
	| 'tile-eyedropper'
	| 'tile-fill'
	| 'tile-flip-h'
	| 'tile-flip-v'
	| 'tile-rotate';

export function optionsToolbarActions<T extends string>(tools: readonly T[]): (SharedOption | T)[] {
	return [...GRID, ...TRANSFORMS, ...tools, ...HISTORY];
}

export function startsOptionsGroup(action: string, previous: string | undefined): boolean {
	return (
		action === TRANSFORMS[0] ||
		previous === 'scale' ||
		action === HISTORY[0] ||
		action === 'add-spawn' ||
		action === 'navmesh' ||
		action === 'parallax-x'
	);
}
