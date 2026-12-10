# CA-3D-Asset-Inventory

Gallery of the Container Alliance 3D modular kit: 28 Draco `.glb` models + 6 procedural systems (P01–P06).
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
public/models/mods/         02–28 add-ons
public/renders/             studio PNGs (cards) + procedural/P01–P06
public/draco/               Draco WASM decoder
src/catalog_full.json       copy of 3d-modular-kit/catalog_full.json (faces, KB)
src/inventory.js            card copy, matches the Figma inventory board
src/viewer.js               Three.js studio viewer + runtime hooks
```

Runtime hooks: rotors spin on 23 (Y), 24 (Z) and 07 (turbine crown, Y); 25 has a Night toggle
(`PBR_LED_Lens` emissive 0 → 2.4).

To update assets, re-copy from `../../3d-modular-kit/glb` and `renders/`.
