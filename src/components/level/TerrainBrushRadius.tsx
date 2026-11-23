import { NumberField } from '@zylem/ui/components';
import { PropertyRow } from '../common/PropertyRow';
import { levelStore, setTerrainBrushSize } from './level-state';

export const TerrainBrushRadius = () => (
	<PropertyRow label="Brush radius" valueClass="zylem-level-field">
		<NumberField
			aria-label="Terrain brush radius in cells"
			value={levelStore.terrainBrush.radius}
			minValue={0.75}
			step={0.25}
			onCommit={(value) => setTerrainBrushSize('radius', value)}
		/>
	</PropertyRow>
);
