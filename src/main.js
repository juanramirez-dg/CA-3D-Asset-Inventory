import catalog from './catalog_full.json';
import { GROUPS, HEADER, modelUrl, renderUrl } from './inventory.js';
import { SHELL_SPECS, MOD_SPECS, RAL_PAINTS, FLOOR_OPTIONS } from './assetSpecs.js';

const byId = new Map(catalog.fixed_assets.map((a) => [a.id, a]));
const itemsById = new Map();
GROUPS.forEach((g) => g.items.forEach((i) => itemsById.set(i.id, { ...i, groupTitle: g.title })));
const fmt = new Intl.NumberFormat('en-US');

function fileLine(item) {
  const a = byId.get(item.id);
  if (!a) return `${item.id}.glb`;
  return `${item.id}.glb · ${fmt.format(a.faces)} faces · ${a.glb_kb.toFixed(1)} KB`;
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (v !== undefined && v !== null) node.setAttribute(k, v);
  }
  node.append(...children);
  return node;
}

function fmtFtIn(m) {
  const abs = Math.abs(m);
  const totIn = Math.round(abs / 0.0254);
  const ft = Math.floor(totIn / 12);
  const inch = totIn % 12;
  const sign = m < 0 ? '-' : '';
  return ft > 0 ? `${sign}${ft}' ${inch}"` : `${sign}${inch}"`;
}

// Clean starter layout for 3D Tester matching the 1440px Figma spec
const STARTER_BUILD = [
  { assetId: '03_personnel_door_36in', surface: 'front', pos: -1.65, y: 0.135 },
  { assetId: '04_window_industrial_36x48', surface: 'front', pos: 0.10, y: 1.16 },
  { assetId: '04_window_industrial_36x48', surface: 'front', pos: 1.72, y: 1.16 },
  { assetId: '02_ac_unit_commercial', surface: 'rear', pos: 0.0, y: 1.56 },
];

const SIMPLE_CATS = [
  { id: 'all', label: 'All' },
  { id: 'Doors', label: 'Doors' },
  { id: 'Windows', label: 'Windows' },
  { id: 'HVAC', label: 'HVAC' },
  { id: 'more', label: 'More' },
];

const MOUNT_SIMPLE = {
  'wall-cut': 'Wall',
  'wall-ext': 'Outside',
  'wall-int': 'Inside',
  roof: 'Roof',
  'roof-cut': 'Roof',
  ceiling: 'Ceiling',
  cargo: 'Cargo Door',
};

const SURFACE_LABEL = {
  front: 'Front',
  back: 'Back',
  rear: 'End',
  roof: 'Roof',
  ceiling: 'Ceiling',
  cargo: 'Cargo',
};

// ============================================================================
// TOP-LEVEL TAB ROUTER: Asset Gallery FIRST (Default) | 3D Tester SECOND
// ============================================================================
const viewGallery = document.getElementById('view-gallery');
const viewTester = document.getElementById('view-tester');
const topGalleryTools = document.getElementById('topbar-gallery-tools');
const topTesterTools = document.getElementById('topbar-tester-tools');
const tabBtns = [...document.querySelectorAll('.tab-btn')];

let activeTab = 'gallery';
let sandbox = null;
let sandboxInitPromise = null;
let latestState = null;

const handleLeft = document.getElementById('handle-left');
const handleRight = document.getElementById('handle-right');
const dimPill = document.getElementById('dim-pill');
const dimText = document.getElementById('dim-text');
const dimBadge = document.getElementById('dim-badge');

async function ensureSandbox() {
  if (sandbox) return sandbox;
  if (!sandboxInitPromise) {
    sandboxInitPromise = (async () => {
      const { ContainerSandbox } = await import('./sandbox.js');
      const stage = document.getElementById('sandbox-canvas');
      const statusEl = document.getElementById('sandbox-status');
      const toastEl = document.getElementById('sandbox-toast');
      let toastTimer = null;
      const showToast = (msg) => {
        if (!msg) return;
        toastEl.textContent = msg;
        toastEl.hidden = false;
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
          toastEl.hidden = true;
        }, 2200);
      };

      const sb = new ContainerSandbox(stage, {
        onStatus: (text) => {
          statusEl.hidden = !text;
          statusEl.textContent = text || '';
        },
        onBlocked: (msg) => showToast(msg),
        onChange: (state) => {
          latestState = state;
          renderTesterState(state);
        },
        onFrame: (hud) => {
          if (!hud) {
            handleLeft.hidden = true;
            handleRight.hidden = true;
            dimPill.hidden = true;
            return;
          }
          const stageW = stage.clientWidth || 1100;
          const stageH = stage.clientHeight || 840;
          const midY = Math.max(130, Math.min(stageH - 130, Math.round((hud.minY + hud.maxY) / 2)));

          handleLeft.hidden = false;
          handleRight.hidden = false;
          handleLeft.style.left = `${Math.max(24, Math.min(stageW - 60, Math.round(hud.minX - 4)))}px`;
          handleLeft.style.top = `${midY}px`;
          handleRight.style.left = `${Math.max(60, Math.min(stageW - 24, Math.round(hud.maxX + 4)))}px`;
          handleRight.style.top = `${midY}px`;

          dimPill.hidden = false;
          dimPill.style.left = `${Math.max(130, Math.min(stageW - 130, Math.round(hud.x)))}px`;
          dimPill.style.top = `${Math.max(130, Math.min(stageH - 108, Math.round(hud.y)))}px`;
          dimText.textContent = `${hud.leftStr} from left · ${hud.widthStr} wide`;
          dimBadge.textContent = hud.status === 'error' ? 'OVERLAP' : hud.status === 'warn' ? 'TIGHT' : 'FIT OK';
          dimBadge.className = `dim-badge ${hud.status === 'error' ? 'dim-badge--error' : hud.status === 'warn' ? 'dim-badge--warn' : ''}`;
        },
      });
      sandbox = sb;
      sb.resize();
      // Start with a clean, breathable 20ft container + 4 classic parts
      sb.floorStyle = 'oak';
      sb.insulationOn = true;
      sb.conduitOn = true;
      await sb.setShell('01_container_20ft', false);
      await Promise.all(
        STARTER_BUILD.map((item) => sb.addAsset(item.assetId, { ...item, silent: true }))
      );
      sb.updateCutoutUniforms();
      sb.rebuildConduit();
      sb.validateAndRenderOverlays();
      sb.emitChange();
      return sb;
    })();
  }
  return sandboxInitPromise;
}

function switchTab(tab, updateHash = true) {
  activeTab = tab;
  tabBtns.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
  viewGallery.hidden = tab !== 'gallery';
  viewTester.hidden = tab !== 'tester';
  topGalleryTools.hidden = tab !== 'gallery';
  topTesterTools.hidden = tab !== 'tester';
  if (updateHash) history.replaceState(null, '', tab === 'gallery' ? '#gallery' : '#tester');
  if (tab === 'tester') {
    ensureSandbox().then((sb) => sb.resize());
  }
}

tabBtns.forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));

// ============================================================================
// 3D TESTER: SIMPLE SINGLE-RAIL + FLOATING SELECTION BAR + 3-BUTTON DOCK
// ============================================================================
const shellSwitcher = document.getElementById('shell-switcher');
for (const spec of Object.values(SHELL_SPECS)) {
  const shortLbl = spec.label.replace(' Std', '');
  const b = el('button', {
    type: 'button',
    class: 'seg-btn',
    'data-shell': spec.id,
    'aria-pressed': String(spec.id === '01_container_20ft'),
    text: shortLbl,
  });
  b.addEventListener('click', async () => {
    const sb = await ensureSandbox();
    await sb.setShell(spec.id, true);
  });
  shellSwitcher.append(b);
}

document.getElementById('btn-reset-tester').addEventListener('click', async () => {
  const sb = await ensureSandbox();
  sb.clearItems(true);
});

// 5 Simple Camera Angles
const camBar = document.getElementById('cam-bar');
camBar.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-cam]');
  if (!b) return;
  const sb = await ensureSandbox();
  sb.setCameraView(b.dataset.cam, true);
  camBar.querySelectorAll('.cam-btn').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
});

// 3 Plain-English Bottom Controls
const btnSeeInside = document.getElementById('btn-see-inside');
const btnOpenDoors = document.getElementById('btn-open-doors');
const btnXray = document.getElementById('btn-xray');
const insideBadge = document.getElementById('inside-badge');

btnSeeInside.addEventListener('click', async () => {
  const sb = await ensureSandbox();
  sb.applyCutView(!sb.cutViewOn);
  sb.emitChange();
});
btnOpenDoors.addEventListener('click', async () => {
  const sb = await ensureSandbox();
  sb.setOpenDoors(!sb.openDoorsOn);
  sb.emitChange();
});
btnXray.addEventListener('click', async () => {
  const sb = await ensureSandbox();
  sb.applyXray(!sb.xrayOn);
  sb.emitChange();
});

// On-Object ‹ › Nudge Handles
function nudgeSelected(dx, dy = 0) {
  if (!sandbox) return;
  const sel = sandbox.getSelected();
  if (!sel) return;
  // Invert horizontal sign when viewing back wall from outside so Left/Right always matches screen!
  const sign = sel.surface === 'back' ? -1 : 1;
  sandbox.updateSelected({
    pos: sel.pos + dx * sign,
    y: sel.y + dy,
  });
}

handleLeft.addEventListener('click', (e) => {
  e.stopPropagation();
  nudgeSelected(-0.15);
});
handleRight.addEventListener('click', (e) => {
  e.stopPropagation();
  nudgeSelected(0.15);
});

// Right Rail Inner Tabs (Add Parts | On Container)
let activeRailTab = 'add';
const railTabBtns = [...document.querySelectorAll('.rail-tab')];
const railAddEl = document.getElementById('rail-add');
const railPlacedEl = document.getElementById('rail-placed');

function switchRailTab(tab) {
  activeRailTab = tab;
  railTabBtns.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.rail === tab)));
  railAddEl.hidden = tab !== 'add';
  railPlacedEl.hidden = tab !== 'placed';
}
railTabBtns.forEach((b) => b.addEventListener('click', () => switchRailTab(b.dataset.rail)));

// Right Rail Search & 5 Simple Category Chips
let activeCat = 'all';
let partQuery = '';
const testerCatsEl = document.getElementById('tester-cats');
const testerPartListEl = document.getElementById('tester-part-list');
const partSearchEl = document.getElementById('part-search');

partSearchEl.addEventListener('input', () => {
  partQuery = partSearchEl.value.trim().toLowerCase();
  renderPartCatalog();
});

function matchesCategory(mod, cat) {
  if (cat === 'all') return true;
  if (cat === 'more') return !['Doors', 'Windows', 'HVAC'].includes(mod.category);
  return mod.category === cat;
}

function renderPartCatalog() {
  testerCatsEl.innerHTML = '';
  for (const c of SIMPLE_CATS) {
    const b = el('button', {
      type: 'button',
      class: 'cat-pill',
      'aria-pressed': String(c.id === activeCat),
      text: c.label,
    });
    b.addEventListener('click', () => {
      activeCat = c.id;
      renderPartCatalog();
    });
    testerCatsEl.append(b);
  }

  // Count how many of each assetId are currently placed on the container
  const counts = new Map();
  if (latestState) {
    for (const it of latestState.placed) {
      counts.set(it.assetId, (counts.get(it.assetId) || 0) + 1);
    }
  }

  testerPartListEl.innerHTML = '';
  for (const [assetId, mod] of Object.entries(MOD_SPECS)) {
    if (!matchesCategory(mod, activeCat)) continue;
    if (partQuery && !mod.shortTitle.toLowerCase().includes(partQuery) && !mod.category.toLowerCase().includes(partQuery)) {
      continue;
    }

    const cnt = counts.get(assetId) || 0;
    const mountLbl = MOUNT_SIMPLE[mod.mount] || 'Wall';
    const subText =
      assetId === '26_security_grille'
        ? 'Auto-fits on any window'
        : `${mountLbl} · ${fmtFtIn(mod.width)} × ${fmtFtIn(mod.height)}`;

    let control;
    if (cnt > 0) {
      const minus = el('button', { type: 'button', class: 'step-btn', title: `Remove one ${mod.shortTitle}`, text: '−' });
      const plus = el('button', { type: 'button', class: 'step-btn', title: `Add another ${mod.shortTitle}`, text: '+' });
      minus.addEventListener('click', async () => {
        const sb = await ensureSandbox();
        const matches = sb.placed.filter((i) => i.assetId === assetId);
        if (matches.length > 0) sb.removeItem(matches[matches.length - 1].uid);
      });
      plus.addEventListener('click', async () => {
        await addModSimple(assetId, mod);
      });
      control = el('div', { class: 'stepper' }, [minus, el('span', { class: 'step-val', text: String(cnt) }), plus]);
    } else {
      const add = el('button', { type: 'button', class: 'add-btn', text: '+ Add' });
      add.addEventListener('click', async () => {
        await addModSimple(assetId, mod);
      });
      control = add;
    }

    const row = el('div', { class: `part-row ${cnt > 0 ? 'is-added' : ''}` }, [
      el('div', { class: 'part-left' }, [
        el('img', { class: 'part-thumb', src: renderUrl(assetId, false), alt: mod.shortTitle, loading: 'lazy' }),
        el('div', { class: 'part-meta' }, [
          el('span', { class: 'part-title', text: mod.shortTitle }),
          el('span', { class: 'part-sub', text: subText }),
        ]),
      ]),
      control,
    ]);
    testerPartListEl.append(row);
  }
}

async function addModSimple(assetId, mod) {
  const sb = await ensureSandbox();
  const item = await sb.addAsset(assetId);
  if (item && (mod.mount === 'wall-int' || mod.mount === 'ceiling') && !sb.cutViewOn) {
    sb.applyCutView(true);
    sb.emitChange();
  }
}

// Compact Finish Footer (5 Paint Swatches + 4 Floor Chips + Finished Interior Walls toggle)
const paintDotsEl = document.getElementById('paint-dots');
for (const p of RAL_PAINTS.slice(0, 5)) {
  const dot = el('button', {
    type: 'button',
    class: 'paint-dot',
    'data-paint': p.hex,
    'aria-pressed': String(p.hex === '#E6E7E2'),
    title: p.name,
  });
  dot.style.background = p.hex;
  dot.addEventListener('click', async () => {
    const sb = await ensureSandbox();
    sb.applyPaint(p.hex);
    sb.emitChange();
  });
  paintDotsEl.append(dot);
}

const floorPillsEl = document.getElementById('floor-pills');
const FLOOR_SHORT = { none: 'Raw', oak: 'Wood', epoxy: 'Epoxy', diamond: 'Steel' };
for (const f of FLOOR_OPTIONS) {
  const b = el('button', {
    type: 'button',
    class: 'floor-btn',
    'data-floor': f.id,
    'aria-pressed': String(f.id === 'oak'),
    text: FLOOR_SHORT[f.id] || f.label,
  });
  b.addEventListener('click', async () => {
    const sb = await ensureSandbox();
    sb.setFloorStyle(f.id);
    sb.emitChange();
  });
  floorPillsEl.append(b);
}

const chkInteriorWalls = document.getElementById('chk-interior-walls');
chkInteriorWalls.addEventListener('change', async () => {
  const sb = await ensureSandbox();
  sb.setInsulation(chkInteriorWalls.checked);
  sb.emitChange();
});

document.getElementById('btn-clear-all').addEventListener('click', async () => {
  const sb = await ensureSandbox();
  sb.clearItems(true);
});

// ---- Render Live Tester State (Selection Pill, Placed List, Steppers) ----
const selPillEl = document.getElementById('sel-pill');
const placedCountEl = document.getElementById('placed-count');
const fitBannerEl = document.getElementById('fit-banner');
const placedListEl = document.getElementById('placed-list');

function renderTesterState(state) {
  placedCountEl.textContent = String(state.placed.length);

  // Sync top/bottom buttons & finish controls
  shellSwitcher.querySelectorAll('.seg-btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.shell === state.shellId)));
  camBar.querySelectorAll('.cam-btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cam === state.activeView)));
  btnSeeInside.setAttribute('aria-pressed', String(state.cutViewOn));
  insideBadge.hidden = !state.cutViewOn;
  btnOpenDoors.setAttribute('aria-pressed', String(state.openDoorsOn));
  btnXray.setAttribute('aria-pressed', String(state.xrayOn));
  paintDotsEl.querySelectorAll('.paint-dot').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.paint === state.paintHex)));
  floorPillsEl.querySelectorAll('.floor-btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.floor === state.floorStyle)));
  chkInteriorWalls.checked = state.insulationOn;

  // Update Add Parts steppers (+ Add / - N +)
  renderPartCatalog();

  // Floating Contextual Selection Action Pill
  const sel = state.placed.find((i) => i.uid === state.selectedUid);
  if (!sel || !sel.group.visible) {
    selPillEl.hidden = true;
    selPillEl.innerHTML = '';
  } else {
    selPillEl.hidden = false;
    selPillEl.innerHTML = '';
    const mod = MOD_SPECS[sel.assetId];

    selPillEl.append(el('span', { class: 'sel-name', text: mod.shortTitle }));

    if (mod.allowedSurfaces.length > 1) {
      selPillEl.append(el('span', { class: 'sel-div' }));
      const wallGroup = el('div', { class: 'sel-group' });
      for (const s of mod.allowedSurfaces) {
        const b = el('button', {
          type: 'button',
          class: 'sel-btn',
          'aria-pressed': String(s === sel.surface),
          text: SURFACE_LABEL[s] || s,
        });
        b.addEventListener('click', () => sandbox.updateSelected({ surface: s }));
        wallGroup.append(b);
      }
      selPillEl.append(wallGroup);
    }

    selPillEl.append(el('span', { class: 'sel-div' }));
    const moveGroup = el('div', { class: 'sel-group' });
    const bL = el('button', { type: 'button', class: 'sel-btn', text: '← Move' });
    const bR = el('button', { type: 'button', class: 'sel-btn', text: 'Move →' });
    bL.addEventListener('click', () => nudgeSelected(-0.15));
    bR.addEventListener('click', () => nudgeSelected(0.15));
    moveGroup.append(bL, bR);

    if (!mod.lockFloor && sel.surface !== 'roof' && sel.surface !== 'ceiling') {
      const bU = el('button', { type: 'button', class: 'sel-btn', title: 'Move up', text: '↑' });
      const bD = el('button', { type: 'button', class: 'sel-btn', title: 'Move down', text: '↓' });
      bU.addEventListener('click', () => nudgeSelected(0, 0.10));
      bD.addEventListener('click', () => nudgeSelected(0, -0.10));
      moveGroup.append(bU, bD);
    }
    selPillEl.append(moveGroup);

    selPillEl.append(el('span', { class: 'sel-div' }));
    const bFlip = el('button', { type: 'button', class: 'sel-btn', text: 'Flip' });
    bFlip.addEventListener('click', () => sandbox.updateSelected({ flip: !sel.flip }));
    const bRm = el('button', { type: 'button', class: 'sel-btn sel-btn--danger', text: 'Remove' });
    bRm.addEventListener('click', () => sandbox.removeItem(sel.uid));
    selPillEl.append(bFlip, bRm);
  }

  // On Container Tab: Fit Status Banner + Placed List
  const errs = state.issues.filter((i) => i.level === 'error');
  const warns = state.issues.filter((i) => i.level === 'warn');

  if (state.placed.length === 0) {
    fitBannerEl.className = 'fit-banner fit-banner--ok';
    fitBannerEl.textContent = 'Empty container · Add parts from the first tab';
  } else if (errs.length > 0) {
    fitBannerEl.className = 'fit-banner fit-banner--err';
    fitBannerEl.textContent = errs[0].message;
  } else if (warns.length > 0) {
    fitBannerEl.className = 'fit-banner fit-banner--warn';
    fitBannerEl.textContent = warns[0].message;
  } else {
    fitBannerEl.className = 'fit-banner fit-banner--ok';
    fitBannerEl.textContent = `All ${state.placed.length} parts fit cleanly · No overlaps`;
  }

  const errUids = new Set(errs.flatMap((e) => e.uids));
  const shell = SHELL_SPECS[state.shellId];

  placedListEl.innerHTML = '';
  if (state.placed.length === 0) {
    placedListEl.append(el('div', { class: 'placed-empty', text: 'No parts placed yet. Switch to "Add Parts" to start testing.' }));
  } else {
    for (const it of state.placed) {
      const mod = MOD_SPECS[it.assetId];
      const half = it.surface === 'rear' || it.surface === 'cargo' ? shell.wallSpanZ / 2 : shell.wallSpanX / 2;
      const fromLeft = Math.max(0, it.pos - mod.width / 2 + half);
      const cls = [
        'placed-row',
        it.uid === state.selectedUid ? 'is-selected' : '',
        errUids.has(it.uid) ? 'is-error' : '',
      ].join(' ');

      const rmBtn = el('button', { type: 'button', class: 'rm-btn', text: 'Remove' });
      rmBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        sandbox.removeItem(it.uid);
      });

      const row = el('div', { class: cls, role: 'button', tabindex: '0' }, [
        el('div', { class: 'part-left' }, [
          el('img', { class: 'part-thumb', src: renderUrl(it.assetId, false), alt: mod.shortTitle, loading: 'lazy' }),
          el('div', { class: 'part-meta' }, [
            el('span', { class: 'part-title', text: mod.shortTitle }),
            el('span', {
              class: 'part-sub',
              text: it.attachedToUid
                ? `${SURFACE_LABEL[it.surface] || it.surface} wall · Attached to window`
                : `${SURFACE_LABEL[it.surface] || it.surface} wall · ${fmtFtIn(fromLeft)} from left`,
            }),
          ]),
        ]),
        rmBtn,
      ]);
      row.addEventListener('click', () => {
        sandbox.select(it.uid);
        if (['front', 'back', 'rear', 'roof'].includes(it.surface) && sandbox.activeView !== it.surface && sandbox.activeView !== 'iso') {
          sandbox.setCameraView(it.surface, true);
        }
      });
      placedListEl.append(row);
    }
  }
}

renderPartCatalog();

// ============================================================================
// TAB 1 (DEFAULT): ASSET GALLERY (CLEAN, AIRY) + SOLO 3D VIEWER WITH PREV/NEXT
// ============================================================================
const CLEAN_GROUP_NAMES = [
  'Containers',
  'Doors',
  'Windows',
  'HVAC & Climate',
  'Ventilation & Roof',
  'Electrical',
  'Interior & Security',
  'Dynamic Systems',
];

const galleryFiltersEl = document.getElementById('gallery-filters');
const groupsRoot = document.getElementById('groups');
const gallerySearchEl = document.getElementById('gallery-search');

let activeGalleryGroup = 'all';
let galleryQuery = '';
let visibleGalleryIds = [];

function card(item) {
  const procedural = item.kind === 'procedural';
  const isShell = Boolean(SHELL_SPECS[item.id]);
  const isMod = Boolean(MOD_SPECS[item.id]);
  const metaAsset = byId.get(item.id);
  const sizeText = procedural ? 'Dynamic' : metaAsset ? `${metaAsset.glb_kb.toFixed(0)} KB` : '3D';

  const overlayBtns = [
    el('button', { type: 'button', class: 'card-action-pill', text: procedural ? 'Inspect' : 'View 3D' }),
  ];
  if (isMod || isShell) {
    overlayBtns.push(
      el('button', {
        type: 'button',
        class: 'card-action-pill card-action-pill--sec',
        'data-send-tester': item.id,
        text: isShell ? 'Use Shell' : '+ Test',
      })
    );
  }

  return el('article', { class: 'card', 'data-id': item.id }, [
    el('div', { class: 'card-media' }, [
      el('img', { src: renderUrl(item.id, procedural), alt: item.title, loading: 'lazy', width: '1200', height: '900' }),
      el('span', { class: `card-tag ${procedural ? 'card-tag--sys' : ''}`, text: procedural ? 'PROCEDURAL' : '.GLB' }),
      el('div', { class: 'card-overlay' }, overlayBtns),
    ]),
    el('div', { class: 'card-body' }, [
      el('div', { class: 'card-row' }, [
        el('span', { class: 'card-title', text: item.title }),
        el('span', { class: 'card-size', text: sizeText }),
      ]),
      el('span', { class: 'card-desc', text: item.detail }),
    ]),
  ]);
}

function renderGalleryFilters() {
  galleryFiltersEl.innerHTML = '';
  const allBtn = el('button', {
    type: 'button',
    class: 'filter-pill',
    'aria-pressed': String(activeGalleryGroup === 'all'),
    text: 'All',
  });
  allBtn.addEventListener('click', () => {
    activeGalleryGroup = 'all';
    renderGalleryFilters();
    renderGallery();
  });
  galleryFiltersEl.append(allBtn);

  GROUPS.forEach((g, idx) => {
    const label = CLEAN_GROUP_NAMES[idx] || g.title;
    const b = el('button', {
      type: 'button',
      class: 'filter-pill',
      'aria-pressed': String(activeGalleryGroup === String(idx)),
      text: label,
    });
    b.addEventListener('click', () => {
      activeGalleryGroup = String(idx);
      renderGalleryFilters();
      renderGallery();
    });
    galleryFiltersEl.append(b);
  });
}

function renderGallery() {
  groupsRoot.innerHTML = '';
  visibleGalleryIds = [];
  const q = galleryQuery.trim().toLowerCase();

  GROUPS.forEach((g, idx) => {
    if (activeGalleryGroup !== 'all' && activeGalleryGroup !== String(idx)) return;
    const filtered = q
      ? g.items.filter(
          (i) =>
            i.title.toLowerCase().includes(q) ||
            i.id.toLowerCase().includes(q) ||
            i.detail.toLowerCase().includes(q)
        )
      : g.items;
    if (filtered.length === 0) return;

    filtered.forEach((i) => visibleGalleryIds.push(i.id));
    const cleanTitle = CLEAN_GROUP_NAMES[idx] || g.title;

    groupsRoot.append(
      el('section', { class: 'group' }, [
        el('div', { class: 'group-header' }, [
          el('h2', { text: cleanTitle }),
          el('span', { class: 'group-count', text: `${filtered.length}` }),
        ]),
        el('div', { class: 'grid' }, filtered.map(card)),
      ])
    );
  });

  if (visibleGalleryIds.length === 0) {
    groupsRoot.append(el('div', { class: 'gallery-empty', text: 'No matching assets found.' }));
  }
}

renderGalleryFilters();
renderGallery();

gallerySearchEl.addEventListener('input', () => {
  galleryQuery = gallerySearchEl.value;
  renderGallery();
});

async function sendAssetToTester(assetId) {
  if (dialog.open) dialog.close();
  switchTab('tester');
  const sb = await ensureSandbox();
  if (SHELL_SPECS[assetId]) {
    await sb.setShell(assetId, true);
  } else if (MOD_SPECS[assetId]) {
    const mod = MOD_SPECS[assetId];
    const item = await sb.addAsset(assetId);
    if (item) {
      if ((mod.mount === 'wall-int' || mod.mount === 'ceiling') && !sb.cutViewOn) {
        sb.applyCutView(true);
        sb.emitChange();
      }
      sb.focusSelected();
    }
  }
}

groupsRoot.addEventListener('click', (e) => {
  const toTester = e.target.closest('[data-send-tester]');
  if (toTester) {
    e.stopPropagation();
    sendAssetToTester(toTester.dataset.sendTester);
    return;
  }
  const c = e.target.closest('.card');
  if (c) openSoloViewer(c.dataset.id);
});

// ---- Solo Model Viewer Modal (with Previous / Next & Keyboard Navigation) ----
const dialog = document.getElementById('viewer');
const stage = document.getElementById('viewer-canvas');
const image = document.getElementById('viewer-image');
const status = document.getElementById('viewer-status');
const viewerControls = document.getElementById('viewer-controls');
const demoFrame = document.getElementById('viewer-demo');
const demoControls = document.getElementById('viewer-demo-controls');
const demoOpen = document.getElementById('viewer-demo-open');
const STUDIO_URL = `${import.meta.env.BASE_URL}editable/index.html`;
let demoLive = true;

// Procedural systems open a live example: the 3D Studio in demo mode (editable/demo.js).
function showProcedural(item) {
  demoControls.hidden = false;
  demoFrame.hidden = !demoLive;
  image.hidden = demoLive;
  vbtn('demo-live').setAttribute('aria-pressed', String(demoLive));
  vbtn('demo-shot').setAttribute('aria-pressed', String(!demoLive));
  const src = `${STUDIO_URL}?demo=${item.num}`;
  demoOpen.href = src;
  if (!demoLive) return unloadDemo();
  if (demoFrame.dataset.src !== src) {
    demoFrame.dataset.src = src;
    demoFrame.src = src;
  }
}

function unloadDemo() {
  if (!demoFrame.dataset.src) return;
  demoFrame.dataset.src = '';
  demoFrame.src = 'about:blank';
}
const viewerIndexEl = document.getElementById('viewer-index');
const vbtn = (a) => dialog.querySelector(`[data-action="${a}"]`);

let viewer = null;
let currentViewerId = null;
dialog.addEventListener('close', unloadDemo);

function setViewerStatus(text) {
  status.hidden = !text;
  status.textContent = text || '';
}

function getNavList() {
  return visibleGalleryIds.length > 0 ? visibleGalleryIds : [...itemsById.keys()];
}

function stepViewer(delta) {
  const list = getNavList();
  if (list.length <= 1) return;
  const idx = list.indexOf(currentViewerId);
  const nextIdx = idx === -1 ? 0 : (idx + delta + list.length) % list.length;
  openSoloViewer(list[nextIdx]);
}

async function openSoloViewer(id) {
  const item = itemsById.get(id);
  if (!item) return;
  currentViewerId = id;
  const procedural = item.kind === 'procedural';
  const canTest = Boolean(MOD_SPECS[id] || SHELL_SPECS[id]);

  const list = getNavList();
  const pos = list.indexOf(id);
  const hasMultiple = list.length > 1;
  viewerIndexEl.textContent = pos >= 0 ? `${pos + 1} / ${list.length}` : '';
  vbtn('prev').hidden = !hasMultiple;
  vbtn('next').hidden = !hasMultiple;

  if (hasMultiple && pos >= 0) {
    const prevItem = itemsById.get(list[(pos - 1 + list.length) % list.length]);
    const nextItem = itemsById.get(list[(pos + 1) % list.length]);
    vbtn('prev').title = prevItem ? `Previous: ${prevItem.title}` : 'Previous';
    vbtn('next').title = nextItem ? `Next: ${nextItem.title}` : 'Next';
  }

  document.getElementById('viewer-title').textContent = item.title;
  document.getElementById('viewer-meta').textContent = procedural
    ? `${item.detail} · ${item.file}`
    : `${item.detail} · ${fileLine(item)}`;

  stage.hidden = procedural;
  image.hidden = !procedural;
  viewerControls.hidden = procedural;
  demoControls.hidden = !procedural;
  demoFrame.hidden = !procedural;
  if (!procedural) unloadDemo();
  vbtn('test-sandbox').hidden = !canTest;
  vbtn('test-sandbox').textContent = SHELL_SPECS[id] ? 'Use Shell in Tester →' : 'Test on Container →';

  if (!dialog.open) dialog.showModal();

  if (procedural) {
    image.src = renderUrl(id, true);
    image.alt = item.title;
    setViewerStatus('');
    showProcedural(item);
    return;
  }

  vbtn('download').href = modelUrl(id);
  vbtn('motion').hidden = true;
  vbtn('open-anim').hidden = true;
  setViewerStatus('Loading 3D model...');

  try {
    if (!viewer) {
      const { StudioViewer } = await import('./viewer.js');
      viewer = new StudioViewer(stage);
    }
    viewer.resize();
    await viewer.show(id, modelUrl(id));
    if (viewer.currentId !== id) return;
    vbtn('motion').hidden = !viewer.hasMotion;
    vbtn('open-anim').hidden = !viewer.hasOpenAnim;
    syncViewerButtons();
    setViewerStatus('');
  } catch (err) {
    console.error(err);
    setViewerStatus('Could not load this 3D model');
  }
}

function syncViewerButtons() {
  if (!viewer) return;
  vbtn('rotate').setAttribute('aria-pressed', String(viewer.controls.autoRotate));
  vbtn('wireframe').setAttribute('aria-pressed', String(viewer.wireframe));
  vbtn('open-anim').setAttribute('aria-pressed', String(viewer.openOn));
  vbtn('open-anim').textContent = viewer.openOn ? 'Close Opening' : 'Open Door';
  vbtn('motion').setAttribute('aria-pressed', String(viewer.animate));
  vbtn('motion').textContent = viewer.animate ? 'Pause Fan' : 'Play Fan';
}

dialog.addEventListener('click', (e) => {
  if (e.target === dialog) return dialog.close();
  const action = e.target.closest('[data-action]')?.dataset.action;
  if (!action) return;
  if (action === 'close') return dialog.close();
  if (action === 'prev') return stepViewer(-1);
  if (action === 'next') return stepViewer(1);
  if (action === 'test-sandbox' && currentViewerId) return sendAssetToTester(currentViewerId);
  if (action === 'demo-live' || action === 'demo-shot') {
    demoLive = action === 'demo-live';
    return showProcedural(itemsById.get(currentViewerId));
  }
  if (!viewer) return;
  if (action === 'rotate') viewer.controls.autoRotate = !viewer.controls.autoRotate;
  if (action === 'reset') viewer.resetView();
  if (action === 'wireframe') viewer.setWireframe(!viewer.wireframe);
  if (action === 'open-anim') viewer.setOpen(!viewer.openOn);
  if (action === 'motion') viewer.animate = !viewer.animate;
  syncViewerButtons();
});

// ============================================================================
// KEYBOARD SHORTCUTS (Solo 3D Viewer Prev/Next + 3D Tester Nudge)
// ============================================================================
window.addEventListener('keydown', (e) => {
  if (e.target.matches('input, select, textarea')) return;

  // Inside Solo 3D Viewer modal: Left/Right arrows glide cleanly between assets!
  if (dialog.open) {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepViewer(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepViewer(-1);
    }
    return;
  }

  if (activeTab !== 'tester' || !sandbox) return;
  if ((e.key === 'Delete' || e.key === 'Backspace') && sandbox.selectedUid) {
    sandbox.removeItem(sandbox.selectedUid);
  } else if (e.key === 'Escape' && sandbox.selectedUid) {
    sandbox.select(null);
  } else if (e.key === 'ArrowLeft' && sandbox.selectedUid) {
    e.preventDefault();
    nudgeSelected(-0.10);
  } else if (e.key === 'ArrowRight' && sandbox.selectedUid) {
    e.preventDefault();
    nudgeSelected(0.10);
  }
});

// ============================================================================
// INITIAL ROUTE: ASSET GALLERY BY DEFAULT!
// ============================================================================
const rawHash = decodeURIComponent(location.hash.slice(1));
if (rawHash === 'tester' || rawHash === 'sandbox') {
  switchTab('tester', false);
} else if (rawHash && itemsById.has(rawHash)) {
  switchTab('gallery', false);
  openSoloViewer(rawHash);
} else {
  switchTab('gallery', false);
}
