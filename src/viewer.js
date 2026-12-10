// Studio viewer that follows the "3D Dev Handoff" look-dev recipe:
// AgX tone mapping, RoomEnvironment IBL (0.85), warm 3-point rig, matte neutral studio floor
// with soft contact shadow, ~38° vertical FOV, plus the live runtime hooks (rotors, LED).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// Neutral grey cyclorama sampled from the Cycles studio renders (renders/*.png),
// so the viewer matches the card images rather than tinting every asset warm.
const STUDIO_TOP = '#B8B7B6';
const STUDIO_HORIZON = new THREE.Color('#D6D5D3');
const FLOOR = '#DAD9D7';
const NIGHT_BACKDROP = new THREE.Color('#2a2c30');

// Per-asset material fixes so the live model matches its studio render.
// 01_container_20ft ships a rust-red diffuse texture (from the original KB3D source) that the
// Blender render does not use; drop it and keep the neutral base color + normal map.
const MATERIAL_FIXES = {
  '01_container_20ft': {
    Container_Body_Neutral: (m) => {
      m.map = null;
      m.needsUpdate = true;
    },
  },
};

// Spin hooks from the handoff: which parts rotate, around which axis, and how fast (rad/s).
const SPIN_HOOKS = {
  '23_hvac_rooftop_pkg': { match: /^rotor$/i, axis: 'y', speed: 6 },
  '24_exhaust_fan_wall': { match: /^(rotor|ImpellerBlade_\d+|Rotor_.*)$/i, axis: 'z', speed: 8 },
  '07_turbine_vent_12in': { match: /^Turbine_(FinHi|FinLo|TopCap|TopRim|Finial|InnerDark)/, axis: 'y', speed: 1.2 },
};
const LED_HOOK = { id: '25_exterior_led_wallpack', material: 'PBR_LED_Lens', day: 0, night: 2.4 };

export class StudioViewer {
  constructor(container) {
    this.container = container;
    this.cache = new Map(); // Map<assetId, Promise<THREE.Group>>
    this.clock = new THREE.Clock();
    this.spinners = [];
    this.ledMaterials = [];
    this.animate = true;
    this.night = false;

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
    scene.fog = new THREE.Fog(STUDIO_HORIZON.clone(), 10, 40);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.85;
    this.scene = scene;

    // 3-point rig. Positions are the handoff values; they get rescaled to each model's size.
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
      new THREE.MeshBasicMaterial({ map: radialShadowTexture(), transparent: true, opacity: 0.42, depthWrite: false })
    );
    contact.rotation.x = -Math.PI / 2;
    contact.position.y = 0.001;
    contact.renderOrder = 1;
    scene.add(contact);
    this.contact = contact;

    this.camera = new THREE.PerspectiveCamera(38, 1, 0.01, 200);
    this.controls = new OrbitControls(this.camera, renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.02;
    this.controls.autoRotateSpeed = 0.8;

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
      const p = this.loader.loadAsync(url).then((gltf) => {
        const fixes = MATERIAL_FIXES[assetId];
        if (fixes) {
          gltf.scene.traverse((o) => {
            if (!o.isMesh) return;
            (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => fixes[m.name]?.(m));
          });
        }
        return gltf.scene;
      });
      p.catch(() => this.cache.delete(assetId));
      this.cache.set(assetId, p);
    }
    return this.cache.get(assetId);
  }

  async show(assetId, url) {
    this.currentId = assetId;
    const source = await this.load(assetId, url);
    if (this.currentId !== assetId) return; // user already opened another asset

    if (this.model) this.scene.remove(this.model);
    const model = source.clone(true);
    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });

    // Sit the model on the floor (Y = 0) and centre it in X/Z.
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    model.position.set(-center.x, -box.min.y, -center.z);
    const wrapper = new THREE.Group();
    wrapper.add(model);
    this.scene.add(wrapper);
    this.model = wrapper;

    this.setupHooks(assetId, model);
    this.frame(size);
    this.setNight(this.night);
  }

  setupHooks(assetId, model) {
    this.spinners = [];
    this.ledMaterials = [];
    const hook = SPIN_HOOKS[assetId];
    if (hook) {
      const named = model.getObjectByName('rotor');
      if (named && hook.match.test('rotor')) {
        this.spinners.push({ obj: named, axis: hook.axis, speed: hook.speed });
      } else {
        // No dedicated rotor node: gather the moving parts under a pivot at the parent's origin.
        const parts = [];
        model.traverse((o) => {
          if (o !== model && hook.match.test(o.name) && !parts.some((p) => isAncestor(p, o))) parts.push(o);
        });
        if (parts.length) {
          const parent = parts[0].parent;
          const pivot = new THREE.Group();
          parent.add(pivot);
          parts.forEach((p) => pivot.attach(p));
          this.spinners.push({ obj: pivot, axis: hook.axis, speed: hook.speed });
        }
      }
    }
    if (assetId === LED_HOOK.id) {
      // Clone the lens material so the day/night toggle never leaks into the cached source scene.
      const swap = (m) => {
        if (m.name !== LED_HOOK.material) return m;
        const copy = m.clone();
        this.ledMaterials.push(copy);
        return copy;
      };
      model.traverse((o) => {
        if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
      });
    }
  }

  get hasLed() {
    return this.ledMaterials.length > 0;
  }

  get hasMotion() {
    return this.spinners.length > 0;
  }

  setNight(night) {
    this.night = night;
    const isLed = this.hasLed;
    const dark = night && isLed;
    this.ledMaterials.forEach((m) => {
      if (m.emissive.getHex() === 0) m.emissive.set('#FFF0C2');
      m.emissiveIntensity = dark ? LED_HOOK.night : LED_HOOK.day;
    });
    this.scene.background = dark ? NIGHT_BACKDROP : this.dayBackground;
    this.scene.fog.color.copy(dark ? NIGHT_BACKDROP : STUDIO_HORIZON);
    this.scene.environmentIntensity = dark ? 0.12 : 0.85;
    this.rig.forEach((r) => (r.light.intensity = r.base * (dark ? 0.15 : 1)));
  }

  frame(size) {
    const radius = Math.max(size.length() / 2, 0.05);
    const height = size.y;

    // Rescale the handoff rig (authored for a ~6 m container) to this model.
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
    const dist = (radius / Math.sin(fov / 2)) * 1.05;
    const target = new THREE.Vector3(0, height * 0.45, 0);
    const dir = new THREE.Vector3(1, 0.55, 1.35).normalize();
    this.camera.near = Math.max(radius / 100, 0.005);
    this.camera.far = radius * 60;
    this.camera.position.copy(target).addScaledVector(dir, dist);
    this.camera.updateProjectionMatrix();
    this.controls.target.copy(target);
    this.controls.minDistance = radius * 0.6;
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
    if (!this.container.isConnected || !this.container.offsetParent) return; // modal hidden
    if (this.animate) this.spinners.forEach((s) => (s.obj.rotation[s.axis] += s.speed * dt));
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}

function isAncestor(a, b) {
  for (let p = b.parent; p; p = p.parent) if (p === a) return true;
  return false;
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
  grad.addColorStop(0, 'rgba(0,0,0,0.9)');
  grad.addColorStop(0.45, 'rgba(0,0,0,0.45)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
