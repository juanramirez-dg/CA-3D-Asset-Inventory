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
  pill: '38 / 38 COMPLETE · 510 KB TOTAL .GLB · 360 QA VERIFIED',
  sub: 'Container Alliance Production Kit  ·  38 total entries  /  31 Fixed Draco .glb Assets (510.2 KB combined) + 7 Procedural Three.js Systems',
  note: 'Organized by category for 1:1 parity with Dec 4 prototype (left). Every opening is double-sided/see-through for Cut View, every shell has 6 semantic walls, and all meshes are joined to 1 to 6 draw calls.',
};

export const GROUPS = [
  {
    title: '01 · Base ISO Container Shells (4 Draco .glb · 120.8 KB · 6 Semantic Walls Each)',
    note: "Dedicated 10', 20', 40' and 40' High Cube ISO shells with shared Shell_ExteriorPaint slot (P02 RAL) and separate walls/roof for Cut View (P06).",
    items: fixed([
      ['01', '20ft ISO Container Shell', '01_container_20ft', 'Base Shells · Replaces Dec 4 #01/#02', '6.11 x 2.45 x 2.59 m · 6 semantic walls + floor'],
      ['02', '10ft ISO Container Shell', '09_container_10ft', 'Base Shells · Dedicated 10ft ISO', '3.04 x 2.45 x 2.59 m · True corrugation pitch'],
      ['03', '40ft ISO Container Shell', '10_container_40ft', 'Base Shells · Dedicated 40ft ISO', '12.24 x 2.44 x 2.59 m · Full 40ft semantic shell'],
      ['04', '40ft High Cube Shell (9\'6")', '11_container_40ft_hc', 'Base Shells · 9\'6" High Cube', '12.24 x 2.45 x 2.90 m · Authentic HC stripes'],
    ]),
  },
  {
    title: '02 · Doors (5 Draco .glb · 85.6 KB · Double-Sided Exterior + Interior)',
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
    title: '05 · Ventilation & Roof (4 Draco .glb · 67.7 KB · Open Interior + Hollow Skylight)',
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
    title: '07 · Interior & Security (4 Draco .glb · 55.1 KB)',
    note: 'Heavy-duty shelving rack, welded steel cargo lockbox + brass padlock, window security grille, and rebuilt ruby strobe + curved Fresnel PIR kit.',
    items: fixed([
      ['28', 'Heavy-Duty Wall Shelving', '18_wall_shelving_rack', 'Interior · CA Mod Sheet Catalog', '3-tier D-ring steel container shelving rack'],
      ['29', 'Cargo Lockbox + Padlock', '08_security_lockbox', 'Security · Replaces Dec 4 #26 & #27', 'Welded steel shroud + brass padlock'],
      ['30', 'Window Security Grille', '26_security_grille', 'Security · Replaces Dec 4 #28', 'Welded steel burglar bars + standoff brackets'],
      ['31', 'Alarm & Motion Sensor', '27_alarm_motion_kit', 'Security · Replaces Dec 4 #29 & #30', 'Ruby strobe siren + curved Fresnel PIR + EMT'],
    ]),
  },
  {
    title: '08 · Procedural Systems · Three.js Dynamic Logic (7 Systems · 0 .glb)',
    note: 'Generated mathematically in Three.js so openings, paint, clearances, floors, insulation, Cut View, and EMT conduit scale live to any container.',
    items: [
      ['P01', 'Live Wall Cutout Shader', 'P01_wall_cutout_shader', 'Shader · MAXHOLES = 24', 'GLSL fragment cutout · 0 .glb', 'Perforates corrugated steel & FRP live behind openings'],
      ['P02', 'Dynamic Paint System', 'P02_dynamic_paint_system', 'Material · Shared Metal PBR', 'Dynamic RAL color · 0 extra textures', 'Applies any exterior/interior paint color live'],
      ['P03', 'Snap & Clearances', 'P03_snap_clearance_guardrails', 'Layout Math · 8" Min Spacing', 'Deterministic bounds · 0 .glb', 'Silent snapping + corner-post exclusion guardrails'],
      ['P04', 'Parametric Flooring', 'P04_parametric_flooring', 'Interior · Replaces Dec 4 #18', "Tileable PBR plane · 10'/20'/40'", 'Oak Vinyl, Gray Epoxy, Plywood & Diamond Plate'],
      ['P05', 'Parametric R-13 Wall', 'P05_parametric_insulation_r13', 'Interior · Thermal Lining', 'Auto-fit wall lining · 0 .glb', 'Studs + R-13 batt + white FRP wrapping openings'],
      ['P06', 'Cut View Interior Slice', 'P06_cut_view_interior_slice', 'Viewport · Wall/Roof Toggle', 'Live mesh visibility · 0 extra models', 'Slices open front wall + roof to inspect interior'],
      ['P07', 'Parametric EMT Conduit', 'P07_emt_conduit_system', 'Electrical · Replaces Dec 4 #23', 'Dynamic tube routing · 0 .glb', 'Routes galvanized EMT + straps between J-Box & lights'],
    ].map(([num, title, id, subtitle, file, detail]) => ({ num, title, id, subtitle, file, detail, kind: 'procedural' })),
  },
];
