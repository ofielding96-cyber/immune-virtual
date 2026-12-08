import * as THREE from 'three';
import { h, openModal, toast } from './dom.js';
import { MiniViewer } from './viewer3d.js';
import { SCALE_MAP } from '../content/stops.js';
import { membraneMat, bioMat } from '../world/materials.js';
import { V, COL, blobGeo, mitochondrion, redBloodCellGeo } from '../world/parts.js';
import { curve, tubeMesh, subGeo, subMat } from '../world/kit.js';
import { t } from '../i18n/strings.js';

/**
 * The scale system:
 *  - biological levels (room → body → organ → tissue → cell → organelle → molecular) with step buttons that travel between them
 *    for the current subject (the respiratory pathway, or the exercise lab);
 *  - a scale bar that is ONLY drawn when the current view is calibrated (env.unitUm), measured at the centre of view;
 *  - the equivalent magnification of the image on this screen;
 *  - a clear note of what is enlarged or illustrative in each view;
 *  - announcements (toast + aria-live) whenever the level changes;
 *  - the "Compare sizes" ladder (powers of ten) and the specimen inspector.
 */
export const LEVELS = {
  room: { name: 'Room (human scale)', short: 'Room', dims: 'People ≈ 1.7 m tall; an exercise bike ≈ 1.1 m high.', text: 'Normal human scale: metres and centimetres.' },
  body: { name: 'Whole body', short: 'Body', dims: 'Each lung ≈ 25 cm tall; trachea ≈ 11 cm long and ≈ 2 cm wide.', text: 'Organs and organ systems.' },
  organ: { name: 'Organ level', short: 'Organ', dims: 'Bronchi ≈ 1–1.5 cm wide; heart ≈ 12 cm long.', text: 'The lungs, airways and heart.' },
  tissue: { name: 'Tissue level', short: 'Tissue', dims: 'An alveolus ≈ 0.2–0.25 mm across; terminal bronchiole ≈ 0.5 mm wide; muscle fibre ≈ 50 µm wide.', text: 'Alveoli, capillaries and muscle fibres.' },
  cell: { name: 'Cell level', short: 'Cell', dims: 'Red blood cell ≈ 7.5 µm; capillary ≈ 5–10 µm wide; air–blood barrier ≈ 0.5 µm thick; yeast cell ≈ 5 µm.', text: 'Cells, seen from outside or inside.' },
  organelle: { name: 'Organelle level', short: 'Organelle', dims: 'Mitochondrion ≈ 1–2 µm long; cristae ≈ 20–30 nm wide.', text: 'Structures inside cells, near the limit of a light microscope.' },
  molecular: { name: 'Molecular level', short: 'Molecular', dims: 'Oxygen molecule ≈ 0.3 nm · carbon dioxide ≈ 0.4 nm · glucose ≈ 0.9 nm · haemoglobin ≈ 5.5 nm.', text: 'Molecules and membranes, far beyond the resolution of a light microscope.' }
};
const ORDER = ['room', 'body', 'organ', 'tissue', 'cell', 'organelle', 'molecular'];

// what is real and what is illustrative at each stop
const NOTES = {
  torso: 'ILLUSTRATIVE body model: organ positions realistic, shapes simplified; breathing movements exaggerated in Checkpoint 2.',
  airways: 'ILLUSTRATIVE: only the first ten of about 23 generations of branching are shown; lengths shortened.',
  epithelium: 'Calibrated (1 unit = 1 µm). Cilia ≈ 6 µm long. Dust and bacteria shown at roughly real size.',
  alveoli: 'Calibrated (1 unit = 10 µm). The capillary network is simplified; molecules hugely enlarged.',
  barrier: 'ILLUSTRATIVE: layers drawn about 20× thicker than real; molecules are enlarged symbols and far fewer than in reality.',
  circulation: 'ILLUSTRATIVE route diagram: heart, lungs and muscle not to scale; vessels greatly shortened.',
  muscle: 'Calibrated (1 unit = 1 µm). Molecules are enlarged symbols.',
  mito: 'ILLUSTRATIVE: a mitochondrion (≈ 2 µm long) greatly enlarged; molecules are symbols on schematic routes.',
  molecules: 'Ball-and-stick models (1 unit = 0.1 nm): atoms drawn smaller than real so the bonds are visible.',
  anaerobic: 'ILLUSTRATIVE: cells and molecules not to scale; molecules are enlarged symbols.',
  lab: 'Real human scale (illustrative room). All readings are SIMULATED for a fictional participant.'
};
const SCREEN_MM_PER_PX = 25.4 / 96; // CSS pixel ≈ 0.26 mm

/** nice bar lengths in µm, from 1 nm to 1 m */
const NICE = []; for (let e = -3; e <= 6; e++) [1, 2, 5].forEach(m => NICE.push(m * 10 ** e));
export function fmtLen(um) {
  if (um >= 1e6) return `${+(um / 1e6).toPrecision(3)} m`;
  if (um >= 1e4) return `${+(um / 1e4).toPrecision(3)} cm`;
  if (um >= 1000) return `${+(um / 1000).toPrecision(3)} mm`;
  if (um >= 1) return `${+um.toPrecision(3)} µm`;
  return `${+(um * 1000).toPrecision(3)} nm`;
}

export class ScaleHud {
  constructor(app) {
    this.app = app; this.shown = null; this.subject = 'resp';
    this.steps = {};
    const stepRow = h('div', { class: 'scale-steps', role: 'group', 'aria-label': 'Biological scale: travel between levels' },
      h('span', { class: 'scale-title' }, 'Scale:'),
      ...ORDER.map((k, i) => {
        const b = h('button', { class: 'scale-step', 'aria-pressed': 'false', title: LEVELS[k].name, onclick: () => this.jump(k) }, t('scale.' + k));
        this.steps[k] = b; return [i ? h('span', { class: 'scale-arrow', 'aria-hidden': 'true' }, '›') : null, b];
      }));
    this.live = h('div', { class: 'sr-only', 'aria-live': 'polite' });
    this.dims = h('div', { class: 'scale-note dims' });
    this.note = h('div', { class: 'scale-note' });
    this.barWrap = h('div', { class: 'scale-bar-wrap' }, this.barEl = h('div', { class: 'scale-bar' }), this.barLbl = h('span', { class: 'scale-bar-lbl' }));
    this.mag = h('div', { class: 'scale-note mag' });
    this.pauseBtn = h('button', { class: 'btn small', id: 'btn-pause', 'aria-pressed': 'false', onclick: () => this.togglePause() }, '⏸ ' + t('scale.pause') + ' (B)');
    // V1.1: one row (the level steps) by default; sizes, scale bar, magnification and tools on request
    const open = app.settings.get('scaleOpen') === true;
    this.more = h('div', { class: 'scale-more', id: 'scale-more' }, this.dims, this.barWrap, this.mag, this.note,
      h('div', { class: 'scale-tools' }, this.pauseBtn,
        h('button', { class: 'btn small', id: 'btn-compare', onclick: () => this.openCompare() }, '📏 ' + t('scale.compare')),
        h('button', { class: 'btn small', id: 'btn-specimen', onclick: () => openInspector(app) }, '🔬 ' + t('scale.inspector'))));
    this.tg = h('button', { class: 'scale-toggle', 'aria-expanded': String(open), 'aria-controls': 'scale-more', title: 'Show or hide sizes, the scale bar and the size tools', onclick: () => this.setOpen(!this.el.classList.contains('open')) }, open ? '▾' : '▸');
    this.el = h('div', { id: 'scale-hud', role: 'region', 'aria-label': 'Scale', class: open ? 'open' : '' },
      h('div', { class: 'scale-head' }, stepRow, this.tg), this.live, this.more);
    document.getElementById('hud-left').append(this.el);
  }

  setOpen(on) {
    this.el.classList.toggle('open', on); this.tg.setAttribute('aria-expanded', String(on)); this.tg.textContent = on ? '▾' : '▸';
    this.app.settings.set('scaleOpen', on);
  }
  levelOf(stop) { return stop.level; }
  /** travel to the same subject at another level */
  jump(k) {
    const app = this.app, st = app.currentStopDef();
    const subj = st.subject || this.subject;
    const target = SCALE_MAP[subj]?.[k];
    if (!target) return;
    if (target === st.id) { toast(`You are already at the ${LEVELS[k].name.toLowerCase()}.`, 'info', 2500); return; }
    app.store.flag('scaleStepped');
    app.travelToId(target);
  }

  togglePause(force) {
    const w = this.app.world;
    w.bioPaused = force ?? !w.bioPaused;
    this.pauseBtn.setAttribute('aria-pressed', String(w.bioPaused));
    this.pauseBtn.textContent = (w.bioPaused ? '▶ ' + t('scale.resume') : '⏸ ' + t('scale.pause')) + ' (B)';
    document.body.classList.toggle('bio-paused', w.bioPaused);
    toast(w.bioPaused ? 'Biology paused: flowing blood, breathing and moving molecules are frozen. You can still move, look and click.' : 'Biology resumed.', 'info', 3500);
  }

  /** called each frame */
  update() {
    const app = this.app, st = app.currentStopDef(); if (!st) return;
    if (st.subject) this.subject = st.subject;
    const lv = st.level;
    if (lv !== this.shown) {
      const first = this.shown == null, prev = this.shown;
      this.shown = lv;
      Object.entries(this.steps).forEach(([k, b]) => { const on = k === lv; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
      this.dims.textContent = '📐 Typical sizes: ' + LEVELS[lv].dims;
      const msg = `${LEVELS[lv].name}. ${LEVELS[lv].text}`;
      this.live.textContent = `Scale changed to ${msg} ${LEVELS[lv].dims}`;
      if (!first) {
        this.el.classList.remove('flash'); void this.el.offsetWidth; this.el.classList.add('flash');
        const dir = prev && ORDER.indexOf(lv) > ORDER.indexOf(prev) ? 'Zoomed in' : 'Zoomed out';
        toast(h('span', {}, h('strong', {}, `${prev && prev !== 'room' && lv !== 'room' ? dir + ' → ' : ''}${LEVELS[lv].name}. `), LEVELS[lv].dims), 'info small', 3500);
      }
    }
    // steps available for this subject
    const subj = st.subject || this.subject;
    ORDER.forEach(k => { this.steps[k].disabled = !SCALE_MAP[subj]?.[k]; });
    const envId = app.world.current?.id;
    this.note.textContent = NOTES[st.id] || NOTES[envId] || '';
    this.steps.room.hidden = subj !== 'lab';
    this.note.classList.toggle('illus', /ILLUSTRATIVE/.test(this.note.textContent));
    this.updateBar();
  }

  /** calibrated scale bar: only when the environment's model is calibrated (unitUm) */
  updateBar() {
    const app = this.app, env = app.world.current, cam = app.camera;
    const unitUm = env && (env.walk ? 1e6 : env.unitUm);
    if (!unitUm) { this.barWrap.hidden = true; this.mag.textContent = 'No scale bar: this view is illustrative, not calibrated.'; return; }
    // distance to what is in the centre of view (the stop's look point, or 10 units ahead)
    const v = app.nav.vpOf(app.nav.stopIndex);
    const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
    let d = v ? Math.max(0.5, v.look.clone().sub(cam.position).dot(fwd)) : 10;
    if (app.nav.mode === 'free') d = env.walk ? 3 : 15;
    const H = window.innerHeight, visH = 2 * d * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const pxPerUnit = H / visH, pxPerUm = pxPerUnit / unitUm;
    const target = 110; let best = NICE[0];
    for (const n of NICE) if (n * pxPerUm <= target * 1.4) best = n;
    const px = best * pxPerUm;
    if (px < 20 || px > 260) { this.barWrap.hidden = true; return; }
    this.barWrap.hidden = false;
    this.barEl.style.width = px.toFixed(0) + 'px'; this.barLbl.textContent = fmtLen(best) + (env.walk ? '' : ' (valid only at the plane in focus)');
    this.barWrap.title = 'Perspective view: the scale bar is accurate only for objects at the focal plane (the centre of view). Nearer objects look bigger and further objects look smaller.';
    const magnif = (pxPerUm * SCREEN_MM_PER_PX) * 1000; // screen mm per real mm
    this.mag.textContent = env.walk ? '' : `Magnification on this screen ≈ ×${magnif >= 100 ? Math.round(magnif / 10) * 10 : magnif.toPrecision(2)} (depends on screen size)`;
  }

  // ---------------- size ladder: powers of ten ----------------
  openCompare() {
    const app = this.app; app.nav.exitLock();
    const ITEMS = [
      { name: 'Lung (height)', um: 250000, range: '≈ 24–27 cm' },
      { name: 'Trachea (width)', um: 20000, range: '≈ 1.5–2.5 cm' },
      { name: 'Terminal bronchiole (width)', um: 500, range: '≈ 0.5 mm' },
      { name: 'Alveolus', um: 220, range: '≈ 0.2–0.25 mm across' },
      { name: 'Muscle fibre (width)', um: 50, range: '≈ 10–100 µm' },
      { name: 'Red blood cell', um: 7.5, range: '7–8 µm' },
      { name: 'Lung capillary (width)', um: 7, range: '≈ 5–10 µm' },
      { name: 'Yeast cell', um: 5, range: '≈ 3–8 µm' },
      { name: 'Mitochondrion (length)', um: 1.5, range: '≈ 1–2 µm' },
      { name: 'Air–blood barrier (thickness)', um: 0.5, range: '≈ 0.2–0.6 µm' },
      { name: 'Haemoglobin', um: 0.0055, range: '≈ 5.5 nm' },
      { name: 'Glucose molecule', um: 0.0009, range: '≈ 0.9 nm' },
      { name: 'Carbon dioxide molecule', um: 0.0004, range: '≈ 0.4 nm long' },
      { name: 'Oxygen molecule', um: 0.0003, range: '≈ 0.3 nm' }
    ];
    const W = 680, ROW = 24, HH = 40 + ITEMS.length * ROW, L = 210, R = 20, lo = -4, hi = 6;
    const X = (um) => L + (Math.log10(um) - lo) / (hi - lo) * (W - L - R);
    let s = `<svg viewBox="0 0 ${W} ${HH}" class="ladder" role="img" aria-label="Sizes on a powers-of-ten scale, from a lung (25 cm) to an oxygen molecule (0.3 nm).">`;
    for (let e = lo; e <= hi; e++) s += `<line x1="${X(10 ** e)}" x2="${X(10 ** e)}" y1="20" y2="${HH - 6}" class="ch-grid"/><text x="${X(10 ** e)}" y="14" text-anchor="middle" class="ch-tick">${fmtLen(10 ** e)}</text>`;
    ITEMS.forEach((it, i) => { const y = 34 + i * ROW; s += `<text x="${L - 8}" y="${y + 4}" text-anchor="end" class="ch-tick">${it.name}</text><line x1="${L}" x2="${X(it.um)}" y1="${y}" y2="${y}" class="ladder-bar"/><circle cx="${X(it.um)}" cy="${y}" r="5" class="ladder-dot"><title>${it.name}: ${fmtLen(it.um)}</title></circle>`; });
    s += '</svg>';
    const table = h('table', { class: 'compare small' }, h('thead', {}, h('tr', {}, h('th', {}, 'Structure'), h('th', {}, 'Typical size used'), h('th', {}, 'Range'), h('th', {}, 'Times smaller than a lung'))),
      h('tbody', {}, ITEMS.map(it => h('tr', {}, h('td', {}, it.name), h('td', {}, fmtLen(it.um)), h('td', {}, it.range), h('td', {}, it.um === 250000 ? '–' : '≈ ' + Number((250000 / it.um).toPrecision(2)).toLocaleString('en-GB'))))));
    app.store.flag('compareUsed');
    openModal({ title: 'Compare sizes: from lung to molecule', wide: true, content: h('div', {},
      h('p', { class: 'muted small' }, 'Each vertical line is TEN TIMES bigger than the one to its left (a powers-of-ten, or logarithmic, scale). A normal scale cannot show a lung and an oxygen molecule together: the molecule would be nearly a billion times too small to see.'),
      h('div', { class: 'compare-svg', html: s }), table,
      h('p', { class: 'small' }, h('strong', {}, 'Orders of magnitude: '), 'a red blood cell (≈ 7.5 µm) is about 15 times wider than the air–blood barrier is thick (≈ 0.5 µm), and the barrier is over a thousand times thicker than an oxygen molecule (≈ 0.3 nm). That thin barrier is why diffusion across it takes less than a second.')) });
  }
}

// ---------------- specimen inspector ----------------
const fitTo = (g, size = 2) => { const b = new THREE.Box3().setFromObject(g), s = b.getSize(V()); const k = size / Math.max(s.x, s.y, s.z); g.scale.setScalar(k); g.position.sub(b.getCenter(V()).multiplyScalar(k)); const w = new THREE.Group(); w.add(g); return w; };
export const SPECIMENS = {
  lung: { name: 'Lung', um: 250000, build: () => fitTo(new THREE.Mesh(blobGeo(1, { seg: 48, amp: 0.05, sx: 0.55, sy: 1, sz: 0.5, seed: 4 }), bioMat({ color: 0xd88a8e, roughness: 0.7, mottle: 0.35, key: 'insp-lung' }))) },
  alveolus: { name: 'Alveolus (cut open) with capillaries', um: 220, build: () => {
    const g = new THREE.Group();
    const shell = new THREE.SphereGeometry(1, 40, 28, 0, Math.PI * 2, 0.55, Math.PI - 0.55);
    g.add(new THREE.Mesh(shell, bioMat({ color: 0xf0b4b0, roughness: 0.6, side: THREE.DoubleSide, key: 'insp-alv' })));
    const capM = bioMat({ color: 0xb8202c, key: 'insp-cap' });
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; const pts = []; for (let k = 0; k <= 16; k++) { const th = 0.6 + k / 16 * (Math.PI - 1.2); pts.push(V(Math.sin(th) * Math.cos(a + k * 0.05) * 1.04, Math.cos(th) * 1.04, Math.sin(th) * Math.sin(a + k * 0.05) * 1.04)); } g.add(tubeMesh(curve(pts), 0.035, capM, 32, 8)); }
    return fitTo(g);
  } },
  fibre: { name: 'Muscle fibre (section)', um: 50, build: () => { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 2.2, 32), bioMat({ color: 0xa83a46, roughness: 0.6, mottle: 0.3, key: 'insp-fib' })); c.rotation.z = Math.PI / 2; g.add(c); return fitTo(g); } },
  rbc: { name: 'Red blood cell', um: 7.5, build: () => fitTo(new THREE.Mesh(redBloodCellGeo(1), bioMat({ color: 0xc62f2f, key: 'insp-rbc' }))) },
  yeast: { name: 'Yeast cell', um: 5, build: () => fitTo(new THREE.Mesh(blobGeo(1, { seg: 32, amp: 0.04, sx: 0.85, sy: 1, sz: 0.85, seed: 7 }), membraneMat(0xe8d6a0, 0.8, 0.4, { key: 'insp-yeast' }))) },
  mito: { name: 'Mitochondrion (cut open)', um: 1.5, build: () => fitTo(mitochondrion(4, 1, 3, { cut: true })) },
  glucose: { name: 'Glucose molecule', um: 0.0009, build: () => fitTo(new THREE.Mesh(subGeo('glucose', 1), subMat('glucose'))) },
  co2: { name: 'Carbon dioxide molecule', um: 0.0004, build: () => fitTo(new THREE.Mesh(subGeo('co2', 1), subMat('co2'))) },
  o2: { name: 'Oxygen molecule', um: 0.0003, build: () => fitTo(new THREE.Mesh(subGeo('o2', 1), subMat('o2'))) }
};

export function openInspector(app, preset = ['alveolus', 'rbc', 'mito']) {
  app.nav.exitLock();
  let mode = 'equal', chosen = preset.slice();
  const holder = h('div', { class: 'viewer insp-viewer' });
  const cap = h('p', { class: 'small compare-cap', role: 'status', 'aria-live': 'polite' });
  const facts = h('ul', { class: 'small' });
  let viewer = null, group = null;
  const build = () => {
    if (!viewer) return;
    if (group) { viewer.pivot.remove(group); }
    viewer.clearLabels();
    group = new THREE.Group(); viewer.pivot.add(group);
    const n = chosen.length, maxUm = Math.max(...chosen.map(k => SPECIMENS[k].um));
    const updaters = [];
    chosen.forEach((k, i) => {
      const sp = SPECIMENS[k], obj = sp.build();
      const fit = new THREE.Group(); fit.add(obj);
      const b = new THREE.Box3().setFromObject(obj), s = b.getSize(V()), c = b.getCenter(V());
      const unit = 2 / Math.max(s.x, s.y, s.z);
      obj.position.sub(c);
      const k2 = mode === 'equal' ? unit : unit * (sp.um / maxUm) * (n > 1 ? 1 : 1);
      fit.scale.setScalar(k2);
      fit.position.x = (i - (n - 1) / 2) * 2.6;
      group.add(fit);
      if (obj.userData.update) updaters.push(obj.userData.update);
      const tiny = mode === 'relative' && sp.um / maxUm < 0.01;
      const top = false;
      viewer.addLabel(`${sp.name} · ${fmtLen(sp.um)}${tiny ? ' (too small to see at this scale)' : ''}`, fit, V(0, mode === 'equal' ? (top ? 0.2 : 1.25) : Math.max(0.15, sp.um / maxUm * 1.1), top ? -1.1 : 0), { lead: [0, -24] });
    });
    viewer.onFrame = (dt, tt) => updaters.forEach(f => f(tt, dt));
    viewer.dist = n === 1 ? 3.3 : 3 + n * 1.6;
    // cut-open organelles are best seen from above, looking into the cut
    viewer.rotX = -0.35;
    cap.textContent = mode === 'equal'
      ? 'EQUAL DISPLAY SIZE – NOT TO SCALE: each specimen is enlarged by a different amount so that all are the same size on screen. Use this to compare structures.'
      : 'REPRESENTATIVE RELATIVE SIZE: specimens are shown in proportion to their typical real sizes. Tiny structures may be invisible – that is the point!';
    facts.innerHTML = '';
    chosen.forEach(k => facts.append(h('li', {}, `${SPECIMENS[k].name}: typical size ${fmtLen(SPECIMENS[k].um)}`)));
  };
  const modeSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Comparison mode' },
    ...[['equal', 'Equal display size'], ['relative', 'Representative relative size']].map(([m, l]) => {
      const b = h('button', { 'aria-pressed': String(m === mode), onclick: () => { mode = m; modeSeg.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); build(); if (m === 'relative') app.store.flag('compareUsed'); } }, l);
      return b;
    }));
  const picks = h('fieldset', { class: 'insp-picks' }, h('legend', { class: 'small' }, 'Choose up to 4 specimens'),
    ...Object.entries(SPECIMENS).map(([k, sp]) => {
      const cb = h('input', { type: 'checkbox', value: k }); cb.checked = chosen.includes(k);
      cb.addEventListener('change', () => {
        if (cb.checked) { if (chosen.length >= 4) { cb.checked = false; toast('Choose at most 4 specimens.', 'warn'); return; } chosen.push(k); }
        else chosen = chosen.filter(x => x !== k);
        if (!chosen.length) { chosen = [k]; cb.checked = true; }
        build();
      });
      return h('label', { class: 'chk' }, cb, sp.name);
    }));
  const rec = h('button', { class: 'btn small', onclick: () => {
    const d = app.store.data; const key = chosen.join('+') + ':' + mode;
    d.comparisons[key] = { chosen: chosen.slice(), mode, t: Date.now() }; app.store.change('comparison');
    toast('Comparison saved to your journal (Specimen comparisons).', 'info', 3000);
  } }, 'Save comparison to journal');
  const m = openModal({ title: 'Specimen inspector', wide: true, content: h('div', {},
    h('p', { class: 'small muted' }, 'These are illustrative 3D models (molecules shown as the same symbols used in the expedition). Rotate them, then switch between the two comparison modes. In relative-size mode most specimens become invisible next to the largest one – that is the point!'),
    modeSeg, picks, holder, cap, facts, h('div', { class: 'row' }, rec)), onClose: () => viewer && viewer.dispose() });
  try { viewer = new MiniViewer(holder, { distance: 8, reducedMotion: app.settings.get('reducedMotion') }); build(); }
  catch (e) { holder.append(h('p', {}, 'The 3D inspector could not start on this device. The table of sizes above still applies.')); }
  return m;
}
