import { describe, expect, it } from 'vitest';
import {
	optionsToolbarActions,
	startsOptionsGroup,
} from '../../src/components/toolbar/context-actions';

describe('options toolbar groups', () => {
	it('places mode tools between the transforms and history', () => {
		const actions = optionsToolbarActions(['add-doodad', 'delete']);
		expect(actions).toEqual([
			'snap',
			'grid',
			'translate',
			'rotate',
			'scale',
			'add-doodad',
			'delete',
			'undo',
			'redo',
		]);
		expect(
			actions.filter((action, index) => startsOptionsGroup(action, actions[index - 1]))
		).toEqual(['translate', 'add-doodad', 'undo']);
	});

	it('keeps a single divider before history when a mode has no extra tools', () => {
		const actions = optionsToolbarActions([]);
		expect(
			actions.filter((action, index) => startsOptionsGroup(action, actions[index - 1]))
		).toEqual(['translate', 'undo']);
	});
});
