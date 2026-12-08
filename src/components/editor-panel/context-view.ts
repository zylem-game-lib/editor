/**
 * Contextual sidepanel view resolution.
 *
 * The active mode dictates a default sidepanel view, and an active tool
 * within the mode can override it with a focused tool view. Kept pure and
 * DOM-free so every mode/tool combination is unit-tested directly.
 */

import type { LevelElementMode, LevelPlacementArm, NavigationTool } from '@zylem/bridge';
import { type HarnessModeId, harnessModeProfile } from '../../dev/harness-modes';
import type { DebugTools } from '../entities/entities-state';

export type ModeDefaultViewId =
	| 'game'
	| 'stage'
	| 'level-mesh'
	| 'navigation'
	| 'decoration'
	| 'hud'
	| 'entity-inspector';

export type ToolOverrideViewId =
	| 'transform'
	| 'draw-brush'
	| 'terrain-brush'
	| 'uv-brush'
	| 'terrain-tag'
	| 'navigation-tool'
	| 'level-placement'
	| 'mesh-elements';

export type SidePanelViewId = ModeDefaultViewId | ToolOverrideViewId;

export interface SidePanelContext {
	mode: HarnessModeId;
	tool: DebugTools;
	navigationTool: NavigationTool;
	placement: LevelPlacementArm | null;
	elementMode: LevelElementMode;
}

export interface SidePanelViewDescriptor {
	id: SidePanelViewId;
	title: string;
	/** True when an armed tool is overriding the active mode's default view. */
	isToolOverride: boolean;
	/** Display label of the active mode. */
	modeLabel: string;
}

const MODE_DEFAULT_VIEWS: Record<HarnessModeId, { id: ModeDefaultViewId; title: string }> = {
	'game-preview': { id: 'game', title: 'Game' },
	'stage-editor': { id: 'stage', title: 'Stage' },
	'level-builder-mesh': { id: 'level-mesh', title: 'Level Mesh' },
	'level-builder-navigation': { id: 'navigation', title: 'Map Navigation' },
	'level-builder-decoration': { id: 'decoration', title: 'Decoration' },
	'hud-view': { id: 'hud', title: 'HUD Creator' },
	'entity-editor': { id: 'entity-inspector', title: 'Entity Inspector' },
};

const TRANSFORM_TOOLS = new Set<DebugTools>(['translate', 'rotate', 'scale']);
const TERRAIN_SCULPT_TOOLS = new Set<DebugTools>([
	'terrain-plane',
	'terrain-raise',
	'terrain-lower',
]);

function resolveToolOverride(
	ctx: SidePanelContext
): { id: ToolOverrideViewId; title: string } | null {
	if (TRANSFORM_TOOLS.has(ctx.tool)) {
		return { id: 'transform', title: 'Transform' };
	}
	if (TERRAIN_SCULPT_TOOLS.has(ctx.tool)) {
		return { id: 'terrain-brush', title: 'Terrain Brush' };
	}
	if (ctx.tool === 'terrain-tag') {
		return { id: 'terrain-tag', title: 'Terrain Tags' };
	}
	if (ctx.tool === 'paint') {
		return { id: 'uv-brush', title: 'UV Brush' };
	}
	if (ctx.tool === 'brush') {
		return { id: 'draw-brush', title: 'Draw Brush' };
	}
	if (ctx.navigationTool !== 'none') {
		const titles: Record<Exclude<NavigationTool, 'none'>, string> = {
			obstacle: 'Obstacle Volume',
			link: 'Traversal Link',
			path: 'Test Path',
		};
		return { id: 'navigation-tool', title: titles[ctx.navigationTool] };
	}
	if (
		ctx.tool === 'add' &&
		(ctx.placement?.kind === 'spawn' || ctx.placement?.kind === 'trigger')
	) {
		return {
			id: 'level-placement',
			title: ctx.placement.kind === 'spawn' ? 'Place Spawn' : 'Place Trigger',
		};
	}
	if (ctx.mode === 'level-builder-mesh') {
		if (ctx.tool === 'clip') return { id: 'mesh-elements', title: 'Clip Brush' };
		if (ctx.tool === 'shear') return { id: 'mesh-elements', title: 'Shear Face' };
		if (ctx.elementMode !== 'object') {
			const labels: Record<Exclude<LevelElementMode, 'object'>, string> = {
				vertex: 'Vertex Mode',
				edge: 'Edge Mode',
				face: 'Face Mode',
			};
			return { id: 'mesh-elements', title: labels[ctx.elementMode] };
		}
	}
	return null;
}

/** Resolve which view the contextual sidepanel renders for the current mode and tool. */
export function resolveSidePanelView(ctx: SidePanelContext): SidePanelViewDescriptor {
	const modeLabel = harnessModeProfile(ctx.mode).label;
	const override = resolveToolOverride(ctx);
	if (override) {
		return {
			id: override.id,
			title: override.title,
			isToolOverride: true,
			modeLabel,
		};
	}
	const fallback = MODE_DEFAULT_VIEWS[ctx.mode];
	return {
		id: fallback.id,
		title: fallback.title,
		isToolOverride: false,
		modeLabel,
	};
}
