import { describe, expect, it } from 'vitest';
import {
	resolveSidePanelView,
	type SidePanelContext,
} from '../../src/components/editor-panel/context-view';

const baseContext = (overrides: Partial<SidePanelContext> = {}): SidePanelContext => ({
	mode: 'stage-editor',
	tool: 'none',
	navigationTool: 'none',
	placement: null,
	elementMode: 'object',
	...overrides,
});

describe('resolveSidePanelView', () => {
	it('returns each mode default view when no overriding tool is active', () => {
		expect(resolveSidePanelView(baseContext({ mode: 'game-preview' }))).toEqual({
			id: 'game',
			title: 'Game',
			isToolOverride: false,
			modeLabel: 'Game Preview',
		});
		expect(resolveSidePanelView(baseContext({ mode: 'stage-editor' }))).toEqual({
			id: 'stage',
			title: 'Stage',
			isToolOverride: false,
			modeLabel: 'Stage Editor',
		});
		expect(resolveSidePanelView(baseContext({ mode: 'level-builder-mesh' }))).toEqual({
			id: 'level-mesh',
			title: 'Level Mesh',
			isToolOverride: false,
			modeLabel: 'Level Mesh',
		});
		expect(resolveSidePanelView(baseContext({ mode: 'level-builder-navigation' }))).toEqual({
			id: 'navigation',
			title: 'Map Navigation',
			isToolOverride: false,
			modeLabel: 'Map Navigation',
		});
		expect(resolveSidePanelView(baseContext({ mode: 'level-builder-decoration' }))).toEqual({
			id: 'decoration',
			title: 'Decoration',
			isToolOverride: false,
			modeLabel: 'Decoration',
		});
		expect(resolveSidePanelView(baseContext({ mode: 'hud-view' }))).toEqual({
			id: 'hud',
			title: 'HUD Creator',
			isToolOverride: false,
			modeLabel: 'HUD Creator',
		});
		expect(resolveSidePanelView(baseContext({ mode: 'entity-editor' }))).toEqual({
			id: 'entity-inspector',
			title: 'Entity Inspector',
			isToolOverride: false,
			modeLabel: 'Entity Inspector',
		});
	});

	it('keeps the mode default view for select and delete tools', () => {
		expect(
			resolveSidePanelView(baseContext({ mode: 'stage-editor', tool: 'select' }))
		).toMatchObject({ id: 'stage', isToolOverride: false });
		expect(
			resolveSidePanelView(baseContext({ mode: 'level-builder-mesh', tool: 'delete' }))
		).toMatchObject({ id: 'level-mesh', isToolOverride: false });
	});

	it('overrides any mode default with Transform when a gizmo tool is active', () => {
		for (const tool of ['translate', 'rotate', 'scale'] as const) {
			expect(resolveSidePanelView(baseContext({ mode: 'stage-editor', tool }))).toMatchObject({
				id: 'transform',
				title: 'Transform',
				isToolOverride: true,
				modeLabel: 'Stage Editor',
			});
		}
	});

	it('overrides level-builder-mesh with Draw Brush, Terrain Brush, and Mesh Elements views', () => {
		expect(
			resolveSidePanelView(baseContext({ mode: 'level-builder-mesh', tool: 'brush' }))
		).toMatchObject({ id: 'draw-brush', title: 'Draw Brush', isToolOverride: true });

		for (const tool of ['terrain-plane', 'terrain-raise', 'terrain-lower'] as const) {
			expect(resolveSidePanelView(baseContext({ mode: 'level-builder-mesh', tool }))).toMatchObject(
				{ id: 'terrain-brush', title: 'Terrain Brush', isToolOverride: true }
			);
		}

		expect(
			resolveSidePanelView(baseContext({ mode: 'level-builder-mesh', tool: 'clip' }))
		).toMatchObject({ id: 'mesh-elements', title: 'Clip Brush', isToolOverride: true });
		expect(
			resolveSidePanelView(
				baseContext({ mode: 'level-builder-mesh', tool: 'shear', elementMode: 'face' })
			)
		).toMatchObject({ id: 'mesh-elements', title: 'Shear Face', isToolOverride: true });
		expect(
			resolveSidePanelView(
				baseContext({ mode: 'level-builder-mesh', tool: 'select', elementMode: 'vertex' })
			)
		).toMatchObject({ id: 'mesh-elements', title: 'Vertex Mode', isToolOverride: true });
	});

	it('overrides Map Navigation with Terrain Tags, Navigation Tool, and Level Placement views', () => {
		expect(
			resolveSidePanelView(baseContext({ mode: 'level-builder-navigation', tool: 'terrain-tag' }))
		).toMatchObject({ id: 'terrain-tag', title: 'Terrain Tags', isToolOverride: true });

		expect(
			resolveSidePanelView(
				baseContext({ mode: 'level-builder-navigation', navigationTool: 'obstacle' })
			)
		).toMatchObject({ id: 'navigation-tool', title: 'Obstacle Volume', isToolOverride: true });

		expect(
			resolveSidePanelView(
				baseContext({ mode: 'level-builder-navigation', navigationTool: 'link' })
			)
		).toMatchObject({ id: 'navigation-tool', title: 'Traversal Link', isToolOverride: true });

		expect(
			resolveSidePanelView(
				baseContext({ mode: 'level-builder-navigation', navigationTool: 'path' })
			)
		).toMatchObject({ id: 'navigation-tool', title: 'Test Path', isToolOverride: true });

		expect(
			resolveSidePanelView(
				baseContext({
					mode: 'level-builder-navigation',
					tool: 'add',
					placement: { kind: 'spawn' },
				})
			)
		).toMatchObject({ id: 'level-placement', title: 'Place Spawn', isToolOverride: true });

		expect(
			resolveSidePanelView(
				baseContext({
					mode: 'level-builder-navigation',
					tool: 'add',
					placement: { kind: 'trigger', size: { x: 2, y: 2, z: 2 } },
				})
			)
		).toMatchObject({ id: 'level-placement', title: 'Place Trigger', isToolOverride: true });
	});

	it('overrides Decoration with UV Brush when paint is armed and keeps default for doodad add', () => {
		expect(
			resolveSidePanelView(baseContext({ mode: 'level-builder-decoration', tool: 'paint' }))
		).toMatchObject({ id: 'uv-brush', title: 'UV Brush', isToolOverride: true });

		expect(
			resolveSidePanelView(
				baseContext({
					mode: 'level-builder-decoration',
					tool: 'add',
					placement: { kind: 'doodad', typeId: 'crate' },
				})
			)
		).toMatchObject({ id: 'decoration', isToolOverride: false });
	});
});
