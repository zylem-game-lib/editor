import { ItemPicker, MenuButton } from '@zylem/ui/components';
import Plus from 'lucide-solid/icons/plus';
import UserPlus from 'lucide-solid/icons/user-plus';
import { type Component, createMemo, createSignal, onCleanup, Show } from 'solid-js';
import { debugStore } from '..';
import { levelStore } from '../level/level-state';
import { isAddArmed, resolvePlacementTarget, toPickerItems } from './add-button-state';
import { catalogStore, is2DPlacementType } from './catalog-state';
import { armAddTool, armAddType, registerAddPaletteOpener } from './toolbar-actions';
import { withShortcut } from './toolbar-shortcuts';

interface AddButtonProps {
	/** Button name. Defaults to the single Add tool label. */
	label?: string;
	/** The Shift+A palette shortcut binds one button. */
	registerPaletteShortcut?: boolean;
}

/**
 * The Add tool: a palette of entity types plus an armed placement mode.
 *
 * Split interaction, because choosing what to place and placing it are separate
 * jobs. The chevron half opens the palette; the button face arms whatever was
 * chosen last, so placing another box is a press and a click rather than a trip
 * through the menu. Each placement disarms the tool.
 *
 * The palette's entries are game-owned — they arrive as `catalog:snapshot` — so a
 * host that registers its own entity types game-side gets them here for free.
 */
export const AddButton: Component<AddButtonProps> = (props) => {
	const actors = () => levelStore.active && levelStore.authoringDimension === '2d';
	const types = createMemo(() =>
		actors() ? catalogStore.entities.filter(is2DPlacementType) : catalogStore.entities
	);
	const isArmed = () =>
		isAddArmed(debugStore.tool, catalogStore.armedTypeId) &&
		(!levelStore.active || levelStore.placement?.kind === (actors() ? 'catalog' : 'doodad'));

	/** What the face shows and what a press places. */
	const target = createMemo(() =>
		resolvePlacementTarget(types(), catalogStore.armedTypeId, catalogStore.lastTypeId)
	);

	const items = createMemo(() => toPickerItems(types()));

	const faceLabel = () => {
		const descriptor = target();
		if (props.label) return descriptor ? `${props.label}: ${descriptor.label}` : props.label;
		return descriptor ? `Place ${descriptor.label}` : 'Add';
	};
	const tooltip = () => {
		if (actors() && !target()) return 'No catalog actors or sprites are available for 2D placement';
		if (props.label && !actors()) return faceLabel();
		const action = actors() ? faceLabel() : withShortcut(faceLabel(), 'add');
		return `${action} · ${withShortcut('Palette', 'addPalette')}`;
	};
	const fallbackIcon = () =>
		actors() ? <UserPlus class="zylem-icon" /> : <Plus class="zylem-icon" />;

	// Controlled, so the Shift+A shortcut can open it while this button is
	// mounted. Declines when the button is disabled, to match a click.
	const [paletteOpen, setPaletteOpen] = createSignal(false);
	const bindsShortcut = () => props.registerPaletteShortcut ?? true;
	onCleanup(
		bindsShortcut()
			? registerAddPaletteOpener(() => {
					if (types().length === 0) return false;
					setPaletteOpen(true);
					return true;
				})
			: () => {}
	);

	return (
		<div class="zylem-add-tool">
			<MenuButton
				label={faceLabel()}
				tooltip={tooltip()}
				selected={isArmed()}
				disabled={types().length === 0}
				onAction={() => armAddTool()}
				open={paletteOpen()}
				onOpenChange={setPaletteOpen}
				menu={(close) => (
					<ItemPicker
						items={items()}
						selectedId={catalogStore.armedTypeId}
						searchPlaceholder={actors() ? 'Search actors and sprites…' : 'Search entities…'}
						emptyMessage="No entity types published. Is a game running?"
						onSelect={(item) => {
							armAddType(item.id);
							close();
						}}
					/>
				)}
			>
				{/* Follows `target`, not `current`, so the glyph, the label and what
				    a press actually places all agree before the first pick. */}
				<Show when={target()?.icon} fallback={fallbackIcon()}>
					{(icon) => <span class="zylem-add-tool__glyph" innerHTML={icon()} />}
				</Show>
			</MenuButton>
		</div>
	);
};
