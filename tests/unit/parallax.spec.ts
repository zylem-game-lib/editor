import { getZylemBridge, type LevelDocument } from '@zylem/bridge';
import { beforeEach, describe, expect, it } from 'vitest';
import { createLevelDocument } from '../../src/components/level/level-document';
import {
	addParallaxLayer,
	levelHasUnsavedChanges,
	levelState,
	loadLevelDocument,
	markLevelSaved,
	moveParallaxLayer,
	redoLevel,
	removeParallaxLayer,
	resetLevelEditor,
	setLevelPlaying,
	setLevelShown,
	snapshotLevelDocument,
	undoLevel,
	updateParallaxLayer,
} from '../../src/components/level/level-state';
import {
	clearParallaxFocus,
	openParallaxPanel,
	parallaxPanel,
	setTilePanelSections,
} from '../../src/components/level/parallax-panel';

function sky() {
	const id = addParallaxLayer('/sky.png', 'Sky', 1024, 256);
	if (!id) throw new Error('Expected a sky layer');
	return id;
}
const upload = 'data:image/png;base64,AA==';

beforeEach(() => {
	resetLevelEditor();
	getZylemBridge().channel.reset();
});

describe('parallax layer edits', () => {
	it('stores original images, separates background selection, and undoes a whole operation at once', () => {
		const initial = createLevelDocument();
		initial.entities.push({ id: 'start', name: 'Start', typeId: 'spawn', pose: {}, props: {} });
		loadLevelDocument(initial);
		levelState.selectedIds = ['start'];
		const brush = { ...levelState.tileBrush };
		const first = sky();
		expect(levelState.document.parallaxLayers).toEqual([
			{
				id: first,
				image: '/sky.png',
				name: 'Sky',
				factorX: 0.5,
				factorY: 1,
				x: 0,
				y: 0,
				visible: true,
				opacity: 1,
				tileWidth: 32,
				tileHeight: 8,
				repeatX: 'repeat',
				repeatY: 'none',
			},
		]);
		const second = addParallaxLayer(upload, 'Ridge', 960, 160);
		if (!second) throw new Error('Expected a ridge layer');
		expect(levelState.selectedParallaxId).toBe(second);
		expect(moveParallaxLayer(second, -1)).toBe(true);
		expect(levelState.document.parallaxLayers?.map((layer) => layer.image)).toEqual([
			upload,
			'/sky.png',
		]);
		expect(levelState.selectedParallaxId).toBe(second);
		expect(removeParallaxLayer(second)).toBe(true);
		expect(levelState.selectedParallaxId).toBe(first);
		expect(levelState.undoDepth).toBe(4);
		expect(undoLevel()).toBe(true);
		expect(levelState.selectedParallaxId).toBe(second);
		expect(levelState.document.parallaxLayers?.[0].image).toBe(upload);
		expect(redoLevel()).toBe(true);
		expect(levelState.selectedParallaxId).toBe(first);
		expect(levelState.selectedIds).toEqual(['start']);
		expect(levelState.tileBrush).toEqual(brush);
		expect(removeParallaxLayer(first)).toBe(true);
		expect(snapshotLevelDocument().document).toEqual(initial);
		expect(levelHasUnsavedChanges()).toBe(false);
	});

	it('scales from the tilemap and retains image bounds and settings across replacements and saves', () => {
		const doc = createLevelDocument();
		doc.tilemap = {
			source: 'map',
			pixelsPerUnit: 16,
			tileWidth: 16,
			tileHeight: 16,
			renderOrder: 'right-down',
			atlases: [],
			layers: [],
			collision: [],
		};
		loadLevelDocument(doc);
		const id = sky();
		const settings = {
			name: 'Clouds',
			x: -2,
			y: 3,
			repeatX: 'mirror',
			repeatY: 'repeat',
			opacity: 0.4,
			visible: false,
			factorX: 0,
			factorY: -0.2,
		} as const;
		expect(updateParallaxLayer(id, settings)).toBe(true);
		markLevelSaved();
		expect(updateParallaxLayer(id, { image: upload })).toBe(true);
		expect(levelHasUnsavedChanges()).toBe(true);
		const { document } = snapshotLevelDocument();
		expect(document.parallaxLayers?.[0]).toMatchObject({
			...settings,
			id,
			tileWidth: 64,
			tileHeight: 16,
			image: upload,
		});
		undoLevel();
		expect(levelHasUnsavedChanges()).toBe(false);
		expect(levelState.document.parallaxLayers?.[0].image).toBe('/sky.png');
		expect(document.tilemap).toEqual(doc.tilemap);
		loadLevelDocument(document);
		if (!document.parallaxLayers) throw new Error('Missing layers');
		document.parallaxLayers[0].x = 99;
		expect(levelState.document.parallaxLayers?.[0].x).toBe(-2);
		expect(levelState.selectedParallaxId).toBe(id);
		expect(levelState.undoDepth).toBe(0);
		expect(sky()).not.toBe(id);
	});

	it('rejects invalid and unchanged operations without creating undo steps', () => {
		expect(addParallaxLayer('', 'Bad', 32, 32)).toBeNull();
		expect(addParallaxLayer('a.png', 'Bad', 0, 32)).toBeNull();
		const id = sky();
		for (const patch of [
			{ factorX: NaN },
			{ tileHeight: 0 },
			{ tileWidth: -1 },
			{ x: Infinity },
			{ image: ' ' },
			{ name: ' ' },
			{ factorX: 0.5 },
		]) {
			expect(updateParallaxLayer(id, patch)).toBe(false);
		}
		expect(moveParallaxLayer(id, 1)).toBe(false);
		expect(moveParallaxLayer(id, -1)).toBe(false);
		expect(removeParallaxLayer('unknown')).toBe(false);
		expect(levelState.undoDepth).toBe(1);
	});

	it('plays a background-only level and restores it as a 2D document', () => {
		sky();
		const { document } = snapshotLevelDocument();
		resetLevelEditor();
		setLevelPlaying(true);
		setLevelShown(true);
		const played: LevelDocument[] = [];
		const off = getZylemBridge().channel.on('level:play', (payload) =>
			played.push(payload.document)
		);
		loadLevelDocument(document);
		off();
		expect(played).toEqual([document]);
		expect(levelState.authoringDimension).toBe('2d');
		expect(levelState.selectedParallaxId).toBe(document.parallaxLayers?.[0].id);
	});

	it('opens the requested axis without closing other sections or adding history', () => {
		setTilePanelSections(['layers']);
		openParallaxPanel('x');
		expect(parallaxPanel.focus).toBe('x');
		openParallaxPanel('y');
		expect(parallaxPanel.focus).toBe('y');
		expect([...parallaxPanel.sections]).toEqual(['layers', 'parallax']);
		clearParallaxFocus();
		expect(parallaxPanel.focus).toBeNull();
		expect(levelState.undoDepth).toBe(0);
	});
});
