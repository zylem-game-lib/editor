/**
 * Local styles for the fixed right slideout contextual sidepanel.
 * Injected alongside @zylem/ui styles in the editor web component.
 */
export const sidePanelCSS = `
.zylem-editor-sidepanel {
	position: fixed;
	right: 0;
	box-sizing: border-box;
	display: flex;
	flex-direction: column;
	overflow: visible;
	pointer-events: auto;
	transform: translateX(0);
	transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}

.zylem-editor-sidepanel--collapsed {
	transform: translateX(100%);
}

.zylem-editor-sidepanel--resizing {
	transition: none;
}

.zylem-editor-sidepanel__panel {
	position: relative;
	width: 100%;
	height: 100%;
	border-radius: 0;
	border-right: none;
	border-top: none;
}

.zylem-editor-sidepanel--collapsed .zylem-editor-sidepanel__panel {
	pointer-events: none;
}

.zylem-editor-sidepanel__shell {
	display: flex;
	flex-direction: column;
	min-height: 0;
	height: 100%;
}

.zylem-editor-sidepanel__body {
	flex: 1;
	min-height: 0;
	overflow-y: auto;
	overflow-x: hidden;
	display: flex;
	flex-direction: column;
}

.zylem-editor-sidepanel__resize {
	position: absolute;
	top: 0;
	left: 0;
	bottom: 0;
	width: 5px;
	cursor: col-resize;
	z-index: 3;
	transition: background var(--zylem-motion-fast, 120ms) var(--zylem-motion-ease-out, ease-out);
}

.zylem-editor-sidepanel__resize:hover,
.zylem-editor-sidepanel__resize:active {
	background: rgba(97, 166, 232, 0.35);
}

.zylem-editor-sidepanel__edge-tab {
	position: absolute;
	right: 100%;
	top: 50%;
	transform: translateY(-50%);
	width: 22px;
	height: 52px;
	padding: 0;
	display: flex;
	align-items: center;
	justify-content: center;
	background: var(--zylem-material-glass-panel-dark, rgba(10, 22, 38, 0.92));
	border: 1px solid rgba(97, 166, 232, 0.38);
	border-right: none;
	border-radius: var(--zylem-radius-control, 6px) 0 0 var(--zylem-radius-control, 6px);
	color: var(--zylem-color-primary, #61a6e8);
	cursor: pointer;
	pointer-events: auto;
	backdrop-filter: blur(var(--zylem-effect-blur-sm, 8px)) saturate(1.1);
	box-shadow: -2px 0 12px rgba(0, 0, 0, 0.35);
	transition:
		background var(--zylem-motion-fast, 120ms) var(--zylem-motion-ease-out, ease-out),
		color var(--zylem-motion-fast, 120ms) var(--zylem-motion-ease-out, ease-out),
		border-color var(--zylem-motion-fast, 120ms) var(--zylem-motion-ease-out, ease-out),
		box-shadow var(--zylem-motion-fast, 120ms) var(--zylem-motion-ease-out, ease-out);
}

.zylem-editor-sidepanel__edge-tab:hover,
.zylem-editor-sidepanel__edge-tab:focus-visible {
	background: rgba(18, 42, 68, 0.94);
	border-color: rgba(150, 210, 255, 0.65);
	color: #f4faff;
	box-shadow: var(--zylem-effect-glow-primary, 0 0 12px rgba(97, 166, 232, 0.35));
	outline: none;
}
`;
