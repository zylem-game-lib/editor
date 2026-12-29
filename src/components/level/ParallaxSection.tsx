import type { LevelParallaxLayer } from '@zylem/bridge';
import {
	Badge,
	Button,
	Callout,
	NumberField,
	PropertyList,
	Select,
	SidebarItem,
	TextField,
} from '@zylem/ui/components';
import ArrowDown from 'lucide-solid/icons/arrow-down';
import ArrowUp from 'lucide-solid/icons/arrow-up';
import Eye from 'lucide-solid/icons/eye';
import EyeOff from 'lucide-solid/icons/eye-off';
import ImageOff from 'lucide-solid/icons/image-off';
import Plus from 'lucide-solid/icons/plus';
import Trash from 'lucide-solid/icons/trash';
import Upload from 'lucide-solid/icons/upload';
import { type Component, createEffect, createSignal, For, onCleanup, Show } from 'solid-js';
import { PropertyRow } from '../common/PropertyRow';
import { loadImage, readAsDataUrl, TEXTURE_FILE_TYPES } from '../texturing/texture-image';
import {
	addParallaxLayer,
	levelState,
	levelStore,
	moveParallaxLayer,
	removeParallaxLayer,
	updateParallaxLayer,
} from './level-state';
import { clearParallaxFocus, parallaxPanel } from './parallax-panel';

const REPEAT_OPTIONS = [
	{ value: 'none', label: 'None' },
	{ value: 'repeat', label: 'Repeat' },
	{ value: 'mirror', label: 'Mirror' },
];

/** Decode before committing so a failed replacement leaves the previous artwork intact. */
const ImagePicker: Component<{ layer?: LevelParallaxLayer; close: () => void }> = (props) => {
	let picker!: HTMLInputElement;
	const [path, setPath] = createSignal(
		props.layer?.image.startsWith('data:') ? '' : (props.layer?.image ?? '')
	);
	const [busy, setBusy] = createSignal(false);
	const [error, setError] = createSignal('');
	let disposed = false;
	onCleanup(() => {
		disposed = true;
	});

	const submit = async (file?: File) => {
		if (busy() || (!file && !path().trim())) return;
		const before = levelState.document;
		const target = props.layer?.id;
		setBusy(true);
		setError('');
		try {
			const image = file ? await readAsDataUrl(file) : path().trim();
			const decoded = await loadImage(image, 'anonymous');
			if (!decoded.naturalWidth || !decoded.naturalHeight) throw new Error('Empty image');
			if (disposed) return;
			if (levelState.document !== before) {
				setError('The level changed while loading. Choose the image again.');
				return;
			}
			if (target) {
				updateParallaxLayer(target, { image }, 'Replace parallax image');
			} else {
				const filename = file?.name ?? image.split(/[?#]/)[0].split('/').pop() ?? '';
				const name = image.startsWith('data:') && !file ? '' : filename.replace(/\.[^.]+$/, '');
				addParallaxLayer(image, name, decoded.naturalWidth, decoded.naturalHeight);
			}
			props.close();
		} catch {
			if (!disposed)
				setError(
					file
						? 'Could not read this image.'
						: 'Could not load the image. Check the path and cross-origin access.'
				);
		} finally {
			if (!disposed) setBusy(false);
		}
	};

	return (
		<div class="parallax-source">
			<Button size="sm" disabled={busy()} onClick={() => picker.click()}>
				<Upload size={13} aria-hidden="true" /> Upload image
			</Button>
			<input
				ref={picker}
				hidden
				type="file"
				accept={TEXTURE_FILE_TYPES}
				aria-label="Parallax image file"
				onChange={(event) => {
					const file = event.currentTarget.files?.[0];
					if (file) void submit(file);
					event.currentTarget.value = '';
				}}
			/>
			<TextField
				aria-label="Image path or URL"
				placeholder="Or enter an image path or URL"
				value={path()}
				disabled={busy()}
				onChange={setPath}
				onKeyDown={(event) => {
					if (event.key === 'Enter') void submit();
				}}
			/>
			<Show when={error()}>{(message) => <Callout tone="error">{message()}</Callout>}</Show>
			<div class="parallax-actions">
				<Button size="sm" variant="ghost" onClick={props.close}>
					Cancel
				</Button>
				<Button
					size="sm"
					variant="primary"
					disabled={busy() || !path().trim()}
					onClick={() => void submit()}
				>
					{busy() ? 'Loading…' : 'Use image'}
				</Button>
			</div>
		</div>
	);
};

const ParallaxInspector: Component<{
	layer: LevelParallaxLayer;
	replacing: boolean;
	setReplacing: (open: boolean) => void;
}> = (props) => {
	const update = (patch: Partial<Omit<LevelParallaxLayer, 'id'>>) =>
		updateParallaxLayer(props.layer.id, patch);

	return (
		<div class="zylem-tilemap-inspector">
			<PropertyList labelWidth="76px">
				<PropertyRow label="Name" valueClass="zylem-level-field">
					<TextField
						aria-label="Parallax layer name"
						value={props.layer.name}
						onCommit={(name) => update({ name })}
					/>
				</PropertyRow>
				<PropertyRow label="Image" valueClass="zylem-level-field">
					<Button
						size="sm"
						aria-expanded={props.replacing}
						onClick={() => props.setReplacing(!props.replacing)}
					>
						Replace image
					</Button>
				</PropertyRow>
			</PropertyList>
			<Show when={props.replacing}>
				<ImagePicker layer={props.layer} close={() => props.setReplacing(false)} />
			</Show>
			<div class="parallax-fields">
				<For each={['X', 'Y'] as const}>
					{(axis) => {
						const factor = axis === 'X' ? 'factorX' : 'factorY';
						const repeat = axis === 'X' ? 'repeatX' : 'repeatY';
						const offset = axis === 'X' ? 'x' : 'y';
						const size = axis === 'X' ? 'tileWidth' : 'tileHeight';
						return (
							<div class="parallax-axis">
								<NumberField
									class={`parallax-factor-${offset}`}
									label={`Scroll ${axis}`}
									aria-label={`Parallax scroll ${axis}`}
									value={props.layer[factor]}
									step={0.05}
									onCommit={(value) => update({ [factor]: value })}
								/>
								<Select
									label={`Repeat ${axis}`}
									aria-label={`Parallax repeat ${axis}`}
									options={REPEAT_OPTIONS}
									value={props.layer[repeat]}
									onChange={(value) => {
										if (value) update({ [repeat]: value });
									}}
								/>
								<NumberField
									label={`Offset ${axis}`}
									aria-label={`Parallax offset ${axis}`}
									value={props.layer[offset]}
									step={0.25}
									onCommit={(value) => update({ [offset]: value })}
								/>
								<NumberField
									label={axis === 'X' ? 'Width' : 'Height'}
									aria-label={axis === 'X' ? 'Parallax width' : 'Parallax height'}
									value={props.layer[size]}
									step={0.25}
									minValue={0.001}
									onCommit={(value) => update({ [size]: value })}
								/>
							</div>
						);
					}}
				</For>
			</div>
			<PropertyList labelWidth="82px">
				<PropertyRow label="Opacity %" valueClass="zylem-level-field">
					<NumberField
						aria-label="Parallax opacity percent"
						value={Math.round(props.layer.opacity * 100)}
						minValue={0}
						maxValue={100}
						step={5}
						onCommit={(pct) => update({ opacity: pct / 100 })}
					/>
				</PropertyRow>
			</PropertyList>
			<p class="parallax-hint">
				Set scroll to 0 to follow the screen, 1 to match the map, or a fraction for distant scenery.
				Sizes and offsets use world units.
			</p>
		</div>
	);
};

const LayerThumbnail: Component<{ image: string }> = (props) => {
	const [failed, setFailed] = createSignal(false);
	return (
		<span class="parallax-thumb">
			<img
				src={props.image}
				alt=""
				crossOrigin="anonymous"
				hidden={failed()}
				onLoad={() => setFailed(false)}
				onError={() => setFailed(true)}
			/>
			<Show when={failed()}>
				<ImageOff size={16} aria-label="Image unavailable" />
			</Show>
		</span>
	);
};

export const ParallaxSection: Component = () => {
	const [picker, setPicker] = createSignal<'add' | 'replace' | null>(null);
	const layers = () => levelStore.document.parallaxLayers ?? [];
	const selected = () => layers().find((layer) => layer.id === levelStore.selectedParallaxId);
	let section!: HTMLElement;

	createEffect(() => {
		const axis = parallaxPanel.focus;
		if (!axis) return;
		const frame = requestAnimationFrame(() => {
			const target =
				section.querySelector<HTMLInputElement>(`.parallax-factor-${axis} input`) ??
				section.querySelector<HTMLButtonElement>('.parallax-add');
			target?.focus({ preventScroll: true });
			target?.scrollIntoView({ block: 'nearest' });
			if (target instanceof HTMLInputElement) target.select();
			clearParallaxFocus();
		});
		onCleanup(() => cancelAnimationFrame(frame));
	});

	return (
		<div class="panel-content zylem-tilemap-panel">
			<section ref={section} class="zylem-level-layer">
				<header class="zylem-level-layer__head">
					<span>Backgrounds</span>
					<Badge tone="neutral">{layers().length}</Badge>
					<Button
						class="parallax-add"
						size="sm"
						aria-label="Add parallax layer"
						aria-expanded={picker() === 'add'}
						onClick={() => setPicker(picker() === 'add' ? null : 'add')}
					>
						<Plus size={12} aria-hidden="true" /> Add layer
					</Button>
				</header>
				<Show when={picker() === 'add'}>
					<ImagePicker close={() => setPicker(null)} />
				</Show>
				<Show
					when={layers().length}
					fallback={
						<p class="parallax-hint">
							Add an image behind your map, then pan the camera to preview its scroll speed.
						</p>
					}
				>
					<p class="parallax-hint">The top layer is farthest away.</p>
					<ul class="zylem-level-list">
						<For each={layers()}>
							{(layer, index) => (
								<li class="parallax-row">
									<SidebarItem
										class="parallax-item"
										active={levelStore.selectedParallaxId === layer.id}
										title={layer.name}
										onClick={() => {
											setPicker(null);
											levelState.selectedParallaxId = layer.id;
										}}
									>
										<LayerThumbnail image={layer.image} />
										<span>
											<strong>{layer.name}</strong>
											<small>
												X {layer.factorX} · Y {layer.factorY}
											</small>
										</span>
									</SidebarItem>
									<Button
										size="icon"
										variant="ghost"
										aria-label={`${layer.visible ? 'Hide' : 'Show'} ${layer.name}`}
										onClick={() =>
											updateParallaxLayer(
												layer.id,
												{ visible: !layer.visible },
												'Toggle parallax visibility'
											)
										}
									>
										<Show when={layer.visible} fallback={<EyeOff size={14} />}>
											<Eye size={14} />
										</Show>
									</Button>
									<Button
										size="icon"
										variant="ghost"
										aria-label={`Move ${layer.name} back`}
										disabled={!index()}
										onClick={() => moveParallaxLayer(layer.id, -1)}
									>
										<ArrowUp size={14} />
									</Button>
									<Button
										size="icon"
										variant="ghost"
										aria-label={`Move ${layer.name} forward`}
										disabled={index() === layers().length - 1}
										onClick={() => moveParallaxLayer(layer.id, 1)}
									>
										<ArrowDown size={14} />
									</Button>
									<Button
										size="icon"
										variant="ghost"
										aria-label={`Remove ${layer.name}`}
										onClick={() => removeParallaxLayer(layer.id)}
									>
										<Trash size={14} />
									</Button>
								</li>
							)}
						</For>
					</ul>
					<Show when={selected()} keyed>
						{(layer) => (
							<ParallaxInspector
								layer={layer}
								replacing={picker() === 'replace'}
								setReplacing={(open) => setPicker(open ? 'replace' : null)}
							/>
						)}
					</Show>
				</Show>
			</section>
		</div>
	);
};
