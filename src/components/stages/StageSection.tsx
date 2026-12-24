import { Button } from '@zylem/ui/components';
import type { Component } from 'solid-js';
import { Show } from 'solid-js';
import { printToConsole } from '..';
import { PropertyRow } from '../common/PropertyRow';
import { useEditor } from '../EditorContext';
import { copyStageExport, stageExportToString } from './stage-export';
import { stageState, stageStateToString } from './stage-state';

export const StageSection: Component = () => {
	const { stage } = useEditor();

	return (
		<div class="panel-content">
			<Show when={stage.config}>
				<section class="zylem-property-list">
					<Show when={stage.config?.name}>
						<PropertyRow label="Name" value={stage.config?.name} />
					</Show>
					<Show when={stage.config?.uuid}>
						<PropertyRow label="UUID" value={stage.config?.uuid} valueClass="zylem-mono" />
					</Show>
					<PropertyRow label="Runtime ID" value={stage.config?.id} valueClass="zylem-mono" />
					<PropertyRow label="Background" value={stage.config?.backgroundColor} />
					<Show when={stage.config?.backgroundImage}>
						<PropertyRow label="Image" value={stage.config?.backgroundImage ?? ''} isPath={true} />
					</Show>
					<PropertyRow label="Gravity" valueClass="zylem-mono">
						X:{stage.config?.gravity.x.toFixed(2)} Y:{stage.config?.gravity.y.toFixed(2)} Z:
						{stage.config?.gravity.z.toFixed(2)}
					</PropertyRow>
					<Show when={Object.keys(stage.config?.variables ?? {}).length > 0}>
						<PropertyRow
							label="Variables"
							value={`${Object.keys(stage.config?.variables ?? {}).length} defined`}
						/>
					</Show>
				</section>
			</Show>
			<section class="zylem-toolbar">
				<Button
					size="sm"
					onClick={() => {
						printToConsole(`Stage State: ${stageStateToString(stageState)}`);
					}}
				>
					Print Stage State
				</Button>
				<Button
					size="sm"
					onClick={() => {
						void copyStageExport().then((json) => {
							if (json) {
								printToConsole(
									`Copied stage export (${stage.entities.length} entities) to clipboard.`
								);
								return;
							}
							// Without the clipboard the work is still recoverable
							// from the console, which is the point of exporting.
							printToConsole(
								`Clipboard unavailable; stage export follows.\n${stageExportToString()}`
							);
						});
					}}
				>
					Export Stage
				</Button>
			</section>
		</div>
	);
};
