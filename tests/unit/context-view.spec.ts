import { describe, expect, it } from 'vitest';
import {
	resolveSidePanelView,
	type SidePanelContext,
} from '../../src/components/editor-panel/context-view';

const baseContext = (overrides: Partial<SidePanelContext> = {}): SidePanelContext => ({
	mode: 'entity-editor',
	tool: 'none',
	navigationTool: 'none',
	placement: null,
	elementMode: 'object',
	...overrides,
});

describe('resolveSidePanelView', () => {
	it.each([
		['entity-editor', 'Entity Inspector'],
		['hud-view', 'HUD'],
		['level-2d', '2D Level Editor'],
		['tile-editor', '2D Tile Editor'],
		['world-mesh', 'World Mesh Editor'],
		['material-decorator', 'Material Decorator'],
		['game-preview', 'Game Preview'],
	] as const)('shows the %s panel when idle', (mode, title) => {
		expect(resolveSidePanelView(baseContext({ mode }))).toEqual({
			id: mode,
			title,
			isToolOverride: false,
			modeLabel: title,
		});
	});

	it('keeps the mode default view for select and delete tools', () => {
		expect(
			resolveSidePanelView(baseContext({ mode: 'entity-editor', tool: 'select' }))
		).toMatchObject({ id: 'entity-editor', isToolOverride: false });
		expect(resolveSidePanelView(baseContext({ mode: 'world-mesh', tool: 'delete' }))).toMatchObject(
			{ id: 'world-mesh', isToolOverride: false }
		);
	});

	it('shows Transform for the Entity Inspector gizmos', () => {
		for (const tool of ['translate', 'rotate', 'scale'] as const) {
			expect(resolveSidePanelView(baseContext({ mode: 'entity-editor', tool }))).toMatchObject({
				id: 'transform',
				title: 'Transform',
				isToolOverride: true,
				modeLabel: 'Entity Inspector',
			});
		}
	});

	it.each([
		['world-mesh', 'translate'],
		['material-decorator', 'scale'],
		['level-2d', 'rotate'],
		['tile-editor', 'translate'],
		['level-2d', 'collision-box'],
		['tile-editor', 'tile-paint'],
	] as const)('keeps the %s panel available during %s', (mode, tool) => {
		expect(resolveSidePanelView(baseContext({ mode, tool }))).toMatchObject({
			id: mode,
			isToolOverride: false,
		});
	});

	it('shows draw, sculpt and mesh tools inside World Mesh Editor', () => {
		expect(resolveSidePanelView(baseContext({ mode: 'world-mesh', tool: 'brush' }))).toMatchObject({
			id: 'draw-brush',
			title: 'Draw Brush',
			isToolOverride: true,
		});

		for (const tool of ['terrain-plane', 'terrain-raise', 'terrain-lower'] as const) {
			expect(resolveSidePanelView(baseContext({ mode: 'world-mesh', tool }))).toMatchObject({
				id: 'terrain-brush',
				title: 'Terrain Brush',
				isToolOverride: true,
			});
		}

		expect(resolveSidePanelView(baseContext({ mode: 'world-mesh', tool: 'clip' }))).toMatchObject({
			id: 'mesh-elements',
			title: 'Clip Brush',
			isToolOverride: true,
		});
		expect(
			resolveSidePanelView(baseContext({ mode: 'world-mesh', tool: 'shear', elementMode: 'face' }))
		).toMatchObject({ id: 'mesh-elements', title: 'Shear Face', isToolOverride: true });
		expect(
			resolveSidePanelView(
				baseContext({ mode: 'world-mesh', tool: 'select', elementMode: 'vertex' })
			)
		).toMatchObject({ id: 'mesh-elements', title: 'Vertex Mode', isToolOverride: true });
	});

	it('does not expose tools from an earlier mode during a mode switch', () => {
		expect(resolveSidePanelView(baseContext({ mode: 'tile-editor', tool: 'paint' })).id).toBe(
			'tile-editor'
		);
		expect(resolveSidePanelView(baseContext({ mode: 'level-2d', navigationTool: 'link' })).id).toBe(
			'level-2d'
		);
		expect(resolveSidePanelView(baseContext({ mode: 'hud-view', tool: 'brush' })).id).toBe(
			'hud-view'
		);
		expect(
			resolveSidePanelView(
				baseContext({
					mode: 'material-decorator',
					tool: 'add',
					placement: { kind: 'spawn' },
				})
			).id
		).toBe('material-decorator');
	});

	it('shows terrain tags and navigation tools inside World Mesh Editor', () => {
		expect(
			resolveSidePanelView(baseContext({ mode: 'world-mesh', tool: 'terrain-tag' }))
		).toMatchObject({ id: 'terrain-tag', title: 'Terrain Tags', isToolOverride: true });

		expect(
			resolveSidePanelView(baseContext({ mode: 'world-mesh', navigationTool: 'obstacle' }))
		).toMatchObject({ id: 'navigation-tool', title: 'Obstacle Volume', isToolOverride: true });

		expect(
			resolveSidePanelView(baseContext({ mode: 'world-mesh', navigationTool: 'link' }))
		).toMatchObject({ id: 'navigation-tool', title: 'Traversal Link', isToolOverride: true });

		expect(
			resolveSidePanelView(baseContext({ mode: 'world-mesh', navigationTool: 'path' }))
		).toMatchObject({ id: 'navigation-tool', title: 'Test Path', isToolOverride: true });
	});

	it.each(['world-mesh', 'level-2d'] as const)('shows placement tools in %s', (mode) => {
		expect(
			resolveSidePanelView(
				baseContext({
					mode,
					tool: 'add',
					placement: { kind: 'spawn' },
				})
			)
		).toMatchObject({ id: 'level-placement', title: 'Place Spawn', isToolOverride: true });

		expect(
			resolveSidePanelView(
				baseContext({
					mode,
					tool: 'add',
					placement: { kind: 'trigger', size: { x: 2, y: 2, z: 2 } },
				})
			)
		).toMatchObject({ id: 'level-placement', title: 'Place Trigger', isToolOverride: true });
	});

	it('keeps catalog placement guidance in the 2D Level Editor', () => {
		const placement = { kind: 'catalog', typeId: 'runner' } as const;
		expect(
			resolveSidePanelView(baseContext({ mode: 'level-2d', tool: 'add', placement }))
		).toMatchObject({
			id: 'level-placement',
			title: 'Place Actor or Sprite',
			isToolOverride: true,
		});
		for (const mode of ['tile-editor', 'world-mesh'] as const) {
			expect(resolveSidePanelView(baseContext({ mode, tool: 'add', placement })).id).toBe(mode);
		}
		expect(
			resolveSidePanelView(
				baseContext({ mode: 'tile-editor', tool: 'add', placement: { kind: 'spawn' } })
			).id
		).toBe('tile-editor');
	});

	it('opens the UV Brush for paint and keeps the Material Decorator for doodads', () => {
		expect(
			resolveSidePanelView(baseContext({ mode: 'material-decorator', tool: 'paint' }))
		).toMatchObject({ id: 'uv-brush', title: 'UV Brush', isToolOverride: true });

		expect(
			resolveSidePanelView(
				baseContext({
					mode: 'material-decorator',
					tool: 'add',
					placement: { kind: 'doodad', typeId: 'crate' },
				})
			)
		).toMatchObject({ id: 'material-decorator', isToolOverride: false });
	});
});
