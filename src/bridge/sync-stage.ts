/**
 * Game→editor sync: a full stage snapshot, which resets stage config, the
 * entity list, thumbnails, and the undo history together.
 */

import type { GameToEditorMessages, StageSnapshotPayload } from '@zylem/bridge';
import { clearEntityThumbnails } from '../components/entities/thumbnail-store';
import { clearHistory } from '../components/history/history-store';
import { resetNavigationState } from '../components/navigation/navigation-state';
import { stageState } from '../components/stages/stage-state';
import { adoptInlineThumbnails, replaceEntities } from './sync-entities';

/** A new measurement belongs to one load and leaves the edit history intact. */
export function applyStageMetadata({
	stageId,
	metadata,
}: GameToEditorMessages['stage:metadata']): void {
	if (stageState.config?.id === stageId) stageState.config.metadata = metadata;
}

export function applyStageSnapshot(snapshot: StageSnapshotPayload): void {
	if (stageState.config?.id !== snapshot.stage?.id) resetNavigationState();
	if (snapshot.stage) {
		stageState.config = { ...snapshot.stage };
		stageState.backgroundColor = snapshot.stage.backgroundColor;
		stageState.backgroundImage = snapshot.stage.backgroundImage;
		stageState.gravity = snapshot.stage.gravity;
		stageState.inputs = snapshot.stage.inputs;
		stageState.variables = snapshot.stage.variables;
	} else {
		// A null stage means "no stage loaded". Leaving the previous config in
		// place would show the old stage's background, gravity, and variables
		// next to an entity list from a different context.
		stageState.config = null;
		stageState.backgroundColor = null;
		stageState.backgroundImage = null;
		stageState.gravity = { x: 0, y: 0, z: 0 };
		stageState.inputs = {};
		stageState.variables = {};
	}
	replaceEntities(snapshot.entities);
	clearEntityThumbnails();
	adoptInlineThumbnails(snapshot.entities);
	// A new stage means every uuid in the history stack is dangling, so replaying
	// an entry would either no-op or hit an unrelated entity.
	clearHistory();
}
