import catalog from './catalog_full.json';
import { GROUPS, HEADER, modelUrl, renderUrl } from './inventory.js';

const byId = new Map(catalog.fixed_assets.map((a) => [a.id, a]));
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
    else node.setAttribute(k, v);
  }
  node.append(...children);
  return node;
}

function card(item) {
  const procedural = item.kind === 'procedural';
  const title = `${item.num} · ${item.title}`;
  return el('button', { type: 'button', class: 'card', 'data-id': item.id, 'aria-label': `Open ${title}` }, [
    el('div', { class: 'card-top' }, [
      el('span', { class: 'card-title', text: title }),
      el('span', { class: `pill ${procedural ? 'pill--blue' : 'pill--dark'}`, text: procedural ? 'PROCEDURAL' : 'READY · .GLB' }),
    ]),
    el('div', { class: 'card-media' }, [
      el('img', { src: renderUrl(item.id, procedural), alt: title, loading: 'lazy', width: '1200', height: '900' }),
      el('span', { class: 'card-hint', text: procedural ? 'View render' : 'View in 3D' }),
    ]),
    el('div', { class: 'card-meta' }, [
      el('span', { class: 'm1', text: item.subtitle }),
      el('span', { class: 'm2', text: procedural ? item.file : fileLine(item) }),
      el('span', { class: 'm3', text: item.detail }),
    ]),
  ]);
}

for (const [key, text] of Object.entries({ title: HEADER.title, pill: HEADER.pill, sub: HEADER.sub, note: HEADER.note })) {
  document.getElementById(`header-${key}`).textContent = text;
}

const items = new Map();
const groupsRoot = document.getElementById('groups');
for (const g of GROUPS) {
  g.items.forEach((i) => items.set(i.id, i));
  groupsRoot.append(
    el('section', { class: 'group' }, [
      el('div', { class: 'group-header' }, [el('h2', { text: g.title }), el('p', { text: g.note })]),
      el('div', { class: 'grid' }, g.items.map(card)),
    ])
  );
}

// ---- Viewer modal ----
const dialog = document.getElementById('viewer');
const stage = document.getElementById('viewer-canvas');
const image = document.getElementById('viewer-image');
const status = document.getElementById('viewer-status');
const btn = (a) => dialog.querySelector(`[data-action="${a}"]`);
let viewer; // StudioViewer, created lazily so three.js only loads when needed

function setStatus(text) {
  status.hidden = !text;
  status.textContent = text || '';
}

async function open(id) {
  const item = items.get(id);
  if (!item) return;
  const procedural = item.kind === 'procedural';
  document.getElementById('viewer-title').textContent = `${item.num} · ${item.title}`;
  document.getElementById('viewer-meta').textContent = `${item.subtitle} — ${procedural ? item.file : fileLine(item)}`;

  stage.hidden = procedural;
  image.hidden = !procedural;
  ['rotate', 'reset', 'download'].forEach((a) => (btn(a).hidden = procedural));
  btn('motion').hidden = true;
  btn('night').hidden = true;
  history.replaceState(null, '', `#${id}`);
  if (!dialog.open) dialog.showModal();

  if (procedural) {
    image.src = renderUrl(id, true);
    image.alt = item.title;
    setStatus('');
    return;
  }

  btn('download').href = modelUrl(id);
  setStatus('Loading model…');
  try {
    if (!viewer) {
      const { StudioViewer } = await import('./viewer.js');
      viewer = new StudioViewer(stage);
    }
    viewer.resize();
    await viewer.show(id, modelUrl(id));
    if (viewer.currentId !== id) return;
    btn('motion').hidden = !viewer.hasMotion;
    btn('night').hidden = !viewer.hasLed;
    syncButtons();
    setStatus('');
  } catch (err) {
    console.error(err);
    setStatus('Could not load this model');
  }
}

function syncButtons() {
  if (!viewer) return;
  btn('rotate').setAttribute('aria-pressed', String(viewer.controls.autoRotate));
  btn('night').setAttribute('aria-pressed', String(viewer.night));
  btn('motion').textContent = viewer.animate ? 'Pause motion' : 'Play motion';
}

dialog.addEventListener('click', (e) => {
  if (e.target === dialog) return dialog.close(); // click on backdrop
  const action = e.target.closest('[data-action]')?.dataset.action;
  if (!action) return;
  if (action === 'close') dialog.close();
  if (!viewer) return;
  if (action === 'rotate') viewer.controls.autoRotate = !viewer.controls.autoRotate;
  if (action === 'reset') viewer.resetView();
  if (action === 'night') viewer.setNight(!viewer.night);
  if (action === 'motion') viewer.animate = !viewer.animate;
  syncButtons();
});

dialog.addEventListener('close', () => history.replaceState(null, '', location.pathname + location.search));

groupsRoot.addEventListener('click', (e) => {
  const c = e.target.closest('.card');
  if (c) open(c.dataset.id);
});

// Deep link: /#23_hvac_rooftop_pkg opens that asset directly.
if (location.hash) open(decodeURIComponent(location.hash.slice(1)));
