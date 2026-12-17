# CA-3D-Asset-Inventory

Gallery of the Container Alliance 3D modular kit: 30 Draco `.glb` models + 12 procedural systems (P01–P12), matching the 15 Dec build, in 8 categories.
Click a card to open the model in a studio viewer that follows the "3D Dev Handoff" look-dev spec
(AgX tone mapping, RoomEnvironment IBL 0.85, warm 3-point rig, #DBD6CC backdrop, 38° FOV).

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static site in dist/
```

Deep link to an asset: `/#23_hvac_rooftop_pkg`.

## Layout

```
public/models/containers/   01, 09, 10, 11 shells
public/models/mods/         02–31 add-ons
public/renders/             studio PNGs (cards) + procedural/P01–P12 (captures from the live web, via Figma)
public/draco/               Draco WASM decoder
public/editable/            copy of the 15 Dec 3D Studio (CA-Web-Editable-Cargo/dist) + demo.js
src/catalog_full.json       copy of 3d-modular-kit/catalog_full.json (faces, KB)
src/inventory.js            card copy, matches the Figma inventory board
src/viewer.js               Three.js studio viewer + runtime hooks
```

Runtime hooks: pivot nodes `rotor` spin on 23 (Y), 24 (Z) and 21 (Z); `turbine_head` on 07 (Y); 25 has a Night toggle
(`PBR_LED_Lens` emissive 0 → 2.4).

To update models, re-copy from the latest build's `dist/glb` (15 Dec: `CA-Web-Editable-Cargo/dist/glb`).

Procedural cards (P01–P12) open a live example: the 3D Studio in `public/editable/` loaded with `?demo=P05`.
`editable/demo.js` sets up the state for each system and keeps it moving (open/close, paint, floors, orbit) until the user
interacts. It also adds `orbit()` at the end of `editable/scene.js`. The "Screenshot" button shows the PNG instead.
When the studio is updated, re-copy its `dist/` over `public/editable/` and re-apply those two additions.
