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

The **common toolbar** floats over the scene. Drag its grip to move it. It holds
Save and Load, followed by Debug, Select, Camera, and Panel. The mode buttons
stay in place when the side panel closes or the mode changes. Choose **Stage
Editor** at the start of that group to return to the default editing tools.

The **options toolbar** stays in the top dock. Snap to grid and Show grid come
first, followed by Move, Rotate, Scale, the current mode's editing tools, and
Undo and Redo. The mode button and its options share a color.

| Mode | Color | Mode tools include |
| --- | --- | --- |
| Stage Editor | Primary blue | Add or delete an object, play or pause |
| Level Mesh | White | Add a brush, clip, edit vertices, edges, and faces |
| Map Navigation | Brown | Place a spawn or trigger, bake a navmesh, add a traversal link |
| Decoration | Gold | Add a doodad, paint with the UV brush |
| HUD Creator | Red | HUD placement and variable binding (planned) |
| Entity Inspector | Purple | Add or delete an entity |

Save uses the host's existing save handler. Load is visible and disabled.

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

In **Level Mesh**, choose **Add terrain plane** and click its center in the scene. The Level panel sets the number of cells per side before placement. **Raise terrain** becomes active after placement. The same toolbar menu offers **Lower terrain**. Drag to sculpt a slope and repeat a stroke for more depth. Brush radius is measured in cells.

In **Decoration**, choose **UV brush** and pick a built-in or uploaded image in **Level Texture**. Drag to paint cells or use **No texture** to erase. Each cell stores one texture and its UV settings.

In **Map Navigation**, choose **Paint terrain tags**, enter a surface name such as `mud`, and drag. An empty name clears the tag. Game code can read `stage.terrainAt(characterPosition)?.tag` for a player or NPC. Each game defines the effect. Shape, texture and tag strokes each have their own undo step.

## Map Navigation

Choose **Map Navigation** on the floating toolbar and expand the **Map Navigation** panel. The options toolbar can bake a mesh, author a traversal link, or draw an obstacle volume.

1. Author level solids or terrain planes and set agent radius, height, step height, slope, and voxel resolution.
2. Click **Bake navmesh**. Toggle **Show navigation** to inspect the overlay.
3. Click **Test path**, then click two level surfaces. The panel reports complete, partial, or unreachable routes.
4. Use **Obstacle** for a two-corner volume, or **Traversal link** for two endpoints. Links can be one-way or two-way. Press Escape to finish a tool, then rebake after editing.
5. Save through the existing host save action. Navigation authoring and the baked binary are included in the level JSON and participate in undo/redo.

Baking uses level solids and sculpted terrain, including hidden sectors. Doodads, gameplay markers, and live stage entities are excluded. Use the selected-solid inclusion controls or obstacle volumes to adjust navigation geometry. Changed inputs mark a bake stale and disable path tests until rebaked. Painting textures or terrain tags keeps the current bake valid. Directional vectors are represented by directed traversal links.

Editor 0.10.0 uses `@zylem/bridge` 0.10.0 and `@zylem/game-lib` 0.12.0 for terrain and navigation. For local development, use `zw link dev` and build the sibling packages. The [runtime navigation guide](https://zylem-game-lib.github.io/zylem/docs/game-and-stages/navigation-meshes) covers the API and bake limits.
