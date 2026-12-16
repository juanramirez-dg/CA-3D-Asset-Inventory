// Card copy mirrors the Figma board "Hybrid 3D Asset Inventory (Production Kit · Category Organized)".
// Faces and KB come from catalog_full.json (the single source of truth).

const CONTAINERS = new Set(['01', '09', '10', '11']);

export function modelUrl(assetId) {
  const folder = CONTAINERS.has(assetId.slice(0, 2)) ? 'containers' : 'mods';
  return `${import.meta.env.BASE_URL}models/${folder}/${assetId}.glb`;
}

export function renderUrl(assetId, procedural = false) {
  return `${import.meta.env.BASE_URL}renders/${procedural ? 'procedural/' : ''}${assetId}.png`;
}

// [card #, card title, asset id, subtitle, detail line]
const fixed = (rows) =>
  rows.map(([num, title, id, subtitle, detail]) => ({ num, title, id, subtitle, detail, kind: 'glb' }));

export const HEADER = {
  title: 'Hybrid 3D Asset Inventory (Production Kit · Category Organized)',
  pill: '42 / 42 COMPLETE · 652 KB TOTAL .GLB · 360 QA VERIFIED',
  sub: 'Container Alliance Production Kit  ·  42 total entries  /  30 Fixed Draco .glb Assets (651.9 KB combined) + 12 Procedural Three.js Systems',
  note: 'Organized by category for 1:1 parity with Dec 4 prototype (left). Every opening is double-sided/see-through for Cut View, every shell has 6 semantic walls, and all meshes are joined to 1 to 6 draw calls.',
};

export const GROUPS = [
  {
    title: '01 · Base ISO Container Shells (4 Draco .glb · 274.4 KB · 6 Semantic Walls Each)',
    note: "Dedicated 10', 20', 40' and 40' High Cube ISO shells with shared Shell_ExteriorPaint slot (P02 RAL) and separate walls/roof for Cut View (P06).",
    items: fixed([
      ['01', '20ft ISO Container Shell', '01_container_20ft', 'Base Shells · Replaces Dec 4 #01/#02', '6.11 x 2.45 x 2.59 m · 6 semantic walls + floor'],
      ['02', '10ft ISO Container Shell', '09_container_10ft', 'Base Shells · Dedicated 10ft ISO', '3.04 x 2.45 x 2.59 m · True corrugation pitch'],
      ['03', '40ft ISO Container Shell', '10_container_40ft', 'Base Shells · Dedicated 40ft ISO', '12.24 x 2.44 x 2.59 m · Full 40ft semantic shell'],
      ['04', '40ft High Cube Shell (9\'6")', '11_container_40ft_hc', 'Base Shells · 9\'6" High Cube', '12.24 x 2.45 x 2.90 m · Authentic HC stripes'],
    ]),
  },
  {
    title: '02 · Doors (5 Draco .glb · 87.7 KB · Double-Sided Exterior + Interior)',
    note: 'Zero black interior slabs: every door is finished inside & out with interior levers, closers, barrel drums, or recessed pulls and hinged/sliding sub-nodes.',
    items: fixed([
      ['05', '36" Personnel Door', '03_personnel_door_36in', 'Doors · Replaces Dec 4 #03', 'Flush steel · double-sided + interior door closer'],
      ['06', '60" Double Personnel Door', '29_double_personnel_door', 'Doors · Replaces Dec 4 #05', 'Twin flush leaves · double-sided + closers'],
      ['07', '8ft Corrugated Roll-Up', '05_rollup_door_8ft', 'Doors · Replaces Dec 4 #04 & #06', 'Double-sided · interior barrel drum & slide locks'],
      ['08', 'Steel Sliding Door', '14_sliding_door_steel', 'Doors · CA Catalog Subtype', 'Double-sided · overhead track + interior pull'],
      ['09', 'Corrugated Double Cargo', '15_corrugated_double_door', 'Doors · CA Cargo Access', 'Twin corrugated leaves · galvanized cam rods'],
    ]),
  },
  {
    title: '03 · Windows (3 Draco .glb · 31.8 KB · Double-Sided See-Through Dual-Pane)',
    note: 'All 3 window types grouped together with uniform dark-anodized aluminum frames, true see-through glass, and interior-only cam lock / crank hardware.',
    items: fixed([
      ['10', '48"x36" Sliding Window', '04_window_industrial_36x48', 'Windows · Replaces Dec 4 #07 & #32', 'See-through dual-pane · interior cam lock & track'],
      ['11', 'Awning Window', '19_window_awning', 'Windows · Replaces Dec 4 #08', 'See-through outward sash (-22 deg) + interior crank'],
      ['12', 'Fixed Picture Window', '20_window_fixed', 'Windows · Replaces Dec 4 #09', 'See-through industrial dual-pane + security frame'],
    ]),
  },
  {
    title: '04 · HVAC & Climate (5 Draco .glb · 77.8 KB · OSHA Guards + Live Rotors)',
    note: 'Complete commercial climate lineup: double-sided through-wall Window AC (replaced 703 KB hollow scan -> 12.6 KB), Bard, Mini-Split pair, and RTU.',
    items: fixed([
      ['13', 'Commercial Window AC', '02_ac_unit_commercial', 'HVAC · Replaces Dec 4 #12 & #31', 'Double-sided sleeve · interior digital thermostat'],
      ['14', 'Bard Wall-Mount HVAC', '16_bard_hvac_wall', 'HVAC · CA Office Catalog', 'Vertical 40ft commercial wall-mount unit'],
      ['15', 'Mini-Split Outdoor Unit', '21_minisplit_outdoor', 'HVAC · Replaces Dec 4 #10', 'Hollow fan cowling + OSHA guard + live rotor'],
      ['16', 'Mini-Split Indoor Head', '22_minisplit_indoor', 'HVAC · Replaces Dec 4 #11', 'High-wall interior air handler with louver vane'],
      ['17', 'Rooftop Package Unit', '23_hvac_rooftop_pkg', 'HVAC · Replaces Dec 4 #13', 'Commercial RTU curb · OSHA guard + Z-spin rotor'],
    ]),
  },
  {
    title: '05 · Ventilation & Roof (4 Draco .glb · 67.2 KB · Open Interior + Hollow Skylight)',
    note: 'Open interior insect mesh on louvers, open collar + spider struts on Exhaust Fan, hollow skylight light well, and spinning turbine head.',
    items: fixed([
      ['18', '14" Louvered Vent', '06_louver_vent_14in', 'Ventilation · Replaces Dec 4 #14', 'Open double-sided louvers + interior insect mesh'],
      ['19', '12" Roof Turbine Vent', '07_turbine_vent_12in', 'Ventilation · Replaces Dec 4 #15', 'Roof rotary exhaust + spinning turbine_head'],
      ['20', 'Exhaust Fan (Animated)', '24_exhaust_fan_wall', 'Ventilation · Replaces Dec 4 #16', 'Open back collar + OSHA cage + Y-spin rotor'],
      ['21', 'Roof Skylight Panel', '17_roof_skylight_panel', 'Roof · Replaces Dec 4 #17', 'Hollow open light well + frosted polycarb dome'],
    ]),
  },
  {
    title: '06 · Electrical (6 Draco .glb · 71.4 KB · Modular Independently Placeable)',
    note: '100% decoupled into standalone components (Breaker Panel, GFCI Outlet, Light Switch, LED Strip, Wall-Pack, J-Box) so layouts scale to any container.',
    items: fixed([
      ['22', '100A Breaker Panel', '12_breaker_panel_100a', 'Electrical · Replaces Dec 4 #22', 'Standalone NEMA 1 load center · main + 10 circuits'],
      ['23', 'Duplex GFCI Outlet', '30_duplex_outlet_gfci', 'Electrical · Replaces Dec 4 #20', 'Standalone handy box · NEMA 5-15R GFCI + LED'],
      ['24', 'Wall Light Switch', '31_light_switch_wall', 'Electrical · Replaces Dec 4 #21', 'Standalone handy box · commercial rocker switch'],
      ['25', '4ft LED Ceiling Strip', '13_led_strip_4ft', 'Electrical · Replaces Dec 4 #19', 'Vapor-tight ceiling LED luminaire'],
      ['26', 'Exterior LED Wall-Pack', '25_exterior_led_wallpack', 'Electrical · Replaces Dec 4 #25', 'IP65 closed die-cast · 21 cm H (clears doors)'],
      ['27', 'Exterior Weatherproof J-Box', '28_exterior_jbox_inlet', 'Electrical · Replaces Dec 4 #24', 'NEMA 3R cast enclosure · gasket & flip-hatch'],
    ]),
  },
  {
    title: '07 · Security (3 Draco .glb · 41.6 KB)',
    note: 'Welded steel cargo lockbox + brass padlock, window security grille, and rebuilt ruby strobe + curved Fresnel PIR kit.',
    items: fixed([
      ['28', 'Cargo Lockbox + Padlock', '08_security_lockbox', 'Security · Replaces Dec 4 #26 & #27', 'Welded steel shroud + brass padlock'],
      ['29', 'Window Security Grille', '26_security_grille', 'Security · Replaces Dec 4 #28', 'Welded steel burglar bars + standoff brackets'],
      ['30', 'Alarm & Motion Sensor', '27_alarm_motion_kit', 'Security · Replaces Dec 4 #29 & #30', 'Ruby strobe siren + curved Fresnel PIR + EMT'],
    ]),
  },
  {
    title: '08 · Procedural Systems · Three.js Code (12 Systems · 0 .glb)',
    note: 'Built in code (scene.js, app.js, dimensions.js) on top of the GLB models. They add no download weight. Preview images are captures from the live web.',
    items: [
      ['P01', 'Wall & roof cutouts', 'P01_wall_roof_cutouts', 'Applies to: 11 parts cut an opening', 'scene.js · punch()', 'Shader hides the wall inside each opening. Positions are uniforms, so dragging a part never recompiles. Shadows use the same holes.'],
      ['P02', 'Exterior & interior paint', 'P02_exterior_interior_paint', 'Applies to: 8 exterior + 4 interior colors', 'scene.js · bindPanelPaint()', 'Each wall shows the outside or inside color depending on which side the camera is on.'],
      ['P03', 'Floor finishes', 'P03_floor_finishes', 'Applies to: Plywood · Vinyl · Epoxy · Aluminum', 'scene.js · draw()', 'Recolors the shell floor material. No extra models.'],
      ['P04', 'Cargo door hinge', 'P04_cargo_door_hinge', 'Applies to: All 4 shells', 'scene.js · hingeCargo()', 'Splits the shell cargo doors into two leaves at load and hinges them ±91°. The lockbox follows the right leaf.'],
      ['P05', 'Open / close animations', 'P05_open_close_animations', 'Applies to: 8 parts + cargo doors', 'scene.js · animatePart()', 'Animates named nodes (door_leaf, leaf_L/R, sash, curtain) with a 0.5 s ease. Roll-up curtain is clipped. "Open all" or one at a time.'],
      ['P06', 'Spinning rotors', 'P06_spinning_rotors', 'Applies to: Turbine vent · Rooftop HVAC', 'scene.js · loop()', 'Spin when the camera is above the roof. Paused with reduced motion.'],
      ['P07', 'Glass treatment', 'P07_glass_treatment', 'Applies to: All windows', 'scene.js · paneFor()', 'Sliding and awning windows get one tinted pane; other glass is re-tinted so windows read clearly in renders.'],
      ['P08', 'See inside (cut-away)', 'P08_see_inside_cutaway', 'Applies to: See inside button', 'scene.js · cut()', 'Hides the front wall, roof and the parts on them to show the interior and floor.'],
      ['P09', 'Placement & clearance rules', 'P09_placement_clearance_rules', 'Applies to: Every placed part', 'app.js · fits() · placement.js', '1 ft steps along the wall, 1 in vertical steps, default height per part, 0.21 m end and 0.12 m gap clearance. Overlaps are blocked.'],
      ['P10', 'Staging: light & shadows', 'P10_staging_light_shadows', 'Applies to: Whole scene', 'scene.js · setup', 'Room environment light, soft sun shadows (2048 px), blurred contact shadow and neutral tone mapping.'],
      ['P11', 'Quote photos', 'P11_quote_photos', 'Applies to: Review + quote', 'scene.js · photos()', 'Renders Overview, Front, Back and Cargo doors (plus End, Roof, Interior if used) at 1440 × 935 with doors closed.'],
      ['P12', '2D plan & measurements', 'P12_2d_plan_measurements', 'Applies to: 2D plan · Measure', 'app.js · showPlan() · dimensions.js', 'Top-view SVG built from the same data. 3D dimensions are defined in model space and projected to the screen.'],
    ].map(([num, title, id, subtitle, file, detail]) => ({ num, title, id, subtitle, file, detail, kind: 'procedural' })),
  },
];
