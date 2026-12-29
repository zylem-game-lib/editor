/**
 * Local styles for the toolbar and the transform inspector.
 * Injected alongside @zylem/ui styles in the editor web component.
 *
 * The Add tool's split button and palette are `MenuButton` and `ItemPicker` from
 * @zylem/ui now, so only the glyph sizing for game-supplied icons is left here.
 */
export const addPaletteCSS = `
/* Options stay in a scrollable top row. Common tools float in two columns. */
.zylem-toolbar {
	flex-wrap: nowrap;
	width: max-content;
	max-width: 100%;
}

/*
 * Rules between tool groups are Separator from @zylem/ui. On the strip they
 * take the mode's own separator colour and sit closer to the buttons.
 */
.zylem-toolbar .zylem-separator {
	flex-shrink: 0;
	background: var(--zylem-toolbar-separator);
}

.zylem-toolbar .zylem-separator[data-orientation="vertical"] {
	margin: 0 2px;
}

.zylem-toolbar .zylem-separator[data-orientation="horizontal"] {
	margin: 2px 0;
}

/* The toolbar window's controls share this row (or column) with the buttons. */
.zylem-chrome-inline {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
	box-sizing: border-box;
	width: 100%;
	padding: 4px;
	cursor: grab;
	user-select: none;
	touch-action: none;
	/* Stay at the button row's height while docked, so a collapsed strip can shrink. */
	height: max-content;
	align-self: flex-start;
	/* Keep the measured strip at its content size instead of shrinking into
	   the dock slot, so the zone thickness can grow to match the buttons. */
	flex-shrink: 0;
}

/* Free toolbar: grab header, then a two-column tool grid. */
.zylem-chrome-inline--column {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 10px;
	width: max-content;
	max-height: calc(100dvh - var(--zylem-options-height) - 8px);
	touch-action: pan-y;
	min-height: 0;
	overflow-x: hidden;
	overflow-y: auto;
	/* Extra vertical room so the buttons clear the rounded window corners,
	   with more space under the last row. */
	padding: 12px 8px 18px;
}

.zylem-chrome-inline:not(.zylem-chrome-inline--column) .floating-panel-controls {
	margin-left: auto;
}

/* The header is the drag handle. Controls sit in one row across the window. */
.zylem-chrome-inline--column .floating-panel-controls {
	display: flex;
	flex-direction: row;
	align-items: center;
	justify-content: center;
	align-self: stretch;
	gap: 6px;
	width: 100%;
	margin: 0;
	padding: 2px 0 8px;
	border-bottom: 1px solid rgba(255, 255, 255, 0.12);
	cursor: grab;
	touch-action: none;
}

.zylem-chrome-inline--column .floating-panel-controls:active {
	cursor: grabbing;
}

.zylem-chrome-inline--column .zylem-toolbar {
	display: grid;
	grid-template-columns: repeat(2, 34px);
	gap: 0.5rem;
	justify-content: center;
}

.zylem-chrome-inline--column .zylem-toolbar :is(.zylem-separator, .zylem-mode-divider) {
	grid-column: 1 / -1;
}

/* The dock follows its measured row height, including a narrow viewport's scrollbar. */
[data-panel-id="toolbar"] {
	box-sizing: border-box;
	border: 0;
}
[data-panel-id="toolbar"] .zylem-chrome-inline {
	cursor: default;
	touch-action: auto;
}
.zylem-options-toolbar {
	flex: 1;
	min-width: 0;
	overflow-x: auto;
	overscroll-behavior-x: contain;
}
.zylem-options-toolbar > * {
	flex-shrink: 0;
}
.zylem-mode-divider {
	display: flex;
	align-items: center;
	gap: 6px;
	width: 100%;
	color: var(--zylem-color-text);
	font-family: system-ui, sans-serif;
	font-size: 10px;
	font-weight: 700;
	line-height: 14px;
	letter-spacing: 0.05em;
}
.zylem-mode-divider hr, .zylem-mode-divider::after {
	content: '';
	flex: 1;
	margin: 0;
	border: 0;
	height: 1px;
	background: currentColor;
	opacity: 0.45;
}
/* The narrow side panel leaves an 80px strip for the draggable tools. */
@media (max-width: 480px) {
	.zylem-chrome-inline--column {
		padding-inline: 3px;
		scrollbar-width: thin;
	}
	.zylem-chrome-inline--column .zylem-common-toolbar {
		grid-template-columns: 34px;
		gap: 5px;
		padding-inline: 5px;
	}
}
.zylem-chrome-inline .floating-panel-controls:empty {
	display: none;
}
.zylem-toolbar-grip {
	width: 24px;
	height: 14px;
	color: var(--zylem-color-text);
	opacity: 0.7;
}

/* Both surfaces draw from the UI theme's shade scales. Its yellow scale is gold. */
.zylem-mode-white {
	--zylem-mode-light: var(--zylem-shade-white-100);
	--zylem-mode-base: var(--zylem-shade-white-500);
	--zylem-mode-dark: var(--zylem-shade-white-900);
	--zylem-mode-ink: var(--zylem-shade-black-900);
}
.zylem-mode-brown {
	--zylem-mode-light: var(--zylem-shade-brown-100);
	--zylem-mode-base: var(--zylem-shade-brown-500);
	--zylem-mode-dark: var(--zylem-shade-brown-900);
}
.zylem-mode-gold {
	--zylem-mode-light: var(--zylem-shade-yellow-100);
	--zylem-mode-base: var(--zylem-shade-yellow-500);
	--zylem-mode-dark: var(--zylem-shade-yellow-900);
	--zylem-mode-ink: var(--zylem-shade-black-900);
}
.zylem-mode-red {
	--zylem-mode-light: var(--zylem-shade-red-100);
	--zylem-mode-base: var(--zylem-shade-red-500);
	--zylem-mode-dark: var(--zylem-shade-red-900);
}
.zylem-mode-purple {
	--zylem-mode-light: var(--zylem-shade-purple-100);
	--zylem-mode-base: var(--zylem-shade-purple-500);
	--zylem-mode-dark: var(--zylem-shade-purple-900);
}
:is(.zylem-mode-white, .zylem-mode-brown, .zylem-mode-gold, .zylem-mode-red, .zylem-mode-purple) {
	--zylem-toolbar-rail: linear-gradient(180deg, color-mix(in srgb, var(--zylem-mode-base) 52%, transparent), var(--zylem-mode-dark));
	--zylem-toolbar-border: var(--zylem-mode-base);
	--zylem-toolbar-separator: var(--zylem-mode-light);
	--zylem-toolbar-button-border: color-mix(in srgb, var(--zylem-mode-light) 65%, var(--zylem-mode-base));
	--zylem-toolbar-button-glass: linear-gradient(180deg, color-mix(in srgb, var(--zylem-mode-light) 52%, var(--zylem-mode-base)), var(--zylem-mode-base) 48%, var(--zylem-mode-dark));
	--zylem-toolbar-button-glass-hover: linear-gradient(180deg, var(--zylem-mode-light), var(--zylem-mode-base) 65%, var(--zylem-mode-dark));
	--zylem-toolbar-button-text: var(--zylem-mode-ink, white);
	--zylem-toolbar-button-text-shadow: none;
	--zylem-toolbar-glow: 0 0 10px var(--zylem-mode-base);
}

/* A pressed rim stays distinguishable even on the white mesh tools. */
.zylem-common-toolbar .zylem-mode-button:not(.zylem-mode-primary)[aria-pressed="true"],
.zylem-options-toolbar:not(.zylem-mode-primary, .zylem-mode-black) .zylem-toolbar-btn:is([data-on], [data-selected], [data-danger]) {
	color: var(--zylem-toolbar-button-text);
	border-color: var(--zylem-mode-light);
	background: var(--zylem-toolbar-button-glass-hover);
	text-shadow: none;
	box-shadow: inset 0 0 0 2px var(--zylem-mode-dark), inset 0 -4px 0 var(--zylem-mode-light);
}
.zylem-mode-button:focus-visible,
.zylem-options-toolbar .zylem-toolbar-btn:focus-visible {
	outline: 2px solid currentColor;
	outline-offset: 1px;
}

.zylem-add-tool {
	display: inline-flex;
	align-items: stretch;
}

/* Sizes the inline SVG the game's catalog supplies for the armed type. */
.zylem-add-tool__glyph {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	color: currentColor;
}

.zylem-add-tool__glyph svg {
	width: 18px;
	height: 18px;
}

/* ── Transform inspector ─────────────────────────────────────────────────── */

/*
 * X, Y, and Z stack. Three fields side by side are narrower than a value like
 * -1.50 once the stepper sits inside the input, so each axis takes the row.
 */
.zylem-property-value.zylem-transform-axes {
	display: flex;
	flex-direction: column;
	gap: 4px;
	overflow: visible;
	white-space: normal;
}

.zylem-transform-axis {
	display: grid;
	grid-template-columns: 12px minmax(0, 1fr);
	gap: 4px;
	align-items: center;
	min-width: 0;
}

.zylem-transform-axis > span {
	font-size: 10px;
	font-family: var(--zylem-font-family-mono);
	opacity: 0.65;
}

.zylem-property-value.zylem-transform-axes .zylem-field-root,
.zylem-property-value.zylem-transform-axes .zylem-numberfield-group,
.zylem-property-value.zylem-transform-axes .zylem-numberfield-input {
	width: 100%;
	min-width: 0;
}

.zylem-transform-row__field {
	width: 100%;
	min-width: 0;
	padding: 3px 5px;
	font-family: var(--zylem-font-family-mono);
	font-size: 11px;
	color: #e6edf3;
	background: rgba(255, 255, 255, 0.06);
	border: 1px solid rgba(255, 255, 255, 0.12);
	border-radius: 4px;
}

.zylem-transform-row__field:focus {
	outline: none;
	border-color: rgba(120, 180, 255, 0.55);
}

.zylem-transform-empty {
	margin: 0;
	padding: 6px 0;
	font-size: 11px;
	opacity: 0.6;
}

.zylem-transform-snap {
	display: flex;
	flex-wrap: wrap;
	gap: 10px;
	align-items: center;
	margin-top: 8px;
	padding-top: 8px;
	border-top: 1px solid rgba(255, 255, 255, 0.08);
	font-size: 11px;
}

.zylem-transform-hint {
	margin: 6px 0 0;
	font-size: 10px;
	line-height: 1.4;
	opacity: 0.5;
}

.zylem-level-settings {
	margin-bottom: 10px;
}

/* Navigation uses a single column of @zylem/ui blocks with even spacing. */
.zylem-navigation {
	display: flex;
	flex-direction: column;
	gap: 8px;
}

/* The panel is narrow, so a tool group's caption sits above its buttons. */
.zylem-navigation .zylem-tool-group {
	flex-direction: column;
	align-items: flex-start;
	gap: 4px;
}

/* The dashed card is sized for a page. In the panel it hugs its two lines. */
.zylem-navigation .zylem-empty-state {
	padding: 12px;
}

/* Level Texture: the brush preview, the library, then the UV fields. */
.zylem-texturing {
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.zylem-texturing-preview {
	display: block;
	width: 100%;
	max-width: 256px;
	aspect-ratio: 1 / 1;
	align-self: center;
	border: 1px solid rgba(150, 210, 255, 0.4);
	border-radius: 6px;
	background: rgba(6, 14, 26, 0.55);
}

.zylem-texturing-caption {
	margin: 0;
	font-size: 11px;
	text-align: center;
	opacity: 0.7;
}

/* The panel is narrow, so the library wraps instead of scrolling sideways. */
.zylem-texturing .zylem-frame-strip-row {
	flex-wrap: wrap;
	overflow: visible;
}

/* Thumbnails are scaled-down photos as often as pixel art. */
.zylem-texturing .zylem-frame-thumb-surface > img {
	image-rendering: auto;
}

.zylem-texturing .zylem-tool-group {
	flex-direction: column;
	align-items: flex-start;
	gap: 4px;
}

/* A field fills its value cell, and the cell must not clip the steppers. */
.zylem-property-value.zylem-level-field {
	overflow: visible;
	white-space: normal;
}

.zylem-property-value.zylem-level-field .zylem-field-root,
.zylem-property-value.zylem-level-field .zylem-numberfield-group,
.zylem-property-value.zylem-level-field .zylem-numberfield-input {
	width: 100%;
	min-width: 0;
}

.zylem-level-layer {
	display: flex;
	flex-direction: column;
	gap: 4px;
	margin-bottom: 10px;
}

.zylem-level-layer__head {
	display: flex;
	justify-content: space-between;
	align-items: center;
	gap: 8px;
	font-family: var(--zylem-font-family, sans-serif);
	font-size: 14px;
	font-weight: 600;
}

.zylem-level-sector {
	display: flex;
	flex-direction: column;
	gap: 2px;
	margin-top: 4px;
}

.zylem-level-sector__head {
	display: flex;
	align-items: center;
	gap: 6px;
	font-size: 11px;
}

.zylem-level-sector__name {
	flex: 1;
	min-width: 0;
	opacity: 0.8;
}

.zylem-level-sector__tint {
	flex-shrink: 0;
	width: 10px;
	height: 10px;
	border-radius: 2px;
}

.zylem-level-sector.is-hidden .zylem-level-list {
	opacity: 0.45;
}

.zylem-level-list {
	list-style: none;
	margin: 0;
	padding: 0;
	display: flex;
	flex-direction: column;
	gap: 2px;
}

.zylem-level-row {
	box-sizing: border-box;
	width: 100%;
	margin: 0;
	flex-wrap: wrap;
	gap: 6px 10px;
	align-items: baseline;
	font-size: 11px;
}

.zylem-level-row__role {
	opacity: 0.65;
}

.zylem-level-props {
	flex-basis: 100%;
	display: flex;
	flex-direction: column;
	gap: 4px;
}

.zylem-level-props__row {
	display: grid;
	grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr) auto;
	gap: 5px;
	align-items: center;
}

.zylem-level-props__add {
	padding: 3px 8px;
	font-size: 11px;
	color: inherit;
	background: rgba(255, 255, 255, 0.06);
	border: 1px solid rgba(255, 255, 255, 0.12);
	border-radius: 4px;
	cursor: pointer;
}

/* The property value's own face is declared later than .zylem-mono, so a unit
   readout needs both classes to beat it. */
.zylem-property-value.zylem-mono {
	font-family: var(--zylem-font-family-mono);
}

.zylem-tilemap-panel > .zylem-level-layer {
	margin-bottom: 0;
}

.panel-content > .zylem-tilemap-panel {
	padding: 0;
}

.zylem-tilemap-panel .zylem-property-value.zylem-mono {
	white-space: normal;
}

.zylem-tilemap-grid {
	display: grid;
	gap: 3px;
	padding: 4px;
	border-radius: 6px;
	background: rgba(0, 0, 0, 0.25);
	border: 1px solid rgba(255, 255, 255, 0.08);
	max-height: 260px;
	overflow-y: auto;
}

.zylem-tilemap-cell {
	position: relative;
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 0;
	border: 1px solid rgba(255, 255, 255, 0.1);
	border-radius: 3px;
	background: rgba(255, 255, 255, 0.04);
	cursor: pointer;
	overflow: hidden;
}

.zylem-tilemap-cell:hover {
	border-color: rgba(255, 255, 255, 0.4);
}

.zylem-tilemap-cell.is-selected {
	border-color: #38bdf8;
	box-shadow: 0 0 0 1px #38bdf8 inset;
}

.zylem-tilemap-cell.is-solid {
	border-color: rgba(56, 189, 248, 0.75);
}

.zylem-tilemap-cell.is-oneway {
	border-color: rgba(245, 158, 11, 0.85);
}

.zylem-tilemap-cell__sprite {
	display: block;
	width: 100%;
	height: 100%;
	image-rendering: pixelated;
}

.zylem-tilemap-cell__badge {
	position: absolute;
	right: 1px;
	bottom: 1px;
	padding: 0 3px;
	font-size: 9px;
	font-weight: 700;
	line-height: 1.3;
	border-radius: 2px;
	color: #090d16;
	pointer-events: none;
}

.zylem-tilemap-cell__badge.is-solid {
	background: #38bdf8;
}

.zylem-tilemap-cell__badge.is-oneway {
	background: #f59e0b;
}

.zylem-tilemap-brush-bar .zylem-tool-group-label {
	display: none;
}

.zylem-tilemap-brush-preview {
	flex-shrink: 0;
	width: 42px;
	height: 42px;
	border-radius: 4px;
	border: 1px solid rgba(255, 255, 255, 0.18);
	background: rgba(0, 0, 0, 0.35);
	overflow: hidden;
}

.zylem-tilemap-layer-item {
	display: flex;
	flex-direction: column;
	gap: 4px;
}

.zylem-tilemap-layer-controls {
	display: grid;
	grid-template-columns: auto minmax(0, 1fr) repeat(3, auto);
	align-items: center;
	gap: 4px;
	padding: 0 4px 4px;
}

.zylem-tilemap-inspector {
	display: flex;
	flex-direction: column;
	gap: 6px;
	margin-top: 6px;
	padding-top: 6px;
	border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.parallax-row {
	display: grid;
	grid-template-columns: minmax(0, 1fr) repeat(4, auto);
	align-items: center;
	gap: 2px;
}

.parallax-row .parallax-item {
	display: flex;
	align-items: center;
	gap: 6px;
	min-width: 0;
	padding: 5px;
}

.parallax-item > span:last-child {
	min-width: 0;
	text-align: left;
}

.parallax-item strong, .parallax-item small {
	display: block;
	overflow: hidden;
	white-space: nowrap;
	text-overflow: ellipsis;
}

.parallax-item small {
	font-size: 10px;
	opacity: 0.75;
	font-variant-numeric: tabular-nums;
}

.parallax-thumb {
	flex: none;
	display: grid;
	place-items: center;
	width: 36px;
	height: 30px;
	border-radius: 3px;
	overflow: hidden;
	background: rgba(0, 0, 0, 0.25);
}

.parallax-thumb img {
	width: 100%;
	height: 100%;
	object-fit: contain;
}

.parallax-row .zylem-button[data-size="icon"] {
	width: 23px;
	min-width: 0;
	height: 26px;
	padding: 0;
}

.parallax-fields {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 10px;
}

.parallax-axis, .parallax-source {
	display: flex;
	flex-direction: column;
	gap: 8px;
	min-width: 0;
}

.parallax-source {
	padding: 9px;
	border: 1px solid rgba(150, 210, 255, 0.25);
	background: rgba(6, 14, 26, 0.4);
	border-radius: 6px;
}

.parallax-actions {
	display: flex;
	justify-content: flex-end;
	gap: 6px;
}

.parallax-hint {
	margin: 3px 0;
	font-family: var(--zylem-font-family, sans-serif);
	font-size: 12px;
	line-height: 1.45;
	opacity: 0.78;
}

.zylem-tilemap-vertices {
	display: flex;
	flex-direction: column;
	gap: 4px;
}

.zylem-tilemap-vertex-row {
	display: grid;
	grid-template-columns: 24px repeat(2, minmax(0, 1fr)) auto;
	gap: 4px;
	align-items: center;
	font-size: 11px;
}
`;
