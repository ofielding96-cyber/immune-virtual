import * as THREE from 'three';
import { h, openModal, toast } from './dom.js';
import { MiniViewer } from './viewer3d.js';
import { SCALE_MAP } from '../content/stops.js';
import { membraneMat, bioMat } from '../world/materials.js';
import { V, blobGeo, redBloodCellGeo, bacterium, rng } from '../world/parts.js';
import { neutrophil, lymphocyte, antibodyGeo, antibodyMat, antigenGeo, antigenMat, PATHOGEN_COL, surfacePointsSphere, orientTo } from '../world/lib/immune.js';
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
  room: { name: 'Room (human scale)', short: 'Room', dims: 'People ≈ 1.7 m tall; a lab bench ≈ 0.9 m high; a Petri dish ≈ 9 cm across.', text: 'Normal human scale: metres and centimetres.' },
  body: { name: 'Whole body', short: 'Body', dims: 'Skin ≈ 1.8 m² in area; stomach ≈ 25 cm long; trachea ≈ 2 cm wide.', text: 'Organs and organ systems.' },
  organ: { name: 'Organ level', short: 'Organ', dims: 'Stomach ≈ 25 cm long; a tomato leaf ≈ 10–20 cm long.', text: 'Whole organs, such as the stomach or a leaf.' },
  tissue: { name: 'Tissue level', short: 'Tissue', dims: 'Epidermis ≈ 0.1 mm thick; a skin cell ≈ 30 µm across; capillary ≈ 5–10 µm wide.', text: 'Layers of cells, such as the skin.' },
  cell: { name: 'Cell level', short: 'Cell', dims: 'Phagocyte (neutrophil) ≈ 12 µm; lymphocyte ≈ 7–10 µm; red blood cell ≈ 7.5 µm; bacterium ≈ 1–5 µm.', text: 'Cells and pathogens, visible with a light microscope.' },
  organelle: { name: 'Organelle level', short: 'Organelle', dims: 'Lysosome ≈ 0.1–1 µm; most viruses ≈ 20–300 nm.', text: 'Structures inside cells, and viruses: smaller than a light microscope can resolve.' },
  molecular: { name: 'Molecular level', short: 'Molecular', dims: 'Antibody ≈ 10–15 nm across; antigen proteins ≈ 5–10 nm; hCG ≈ 5 nm.', text: 'Single protein molecules such as antibodies and antigens.' }
};
const ORDER = ['room', 'body', 'organ', 'tissue', 'cell', 'organelle', 'molecular'];

// what is real and what is illustrative at each stop
const NOTES = {
  body: 'ILLUSTRATIVE body model: organ shapes simplified; microorganisms in the air drawn as glowing specks, hugely enlarged.',
  st_acid: 'ILLUSTRATIVE close-up of the stomach: acid particles and bacteria are enlarged symbols.',
  skin: 'Calibrated (1 unit = 1 µm) for the cells; bacteria at roughly real size. Layers simplified.',
  epithelium: 'Calibrated (1 unit = 1 µm). Cilia ≈ 6 µm long; bacteria and dust at roughly real size.',
  pathlab: 'Each pathogen model is magnified by a DIFFERENT amount (shown on its card): bacterium ×150 000, viruses ×2 000 000, fungus ×5000, protist ×40 000.',
  infection: 'Calibrated (1 unit = 1 µm). Doubling is SPEEDED UP: a few seconds here stands for about 20 minutes. Toxin molecules are enlarged symbols.',
  virus: 'Calibrated (1 unit = 10 nm). Replication is SPEEDED UP and far fewer copies are shown than in a real cell.',
  phago: 'Calibrated (1 unit = 1 µm). The phagocyte is cut away so you can see inside; engulfing is speeded up.',
  lymph: 'ILLUSTRATIVE: lymphocytes at roughly real size relative to each other, but a lymph node holds millions of cells. Antibodies are enlarged symbols. Graph uses SIMULATED data.',
  antibody: 'ILLUSTRATIVE molecular view: antibody (≈ 12 nm) and antigen shapes are simplified; binding sites drawn as matching shapes to show specificity.',
  population: 'SIMULATED town of a few hundred people: a model, not real data. Each person is a symbol, not to scale.',
  medlab: 'Real human scale (illustrative lab). Bacteria in tanks and dishes are enlarged symbols; all results are SIMULATED.',
  mab: 'ILLUSTRATIVE production line: cells enlarged about 10 000× and shown far fewer than in reality; test strip at real size.',
  plant: 'Real human scale (illustrative garden). Aphids and leaf symptoms are slightly enlarged so they are easy to see.'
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
    this.app = app; this.shown = null; this.subject = 'immune';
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
    toast(w.bioPaused ? 'Biology paused: moving cells, pathogens and molecules are frozen. You can still move, look and click.' : 'Biology resumed.', 'info', 3500);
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
      { name: 'Person (height)', um: 1.7e6, range: '≈ 1.5–1.9 m' },
      { name: 'Stomach (length)', um: 250000, range: '≈ 25 cm' },
      { name: 'Mosquito (body length)', um: 5000, range: '≈ 3–6 mm' },
      { name: 'Aphid', um: 2500, range: '≈ 1–4 mm' },
      { name: 'Skin cell (surface)', um: 30, range: '≈ 25–40 µm' },
      { name: 'Phagocyte (neutrophil)', um: 12, range: '≈ 10–14 µm' },
      { name: 'Lymphocyte', um: 8, range: '≈ 7–10 µm' },
      { name: 'Red blood cell', um: 7.5, range: '7–8 µm' },
      { name: 'Fungal hypha (width)', um: 5, range: '≈ 2–10 µm' },
      { name: 'Bacterium (e.g. Salmonella)', um: 2, range: '≈ 1–5 µm long' },
      { name: 'Tobacco mosaic virus (length)', um: 0.3, range: '300 nm' },
      { name: 'HIV / measles virus', um: 0.12, range: '≈ 100–300 nm' },
      { name: 'Antibody', um: 0.012, range: '≈ 10–15 nm' },
      { name: 'hCG hormone molecule', um: 0.005, range: '≈ 5 nm' }
    ];
    const W = 680, ROW = 24, HH = 40 + ITEMS.length * ROW, L = 210, R = 20, lo = -3, hi = 7;
    const X = (um) => L + (Math.log10(um) - lo) / (hi - lo) * (W - L - R);
    let s = `<svg viewBox="0 0 ${W} ${HH}" class="ladder" role="img" aria-label="Sizes on a powers-of-ten scale, from a person (1.7 m) to a hormone molecule (5 nm).">`;
    for (let e = lo; e <= hi; e++) s += `<line x1="${X(10 ** e)}" x2="${X(10 ** e)}" y1="20" y2="${HH - 6}" class="ch-grid"/><text x="${X(10 ** e)}" y="14" text-anchor="middle" class="ch-tick">${fmtLen(10 ** e)}</text>`;
    ITEMS.forEach((it, i) => { const y = 34 + i * ROW; s += `<text x="${L - 8}" y="${y + 4}" text-anchor="end" class="ch-tick">${it.name}</text><line x1="${L}" x2="${X(it.um)}" y1="${y}" y2="${y}" class="ladder-bar"/><circle cx="${X(it.um)}" cy="${y}" r="5" class="ladder-dot"><title>${it.name}: ${fmtLen(it.um)}</title></circle>`; });
    s += '</svg>';
    const table = h('table', { class: 'compare small' }, h('thead', {}, h('tr', {}, h('th', {}, 'Structure'), h('th', {}, 'Typical size used'), h('th', {}, 'Range'), h('th', {}, 'Times smaller than a bacterium'))),
      h('tbody', {}, ITEMS.map(it => h('tr', {}, h('td', {}, it.name), h('td', {}, fmtLen(it.um)), h('td', {}, it.range), h('td', {}, it.um <= 2 ? (it.um === 2 ? '–' : '≈ ' + Number((2 / it.um).toPrecision(2)).toLocaleString('en-GB')) : 'bigger')))));
    app.store.flag('compareUsed');
    openModal({ title: 'Compare sizes: from person to molecule', wide: true, content: h('div', {},
      h('p', { class: 'muted small' }, 'Each vertical line is TEN TIMES bigger than the one to its left (a powers-of-ten, or logarithmic, scale). A normal scale cannot show a person and an antibody together: the antibody would be over a hundred million times too small to see.'),
      h('div', { class: 'compare-svg', html: s }), table,
      h('p', { class: 'small' }, h('strong', {}, 'Orders of magnitude: '), 'a phagocyte (≈ 12 µm) is about 6 times longer than a bacterium (≈ 2 µm), so it can engulf it whole. A bacterium is about 10–20 times longer than most viruses (≈ 100 nm), which is why viruses cannot be seen with a light microscope. A virus is about 10 times bigger than an antibody (≈ 12 nm), so many antibodies can bind to one virus.')) });
  }
}

// ---------------- specimen inspector ----------------
const fitTo = (g, size = 2) => { const b = new THREE.Box3().setFromObject(g), s = b.getSize(V()); const k = size / Math.max(s.x, s.y, s.z); g.scale.setScalar(k); g.position.sub(b.getCenter(V()).multiplyScalar(k)); const w = new THREE.Group(); w.add(g); return w; };
const studded = (core, R, kind, n, seed, s = 1) => {
  const g = new THREE.Group(); g.add(core);
  const pts = surfacePointsSphere(n, R, rng(seed));
  const im = new THREE.InstancedMesh(antigenGeo(kind, s), antigenMat(kind), pts.length), M = new THREE.Matrix4();
  pts.forEach((pp, i) => { orientTo(M, pp.p || pp, (pp.n || pp).clone().normalize(), 1); im.setMatrixAt(i, M); }); g.add(im);
  return g;
};
export const SPECIMENS = {
  skin: { name: 'Skin cell (flattened, outer layer)', um: 30, build: () => fitTo(new THREE.Mesh(blobGeo(1, { seg: 36, amp: 0.06, sx: 1, sy: 0.22, sz: 0.9, seed: 3 }), bioMat({ color: 0xe8c2a4, roughness: 0.7, mottle: 0.3, key: 'insp-skin' }))) },
  phagocyte: { name: 'Phagocyte (white blood cell, cut open)', um: 12, build: () => { const n = neutrophil({ R: 6, granules: 90, clip: [new THREE.Plane(V(0, 0, -1), 0)] }); return fitTo(n.group || n); } },
  lymphocyte: { name: 'Lymphocyte (white blood cell)', um: 8, build: () => { const l = lymphocyte({ R: 3.8, receptors: 40 }); return fitTo(l.group || l); } },
  rbc: { name: 'Red blood cell', um: 7.5, build: () => fitTo(new THREE.Mesh(redBloodCellGeo(1), bioMat({ color: 0xc62f2f, key: 'insp-rbc' }))) },
  protist: { name: 'Protist (malaria parasite, Plasmodium)', um: 5, build: () => fitTo(new THREE.Mesh(blobGeo(1, { seg: 32, amp: 0.1, sx: 1.6, sy: 0.7, sz: 0.7, seed: 11 }), bioMat({ color: PATHOGEN_COL.protist, roughness: 0.5, mottle: 0.3, key: 'insp-prot' }))) },
  bacterium: { name: 'Bacterium (cut open)', um: 2, build: () => { const b = bacterium({ q: 0.6, ribosomes: 120 }); return fitTo(b.group || b); } },
  virus: { name: 'Virus (with surface proteins)', um: 0.12, build: () => fitTo(studded(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), bioMat({ color: PATHOGEN_COL.virus, roughness: 0.45, mottle: 0.2, key: 'insp-vir' })), 1, 'A', 60, 4, 1.1)) },
  antibody: { name: 'Antibody (protein molecule)', um: 0.012, build: () => fitTo(new THREE.Mesh(antibodyGeo('A', 1), antibodyMat())) }
};
// the old name 'cell' (a body cell infected by a virus) maps to a generic tissue cell
SPECIMENS.cell = { name: 'Body cell (airway lining)', um: 20, build: () => fitTo(new THREE.Mesh(blobGeo(1, { seg: 36, amp: 0.08, sx: 0.7, sy: 1.2, sz: 0.7, seed: 6 }), bioMat({ color: 0xe6a8b8, roughness: 0.6, mottle: 0.25, key: 'insp-cell' }))) };

export function openInspector(app, preset = ['phagocyte', 'bacterium', 'virus']) {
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
    h('p', { class: 'small muted' }, 'These are illustrative 3D models (the same models used in the expedition). Rotate them, then switch between the two comparison modes. In relative-size mode most specimens become invisible next to the largest one – that is the point!'),
    modeSeg, picks, holder, cap, facts, h('div', { class: 'row' }, rec)), onClose: () => viewer && viewer.dispose() });
  try { viewer = new MiniViewer(holder, { distance: 8, reducedMotion: app.settings.get('reducedMotion') }); build(); }
  catch (e) { holder.append(h('p', {}, 'The 3D inspector could not start on this device. The table of sizes above still applies.')); }
  return m;
}
