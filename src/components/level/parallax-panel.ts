import { createStore } from 'solid-js/store';
import { setSidePanelCollapsed } from '../editor-store';

/** A toolbar click can open an unmounted accordion, so the panel owns the focus request. */
const [parallaxPanel, setPanel] = createStore<{
	sections: string[];
	focus: 'x' | 'y' | null;
}>({ sections: ['brush'], focus: null });

export { parallaxPanel };

export function setTilePanelSections(sections: string[]): void {
	setPanel('sections', sections);
}

export function openParallaxPanel(axis: 'x' | 'y'): void {
	setSidePanelCollapsed(false);
	if (!parallaxPanel.sections.includes('parallax')) {
		setTilePanelSections([...parallaxPanel.sections, 'parallax']);
	}
	setPanel('focus', axis);
}

export function clearParallaxFocus(): void {
	setPanel('focus', null);
}
