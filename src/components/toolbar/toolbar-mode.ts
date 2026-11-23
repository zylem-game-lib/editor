import type { HarnessModeId } from '../../dev/harness-modes';

/**
 * The common mode button and the corresponding options share one color.
 */
const TOOLBAR_MODE = {
	'game-preview': 'black',
	'stage-editor': 'primary',
	'level-builder-mesh': 'white',
	'level-builder-navigation': 'brown',
	'level-builder-decoration': 'gold',
	'hud-view': 'red',
	'entity-editor': 'purple',
} as const satisfies Record<HarnessModeId, string>;

/** The toolbar colorway for a harness mode. Unset mode keeps the primary glass. */
export function toolbarModeFor(id: HarnessModeId | null) {
	return id ? TOOLBAR_MODE[id] : 'primary';
}
