/**
 * Local styles for the tabbed Console & Bridge bottom dock window.
 * Injected alongside @zylem/ui styles in the editor web component.
 */
export const bottomDockCSS = `
.zylem-bottom-dock {
	position: fixed;
	left: 0;
	right: 0;
	bottom: 0;
	box-sizing: border-box;
	display: flex;
	flex-direction: column;
	pointer-events: auto;
}

.zylem-bottom-dock__panel {
	position: relative;
	width: 100%;
	height: 100%;
	border-radius: 0;
	border-left: none;
	border-right: none;
	border-bottom: none;
}

.zylem-bottom-dock__shell {
	display: flex;
	flex-direction: column;
	min-height: 0;
	height: 100%;
}

.zylem-bottom-dock__resize {
	position: absolute;
	top: 0;
	left: 0;
	right: 0;
	height: 5px;
	cursor: row-resize;
	z-index: 3;
	transition: background var(--zylem-motion-fast, 120ms) var(--zylem-motion-ease-out, ease-out);
}

.zylem-bottom-dock__resize:hover,
.zylem-bottom-dock__resize:active {
	background: rgba(97, 166, 232, 0.35);
}

.zylem-bottom-dock__tabs {
	display: flex;
	flex-direction: column;
	flex: 1;
	min-height: 0;
}

.zylem-bottom-dock__bar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
	min-height: 34px;
	padding-right: 8px;
	background: var(--zylem-material-glossy-bar);
	border-bottom: 1px solid rgba(5, 18, 32, 0.85);
	box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.45);
	flex-shrink: 0;
}

.zylem-bottom-dock__tablist {
	flex: 1;
	min-width: 0;
	border-bottom: none;
	background: transparent;
}

.zylem-bottom-dock__content {
	flex: 1;
	min-height: 0;
	overflow-y: auto;
	overflow-x: hidden;
	display: flex;
	flex-direction: column;
}

.zylem-bottom-dock__content .zylem-console {
	flex: 1;
	min-height: 0;
}
`;
