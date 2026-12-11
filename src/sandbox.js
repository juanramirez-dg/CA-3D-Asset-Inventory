// ContainerSandbox: Interactive 3D Container Placement & Join-Fit Tester
// Implements Hybrid 3D architecture:
// - 4 dedicated ISO shells (10', 20', 40', 40' HC) with 6 semantic walls
// - P01 Live GLSL Wall & Roof Cutout Shader (MAXHOLES = 24) + real shadow cutouts
// - P02 Dynamic RAL Paint on Shell_ExteriorPaint
// - P03 Deterministic Snap & Clearances (corner posts, 8" min gap, overlap detection)
// - P04 Parametric Flooring (Oak Vinyl, Gray Epoxy, Diamond Plate)
// - P05 Parametric R-13 White FRP Interior Lining (shares P01 cutout uniforms!)
// - P06 Cut View Interior Slice (hides Wall_Front + Roof_Panel)
// - P07 Parametric EMT Conduit Auto-Routing (galvanized tubes + straps)
// - Direct 3D drag-to-position on walls/roof + X-Ray Seam Check + Live Door/Window Open & Rotor Spin

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { modelUrl } from './inventory.js';
import { SHELL_SPECS, MOD_SPECS, TEST_PRESETS } from './assetSpecs.js';

const MAX_HOLES = 24;
const STUDIO_TOP = '#C4C3C0';
const STUDIO_HORIZON = new THREE.Color('#DCDAD6');
const FLOOR_COL = '#DFDDD9';
const NIGHT_BG = new THREE.Color('#1c2026');
const CORNER_CLEARANCE = 0.36;
const REAR_CORNER_CLEARANCE = 0.22;
const MIN_GAP_CUT = 0.20;
const SNAP_STEP = 0.05;

const GRILLE_ASSET_ID = '26_security_grille';
const GRILLE_BASE_W = 1.122;
const GRILLE_BASE_H = 1.240;
const GRILLE_BASE_MIN_Y = 0.020;

const WINDOW_FIT_SPECS = {
  '04_window_industrial_36x48': { w: 1.264, h: 0.973, minY: 0.014, trimOut: 0.012 },
  '19_window_awning':           { w: 1.064, h: 1.112, minY: 0.014, trimOut: 0.020 },
  '20_window_fixed':            { w: 1.010, h: 1.162, minY: 0.000, trimOut: 0.012 },
};

const AXIS_MODE = {
  front: 0, // (x, y)
  back: 0,  // (x, y)
  rear: 1,  // (z, y)
  roof: 2,  // (x, z)
};

function makeEmptyHoles() {
  return Array.from({ length: MAX_HOLES }, () => new THREE.Vector4(0, 0, 0, 0));
}

function patchCutoutMaterial(material, uniforms, axisMode) {
  material.side = THREE.DoubleSide;
  material.customProgramCacheKey = () => `ca-cutout-v1-axis-${axisMode}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCutEnabled = uniforms.uCutEnabled;
    shader.uniforms.uHoleCount = uniforms.uHoleCount;
    shader.uniforms.uHoles = uniforms.uHoles;
    shader.uniforms.uAxisMode = { value: axisMode };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vCutWorldPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vCutWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vCutWorldPos;
        uniform int uCutEnabled;
        uniform int uHoleCount;
        uniform int uAxisMode;
        uniform vec4 uHoles[${MAX_HOLES}];`
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        if (uCutEnabled == 1 && uHoleCount > 0) {
          vec2 cp = uAxisMode == 0 ? vCutWorldPos.xy : (uAxisMode == 1 ? vCutWorldPos.zy : vCutWorldPos.xz);
          for (int i = 0; i < ${MAX_HOLES}; i++) {
            if (i >= uHoleCount) break;
            vec4 h = uHoles[i];
            if (cp.x > h.x && cp.x < h.y && cp.y > h.z && cp.y < h.w) {
              discard;
            }
          }
        }`
      );
  };
  material.needsUpdate = true;
}

function makeCutoutDepthMaterial(uniforms, axisMode) {
  const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  patchCutoutMaterial(dm, uniforms, axisMode);
  return dm;
}

function studioGradientTexture() {
  const c = document.createElement('canvas');
  c.width = 2;
  c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, STUDIO_TOP);
  grad.addColorStop(0.58, `#${STUDIO_HORIZON.getHexString()}`);
  grad.addColorStop(1, `#${STUDIO_HORIZON.getHexString()}`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 2, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function radialShadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(0,0,0,0.75)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0.32)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFloorTexture(kind) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (kind === 'oak') {
    const planks = 8;
    const ph = c.height / planks;
    for (let i = 0; i < planks; i++) {
      const y = i * ph;
      const base = 166 + ((i * 23) % 28);
      ctx.fillStyle = `rgb(${base}, ${Math.round(base * 0.74)}, ${Math.round(base * 0.5)})`;
      ctx.fillRect(0, y, c.width, ph);
      ctx.strokeStyle = 'rgba(72,44,20,0.22)';
      ctx.lineWidth = 1.2;
      for (let k = 0; k < 7; k++) {
        ctx.beginPath();
        const yy = y + 5 + k * 8;
        ctx.moveTo(0, yy);
        for (let x = 0; x <= c.width; x += 32) {
          ctx.lineTo(x, yy + Math.sin(x * 0.025 + i * 1.4 + k) * 2.2);
        }
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(42,24,10,0.45)';
      ctx.fillRect(0, y + ph - 2, c.width, 2);
      const seam = ((i * 173) + 90) % c.width;
      ctx.fillRect(seam, y, 2, ph);
    }
  } else if (kind === 'epoxy') {
    ctx.fillStyle = '#8b9299';
    ctx.fillRect(0, 0, 512, 512);
    const chips = ['#cfd5db', '#5c636b', '#aeb6be', '#2d3238', '#eceff2'];
    for (let i = 0; i < 1600; i++) {
      const x = (i * 197) % 512;
      const y = (i * 353 + (i % 7) * 19) % 512;
      const s = 1.5 + (i % 4);
      ctx.fillStyle = chips[i % chips.length];
      ctx.fillRect(x, y, s, s * 0.8);
    }
  } else if (kind === 'diamond') {
    ctx.fillStyle = '#7c838a';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#a4acb5';
    const step = 32;
    for (let y = 0; y < 512; y += step) {
      for (let x = 0; x < 512; x += step) {
        ctx.save();
        ctx.translate(x + step / 2, y + step / 2);
        ctx.rotate(((x + y) / step) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4);
        ctx.beginPath();
        ctx.ellipse(0, 0, 9, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

export function fmtFeetInches(meters) {
  const absM = Math.abs(meters);
  const totalIn = Math.round(absM / 0.0254);
  const ft = Math.floor(totalIn / 12);
  const inch = totalIn % 12;
  const sign = meters < 0 ? '-' : '';
  return ft > 0 ? `${sign}${ft}' ${inch}"` : `${sign}${inch}"`;
}

export class ContainerSandbox {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.cb = callbacks;
    this.cache = new Map();
    this.clock = new THREE.Clock();

    this.shellId = '01_container_20ft';
    this.paintHex = '#E6E7E2';
    this.floorStyle = 'none';
    this.insulationOn = false;
    this.conduitOn = true;
    this.cutoutsOn = true;
    this.cutViewOn = false;
    this.xrayOn = false;
    this.clearancesOn = false;
    this.openDoorsOn = false;
    this.openProgress = 0;
    this.nightOn = false;
    this.activeView = 'iso';

    this.placed = []; // [{ uid, assetId, surface, pos, y, depthOffset, flip, group, animTargets, spinners, ledMats }]
    this.nextUid = 1;
    this.selectedUid = null;
    this.issues = [];

    // Camera animation tween
    this.camTween = null;

    // Wall cutout uniforms per surface
    this.wallUniforms = {};
    for (const s of ['front', 'back', 'rear', 'roof']) {
      this.wallUniforms[s] = {
        uCutEnabled: { value: 1 },
        uHoleCount: { value: 0 },
        uHoles: { value: makeEmptyHoles() },
      };
    }

    this.initRenderer();
    this.initScene();
    this.initLoader();
    this.initInteraction();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.renderer.setAnimationLoop(() => this.tick());
  }

  initRenderer() {
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(renderer.domElement);
    this.renderer = renderer;
  }

  initScene() {
    const scene = new THREE.Scene();
    this.dayBg = studioGradientTexture();
    scene.background = this.dayBg;
    scene.fog = new THREE.Fog(STUDIO_HORIZON.clone(), 22, 65);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.85;
    pmrem.dispose();
    this.scene = scene;

    // 3-point warm studio lighting rig
    this.rig = [
      { light: new THREE.DirectionalLight('#FFFDF5', 2.4), pos: new THREE.Vector3(8.5, 11.0, 9.0), shadow: true },
      { light: new THREE.DirectionalLight('#EBF5FF', 0.9), pos: new THREE.Vector3(-9.5, 6.5, 6.0) },
      { light: new THREE.DirectionalLight('#FFF1DE', 1.15), pos: new THREE.Vector3(-6.5, 7.0, -9.5) },
    ];
    for (const r of this.rig) {
      r.base = r.light.intensity;
      if (r.shadow) {
        r.light.castShadow = true;
        r.light.shadow.mapSize.set(2048, 2048);
        r.light.shadow.bias = -0.0004;
        r.light.shadow.normalBias = 0.02;
        const c = r.light.shadow.camera;
        c.left = c.bottom = -9;
        c.right = c.top = 9;
        c.near = 0.5;
        c.far = 36;
      }
      scene.add(r.light, r.light.target);
    }

    // Soft interior fill light for Cut View & Night mode
    this.interiorLight = new THREE.PointLight('#FFF3D9', 0, 9, 1.5);
    this.interiorLight.position.set(0, 2.2, 0);
    scene.add(this.interiorLight);

    // Studio floor + contact shadow
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(65, 96),
      new THREE.MeshStandardMaterial({ color: FLOOR_COL, roughness: 0.92, metalness: 0 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    this.floorMesh = floor;

    const contact = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: radialShadowTexture(), transparent: true, opacity: 0.36, depthWrite: false })
    );
    contact.rotation.x = -Math.PI / 2;
    contact.position.y = 0.002;
    scene.add(contact);
    this.contactMesh = contact;

    // Subtle metric studio grid on floor
    this.gridHelper = new THREE.GridHelper(24, 24, '#c2c0bc', '#d0ceca');
    this.gridHelper.position.y = 0.003;
    this.gridHelper.material.transparent = true;
    this.gridHelper.material.opacity = 0.4;
    scene.add(this.gridHelper);

    // Container hierarchy groups
    this.shellGroup = new THREE.Group();
    this.modsGroup = new THREE.Group();
    this.proceduralGroup = new THREE.Group();
    this.overlayGroup = new THREE.Group();
    scene.add(this.shellGroup, this.modsGroup, this.proceduralGroup, this.overlayGroup);

    // Camera + OrbitControls
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.05, 180);
    this.camera.position.set(6.4, 3.9, 7.6);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.015;
    this.controls.minDistance = 1.4;
    this.controls.maxDistance = 34;
    this.controls.target.set(0, 1.3, 0);
    this.controls.update();

    // Stop camera tween if user manually interacts
    this.controls.addEventListener('start', () => {
      this.camTween = null;
    });
  }

  initLoader() {
    const loader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath(`${import.meta.env.BASE_URL}draco/`);
    loader.setDRACOLoader(draco);
    this.loader = loader;
    this.floorTexCache = {};
  }

  loadGLB(assetId) {
    if (!this.cache.has(assetId)) {
      const p = this.loader.loadAsync(modelUrl(assetId)).then((g) => g.scene);
      p.catch(() => this.cache.delete(assetId));
      this.cache.set(assetId, p);
    }
    return this.cache.get(assetId);
  }

  get shell() {
    return SHELL_SPECS[this.shellId];
  }

  // ---- Load / Switch Base Container Shell ----
  async setShell(shellId, keepItems = true) {
    if (!SHELL_SPECS[shellId]) return;
    this.shellId = shellId;
    const spec = this.shell;
    this.cb.onStatus?.(`Loading ${spec.fullLabel}...`);

    const source = await this.loadGLB(shellId);
    this.shellGroup.clear();
    const model = source.clone(true);
    this.shellParts = {};
    this.paintMaterials = [];
    this.xrayMaterials = [];

    const wallMap = {
      Wall_Front: 'front',
      Wall_Back: 'back',
      Wall_Left: 'rear',
      Roof_Panel: 'roof',
    };

    model.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;

      const surfaceKey = wallMap[o.name];
      if (surfaceKey) this.shellParts[surfaceKey] = o;
      if (o.name === 'Wall_Right_CargoDoors') this.shellParts.cargo = o;
      if (o.name === 'Shell_StructuralFrame') this.shellParts.frame = o;

      const processMat = (m) => {
        const cloned = m.clone();
        if (cloned.name === 'Shell_ExteriorPaint' || cloned.name.includes('ExteriorPaint')) {
          this.paintMaterials.push(cloned);
        }
        if (surfaceKey) {
          patchCutoutMaterial(cloned, this.wallUniforms[surfaceKey], AXIS_MODE[surfaceKey]);
          this.xrayMaterials.push(cloned);
        }
        return cloned;
      };

      o.material = Array.isArray(o.material) ? o.material.map(processMat) : processMat(o.material);
      if (surfaceKey) {
        o.customDepthMaterial = makeCutoutDepthMaterial(this.wallUniforms[surfaceKey], AXIS_MODE[surfaceKey]);
      }
    });

    this.shellGroup.add(model);

    // Resize contact shadow & directional shadow camera for 10ft / 20ft / 40ft
    this.contactMesh.scale.set(spec.L * 1.38, spec.W * 2.1, 1);
    const shHalf = Math.max(spec.L * 0.75, 5.5);
    const keyCam = this.rig[0].light.shadow.camera;
    keyCam.left = -shHalf;
    keyCam.right = shHalf;
    keyCam.top = shHalf;
    keyCam.bottom = -shHalf;
    keyCam.updateProjectionMatrix();

    if (!keepItems) {
      this.clearItems(false);
    } else {
      // Re-pack existing items cleanly with solid physics; drop items that physically cannot fit
      const prev = [...this.placed];
      this.placed = [];
      let dropped = 0;
      const attachedGrilles = [];
      for (const item of prev) {
        if (item.attachedToUid) {
          attachedGrilles.push(item);
          continue;
        }
        const mod = MOD_SPECS[item.assetId];
        const y = this.clampY(mod, item.surface, item.y);
        const free = this.getFreeIntervalsX(item.assetId, item.surface, y, item.uid);
        if (free.length > 0) {
          item.y = y;
          item.pos = this.closestInIntervals(free, item.pos);
          this.applyItemTransform(item);
          this.placed.push(item);
        } else {
          this.modsGroup.remove(item.group);
          if (this.selectedUid === item.uid) this.selectedUid = null;
          dropped++;
        }
      }
      // Re-attach surviving security grilles to their parent windows
      for (const g of attachedGrilles) {
        if (this.placed.some((p) => p.uid === g.attachedToUid)) {
          this.syncAttachedGrille(g);
          this.applyItemTransform(g);
          this.placed.push(g);
        } else {
          this.modsGroup.remove(g.group);
          if (this.selectedUid === g.uid) this.selectedUid = null;
        }
      }
      if (dropped > 0) {
        this.cb.onBlocked?.(`${dropped} part${dropped > 1 ? 's' : ''} removed because ${spec.label} is smaller`);
      }
    }

    this.applyPaint(this.paintHex);
    this.applyCutView(this.cutViewOn);
    this.applyXray(this.xrayOn);
    this.rebuildProcedural();
    this.updateCutoutUniforms();
    this.validateAndRenderOverlays();
    this.setCameraView(this.activeView, false);
    this.cb.onStatus?.('');
    this.emitChange();
  }

  // ---- Load a Built-In Test Preset ----
  async loadPreset(presetKey) {
    const p = TEST_PRESETS[presetKey];
    if (!p) return;
    this.cb.onStatus?.(`Loading ${p.label}...`);
    this.paintHex = p.paint;
    this.floorStyle = p.floor;
    this.insulationOn = p.insulation;
    this.conduitOn = p.conduit;
    this.clearItems(false);
    await this.setShell(p.shell, false);
    await Promise.all(
      p.items.map((spec) =>
        this.addAsset(spec.assetId, {
          surface: spec.surface,
          pos: spec.pos,
          y: spec.y,
          silent: true,
        })
      )
    );
    this.selectedUid = null;
    this.updateCutoutUniforms();
    this.rebuildConduit();
    this.validateAndRenderOverlays();
    this.setCameraView('iso', true);
    this.cb.onStatus?.('');
    this.emitChange();
  }

  // ---- Add a Modular .glb Asset onto the Container (Solid Collision Enforced) ----
  async addAsset(assetId, opts = {}) {
    const mod = MOD_SPECS[assetId];
    if (!mod) return null;

    let surface = opts.surface && mod.allowedSurfaces.includes(opts.surface)
      ? opts.surface
      : this.pickSmartSurface(mod);
    let y = this.clampY(mod, surface, opts.y !== undefined ? opts.y : mod.defaultY);
    let pos = opts.pos;
    let attachedToUid = null;

    // Smart Window-Attachment: Window Security Grille auto-snaps & auto-scales onto an uncovered window!
    if (assetId === GRILLE_ASSET_ID) {
      const targetWin = this.findAvailableWindowForGrille(opts.surface);
      if (!targetWin) {
        if (!opts.silent) {
          this.cb.onBlocked?.('Add a window first · Security Grille attaches directly to a window');
        }
        return null;
      }
      attachedToUid = targetWin.uid;
      surface = targetWin.surface;
      pos = targetWin.pos;
      y = targetWin.y;
    } else if (pos === undefined) {
      // If user is focused straight-on at a specific wall (Front / Back / End), respect that wall strictly so items never spawn hidden behind the container!
      const focusedWall = ['front', 'back', 'rear'].includes(this.activeView) && mod.allowedSurfaces.includes(this.activeView);
      const order = focusedWall
        ? [surface]
        : [surface, ...mod.allowedSurfaces.filter((s) => s !== surface)];
      let found = null;
      for (const candSurf of order) {
        const candY = this.clampY(mod, candSurf, mod.defaultY);
        const slot = this.findFreeSlot(assetId, candSurf, candY);
        if (slot !== null) {
          found = { surface: candSurf, pos: slot, y: candY };
          break;
        }
      }
      if (!found) {
        const wallName = surface === 'rear' ? 'End' : surface.charAt(0).toUpperCase() + surface.slice(1);
        this.cb.onBlocked?.(
          focusedWall
            ? `No space left on ${wallName} wall · Switch wall or remove a part`
            : `No free space for ${mod.shortTitle} · Remove a part or try a larger container`
        );
        return null;
      }
      if (found.surface !== surface && !opts.silent) {
        const destName = found.surface === 'rear' ? 'End' : found.surface.toUpperCase();
        this.cb.onBlocked?.(`Current wall full · Placed ${mod.shortTitle} on ${destName} wall`);
      }
      surface = found.surface;
      pos = found.pos;
      y = found.y;
    } else if (!opts.silent) {
      const free = this.getFreeIntervalsX(assetId, surface, y, null);
      if (free.length === 0) {
        this.cb.onBlocked?.(`No free space on ${surface} wall for ${mod.shortTitle}`);
        return null;
      }
      pos = this.closestInIntervals(free, pos);
    }

    const uid = `mod_${this.nextUid++}`;

    const source = await this.loadGLB(assetId);
    const root = new THREE.Group();
    root.name = uid;
    root.userData.uid = uid;

    const model = source.clone(true);
    const spinners = [];
    const ledMats = [];
    const animTargets = {};

    model.traverse((o) => {
      o.userData.uid = uid;
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        if (assetId === '25_exterior_led_wallpack' || assetId === '13_led_strip_4ft') {
          const cloneLed = (m) => {
            if (m.name.includes('LED') || m.name.includes('Glow') || m.name.includes('Diffuser')) {
              const c = m.clone();
              ledMats.push(c);
              return c;
            }
            return m;
          };
          o.material = Array.isArray(o.material) ? o.material.map(cloneLed) : cloneLed(o.material);
        }
      }
      if (mod.spin && mod.spin.node.test(o.name)) {
        spinners.push({ obj: o, axis: mod.spin.axis, speed: mod.spin.speed });
      }
      if (mod.anim) {
        if (mod.anim.node && mod.anim.node.test(o.name) && !animTargets.main) {
          animTargets.main = { obj: o, basePos: o.position.clone(), baseRot: o.rotation.clone(), baseScale: o.scale.clone() };
        }
        if (mod.anim.left && mod.anim.left.test(o.name) && !animTargets.left) {
          animTargets.left = { obj: o, baseRot: o.rotation.clone() };
        }
        if (mod.anim.right && mod.anim.right.test(o.name) && !animTargets.right) {
          animTargets.right = { obj: o, baseRot: o.rotation.clone() };
        }
      }
    });

    root.add(model);
    this.modsGroup.add(root);

    const item = {
      uid,
      assetId,
      surface,
      pos,
      y,
      depthOffset: mod.depthOffset || 0,
      flip: false,
      attachedToUid,
      group: root,
      model,
      spinners,
      ledMats,
      animTargets,
    };

    if (attachedToUid) this.syncAttachedGrille(item);
    this.applyItemTransform(item);
    this.placed.push(item);

    if (!opts.silent) {
      this.selectedUid = uid;
      this.updateCutoutUniforms();
      this.rebuildConduit();
      this.applyNightMaterials();
      this.validateAndRenderOverlays();
      this.emitChange();
    }
    return item;
  }

  // ---- Smart Window Security Grille Helpers ----
  findAvailableWindowForGrille(preferredSurface = null) {
    const taken = new Set(
      this.placed.filter((i) => i.assetId === GRILLE_ASSET_ID && i.attachedToUid).map((i) => i.attachedToUid)
    );
    const windows = this.placed.filter((i) => Boolean(WINDOW_FIT_SPECS[i.assetId]) && !taken.has(i.uid));
    if (windows.length === 0) return null;
    // 1. If user currently has an uncovered window selected, attach to it!
    const selWin = windows.find((w) => w.uid === this.selectedUid);
    if (selWin) return selWin;
    // 2. Prefer a window on the active camera wall or preferred surface
    const pref = preferredSurface || (['front', 'back', 'rear'].includes(this.activeView) ? this.activeView : null);
    if (pref) {
      const onWall = windows.find((w) => w.surface === pref);
      if (onWall) return onWall;
    }
    return windows[0];
  }

  syncAttachedGrille(grilleItem) {
    if (!grilleItem.attachedToUid) return;
    const win = this.placed.find((i) => i.uid === grilleItem.attachedToUid);
    if (!win) return;
    const fit = WINDOW_FIT_SPECS[win.assetId];
    if (!fit) return;

    const padX = 0.08; // standoff brackets clear the window casing cleanly onto the corrugated steel!
    const padY = 0.06;
    const sx = (fit.w + padX) / GRILLE_BASE_W;
    const sy = (fit.h + padY) / GRILLE_BASE_H;

    grilleItem.surface = win.surface;
    grilleItem.pos = win.pos;
    grilleItem.y = win.y + fit.minY - padY / 2 - GRILLE_BASE_MIN_Y * sy;
    grilleItem.depthOffset = fit.trimOut;
    grilleItem.scaleX = sx;
    grilleItem.scaleY = sy;
  }

  syncChildrenOf(parentUid) {
    for (const child of this.placed) {
      if (child.attachedToUid === parentUid) {
        this.syncAttachedGrille(child);
        this.applyItemTransform(child);
      }
    }
  }

  pickSmartSurface(mod) {
    if (this.activeView === 'back' && mod.allowedSurfaces.includes('back')) return 'back';
    if (this.activeView === 'rear' && mod.allowedSurfaces.includes('rear')) return 'rear';
    if (this.activeView === 'front' && mod.allowedSurfaces.includes('front')) return 'front';
    if (this.activeView === 'roof' && mod.allowedSurfaces.includes('roof')) return 'roof';
    return mod.defaultSurface;
  }

  getSurfaceSpan(surface) {
    const s = this.shell;
    if (surface === 'rear' || surface === 'cargo') {
      return { half: s.wallSpanZ / 2, corner: REAR_CORNER_CLEARANCE };
    }
    return { half: s.wallSpanX / 2, corner: CORNER_CLEARANCE };
  }

  // ---- 2D Solid-Body Collision Physics Helpers ----
  canCollide(assetIdA, assetIdB) {
    const ma = MOD_SPECS[assetIdA];
    const mb = MOD_SPECS[assetIdB];
    // Interior-only fixture vs exterior-only fixture sit on opposite sides of solid steel
    if ((ma.mount === 'wall-int' && mb.mount === 'wall-ext') || (ma.mount === 'wall-ext' && mb.mount === 'wall-int')) {
      return false;
    }
    // Security grille is intentionally mounted over a window
    if (
      (assetIdA === '26_security_grille' && mb.category === 'Windows') ||
      (assetIdB === '26_security_grille' && ma.category === 'Windows')
    ) {
      return false;
    }
    return true;
  }

  requiredGap(modA, modB) {
    return modA.cut || modB.cut ? MIN_GAP_CUT : 0.06;
  }

  verticalOverlap(yA, modA, yB, modB, surface) {
    if (surface === 'roof' || surface === 'ceiling') return true;
    const vPad = modA.cut && modB.cut ? 0.10 : 0.015;
    return Math.max(yA - (yB + modB.height), yB - (yA + modA.height)) < vPad;
  }

  clampY(mod, surface, desiredY) {
    if (mod.lockFloor) return mod.defaultY;
    if (surface === 'roof' || surface === 'ceiling') return desiredY;
    const minY = this.shell.floorY + 0.04;
    const topLimit = mod.mount === 'wall-ext' && !mod.cut ? this.shell.roofY - 0.04 : this.shell.wallTopY - 0.02;
    const maxY = topLimit - mod.height;
    return Math.max(minY, Math.min(Math.max(minY, maxY), desiredY));
  }

  getFreeIntervalsX(assetId, surface, y, ignoreUid = null) {
    const mod = MOD_SPECS[assetId];
    const { half, corner } = this.getSurfaceSpan(surface);
    const lo = -half + corner + mod.width / 2;
    const hi = half - corner - mod.width / 2;
    if (lo > hi + 1e-4) return [];

    // Build sorted list of blocked [start, end] center-coordinate ranges
    const blocked = [];
    for (const other of this.placed) {
      if (other.uid === ignoreUid || other.surface !== surface) continue;
      if (!this.canCollide(assetId, other.assetId)) continue;
      const om = MOD_SPECS[other.assetId];
      if (!this.verticalOverlap(y, mod, other.y, om, surface)) continue;
      const gap = this.requiredGap(mod, om);
      const margin = mod.width / 2 + om.width / 2 + gap;
      blocked.push([other.pos - margin, other.pos + margin]);
    }
    blocked.sort((a, b) => a[0] - b[0]);

    // Subtract blocked ranges from [lo, hi]
    const free = [];
    let cur = lo;
    for (const [b0, b1] of blocked) {
      if (b0 > cur + 1e-4) free.push([cur, Math.min(b0, hi)]);
      cur = Math.max(cur, b1);
      if (cur >= hi - 1e-4) break;
    }
    if (cur <= hi + 1e-4) free.push([cur, hi]);
    return free.filter(([a, b]) => b >= a - 1e-4);
  }

  closestInIntervals(intervals, target) {
    let best = intervals[0][0];
    let bestDist = Infinity;
    for (const [a, b] of intervals) {
      const c = Math.max(a, Math.min(b, target));
      const d = Math.abs(c - target);
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    return best;
  }

  findFreeSlot(assetId, surface, y) {
    const free = this.getFreeIntervalsX(assetId, surface, y, null);
    if (free.length === 0) return null;
    // Pick the free point closest to wall center (0) that sits comfortably inside its interval
    let best = null;
    let bestScore = Infinity;
    for (const [a, b] of free) {
      const clamped0 = Math.max(a, Math.min(b, 0));
      const snapped = Math.max(a, Math.min(b, Math.round(clamped0 / SNAP_STEP) * SNAP_STEP));
      const score = Math.abs(snapped);
      if (score < bestScore) {
        bestScore = score;
        best = snapped;
      }
    }
    return best;
  }

  resolveSolidMove(item, desiredPos, desiredY, allowJump = false) {
    const mod = MOD_SPECS[item.assetId];
    const targetY = this.clampY(mod, item.surface, desiredY);

    // 1. Check horizontal free intervals at targetY
    let useY = targetY;
    let free = this.getFreeIntervalsX(item.assetId, item.surface, useY, item.uid);

    // If changing Y caused a vertical collision into an obstacle directly above/below, freeze Y against it!
    if (free.length === 0 && Math.abs(targetY - item.y) > 1e-4) {
      useY = item.y;
      free = this.getFreeIntervalsX(item.assetId, item.surface, useY, item.uid);
    }
    if (free.length === 0) {
      return { pos: item.pos, y: item.y, blocked: true };
    }

    // Find the interval containing current pos (solid rail behavior — cannot pass through obstacles!)
    let curInterval = free.find(([a, b]) => item.pos >= a - 0.015 && item.pos <= b + 0.015);
    if (!curInterval) {
      // Pick closest interval if item started slightly outside
      let minD = Infinity;
      for (const iv of free) {
        const c = Math.max(iv[0], Math.min(iv[1], item.pos));
        if (Math.abs(c - item.pos) < minD) {
          minD = Math.abs(c - item.pos);
          curInterval = iv;
        }
      }
    }

    // If dragging with mouse and pointer clearly reached an open gap on the other side of an obstacle, allow clean jump!
    if (allowJump) {
      const directHit = free.find(([a, b]) => desiredPos >= a && desiredPos <= b);
      if (directHit) {
        return { pos: desiredPos, y: useY, blocked: Math.abs(useY - targetY) > 0.005 };
      }
    }

    // Otherwise clamp strictly inside current solid interval so objects physically collide & stop!
    const clampedPos = Math.max(curInterval[0], Math.min(curInterval[1], desiredPos));
    const blocked = Math.abs(clampedPos - desiredPos) > 0.006 || Math.abs(useY - targetY) > 0.006;
    return { pos: clampedPos, y: useY, blocked };
  }

  // ---- Smart Neighbor Swap (takes the slot of the adjacent solid part when pushed/dragged past it!) ----
  findBlockingNeighbor(item, dir) {
    const modA = MOD_SPECS[item.assetId];
    let best = null;
    let bestDist = Infinity;

    for (const other of this.placed) {
      if (other.uid === item.uid || other.attachedToUid || other.surface !== item.surface) continue;
      if (!this.canCollide(item.assetId, other.assetId)) continue;
      const modB = MOD_SPECS[other.assetId];
      if (!this.verticalOverlap(item.y, modA, other.y, modB, item.surface)) continue;

      const delta = other.pos - item.pos;
      if (dir > 0 && delta > 0 && delta < bestDist) {
        bestDist = delta;
        best = other;
      } else if (dir < 0 && delta < 0 && -delta < bestDist) {
        bestDist = -delta;
        best = other;
      }
    }
    return best;
  }

  trySwapWithNeighbor(item, dir) {
    const neighbor = this.findBlockingNeighbor(item, dir);
    if (!neighbor) return false;

    const modA = MOD_SPECS[item.assetId];
    const modB = MOD_SPECS[neighbor.assetId];
    const gap = this.requiredGap(modA, modB);
    const { half, corner } = this.getSurfaceSpan(item.surface);

    // Combined bounding span of the pair (keeps both objects tightly within their exact combined footprint!)
    const leftEdge = dir > 0 ? item.pos - modA.width / 2 : neighbor.pos - modB.width / 2;
    const rightEdge = dir > 0 ? neighbor.pos + modB.width / 2 : item.pos + modA.width / 2;

    let newPosA, newPosB;
    if (dir > 0) {
      // A takes the right slot, B slides into the left slot
      newPosB = leftEdge + modB.width / 2;
      newPosA = rightEdge - modA.width / 2;
    } else {
      // A takes the left slot, B slides into the right slot
      newPosA = leftEdge + modA.width / 2;
      newPosB = rightEdge - modB.width / 2;
    }

    // Check corner post limits for both swapped items
    const minA = -half + corner + modA.width / 2;
    const maxA = half - corner - modA.width / 2;
    const minB = -half + corner + modB.width / 2;
    const maxB = half - corner - modB.width / 2;
    if (newPosA < minA - 0.005 || newPosA > maxA + 0.005 || newPosB < minB - 0.005 || newPosB > maxB + 0.005) {
      return false;
    }

    // Ensure no overlap between A & B after swap
    const pairGap = Math.abs(newPosA - newPosB) - (modA.width / 2 + modB.width / 2);
    if (pairGap < gap - 0.01) return false;

    // Ensure neither A nor B collides with any 3rd solid object on the same wall
    const collidesThird = (candItem, candMod, candPos) => {
      for (const third of this.placed) {
        if (third.uid === item.uid || third.uid === neighbor.uid || third.attachedToUid) continue;
        if (third.surface !== candItem.surface) continue;
        if (!this.canCollide(candItem.assetId, third.assetId)) continue;
        const modC = MOD_SPECS[third.assetId];
        if (!this.verticalOverlap(candItem.y, candMod, third.y, modC, candItem.surface)) continue;
        const need = this.requiredGap(candMod, modC);
        const d = Math.abs(candPos - third.pos) - (candMod.width / 2 + modC.width / 2);
        if (d < need - 0.01) return true;
      }
      return false;
    };

    if (collidesThird(item, modA, newPosA) || collidesThird(neighbor, modB, newPosB)) {
      return false;
    }

    // Commit clean solid swap!
    item.pos = newPosA;
    neighbor.pos = newPosB;
    this.applyItemTransform(item);
    this.applyItemTransform(neighbor);
    this.syncChildrenOf(item.uid);
    this.syncChildrenOf(neighbor.uid);
    return true;
  }

  clampItemToShell(item) {
    const res = this.resolveSolidMove(item, item.pos, item.y, false);
    item.pos = res.pos;
    item.y = res.y;
  }

  applyItemTransform(item) {
    const mod = MOD_SPECS[item.assetId];
    const s = this.shell;
    const d = item.depthOffset || 0;
    const g = item.group;
    const sx = (item.scaleX || 1) * (item.flip ? -1 : 1);
    const sy = item.scaleY || 1;
    g.scale.set(sx, sy, 1);

    if (mod.mount === 'roof' || mod.mount === 'roof-cut') {
      g.position.set(item.pos, s.roofY + item.y + d, 0);
      g.rotation.set(0, 0, 0);
      return;
    }
    if (mod.mount === 'ceiling') {
      g.position.set(item.pos, s.roofInnerY - 0.095 + d, 0);
      g.rotation.set(0, 0, 0);
      return;
    }
    if (mod.mount === 'cargo') {
      g.position.set(s.cargoOuterX - 0.02 + d, item.y, item.pos);
      g.rotation.set(0, Math.PI / 2, 0);
      return;
    }

    const isCut = mod.mount === 'wall-cut';
    const isInt = mod.mount === 'wall-int';
    const frpOffset = isInt && this.insulationOn ? 0.055 : 0;

    if (item.surface === 'front') {
      const z = isCut ? s.wallFrontZ + d : isInt ? s.wallInnerZ - frpOffset - d : s.wallOuterZ + d;
      g.position.set(item.pos, item.y, z);
      g.rotation.set(0, isInt ? Math.PI : 0, 0);
    } else if (item.surface === 'back') {
      const z = isCut ? -s.wallFrontZ - d : isInt ? -s.wallInnerZ + frpOffset + d : -s.wallOuterZ - d;
      g.position.set(item.pos, item.y, z);
      g.rotation.set(0, isInt ? 0 : Math.PI, 0);
    } else if (item.surface === 'rear') {
      const x = isCut ? s.wallLeftX - d : isInt ? s.wallLeftInnerX + frpOffset + d : s.wallLeftOuterX - d;
      g.position.set(x, item.y, item.pos);
      g.rotation.set(0, isInt ? Math.PI / 2 : -Math.PI / 2, 0);
    }
  }

  // ---- P01: Update Wall & Roof Cutout Shader Uniforms ----
  updateCutoutUniforms() {
    const buckets = { front: [], back: [], rear: [], roof: [] };

    for (const item of this.placed) {
      if (item.attachedToUid) continue;
      const mod = MOD_SPECS[item.assetId];
      if (!mod.cut) continue;
      const b = buckets[item.surface];
      if (!b || b.length >= MAX_HOLES) continue;

      if (item.surface === 'roof') {
        const hw = mod.cut.w / 2;
        const hd = mod.cut.h / 2;
        b.push(new THREE.Vector4(item.pos - hw, item.pos + hw, -hd, hd));
      } else {
        const hw = mod.cut.w / 2;
        const hh = mod.cut.h / 2;
        const cy = item.y + mod.cut.yOffset;
        b.push(new THREE.Vector4(item.pos - hw, item.pos + hw, cy - hh, cy + hh));
      }
    }

    for (const key of Object.keys(this.wallUniforms)) {
      const u = this.wallUniforms[key];
      const list = buckets[key];
      u.uCutEnabled.value = this.cutoutsOn ? 1 : 0;
      u.uHoleCount.value = list.length;
      for (let i = 0; i < MAX_HOLES; i++) {
        if (i < list.length) u.uHoles.value[i].copy(list[i]);
        else u.uHoles.value[i].set(0, 0, 0, 0);
      }
    }
  }

  // ---- P02: Dynamic Paint ----
  applyPaint(hex) {
    this.paintHex = hex;
    const col = new THREE.Color(hex);
    for (const m of this.paintMaterials || []) {
      m.color.copy(col);
    }
  }

  // ---- P06: Cut View ----
  applyCutView(on) {
    this.cutViewOn = on;
    if (this.shellParts?.front) this.shellParts.front.visible = !on;
    if (this.shellParts?.roof) this.shellParts.roof.visible = !on;
    if (this.frpMeshes?.front) this.frpMeshes.front.visible = !on && this.insulationOn;
    if (this.frpMeshes?.roof) this.frpMeshes.roof.visible = !on && this.insulationOn;

    // Also dim front-wall & roof items gently or hide roof items in Cut View so interior is crystal clear
    for (const item of this.placed) {
      const mod = MOD_SPECS[item.assetId];
      if (mod.mount === 'roof' || mod.mount === 'roof-cut') {
        item.group.visible = !on;
      } else if (item.surface === 'front') {
        // Keep front-wall openings ghost-visible or hidden? In Cut View hiding front wall items reveals interior cleanly!
        item.group.visible = !on;
      } else {
        item.group.visible = true;
      }
    }
    this.interiorLight.intensity = this.nightOn ? 1.8 : on ? 0.65 : 0.0;
    this.validateAndRenderOverlays();
  }

  // ---- X-Ray / Seam Inspection Mode ----
  applyXray(on) {
    this.xrayOn = on;
    for (const m of this.xrayMaterials || []) {
      m.transparent = on;
      m.opacity = on ? 0.34 : 1.0;
      m.depthWrite = !on;
      m.needsUpdate = true;
    }
    this.validateAndRenderOverlays();
  }

  setCutoutsEnabled(on) {
    this.cutoutsOn = on;
    this.updateCutoutUniforms();
    this.validateAndRenderOverlays();
  }

  setClearancesVisible(on) {
    this.clearancesOn = on;
    this.validateAndRenderOverlays();
  }

  setOpenDoors(on) {
    this.openDoorsOn = on;
  }

  setNight(on) {
    this.nightOn = on;
    this.scene.background = on ? NIGHT_BG : this.dayBg;
    this.scene.fog.color.copy(on ? NIGHT_BG : STUDIO_HORIZON);
    this.scene.environmentIntensity = on ? 0.16 : 0.85;
    for (const r of this.rig) r.light.intensity = r.base * (on ? 0.18 : 1.0);
    this.interiorLight.intensity = on ? 2.2 : this.cutViewOn ? 0.65 : 0.0;
    this.applyNightMaterials();
  }

  applyNightMaterials() {
    for (const item of this.placed) {
      for (const m of item.ledMats) {
        if (m.emissive.getHex() === 0) m.emissive.set('#FFF0C8');
        m.emissiveIntensity = this.nightOn ? 2.4 : 0.15;
      }
    }
  }

  // ---- P04 Flooring + P05 R-13 Wall Lining + P07 EMT Conduit ----
  setFloorStyle(style) {
    this.floorStyle = style;
    this.rebuildProcedural();
  }

  setInsulation(on) {
    this.insulationOn = on;
    this.rebuildProcedural();
    for (const item of this.placed) {
      if (MOD_SPECS[item.assetId].mount === 'wall-int') {
        this.applyItemTransform(item);
      }
    }
    this.rebuildConduit();
  }

  setConduit(on) {
    this.conduitOn = on;
    this.rebuildConduit();
  }

  rebuildProcedural() {
    this.proceduralGroup.clear();
    this.frpMeshes = {};
    this.conduitGroup = new THREE.Group();
    this.proceduralGroup.add(this.conduitGroup);

    const s = this.shell;
    // Exact clear interior bounds strictly inside corner posts & rails (ZERO Z-fighting!)
    const floorL = s.wallSpanX + 0.02;
    const floorW = s.wallSpanZ + 0.02;
    const frpL = s.wallSpanX - 0.010;
    const frpW = s.wallSpanZ - 0.010;
    const inH = s.wallTopY - s.floorY - 0.008;

    // P04 Parametric Flooring (sits cleanly 5 mm above shell marine plywood slab at 0.132 m)
    if (this.floorStyle !== 'none') {
      if (!this.floorTexCache[this.floorStyle]) {
        this.floorTexCache[this.floorStyle] = makeFloorTexture(this.floorStyle);
      }
      const tex = this.floorTexCache[this.floorStyle].clone();
      tex.needsUpdate = true;
      tex.repeat.set(Math.max(1, Math.round(floorL / 1.5)), 2);
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: this.floorStyle === 'epoxy' ? 0.32 : this.floorStyle === 'diamond' ? 0.42 : 0.68,
        metalness: this.floorStyle === 'diamond' ? 0.72 : 0.05,
      });
      const floorPlane = new THREE.Mesh(new THREE.BoxGeometry(floorL, 0.012, floorW), mat);
      floorPlane.position.set(0, s.floorY + 0.009, 0);
      floorPlane.receiveShadow = true;
      this.proceduralGroup.add(floorPlane);
    }

    // P05 Parametric R-13 White FRP Interior Lining (strictly between corner posts & rails!)
    if (this.insulationOn) {
      const makeFrp = (axisKey) => {
        const m = new THREE.MeshStandardMaterial({ color: '#F3F4F1', roughness: 0.72, metalness: 0.02 });
        patchCutoutMaterial(m, this.wallUniforms[axisKey], AXIS_MODE[axisKey]);
        return m;
      };
      const t = 0.044;
      const midY = s.floorY + 0.004 + inH / 2;

      const backFrp = new THREE.Mesh(new THREE.BoxGeometry(frpL, inH, t), makeFrp('back'));
      backFrp.position.set(0, midY, -s.wallInnerZ + t / 2 + 0.004);
      backFrp.receiveShadow = true;

      const frontFrp = new THREE.Mesh(new THREE.BoxGeometry(frpL, inH, t), makeFrp('front'));
      frontFrp.position.set(0, midY, s.wallInnerZ - t / 2 - 0.004);
      frontFrp.receiveShadow = true;
      frontFrp.visible = !this.cutViewOn;

      const rearFrp = new THREE.Mesh(new THREE.BoxGeometry(t, inH, frpW), makeFrp('rear'));
      rearFrp.position.set(s.wallLeftInnerX + t / 2 + 0.004, midY, 0);
      rearFrp.receiveShadow = true;

      const ceilFrp = new THREE.Mesh(new THREE.BoxGeometry(frpL, 0.026, frpW), makeFrp('roof'));
      ceilFrp.position.set(0, s.wallTopY - 0.016, 0);
      ceilFrp.visible = !this.cutViewOn;

      this.frpMeshes = { back: backFrp, front: frontFrp, rear: rearFrp, roof: ceilFrp };
      this.proceduralGroup.add(backFrp, frontFrp, rearFrp, ceilFrp);
    }

    this.rebuildConduit();
  }

  // P07: Parametric EMT Galvanized Conduit connecting electrical items
  rebuildConduit() {
    if (!this.conduitGroup) return;
    this.conduitGroup.clear();
    if (!this.conduitOn) return;

    const elec = this.placed.filter((it) => MOD_SPECS[it.assetId].electricalNode);
    if (elec.length < 2) return;

    const s = this.shell;
    const wallZ = -s.wallInnerZ + (this.insulationOn ? 0.068 : 0.02);
    const trunkY = s.wallTopY - 0.14;
    const pipeMat = new THREE.MeshStandardMaterial({ color: '#AEB4BA', metalness: 0.78, roughness: 0.34 });
    const strapMat = new THREE.MeshStandardMaterial({ color: '#6E747A', metalness: 0.7, roughness: 0.45 });

    const addSeg = (a, b, r = 0.012) => {
      const dist = a.distanceTo(b);
      if (dist < 0.02) return;
      const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, dist, 10), pipeMat);
      cyl.position.copy(mid);
      cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3().subVectors(b, a).normalize());
      this.conduitGroup.add(cyl);
      if (dist > 0.45) {
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.034, 0.034), strapMat);
        strap.position.copy(mid);
        this.conduitGroup.add(strap);
      }
    };

    const backElec = elec.filter((it) => it.surface === 'back');
    const ceilElec = elec.filter((it) => it.surface === 'ceiling');

    const xs = [...backElec, ...ceilElec].map((it) => it.pos);
    if (xs.length >= 2) {
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      // Horizontal interior header EMT trunk along back wall
      addSeg(new THREE.Vector3(minX, trunkY, wallZ), new THREE.Vector3(maxX, trunkY, wallZ));

      for (const it of backElec) {
        const mod = MOD_SPECS[it.assetId];
        const topY = it.y + mod.height;
        addSeg(new THREE.Vector3(it.pos, topY, wallZ), new THREE.Vector3(it.pos, trunkY, wallZ));
      }
      for (const it of ceilElec) {
        const cy = s.roofInnerY - 0.05;
        addSeg(new THREE.Vector3(it.pos, trunkY, wallZ), new THREE.Vector3(it.pos, cy, wallZ));
        addSeg(new THREE.Vector3(it.pos, cy, wallZ), new THREE.Vector3(it.pos, cy, 0));
      }
    }
  }

  // ---- P03: Validation & 3D Visual QA Overlays ----
  validateAndRenderOverlays() {
    this.overlayGroup.clear();
    const issues = [];
    const badUids = new Set();
    const warnUids = new Set();

    const s = this.shell;

    for (const item of this.placed) {
      if (item.attachedToUid) continue;
      const mod = MOD_SPECS[item.assetId];
      const { half, corner } = this.getSurfaceSpan(item.surface);
      const leftDist = item.pos - mod.width / 2 - -half;
      const rightDist = half - (item.pos + mod.width / 2);

      if (leftDist < corner - 0.01 || rightDist < corner - 0.01) {
        const d = Math.min(leftDist, rightDist);
        issues.push({
          level: d < 0.05 ? 'error' : 'warn',
          uids: [item.uid],
          message: `${mod.shortTitle}: ${Math.round(d * 1000)} mm from corner post (min ${Math.round(corner * 1000)} mm)`,
        });
        (d < 0.05 ? badUids : warnUids).add(item.uid);
      }
    }

    // Pairwise spacing / overlap check on same surface & side
    for (let i = 0; i < this.placed.length; i++) {
      for (let j = i + 1; j < this.placed.length; j++) {
        const a = this.placed[i];
        const b = this.placed[j];
        if (a.attachedToUid || b.attachedToUid) continue;
        if (a.surface !== b.surface) continue;
        const ma = MOD_SPECS[a.assetId];
        const mb = MOD_SPECS[b.assetId];
        // Exterior & interior fixtures don't collide unless one is a through-wall cut
        const aInt = ma.mount === 'wall-int';
        const bInt = mb.mount === 'wall-int';
        const aExt = ma.mount === 'wall-ext';
        const bExt = mb.mount === 'wall-ext';
        if ((aInt && bExt) || (aExt && bInt)) continue;
        // Security grille is specifically meant to mount over a window!
        if (
          (a.assetId === '26_security_grille' && mb.category === 'Windows') ||
          (b.assetId === '26_security_grille' && ma.category === 'Windows')
        ) {
          continue;
        }

        const gapX = Math.abs(a.pos - b.pos) - (ma.width / 2 + mb.width / 2);
        // Surface-mounted lights/alarms placed above a door/window header clear vertically (0.0 m margin vs 0.14 m for twin cuts)
        const vPad = ma.cut && mb.cut ? 0.14 : 0.0;
        const sameBand =
          a.surface === 'roof' || a.surface === 'ceiling'
            ? true
            : Math.max(a.y - (b.y + mb.height), b.y - (a.y + ma.height)) < vPad;

        if (!sameBand) continue;
        const needGap = ma.cut || mb.cut ? MIN_GAP_CUT : 0.06;
        if (gapX < -0.005) {
          issues.push({
            level: 'error',
            uids: [a.uid, b.uid],
            message: `Overlap: ${ma.shortTitle} intersects ${mb.shortTitle} (${Math.round(-gapX * 1000)} mm)`,
          });
          badUids.add(a.uid);
          badUids.add(b.uid);
        } else if (gapX < needGap - 0.005) {
          issues.push({
            level: 'warn',
            uids: [a.uid, b.uid],
            message: `Tight gap: ${ma.shortTitle} & ${mb.shortTitle} only ${Math.round(gapX * 1000)} mm apart (rec ${Math.round(needGap * 1000)} mm)`,
          });
          warnUids.add(a.uid);
          warnUids.add(b.uid);
        }
      }
    }

    this.issues = issues;
    this.badUids = badUids;
    this.warnUids = warnUids;

    // Draw structural corner post exclusion zones if Clearances ON
    if (this.clearancesOn) {
      const zoneMat = new THREE.MeshBasicMaterial({
        color: '#e11d48',
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const h = s.wallTopY - s.floorY;
      const my = s.floorY + h / 2;
      for (const sideZ of [s.wallOuterZ + 0.01, -s.wallOuterZ - 0.01]) {
        if (sideZ > 0 && this.cutViewOn) continue;
        for (const sx of [-1, 1]) {
          const m = new THREE.Mesh(new THREE.PlaneGeometry(CORNER_CLEARANCE, h), zoneMat);
          m.position.set(sx * (s.wallSpanX / 2 - CORNER_CLEARANCE / 2), my, sideZ);
          this.overlayGroup.add(m);
        }
      }
    }

    // Draw cutout seam wireframes in X-Ray mode + selection & clearance frames
    for (const item of this.placed) {
      if (!item.group.visible) continue;
      const mod = MOD_SPECS[item.assetId];
      const isSel = item.uid === this.selectedUid;
      const isBad = badUids.has(item.uid);
      const isWarn = warnUids.has(item.uid);

      if (isSel || isBad || (this.clearancesOn && isWarn)) {
        const box = new THREE.Box3().setFromObject(item.group);
        const col = isBad ? 0xe11d48 : isWarn ? 0xd97706 : 0x111316;
        const helper = new THREE.Box3Helper(box, col);
        this.overlayGroup.add(helper);
      }

      if (this.xrayOn && mod.cut) {
        // Draw exact cyan cutout hole rectangle on the wall plane so user can inspect frame overlap!
        const w = mod.cut.w;
        const h = mod.cut.h;
        const geo = new THREE.EdgesGeometry(new THREE.PlaneGeometry(w, h));
        const mat = new THREE.LineBasicMaterial({ color: 0x06b6d4 });
        const line = new THREE.LineSegments(geo, mat);
        if (item.surface === 'front') {
          line.position.set(item.pos, item.y + mod.cut.yOffset, s.wallFrontZ);
        } else if (item.surface === 'back') {
          line.position.set(item.pos, item.y + mod.cut.yOffset, -s.wallFrontZ);
        } else if (item.surface === 'rear') {
          line.position.set(s.wallLeftX, item.y + mod.cut.yOffset, item.pos);
          line.rotation.y = Math.PI / 2;
        } else if (item.surface === 'roof') {
          line.position.set(item.pos, s.roofY + 0.005, 0);
          line.rotation.x = Math.PI / 2;
        }
        this.overlayGroup.add(line);
      }
    }
  }

  // ---- Selection, Update, Duplicate, Remove ----
  select(uid) {
    this.selectedUid = uid;
    this.validateAndRenderOverlays();
    this.emitChange();
  }

  getSelected() {
    return this.placed.find((i) => i.uid === this.selectedUid) || null;
  }

  updateSelected(patch) {
    const item = this.getSelected();
    if (!item) return;
    const mod = MOD_SPECS[item.assetId];
    const prevSurface = item.surface;
    const prevPos = item.pos;
    const prevY = item.y;

    // Attached Window Security Grille stays locked to its host window
    if (item.attachedToUid) {
      if (patch.pos !== undefined || patch.y !== undefined || patch.surface !== undefined) {
        this.cb.onBlocked?.('Attached to window · Select & move the window to move both together');
      }
      return;
    }

    if (patch.surface && patch.surface !== item.surface && mod.allowedSurfaces.includes(patch.surface)) {
      const targetY = this.clampY(mod, patch.surface, item.y);
      const free = this.getFreeIntervalsX(item.assetId, patch.surface, targetY, item.uid);
      if (free.length === 0) {
        this.cb.onBlocked?.(`No free space on ${patch.surface.toUpperCase()} wall for ${mod.shortTitle}`);
        return;
      }
      item.surface = patch.surface;
      item.y = targetY;
      item.pos = this.closestInIntervals(free, item.pos);
    }

    const desiredPos = patch.pos !== undefined ? Number(patch.pos) : item.pos;
    const desiredY = patch.y !== undefined && !mod.lockFloor ? Number(patch.y) : item.y;
    if (patch.depthOffset !== undefined) item.depthOffset = Number(patch.depthOffset);
    if (patch.flip !== undefined) item.flip = Boolean(patch.flip);

    if (patch.pos !== undefined || patch.y !== undefined) {
      const res = this.resolveSolidMove(item, desiredPos, desiredY, false);
      const triedHorizontal = patch.pos !== undefined && Math.abs(desiredPos - prevPos) > 0.005;
      const stuckHorizontal = Math.abs(res.pos - prevPos) < 0.002;

      if (res.blocked && triedHorizontal && stuckHorizontal && item.surface === prevSurface) {
        // Pushed directly into a solid neighbor -> swap slots cleanly!
        const dir = desiredPos > prevPos ? 1 : -1;
        const swapped = this.trySwapWithNeighbor(item, dir);
        if (!swapped) {
          this.cb.onBlocked?.('Corner post limit reached');
        }
      } else {
        item.pos = res.pos;
        item.y = res.y;
        if (res.blocked && Math.abs(item.pos - prevPos) < 0.002 && Math.abs(item.y - prevY) < 0.002 && item.surface === prevSurface) {
          this.cb.onBlocked?.('Limit reached');
        }
      }
    }

    this.applyItemTransform(item);
    this.syncChildrenOf(item.uid);
    this.updateCutoutUniforms();
    this.rebuildConduit();
    this.validateAndRenderOverlays();
    this.emitChange();
  }

  async duplicateSelected() {
    const item = this.getSelected();
    if (!item) return;
    await this.addAsset(item.assetId, { surface: item.surface, y: item.y });
  }

  removeItem(uid) {
    const idx = this.placed.findIndex((i) => i.uid === uid);
    if (idx === -1) return;
    const [removed] = this.placed.splice(idx, 1);
    this.modsGroup.remove(removed.group);
    if (this.selectedUid === uid) this.selectedUid = null;

    // Also remove any security grille attached to this window
    for (let i = this.placed.length - 1; i >= 0; i--) {
      if (this.placed[i].attachedToUid === uid) {
        this.modsGroup.remove(this.placed[i].group);
        if (this.selectedUid === this.placed[i].uid) this.selectedUid = null;
        this.placed.splice(i, 1);
      }
    }

    this.updateCutoutUniforms();
    this.rebuildConduit();
    this.validateAndRenderOverlays();
    this.emitChange();
  }

  clearItems(emit = true) {
    for (const item of this.placed) this.modsGroup.remove(item.group);
    this.placed = [];
    this.selectedUid = null;
    this.updateCutoutUniforms();
    this.rebuildConduit();
    this.validateAndRenderOverlays();
    if (emit) this.emitChange();
  }

  // ---- Direct 3D Raycast Selection & Wall Dragging ----
  initInteraction() {
    const el = this.renderer.domElement;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.dragPlane = new THREE.Plane();
    this.dragState = null;

    const toNdc = (e) => {
      const r = el.getBoundingClientRect();
      this.pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      this.pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    };

    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      toNdc(e);
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.modsGroup.children, true);
      if (hits.length === 0) {
        this.downPos = { x: e.clientX, y: e.clientY };
        return;
      }

      const uid = hits[0].object.userData.uid;
      let item = this.placed.find((i) => i.uid === uid);
      if (!item || !item.group.visible) return;
      // Clicking a window-attached grille selects its parent window so dragging moves both smoothly!
      if (item.attachedToUid) {
        const hostWin = this.placed.find((i) => i.uid === item.attachedToUid);
        if (hostWin) item = hostWin;
      }

      this.select(item.uid);
      this.controls.enabled = false;

      // Setup drag plane matching the object's mounting surface
      const s = this.shell;
      if (item.surface === 'front') this.dragPlane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, s.wallFrontZ));
      else if (item.surface === 'back') this.dragPlane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, -s.wallFrontZ));
      else if (item.surface === 'rear') this.dragPlane.setFromNormalAndCoplanarPoint(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(s.wallLeftX, 0, 0));
      else if (item.surface === 'cargo') this.dragPlane.setFromNormalAndCoplanarPoint(new THREE.Vector3(1, 0, 0), new THREE.Vector3(s.cargoOuterX, 0, 0));
      else this.dragPlane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, s.roofY, 0));

      const hitPt = new THREE.Vector3();
      this.raycaster.ray.intersectPlane(this.dragPlane, hitPt);
      const coord = item.surface === 'rear' || item.surface === 'cargo' ? hitPt.z : hitPt.x;
      this.dragState = {
        item,
        offsetPos: item.pos - coord,
        offsetY: item.y - hitPt.y,
        moved: false,
      };
      el.setPointerCapture(e.pointerId);
      el.style.cursor = 'grabbing';
    });

    el.addEventListener('pointermove', (e) => {
      toNdc(e);
      if (this.dragState) {
        const { item, offsetPos, offsetY } = this.dragState;
        const mod = MOD_SPECS[item.assetId];
        this.raycaster.setFromCamera(this.pointer, this.camera);
        const pt = new THREE.Vector3();
        if (this.raycaster.ray.intersectPlane(this.dragPlane, pt)) {
          const rawPos = (item.surface === 'rear' || item.surface === 'cargo' ? pt.z : pt.x) + offsetPos;
          const desiredPos = e.shiftKey ? rawPos : Math.round(rawPos / SNAP_STEP) * SNAP_STEP;
          let desiredY = item.y;
          if (!mod.lockFloor && item.surface !== 'roof' && item.surface !== 'ceiling') {
            const rawY = pt.y + offsetY;
            desiredY = e.shiftKey ? rawY : Math.round(rawY / SNAP_STEP) * SNAP_STEP;
          }
          const res = this.resolveSolidMove(item, desiredPos, desiredY, true);
          if (res.blocked && Math.abs(desiredPos - item.pos) > 0.05) {
            const dir = desiredPos > item.pos ? 1 : -1;
            const neighbor = this.findBlockingNeighbor(item, dir);
            // If cursor clearly dragged past the blocking neighbor's center, swap slots smoothly!
            if (neighbor && ((dir > 0 && desiredPos > neighbor.pos) || (dir < 0 && desiredPos < neighbor.pos))) {
              if (this.trySwapWithNeighbor(item, dir)) {
                this.updateCutoutUniforms();
                this.rebuildConduit();
                this.validateAndRenderOverlays();
                this.dragState.moved = true;
                this.emitChange();
                return;
              }
            }
          }
          item.pos = res.pos;
          item.y = res.y;
          this.applyItemTransform(item);
          this.syncChildrenOf(item.uid);
          this.updateCutoutUniforms();
          this.rebuildConduit();
          this.validateAndRenderOverlays();
          this.dragState.moved = true;
          this.emitChange();
        }
        return;
      }

      // Hover cursor hint
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.modsGroup.children, true);
      el.style.cursor = hits.length > 0 ? 'grab' : '';
    });

    const endDrag = (e) => {
      if (this.dragState) {
        try { el.releasePointerCapture(e.pointerId); } catch {}
        this.dragState = null;
        this.controls.enabled = true;
        el.style.cursor = '';
        return;
      }
      if (this.downPos) {
        const dist = Math.hypot(e.clientX - this.downPos.x, e.clientY - this.downPos.y);
        this.downPos = null;
        if (dist < 4 && this.selectedUid) {
          this.select(null);
        }
      }
    };

    el.addEventListener('pointerup', endDrag);
    el.addEventListener('pointercancel', endDrag);
  }

  // ---- Camera Presets & Focus ----
  setCameraView(view, animate = true) {
    this.activeView = view;
    const s = this.shell;
    const dist = Math.max(s.L * 1.18, 6.2);
    const midY = s.H * 0.5;
    let pos, target;

    switch (view) {
      case 'front':
        pos = new THREE.Vector3(0, midY + 0.15, Math.max(s.L * 1.48, 8.8));
        target = new THREE.Vector3(0, midY, 0);
        break;
      case 'back':
        pos = new THREE.Vector3(0, midY + 0.15, -Math.max(s.L * 1.48, 8.8));
        target = new THREE.Vector3(0, midY, 0);
        break;
      case 'rear':
        pos = new THREE.Vector3(-s.L / 2 - 4.8, midY + 0.25, 0.05);
        target = new THREE.Vector3(-s.L / 2, midY, 0);
        break;
      case 'cargo':
        pos = new THREE.Vector3(s.L / 2 + 4.8, midY + 0.25, 0.05);
        target = new THREE.Vector3(s.L / 2, midY, 0);
        break;
      case 'roof':
        pos = new THREE.Vector3(0.01, Math.max(s.L * 1.1, 7.2), 1.8);
        target = new THREE.Vector3(0, s.H, 0);
        break;
      case 'inside':
        if (!this.cutViewOn) {
          this.applyCutView(true);
          this.emitChange();
        }
        pos = new THREE.Vector3(s.L * 0.26, s.H * 1.25, s.W * 2.2);
        target = new THREE.Vector3(-s.L * 0.05, s.H * 0.45, -0.35);
        break;
      case 'iso':
      default:
        pos = new THREE.Vector3(dist * 0.72, s.H * 1.45 + 0.8, dist * 0.86);
        target = new THREE.Vector3(0, midY, 0);
        break;
    }

    if (!animate) {
      this.camera.position.copy(pos);
      this.controls.target.copy(target);
      this.controls.update();
      this.camTween = null;
    } else {
      this.camTween = {
        t: 0,
        dur: 0.42,
        fromPos: this.camera.position.clone(),
        toPos: pos,
        fromTarget: this.controls.target.clone(),
        toTarget: target,
      };
    }
  }

  focusSelected() {
    const item = this.getSelected();
    if (!item) return;
    const box = new THREE.Box3().setFromObject(item.group);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const r = Math.max(size.length() * 0.9, 1.3);

    const mod = MOD_SPECS[item.assetId];
    let dir = new THREE.Vector3(0.45, 0.25, 1).normalize();
    if (item.surface === 'back') dir = new THREE.Vector3(0.35, 0.22, mod.mount === 'wall-int' ? 1 : -1).normalize();
    else if (item.surface === 'rear') dir = new THREE.Vector3(mod.mount === 'wall-int' ? 1 : -1, 0.22, 0.35).normalize();
    else if (item.surface === 'cargo') dir = new THREE.Vector3(1, 0.18, 0.45).normalize();
    else if (item.surface === 'roof') dir = new THREE.Vector3(0.45, 0.9, 0.55).normalize();

    this.camTween = {
      t: 0,
      dur: 0.38,
      fromPos: this.camera.position.clone(),
      toPos: center.clone().addScaledVector(dir, r * 1.9),
      fromTarget: this.controls.target.clone(),
      toTarget: center,
    };
  }

  // ---- Compute 2D screen-space HUD readout + bounding rect for the selected object ----
  getSelectedHudData() {
    const item = this.getSelected();
    if (!item || !item.group.visible) return null;
    const mod = MOD_SPECS[item.assetId];
    const box = new THREE.Box3().setFromObject(item.group);

    const corners = [
      new THREE.Vector3(box.min.x, box.min.y, box.min.z),
      new THREE.Vector3(box.min.x, box.min.y, box.max.z),
      new THREE.Vector3(box.min.x, box.max.y, box.min.z),
      new THREE.Vector3(box.min.x, box.max.y, box.max.z),
      new THREE.Vector3(box.max.x, box.min.y, box.min.z),
      new THREE.Vector3(box.max.x, box.min.y, box.max.z),
      new THREE.Vector3(box.max.x, box.max.y, box.min.z),
      new THREE.Vector3(box.max.x, box.max.y, box.max.z),
    ];

    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    let anyVisible = false;
    for (const c of corners) {
      c.project(this.camera);
      if (c.z <= 1) anyVisible = true;
      const sx = (c.x * 0.5 + 0.5) * w;
      const sy = (-c.y * 0.5 + 0.5) * h;
      if (sx < minX) minX = sx;
      if (sx > maxX) maxX = sx;
      if (sy < minY) minY = sy;
      if (sy > maxY) maxY = sy;
    }
    if (!anyVisible) return null;

    const { half } = this.getSurfaceSpan(item.surface);
    const leftM = Math.max(0, item.pos - mod.width / 2 + half);
    const rightM = Math.max(0, half - (item.pos + mod.width / 2));

    const status = this.badUids?.has(item.uid)
      ? 'error'
      : this.warnUids?.has(item.uid)
      ? 'warn'
      : 'ok';

    return {
      x: (minX + maxX) / 2,
      y: maxY + 14,
      minX,
      maxX,
      minY,
      maxY,
      title: mod.shortTitle,
      status,
      leftStr: fmtFeetInches(leftM),
      widthStr: fmtFeetInches(mod.width),
      rightStr: fmtFeetInches(rightM),
      surface: item.surface,
    };
  }

  emitChange() {
    this.cb.onChange?.({
      shellId: this.shellId,
      placed: this.placed,
      selectedUid: this.selectedUid,
      issues: this.issues,
      cutViewOn: this.cutViewOn,
      xrayOn: this.xrayOn,
      clearancesOn: this.clearancesOn,
      cutoutsOn: this.cutoutsOn,
      openDoorsOn: this.openDoorsOn,
      nightOn: this.nightOn,
      paintHex: this.paintHex,
      floorStyle: this.floorStyle,
      insulationOn: this.insulationOn,
      conduitOn: this.conduitOn,
      activeView: this.activeView,
    });
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  tick() {
    const dt = Math.min(this.clock.getDelta(), 0.08);
    if (!this.container.isConnected || !this.container.offsetParent) return;

    // Camera smooth tween
    if (this.camTween) {
      this.camTween.t = Math.min(1, this.camTween.t + dt / this.camTween.dur);
      const e = 1 - Math.pow(1 - this.camTween.t, 3);
      this.camera.position.lerpVectors(this.camTween.fromPos, this.camTween.toPos, e);
      this.controls.target.lerpVectors(this.camTween.fromTarget, this.camTween.toTarget, e);
      if (this.camTween.t >= 1) this.camTween = null;
    }

    // Smooth open/close animation for doors, windows, roll-up curtains
    const targetOpen = this.openDoorsOn ? 1 : 0;
    if (Math.abs(this.openProgress - targetOpen) > 0.001) {
      this.openProgress += (targetOpen - this.openProgress) * Math.min(1, dt * 6.5);
    } else {
      this.openProgress = targetOpen;
    }
    const op = this.openProgress;

    for (const item of this.placed) {
      for (const sp of item.spinners) {
        sp.obj.rotation[sp.axis] += sp.speed * dt;
      }
      const anim = MOD_SPECS[item.assetId].anim;
      if (!anim) continue;
      if (anim.kind === 'hinge' && item.animTargets.main) {
        item.animTargets.main.obj.rotation[anim.axis] = item.animTargets.main.baseRot[anim.axis] + anim.amount * op;
      } else if (anim.kind === 'double-hinge') {
        if (item.animTargets.left) item.animTargets.left.obj.rotation.y = item.animTargets.left.baseRot.y + anim.amount * op;
        if (item.animTargets.right) item.animTargets.right.obj.rotation.y = item.animTargets.right.baseRot.y - anim.amount * op;
      } else if (anim.kind === 'slide-x' && item.animTargets.main) {
        item.animTargets.main.obj.position.x = item.animTargets.main.basePos.x + anim.amount * op;
      } else if (anim.kind === 'tilt-x' && item.animTargets.main) {
        item.animTargets.main.obj.rotation.x = item.animTargets.main.baseRot.x + anim.amount * op;
      } else if (anim.kind === 'rollup' && item.animTargets.main) {
        const m = item.animTargets.main;
        m.obj.scale.y = Math.max(0.12, m.baseScale.y * (1 - 0.85 * op));
        m.obj.position.y = m.basePos.y + anim.liftY * op;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.cb.onFrame?.(this.getSelectedHudData());
  }
}
