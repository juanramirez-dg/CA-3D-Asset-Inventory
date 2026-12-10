// Card copy mirrors the Figma board "Hybrid 3D Asset Inventory (Upgraded Kit)".
// Numbers, faces and KB come from catalog_full.json (the single source of truth).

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

export const GROUPS = [
  {
    title: 'Fixed Modular Assets · Built & Ready (18 Draco .glb)',
    note: 'Modeled in Blender 5.1, compressed with Draco (~2.37 MB total across all 18 files), saved in 3d-modular-kit/glb/.',
    items: fixed([
      ['01', '20ft Container Shell', '01_container_20ft', 'Base Shell  ·  Replaces Dec 4 #01/#02', '6.0 x 2.4 x 2.6 m · Pivot: Floor (target ~450 KB)'],
      ['02', '10ft Container Shell', '09_container_10ft', 'Base Shell  ·  Dedicated 10ft ISO', '3.08 x 2.46 x 2.59 m · Separate walls, no stretch'],
      ['03', '40ft Container Shell', '10_container_40ft', 'Base Shell  ·  Dedicated 40ft ISO', '12.22 x 2.45 x 2.59 m · True corrugation pitch'],
      ['04', '40ft High Cube Shell', '11_container_40ft_hc', 'Base Shell  ·  9\'6" High Cube', '12.22 x 2.45 x 2.90 m · Authentic HC stripes'],
      ['05', '36" Personnel Door', '03_personnel_door_36in', 'Doors  ·  Replaces Dec 4 #03', '1.01 x 0.21 x 2.12 m · Walk-through steel door'],
      ['06', '8ft Corrugated Roll-Up', '05_rollup_door_8ft', 'Doors  ·  Replaces Dec 4 #04 & #06', '2.50 x 0.28 x 2.18 m · Commercial roll-up shutter'],
      ['07', 'Steel Sliding Door', '14_sliding_door_steel', 'Doors  ·  CA Catalog Subtype #3', '2.51 x 0.27 x 2.32 m · Overhead track + rollers'],
      ['08', 'Corrugated Double Door', '15_corrugated_double_door', 'Doors  ·  Replaces Dec 4 #05', '2.33 x 0.18 x 2.27 m · Twin steel leaves + cams'],
      ['09', '36"x48" Sliding Window', '04_window_industrial_36x48', 'Windows  ·  Replaces Dec 4 #07 & #32', '1.01 x 0.19 x 1.28 m · Replaces 9.37 MB scan!'],
      ['10', 'Commercial Window AC', '02_ac_unit_commercial', 'HVAC  ·  Replaces Dec 4 #12 & #31', '1.15 x 0.68 x 0.57 m · Optimize target ~150 KB'],
      ['11', 'Bard Wall-Mount HVAC', '16_bard_hvac_wall', 'HVAC  ·  CA Catalog Subtype #2', '1.09 x 0.59 x 1.88 m · Vertical 40ft office unit'],
      ['12', '14" Louvered Vent', '06_louver_vent_14in', 'Ventilation  ·  Replaces Dec 4 #14', '0.38 x 0.08 x 0.38 m · Galvanized wall louver'],
      ['13', '12" Roof Turbine Vent', '07_turbine_vent_12in', 'Ventilation  ·  Replaces Dec 4 #15', '0.46 x 0.46 x 0.45 m · Roof rotary exhaust'],
      ['14', 'Roof Skylight Panel', '17_roof_skylight_panel', 'Roof  ·  Replaces Dec 4 #17', '1.38 x 1.16 x 0.18 m · Curb + frosted glazing'],
      ['15', 'Breaker Panel + Outlets', '12_electrical_panel_kit', 'Electrical  ·  Replaces Dec 4 #20/#21/#22', '0.86 x 0.17 x 0.55 m · NEMA panel + switch + GFCI'],
      ['16', '4ft LED Ceiling Strip', '13_led_strip_4ft', 'Electrical  ·  Replaces Dec 4 #19', '1.32 x 0.14 x 0.09 m · Vapor-tight LED fixture'],
      ['17', 'Heavy-Duty Shelving', '18_wall_shelving_rack', 'Interior  ·  CA Mod Sheet Catalog', '1.82 x 0.57 x 1.95 m · 3-tier D-ring steel rack'],
      ['18', 'Cargo Lockbox + Padlock', '08_security_lockbox', 'Security  ·  Replaces Dec 4 #26 & #27', '0.26 x 0.14 x 0.26 m · Shroud + brass padlock'],
    ]),
  },
  {
    title: 'Fixed Modular Assets · Prototype Parity Kit (10 Draco .glb · Completed)',
    note: 'All 10 remaining Dec 4 prototype pieces modeled in Blender & exported to Draco .glb (~217 KB combined) for 100% visual parity.',
    items: fixed([
      ['19', 'Awning Window', '19_window_awning', 'Windows  ·  Replaces Dec 4 #08', 'Top-hinged angled awning sash + aluminum frame'],
      ['20', 'Fixed Picture Window', '20_window_fixed', 'Windows  ·  Replaces Dec 4 #09', 'Fixed industrial dual-pane glass + security frame'],
      ['21', 'Mini-Split Outdoor Unit', '21_minisplit_outdoor', 'HVAC  ·  Replaces Dec 4 #10', 'Wall-bracket condenser with fan grille & copper lines'],
      ['22', 'Mini-Split Indoor Head', '22_minisplit_indoor', 'HVAC  ·  Replaces Dec 4 #11', 'Sleek high-wall interior air handler with louver vane'],
      ['23', 'Rooftop Package Unit', '23_hvac_rooftop_pkg', 'HVAC  ·  Replaces Dec 4 #13', 'Commercial RTU curb · OSHA guard + Z-spin rotor + economizer'],
      ['24', 'Exhaust Fan (Animated)', '24_exhaust_fan_wall', 'Ventilation  ·  Replaces Dec 4 #16', 'Hollow venturi shroud + OSHA cage + swept rotor (Y-axis spin)'],
      ['25', 'Exterior LED Wall-Pack Light', '25_exterior_led_wallpack', 'Electrical  ·  Replaces Dec 4 #25', 'IP65 closed die-cast LED wall-pack · 21 cm H (clears doors)'],
      ['26', 'Window Security Grille', '26_security_grille', 'Security  ·  Replaces Dec 4 #28', 'Welded steel burglar bars + tamper-proof brackets'],
      ['27', 'Alarm & Motion Sensor', '27_alarm_motion_kit', 'Security  ·  Replaces Dec 4 #29 & #30', 'Exterior strobe siren + weatherproof PIR sensor'],
      ['28', 'Exterior Weatherproof J-Box', '28_exterior_jbox_inlet', 'Electrical  ·  Replaces Dec 4 #24', 'NEMA 3R cast enclosure · gasket, flip-hatch & conduit hubs'],
    ]),
  },
  {
    title: 'Procedural Systems · Three.js Dynamic Logic (6 Systems · 0 .glb)',
    note: 'Generated mathematically in Three.js so walls, colors, clearances, floors, insulation & Cut View scale live to any container.',
    items: [
      ['P01', 'Live Wall Cutout Shader', 'P01_wall_cutout_shader', 'Shader  ·  MAXHOLES = 24', 'GLSL fragment cutout · 0 .glb', 'Perforates corrugated steel live behind openings'],
      ['P02', 'Dynamic Paint System', 'P02_dynamic_paint_system', 'Material  ·  Shared Metal PBR', 'Dynamic RAL color · 0 extra textures', 'Applies any exterior/interior paint color live'],
      ['P03', 'Snap & Clearances', 'P03_snap_clearance_guardrails', 'Layout Math  ·  8" Min Spacing', 'Deterministic bounds · 0 .glb', 'Silent snapping + corner-post exclusion guardrails'],
      ['P04', 'Parametric Flooring', 'P04_parametric_flooring', 'Interior  ·  Replaces Dec 4 #18', "Tileable PBR plane · 10'/20'/40'", 'Oak Vinyl, Gray Epoxy, Plywood & Diamond Plate'],
      ['P05', 'Parametric R-13 Wall', 'P05_parametric_insulation_r13', 'Interior  ·  Thermal Lining', 'Auto-fit wall lining · 0 .glb', 'Studs + R-13 batt + white FRP wrapping openings'],
      ['P06', 'Cut View Interior Slice', 'P06_cut_view_interior_slice', 'Viewport  ·  Wall/Roof Toggle', 'Live mesh visibility · 0 extra models', 'Slices open front wall + roof to inspect interior'],
    ].map(([num, title, id, subtitle, file, detail]) => ({ num, title, id, subtitle, file, detail, kind: 'procedural' })),
  },
];
