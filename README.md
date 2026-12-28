# @zylem/editor

SolidJS debug UI and scene editor for [Zylem](https://github.com/zylem-game-lib/zylem)
games. The editor ships as a `<zylem-editor>` web component plus a host API, and
talks to a running `@zylem/game-lib` game over the typed
[`@zylem/bridge`](https://github.com/zylem-game-lib/zylem/tree/main/packages/bridge)
channel. It never imports game internals; everything it knows about the scene
arrives as bridge payloads.

## Install

```bash
pnpm add @zylem/editor @zylem/game-lib
```

`@zylem/game-lib` is a peer dependency. `@zylem/bridge` and `@zylem/ui` are
regular dependencies; the UI package is bundled (with its CSS inlined for the
shadow-DOM mount), while the bridge stays external so the editor and the game
share one module instance and therefore one channel.

## Usage

```ts
import '@zylem/game-lib/web-components';
import { registerZylemEditor } from '@zylem/editor';

registerZylemEditor();
```

```html
<zylem-game></zylem-game>
<zylem-editor launcher-mode="floating"></zylem-editor>
```

For a host that wants to drive the editor programmatically, see
`mountZylemEditor`, `attachEditorStateBridge`, and the undo/redo, catalog, and
transform exports in `src/index.ts`.

## Editor toolbars

The **common toolbar** floats over the scene. Drag its grip to move it. Save,
Load, Debug, Select, Camera, and Panel appear above the mode buttons. The editor
opens in **Entity Inspector** with the gameplay camera. Expand **Stage Details**
to inspect the stage configuration or export the stage.

Both the **2D** and **3D** groups stay visible. Loading a level with a tilemap
enables the 2D modes. Levels without a tilemap, including blank levels, enable
the 3D modes. Press **B** to switch between Entity Inspector and level editing.

| Group | Mode | Color | Tools |
| --- | --- | --- | --- |
| Shared | Entity Inspector | Purple | Add, inspect, transform or delete objects, Play/Pause, Stage Details |
| Shared | HUD | Red | Inspect screen elements and open Creator's HUD editor when available |
| 2D | 2D Level Editor | Blue | Draw collision boxes and convex polygons, edit vertices and atlas rules, inspect passability |
| 2D | 2D Tile Editor | Brown | Paint, erase, sample and fill tiles, manage layers, place spawns and triggers |
| 3D | World Mesh Editor | White | Build meshes, sculpt terrain, place markers and edit navigation |
| 3D | Material Decorator | Gold | Place doodads, paint textures and edit UVs |

The **options toolbar** scrolls horizontally in the top dock. Grid controls and
transforms precede the mode's tools. Undo and Redo follow them. Disabled tools
such as parallax, camera placement and Stamp Maker are reserved for future work.

Both 2D modes share an orthographic front view. In **2D Tile Editor**, click
**Add spawn point** or **Add box trigger**, then click anywhere in the XY plane.
Placement uses the current snapping setting and keeps Z at zero. Edit the
selected marker's kind or the trigger's dimensions in the side panel. Spawn
markers describe where a game can spawn an object. Creating new catalog actors
from this mode is disabled.

Save uses the host's existing save handler. Load is visible and disabled.

### Show grid

The grid covers the stage and leaves one gameplay screen of extra grid on each
side. Editor zoom doesn't change that margin. Moving, adding or deleting an
entity updates the grid, as do Undo and Redo.

The stage stores the unpadded minimum and maximum XYZ positions in
`metadata.entityBounds`. A stable stage UUID lets previews reuse these bounds
across reloads. Creator writes them into editable stage options on Save.
If you move entities directly in source without changing their count, set
`metadata.entityBounds` to `null` to remeasure on the next load.

### Planned Load dialog

1. Ask the host for previous saves for the current project, with a stable ID and a display label for each save.
2. Show the saves in a dropdown. Selecting one only changes the pending choice. Enable **Confirm** once a save is selected. **Cancel** closes the dialog.
3. On **Confirm**, ask the host to restore that save's stage and level. On success, reset the editor's undo history and mark the restored state as saved. If loading fails, keep the current state and show the error in the dialog.

## Development

Requires Node `v22.12.0` (see `.nvmrc`) and [pnpm](https://pnpm.io/).

```bash
pnpm install

# Dev harness at http://localhost:3333 -- boots a real game (WebGL, wasm
# physics, game-side bridge adapter) with the editor overlaid on it.
pnpm dev

# Library build (tsup) into dist/
pnpm build

pnpm typecheck
pnpm lint
pnpm test
```

### Working against local checkouts

This repo is one of the Zylem polyrepos managed by
[`zylem-workspace`](https://github.com/zylem-game-lib/zylem-workspace) (`zw`).
By default the editor resolves `@zylem/game-lib`, `@zylem/bridge`, and
`@zylem/ui` from npm. To develop against sibling checkouts instead:

```bash
zw link dev     # swap @zylem/* deps for link:../<repo> overrides
zw link prod    # back to registry ranges before committing
```

`vite.config.ts` already allows the sibling directories (`../zylem`,
`../ui`, `../simulation`) in `server.fs.allow`, so linked
packages -- including the physics wasm served from
`../simulation/packages/runtime/dist` -- work in the dev harness without
further configuration.

Commit registry ranges, not `link:` specifiers.

### Bridge protocol

The editor and `@zylem/game-lib` are versioned independently but both pin
`@zylem/bridge`. When the bridge protocol changes, bump this package's
`@zylem/bridge` range (`zw update @zylem/bridge --to latest`) and cut an editor
release that matches the game-lib release consuming the same bridge version.

## Release

```bash
zw bump @zylem/editor --message "..."   # bump, build, commit, tag
zw publish @zylem/editor
```

Or manually: `pnpm version patch && git push --follow-tags`. The
`prepublishOnly` script runs the production build and the unit tests.

## Terrain planes

In **World Mesh Editor**, choose **Add terrain plane** and click its center in the scene. The Level panel sets the number of cells per side before placement. **Raise terrain** becomes active after placement. The same toolbar menu offers **Lower terrain**. Drag to sculpt a slope and repeat a stroke for more depth. Brush radius is measured in cells.

In **Material Decorator**, choose **UV brush** and pick a built-in or uploaded image in **Level Texture**. Drag to paint cells or use **No texture** to erase. Each cell stores one texture and its UV settings.

In **World Mesh Editor**, choose **Paint terrain tags**, enter a surface name such as `mud`, and drag. An empty name clears the tag. Game code can read `stage.terrainAt(characterPosition)?.tag` for a player or NPC. Each game defines the effect. Shape, texture and tag strokes each have their own undo step.

## World navigation

Choose **World Mesh Editor** on the floating toolbar and expand **Navigation** in the side panel. The options toolbar can bake a mesh, author a traversal link, or draw an obstacle volume.

1. Author level solids or terrain planes and set agent radius, height, step height, slope, and voxel resolution.
2. Click **Bake navmesh**. Toggle **Show navigation** to inspect the overlay.
3. Click **Test path**, then click two level surfaces. The panel reports complete, partial, or unreachable routes.
4. Use **Obstacle** for a two-corner volume, or **Traversal link** for two endpoints. Links can be one-way or two-way. Press Escape to finish a tool, then rebake after editing.
5. Save through the existing host save action. Navigation authoring and the baked binary are included in the level JSON and participate in undo/redo.

Baking uses level solids and sculpted terrain, including hidden sectors. Doodads, gameplay markers, and live stage entities are excluded. Use the selected-solid inclusion controls or obstacle volumes to adjust navigation geometry. Changed inputs mark a bake stale and disable path tests until rebaked. Painting textures or terrain tags keeps the current bake valid. Directional vectors are represented by directed traversal links.

Editor 0.10.0 uses `@zylem/bridge` 0.10.0 and `@zylem/game-lib` 0.12.0 for terrain and navigation. For local development, use `zw link dev` and build the sibling packages. The [runtime navigation guide](https://zylem-game-lib.github.io/zylem/docs/game-and-stages/navigation-meshes) covers the API and bake limits.
