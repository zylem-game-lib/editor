import { ToolbarButton } from '@zylem/ui/components';
import Trash from 'lucide-solid/icons/trash';
import type { Component } from 'solid-js';
import { currentToolbarMode } from '../../dev/harness-modes';
import { debugStore } from '..';
import { toggleTool } from './toolbar-actions';
import { withShortcut } from './toolbar-shortcuts';

export const DeleteButton: Component = () => (
	<ToolbarButton
		label={
			currentToolbarMode() === 'hud-view'
				? 'Delete (unavailable for HUD elements)'
				: withShortcut('Delete', 'delete')
		}
		disabled={currentToolbarMode() === 'hud-view'}
		selected={debugStore.tool === 'delete'}
		danger
		onClick={() => toggleTool('delete')}
	>
		<Trash class="zylem-icon" />
	</ToolbarButton>
);
