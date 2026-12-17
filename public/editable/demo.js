// Inventory demo mode: index.html#demo=P05 opens the studio straight into the
// state that shows one procedural system (also ?demo=P05), then keeps it moving until the user
// touches it. Without the hash this file does nothing.
(function () {
  const m = (location.search + location.hash).match(/demo=(P\d\d)/);
  if (!m) return;
  const id = m[1];
  const ft = n => n * 0.3048;
  const base = { base: 1, paint: '#e4e6e5', insidePaint: '#e4e6e5', floor: 'Plywood', qty: 1, condition: 'One-trip' };
  const designs = {
    P06: { ...base, items: [{ id: 7, wall: 'Roof', x: ft(-6), z: 0 }, { id: 7, wall: 'Roof', x: ft(-3), z: 0 }, { id: 23, wall: 'Roof', x: ft(4), z: 0 }] },
    P07: { ...base, items: [{ id: 4, wall: 'A', x: ft(-5) }, { id: 19, wall: 'A', x: 0 }, { id: 20, wall: 'A', x: ft(5) }] },
  };
  try {
    localStorage.removeItem('ca-studio-v1');
    if (designs[id]) localStorage.setItem('ca-studio-v1', JSON.stringify(designs[id]));
  } catch {}

  const root = document.documentElement;
  root.classList.add('demo');
  const css = document.createElement('style');
  css.textContent = `
    html.demo header, html.demo aside { display: none !important; }
    html.demo body:not(.checkout) main { display: block !important; height: 100vh !important; }
    html.demo #stage { height: 100%; }
    html.demo .hint { display: none !important; }
    html.demo body.checkout #checkout { margin-top: 18px; }
    #demoCover { position: fixed; inset: 0; z-index: 999; display: grid; place-items: center;
      background: radial-gradient(ellipse at 45% 65%, #f1efeb, #dcdad7 62%, #c6c5c3);
      font: 600 14px/1 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #546982; transition: opacity .35s; }
    html.demo.ready #demoCover { opacity: 0; pointer-events: none; }`;
  document.head.append(css);
  const cover = document.createElement('div');
  cover.id = 'demoCover';
  cover.textContent = 'Preparing example…';
  document.body.append(cover);

  const wait = ms => new Promise(r => setTimeout(r, ms));
  const $ = s => document.querySelector(s);
  async function until(sel, ms = 30000) {
    const t = Date.now();
    while (!$(sel)) { if (Date.now() - t > ms) throw Error('timeout ' + sel); await wait(60); }
    return $(sel);
  }
  const click = async act => (await until(`[data-act="${act}"]`)).click();
  async function settle(ms = 900) {
    await wait(120);
    while ($('#loading') && !$('#loading').hidden) await wait(80);
    await wait(ms);
  }
  async function preset(name) {
    await click('custom');
    await until(`[data-act="begin:${name}"]`);
    await settle(200);
    await click(`begin:${name}`);
    await settle();
  }

  // Autoplay stops for good as soon as the user interacts with the studio.
  let playing = true;
  for (const type of ['pointerdown', 'wheel', 'keydown'])
    addEventListener(type, e => { if (e.isTrusted) playing = false; }, { capture: true, passive: true });
  async function cycle(ms, steps) {
    for (let i = 0; playing; i = (i + 1) % steps.length) {
      await wait(ms);
      if (!playing) return;
      await steps[i]();
    }
  }
  async function spin(speed) {
    const { orbit } = await import('./scene.js');
    const frame = () => { if (!playing) return; orbit(speed, 0); requestAnimationFrame(frame); };
    requestAnimationFrame(frame);
  }
  async function tilt(dPhi, ms = 900) {
    const { orbit } = await import('./scene.js');
    const n = Math.round(ms / 16);
    for (let i = 0; i < n; i++) { orbit(0, dPhi / n); await wait(16); }
  }
  const ready = () => root.classList.add('ready');
  const toggle = act => () => click(act);

  const demos = {
    async P01() { await preset('Mobile Office'); await click('cam:A'); await settle(); await click('openAll'); ready(); cycle(3200, [toggle('openAll')]); },
    async P02() {
      await preset('Mobile Office'); await click('paint'); await click('exterior:#203d61'); await settle(); ready();
      cycle(2200, ['#9b4231', '#556e59', '#ff810f', '#4b555e', '#e4e6e5', '#203d61'].map(c => () => click('exterior:' + c)));
    },
    async P03() {
      await preset('Start from scratch'); await click('paint'); await click('floor:Epoxy'); await settle(); ready();
      cycle(2200, ['Vinyl', 'Aluminum', 'Plywood', 'Epoxy'].map(f => () => click('floor:' + f)));
    },
    async P04() {
      await preset('Mobile Office'); await click('paint'); await click('floor:Plywood'); await click('design');
      await click('cam:Cargo'); await settle(); await click('openAll'); ready(); cycle(3200, [toggle('openAll')]);
    },
    async P05() { await preset('Workshop'); await click('cam:A'); await settle(); await click('openAll'); ready(); cycle(3200, [toggle('openAll')]); },
    async P06() { await click('resume'); await settle(); await click('cam:Iso'); await settle(); await tilt(-0.5); await click('plus'); await settle(300); ready(); spin(0.0015); },
    async P07() { await click('resume'); await settle(); await click('cam:A'); await settle(); await click('plus'); await settle(); ready(); cycle(3000, [toggle('openAll')]); },
    async P08() { await preset('Mobile Office'); await click('cam:Iso'); await settle(); await click('inside'); await settle(300); ready(); cycle(3000, [toggle('inside')]); },
    async P09() { await preset('Mobile Office'); await click('cam:A'); await settle(); await click('measure'); await settle(300); ready(); },
    async P10() { await preset('Mobile Office'); await click('cam:Iso'); await settle(); ready(); spin(0.0025); },
    async P11() { await preset('Mobile Office'); await click('review'); await until('.largeview'); await wait(600); ready(); },
    async P12() { await preset('Mobile Office'); await click('view:2d'); await settle(300); await click('measure'); ready(); cycle(2600, [toggle('measure')]); },
  };

  until('#shop button')
    .then(() => (demos[id] || (async () => {}))())
    .catch(e => { console.error(e); cover.textContent = 'Example unavailable'; });
})();
