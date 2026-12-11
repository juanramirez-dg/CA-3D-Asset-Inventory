// StudioViewer: Standalone Model-Viewer-style individual 3D asset inspector
// Follows the "3D Dev Handoff" look-dev recipe (AgX, RoomEnvironment IBL 0.85, warm 3-point rig,
// neutral studio floor with soft contact shadow) plus live runtime hooks:
// - Rotor / turbine spin (23, 24, 21, 07)
// - Interactive open/close animation for doors, sliding doors, roll-up curtain, and windows
// - Night LED toggle (25, 13)
// - Wireframe & Bounding Box dimension inspection

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MOD_SPECS } from './assetSpecs.js';

const STUDIO_TOP = '#BEBDBB';
const STUDIO_HORIZON = new THREE.Color('#D8D6D3');
const FLOOR = '#DCDAD7';
const NIGHT_BACKDROP = new THREE.Color('#22252b');

const SPIN_HOOKS = {
  '23_hvac_rooftop_pkg': { match: /^rotor\d*$/, axis: 'y', speed: 6 },
  '24_exhaust_fan_wall': { match: /^rotor\d*$/, axis: 'z', speed: 8 },
  '21_minisplit_outdoor': { match: /^rotor\d*$/, axis: 'z', speed: 7 },
  '07_turbine_vent_12in': { match: /^turbine_head\d*$/, axis: 'y', speed: 1.4 },
};
const LED_IDS = new Set(['25_exterior_led_wallpack', '13_led_strip_4ft']);

export class StudioViewer {
  constructor(container) {
    this.container = container;
    this.cache = new Map();
    this.clock = new THREE.Clock();
    this.spinners = [];
    this.ledMaterials = [];
    this.animTargets = {};
    this.animSpec = null;
    this.animate = true;
    this.openOn = false;
    this.openProgress = 0;
    this.night = false;
    this.wireframe = false;
    this.showBounds = false;
    this.boundsHelper = null;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);
    this.renderer = renderer;

    const scene = new THREE.Scene();
    this.dayBackground = studioGradientTexture();
    scene.background = this.dayBackground;
    scene.fog = new THREE.Fog(STUDIO_HORIZON.clone(), 10, 42);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.85;
    pmrem.dispose();
    this.scene = scene;

    this.rig = [
      { light: new THREE.DirectionalLight('#FFFDF2', 2.4), pos: new THREE.Vector3(6.5, 8.0, 7.0), shadow: true },
      { light: new THREE.DirectionalLight('#EBF5FF', 0.85), pos: new THREE.Vector3(-7.5, 5.0, 4.5) },
      { light: new THREE.DirectionalLight('#FFF2E0', 1.1), pos: new THREE.Vector3(-5.0, 5.5, -7.5) },
    ];
    for (const r of this.rig) {
      r.base = r.light.intensity;
      if (r.shadow) {
        r.light.castShadow = true;
        r.light.shadow.mapSize.set(2048, 2048);
        r.light.shadow.bias = -0.0004;
        r.light.shadow.normalBias = 0.02;
      }
      scene.add(r.light, r.light.target);
    }

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(1, 96),
      new THREE.MeshStandardMaterial({ color: FLOOR, roughness: 0.92, metalness: 0 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    this.floor = floor;

    const contact = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: radialShadowTexture(), transparent: true, opacity: 0.4, depthWrite: false })
    );
    contact.rotation.x = -Math.PI / 2;
    contact.position.y = 0.001;
    contact.renderOrder = 1;
    scene.add(contact);
    this.contact = contact;

    this.camera = new THREE.PerspectiveCamera(36, 1, 0.01, 200);
    this.controls = new OrbitControls(this.camera, renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.02;
    this.controls.autoRotateSpeed = 0.9;

    const loader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath(`${import.meta.env.BASE_URL}draco/`);
    loader.setDRACOLoader(draco);
    this.loader = loader;

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    renderer.setAnimationLoop(() => this.tick());
  }

  load(assetId, url) {
    if (!this.cache.has(assetId)) {
      const p = this.loader.loadAsync(url).then((gltf) => gltf.scene);
      p.catch(() => this.cache.delete(assetId));
      this.cache.set(assetId, p);
    }
    return this.cache.get(assetId);
  }

  async show(assetId, url) {
    this.currentId = assetId;
    this.openOn = false;
    this.openProgress = 0;

    const source = await this.load(assetId, url);
    if (this.currentId !== assetId) return;

    if (this.model) this.scene.remove(this.model);
    if (this.boundsHelper) {
      this.scene.remove(this.boundsHelper);
      this.boundsHelper = null;
    }

    const model = source.clone(true);
    let meshCount = 0;
    model.traverse((o) => {
      if (o.isMesh) {
        meshCount++;
        o.castShadow = true;
        o.receiveShadow = true;
        // Clone materials so wireframe/emissive toggles never mutate cache
        o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
      }
    });
    this.meshCount = meshCount;

    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    model.position.set(-center.x, -box.min.y, -center.z);

    const wrapper = new THREE.Group();
    wrapper.add(model);
    this.scene.add(wrapper);
    this.model = wrapper;
    this.modelSize = size;

    const worldBox = new THREE.Box3().setFromObject(wrapper);
    this.boundsHelper = new THREE.Box3Helper(worldBox, 0x111316);
    this.boundsHelper.visible = this.showBounds;
    this.scene.add(this.boundsHelper);

    this.setupHooks(assetId, model);
    this.applyWireframe();
    this.frame(size);
    this.setNight(this.night);
  }

  setupHooks(assetId, model) {
    this.spinners = [];
    this.ledMaterials = [];
    this.animTargets = {};
    this.animSpec = MOD_SPECS[assetId]?.anim || null;

    const hook = SPIN_HOOKS[assetId];
    const isLed = LED_IDS.has(assetId);

    model.traverse((o) => {
      if (hook && hook.match.test(o.name)) {
        this.spinners.push({ obj: o, axis: hook.axis, speed: hook.speed });
      }
      if (isLed && o.isMesh) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (m.name.includes('LED') || m.name.includes('Glow') || m.name.includes('Diffuser')) {
            this.ledMaterials.push(m);
          }
        }
      }
      if (this.animSpec) {
        if (this.animSpec.node && this.animSpec.node.test(o.name) && !this.animTargets.main) {
          this.animTargets.main = { obj: o, basePos: o.position.clone(), baseRot: o.rotation.clone(), baseScale: o.scale.clone() };
        }
        if (this.animSpec.left && this.animSpec.left.test(o.name) && !this.animTargets.left) {
          this.animTargets.left = { obj: o, baseRot: o.rotation.clone() };
        }
        if (this.animSpec.right && this.animSpec.right.test(o.name) && !this.animTargets.right) {
          this.animTargets.right = { obj: o, baseRot: o.rotation.clone() };
        }
      }
    });
  }

  get hasLed() {
    return this.ledMaterials.length > 0;
  }

  get hasMotion() {
    return this.spinners.length > 0;
  }

  get hasOpenAnim() {
    return Boolean(this.animSpec && (this.animTargets.main || this.animTargets.left));
  }

  setOpen(on) {
    this.openOn = on;
  }

  setWireframe(on) {
    this.wireframe = on;
    this.applyWireframe();
  }

  applyWireframe() {
    if (!this.model) return;
    this.model.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => (m.wireframe = this.wireframe));
    });
  }

  setBoundsVisible(on) {
    this.showBounds = on;
    if (this.boundsHelper) this.boundsHelper.visible = on;
  }

  setNight(night) {
    this.night = night;
    const dark = night;
    this.ledMaterials.forEach((m) => {
      if (m.emissive.getHex() === 0) m.emissive.set('#FFF0C2');
      m.emissiveIntensity = dark ? 2.4 : 0.0;
    });
    this.scene.background = dark ? NIGHT_BACKDROP : this.dayBackground;
    this.scene.fog.color.copy(dark ? NIGHT_BACKDROP : STUDIO_HORIZON);
    this.scene.environmentIntensity = dark ? 0.14 : 0.85;
    this.rig.forEach((r) => (r.light.intensity = r.base * (dark ? 0.16 : 1)));
  }

  frame(size) {
    const radius = Math.max(size.length() / 2, 0.05);
    const height = size.y;
    const scale = radius / 3.3;

    for (const r of this.rig) {
      r.light.position.copy(r.pos).multiplyScalar(scale);
      r.light.target.position.set(0, height / 2, 0);
      if (r.shadow) {
        const cam = r.light.shadow.camera;
        cam.left = cam.bottom = -radius * 1.6;
        cam.right = cam.top = radius * 1.6;
        cam.near = 0.01;
        cam.far = radius * 12;
        cam.updateProjectionMatrix();
      }
    }

    this.floor.scale.setScalar(radius * 40);
    this.contact.scale.set(size.x * 1.7 + 0.05, size.z * 1.7 + 0.05, 1);
    this.scene.fog.near = radius * 4;
    this.scene.fog.far = radius * 18;

    const fov = THREE.MathUtils.degToRad(this.camera.fov);
    const dist = (radius / Math.sin(fov / 2)) * 1.08;
    const target = new THREE.Vector3(0, height * 0.46, 0);
    const dir = new THREE.Vector3(0.95, 0.48, 1.35).normalize();
    this.camera.near = Math.max(radius / 100, 0.005);
    this.camera.far = radius * 60;
    this.camera.position.copy(target).addScaledVector(dir, dist);
    this.camera.updateProjectionMatrix();
    this.controls.target.copy(target);
    this.controls.minDistance = radius * 0.55;
    this.controls.maxDistance = radius * 8;
    this.controls.update();
    this.home = { pos: this.camera.position.clone(), target: target.clone() };
  }

  resetView() {
    if (!this.home) return;
    this.camera.position.copy(this.home.pos);
    this.controls.target.copy(this.home.target);
    this.controls.update();
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  tick() {
    const dt = Math.min(this.clock.getDelta(), 0.1);
    if (!this.container.isConnected || !this.container.offsetParent) return;

    if (this.animate) {
      this.spinners.forEach((s) => (s.obj.rotation[s.axis] += s.speed * dt));
    }

    if (this.animSpec) {
      const target = this.openOn ? 1 : 0;
      if (Math.abs(this.openProgress - target) > 0.001) {
        this.openProgress += (target - this.openProgress) * Math.min(1, dt * 6.5);
      } else {
        this.openProgress = target;
      }
      const op = this.openProgress;
      if (this.animSpec.kind === 'hinge' && this.animTargets.main) {
        this.animTargets.main.obj.rotation[this.animSpec.axis] =
          this.animTargets.main.baseRot[this.animSpec.axis] + this.animSpec.amount * op;
      } else if (this.animSpec.kind === 'double-hinge') {
        if (this.animTargets.left) this.animTargets.left.obj.rotation.y = this.animTargets.left.baseRot.y + this.animSpec.amount * op;
        if (this.animTargets.right) this.animTargets.right.obj.rotation.y = this.animTargets.right.baseRot.y - this.animSpec.amount * op;
      } else if (this.animSpec.kind === 'slide-x' && this.animTargets.main) {
        this.animTargets.main.obj.position.x = this.animTargets.main.basePos.x + this.animSpec.amount * op;
      } else if (this.animSpec.kind === 'tilt-x' && this.animTargets.main) {
        this.animTargets.main.obj.rotation.x = this.animTargets.main.baseRot.x + this.animSpec.amount * op;
      } else if (this.animSpec.kind === 'rollup' && this.animTargets.main) {
        const m = this.animTargets.main;
        m.obj.scale.y = Math.max(0.12, m.baseScale.y * (1 - 0.85 * op));
        m.obj.position.y = m.basePos.y + this.animSpec.liftY * op;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}

function studioGradientTexture() {
  const c = document.createElement('canvas');
  c.width = 2;
  c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, STUDIO_TOP);
  grad.addColorStop(0.55, `#${STUDIO_HORIZON.getHexString()}`);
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
  grad.addColorStop(0, 'rgba(0,0,0,0.85)');
  grad.addColorStop(0.45, 'rgba(0,0,0,0.42)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
