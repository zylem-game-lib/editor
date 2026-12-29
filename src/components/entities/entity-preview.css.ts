/**
 * Local styles for entity list thumbnails and AABB dimension rulers.
 * Injected alongside @zylem/ui styles in the editor web component.
 */
export const entityPreviewCSS = `
.panel-content .zylem-section {
	padding: 0 10px 10px;
	box-sizing: border-box;
}

.panel-content .zylem-section-title {
	margin: 8px 0 10px;
}

.entity-grid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
	gap: 16px;
	padding: 0;
	margin: 0;
}

.entity-grid-item {
	box-sizing: border-box;
	min-width: 0;
	width: 100%;
	display: flex;
	flex-direction: column;
	align-items: stretch;
	gap: 0;
	padding: 6px;
	margin: 0;
	border: 1px solid color-mix(in srgb, var(--zylem-color-border, #444) 80%, transparent);
	border-radius: 6px;
	background: color-mix(in srgb, var(--zylem-color-surface, #2a2a2a) 90%, transparent);
	color: inherit;
	cursor: pointer;
	text-align: left;
}

.entity-grid-item:hover {
	border-color: var(--zylem-color-accent, #6ea8fe);
}

.entity-grid-item:focus-visible {
	outline: 2px solid var(--zylem-color-accent, #6ea8fe);
	outline-offset: 1px;
}

.placement-grid {
	grid-template-columns: repeat(auto-fill, minmax(min(94px, 100%), 1fr));
	gap: 8px;
	margin: 4px 0;
}

.placement-grid > .placement-card {
	aspect-ratio: auto;
	height: auto;
	padding: 5px;
	gap: 5px;
	font-family: var(--zylem-font-family, sans-serif);
}

.placement-card:hover,
.placement-card:focus-visible {
	border-color: #7dd3fc;
	outline-color: #7dd3fc;
}

.placement-card[aria-pressed="true"] {
	border-color: #38bdf8;
	box-shadow: inset 0 0 0 1px #38bdf8;
	background: color-mix(in srgb, #38bdf8 18%, var(--zylem-color-surface, #172335));
}

.placement-detail {
	display: block;
	flex-shrink: 0;
	font-size: 11px;
	line-height: 1.3;
	color: var(--zylem-color-text-muted, #bbc7d6);
	text-align: center;
	white-space: nowrap;
	text-overflow: ellipsis;
	overflow: hidden;
}

.placement-card[data-placement-kind="zone"] .entity-thumbnail-frame,
.placement-card[data-placement-kind="spawn"] .entity-thumbnail-frame {
	background-color: #202b38;
	background-image:
		linear-gradient(#ffffff0a 1px, transparent 1px),
		linear-gradient(90deg, #ffffff0a 1px, transparent 1px);
	background-size: 12px 12px;
	background-position: center;
}

.placement-marker {
	position: absolute;
	top: 10%;
	left: 17%;
	width: 66%;
	height: 54%;
	overflow: visible;
	pointer-events: none;
}

.placement-zone > * {
	fill: #3ddc97;
	stroke: #3ddc97;
	stroke-width: 1.75;
	stroke-linejoin: round;
	vector-effect: non-scaling-stroke;
}

.placement-catalog-icon {
	filter: brightness(0) invert(1);
}

.entity-thumbnail {
	width: 100%;
	min-width: 0;
}

.entity-thumbnail-frame {
	position: relative;
	width: 100%;
	min-width: 0;
	aspect-ratio: 1;
	overflow: hidden;
	border-radius: 4px;
	background: #3a3a3a;
	display: flex;
	align-items: center;
	justify-content: center;
}

.entity-thumbnail-image {
	width: 100%;
	height: 100%;
	object-fit: cover;
	display: block;
	pointer-events: none;
}

.entity-thumbnail-frame .entity-icon {
	width: 40%;
	height: 40%;
	opacity: 0.75;
}

.entity-grid-name {
	position: absolute;
	left: 0;
	right: 0;
	bottom: 0;
	z-index: 2;
	display: block;
	padding: 4px 6px;
	font-size: 11px;
	line-height: 1.2;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	text-align: center;
	color: rgba(255, 255, 255, 0.95);
	background: rgba(0, 0, 0, 0.45);
	pointer-events: none;
}

.entity-ruler {
	position: absolute;
	pointer-events: none;
	color: rgba(255, 255, 255, 0.9);
	font-family: var(--zylem-font-family-mono);
	font-size: 9px;
	line-height: 1;
	font-variant-numeric: tabular-nums;
	opacity: 0;
	transition: opacity 120ms ease;
}

.entity-ruler-depth {
	position: absolute;
	top: 2px;
	right: 3px;
	z-index: 1;
	font-family: var(--zylem-font-family-mono);
	font-size: 9px;
	line-height: 1;
	padding: 1px 3px;
	border-radius: 2px;
	background: rgba(0, 0, 0, 0.45);
	color: rgba(255, 255, 255, 0.85);
	font-variant-numeric: tabular-nums;
	opacity: 0;
	transition: opacity 120ms ease;
}

.entity-grid-item:hover .entity-ruler,
.entity-grid-item:hover .entity-ruler-depth,
.entity-grid-item:focus-within .entity-ruler,
.entity-grid-item:focus-within .entity-ruler-depth {
	opacity: 1;
}

.entity-ruler-bottom {
	left: 10px;
	right: 4px;
	/* Sit above the name caption so both stay readable on hover */
	bottom: 22px;
	height: 12px;
	display: flex;
	align-items: flex-end;
	justify-content: center;
}

.entity-ruler-side {
	top: 4px;
	bottom: 36px;
	left: 1px;
	width: 12px;
	display: flex;
	align-items: center;
	justify-content: center;
}

.entity-ruler-ticks {
	position: absolute;
	inset: 0;
	border: 0 solid rgba(255, 255, 255, 0.55);
	pointer-events: none;
}

.entity-ruler-bottom .entity-ruler-ticks {
	border-top-width: 1px;
	border-left-width: 1px;
	border-right-width: 1px;
	height: 4px;
	bottom: 0;
	top: auto;
	background-image: repeating-linear-gradient(
		to right,
		rgba(255, 255, 255, 0.55) 0,
		rgba(255, 255, 255, 0.55) 1px,
		transparent 1px,
		transparent 6px
	);
	background-size: 6px 3px;
	background-repeat: repeat-x;
	background-position: top left;
}

.entity-ruler-side .entity-ruler-ticks {
	border-right-width: 1px;
	border-top-width: 1px;
	border-bottom-width: 1px;
	width: 4px;
	left: 0;
	right: auto;
	background-image: repeating-linear-gradient(
		to bottom,
		rgba(255, 255, 255, 0.55) 0,
		rgba(255, 255, 255, 0.55) 1px,
		transparent 1px,
		transparent 6px
	);
	background-size: 3px 6px;
	background-repeat: repeat-y;
	background-position: top right;
}

.entity-ruler-label {
	position: relative;
	z-index: 1;
	padding: 0 2px;
	background: rgba(0, 0, 0, 0.45);
	border-radius: 2px;
}

.entity-ruler-side .entity-ruler-label {
	writing-mode: vertical-rl;
	transform: rotate(180deg);
}
`;
