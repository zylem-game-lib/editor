import { describe, expect, it } from 'vitest';
import { toolbarModeFor } from '../../src/components/toolbar/toolbar-mode';

describe('toolbar colorways', () => {
	it('keeps the primary glass until a mode is chosen', () => {
		expect(toolbarModeFor(null)).toBe('primary');
	});

	it('gives each harness mode its colorway', () => {
		expect(toolbarModeFor('game-preview')).toBe('black');
		expect(toolbarModeFor('level-2d')).toBe('primary');
		expect(toolbarModeFor('tile-editor')).toBe('brown');
		expect(toolbarModeFor('world-mesh')).toBe('white');
		expect(toolbarModeFor('material-decorator')).toBe('gold');
		expect(toolbarModeFor('hud-view')).toBe('red');
		expect(toolbarModeFor('entity-editor')).toBe('purple');
	});
});
