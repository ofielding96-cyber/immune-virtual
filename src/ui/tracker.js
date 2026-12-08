import { h } from './dom.js';
import { SUBSTANCES, STAGES, trackerAt, bloodGas, bodyMinute, minuteConserved, INTENSITIES, REACTIONS } from '../sim/respiration.js';
import { TRACKER_STAGE } from '../content/stops.js';

// The persistent GAS TRACKER. Every number comes from the shared model (sim/respiration.js), so the tracker, the 3D scenes,
// the lab monitor and the investigations always agree. It follows the gas you have chosen (oxygen or carbon dioxide)
// along the real route: atmosphere → airways → alveoli → lung capillary → arteries → muscle capillary → tissue fluid →
// cytoplasm → mitochondrion (and back again for carbon dioxide). It shows, at each stage, how concentrated each gas is,
// where it goes next, and – in Details – the whole body's exchange in ONE MINUTE, with a conservation check.
// Concentrations are expressed as partial pressures (kPa) in Details; that unit is beyond GCSE, so the compact view shows
// bars relative to the highest value on the route.

const SHAPE_SVG = {
  o2: '<circle cx="5.5" cy="8" r="4"/><circle cx="10.5" cy="8" r="4"/>',
  co2: '<circle cx="3" cy="8" r="2.8"/><circle cx="8" cy="8" r="2.8"/><circle cx="13" cy="8" r="2.8"/>',
  glucose: '<polygon points="8,1.5 14,5 14,11 8,14.5 2,11 2,5"/>',
  water: '<path d="M8 2 C8 2 3 8 3 11 a5 5 0 0 0 10 0 C13 8 8 2 8 2z"/>',
  lactic: '<polygon points="8,1 15,8 8,15 1,8"/>',
  ethanol: '<path d="M6 2h4v4h4v4h-4v4H6v-4H2V6h4z"/>',
  energy: '<polygon points="9,1 3,9 8,9 6,15 13,6 8,6"/>'
};
export const subIcon = (id, size = 16) => {
  const s = SUBSTANCES.find(x => x.id === id);
  const span = h('span', { class: 'sub-ico', 'aria-hidden': 'true' });
  span.innerHTML = `<svg viewBox="0 0 16 16" width="${size}" height="${size}" fill="${s ? s.color : '#ccc'}">${SHAPE_SVG[id] || ''}</svg>`;
  return span;
};
const fmt = (x) => { const a = Math.abs(x); return a >= 100 ? Math.round(x).toLocaleString('en-GB') : a >= 1 ? x.toFixed(1) : a > 0 ? x.toFixed(2) : '0'; };
const MAX = { o2: 21.2, co2: 8 };
const NAME = { o2: 'Oxygen', co2: 'Carbon dioxide' };
const CO2_ORDER = ['mito', 'cell', 'tissuefluid', 'musclecap', 'arterial', 'pulmcap', 'alveoli', 'airways', 'atmosphere'];

/** work intensity shown by the current scene (rest unless a scene is set to exercise) */
export function sceneIntensity(env) {
  if (!env || !env.params) return 0;
  if (env.id === 'lab') return (INTENSITIES[env.params.intensity] || INTENSITIES.rest).w;
  if (env.id === 'muscle') return env.params.demand === 'exercise' ? INTENSITIES.moderate.w : 0;
  if (env.id === 'torso') return env.params.breath === 'exercise' ? INTENSITIES.moderate.w : 0;
  return 0;
}
/** everything the tracker shows at a stage (pure, testable) */
export function trackerData(stageId, w = 0) {
  const t = trackerAt(stageId, w), g = bloodGas(w), m = bodyMinute(w);
  const prof = STAGES.map(s => ({ id: s.id, short: s.short, o2: g[s.id].o2, co2: g[s.id].co2 }));
  return { t, prof, m, ok: minuteConserved(m) && t.ok, stage: STAGES.find(s => s.id === stageId) };
}

export class Tracker {
  constructor(app) {
    this.app = app; this.stage = null;
    this.detail = app.settings.get('trackerDetail') === true;
    this.live = h('div', { class: 'sr-only', 'aria-live': 'polite' });
    this.body = h('div', { class: 'tr-body', id: 'tracker-body' });
    this.expandBtn = h('button', { class: 'btn small tr-expand', 'data-act': 'expand', 'aria-expanded': String(this.detail), 'aria-controls': 'tracker-detail', onclick: () => this.setDetail(!this.detail) }, this.detail ? 'Simple view ▴' : 'Advanced view ▾');
    this.toggle = h('button', { class: 'icon-btn', 'aria-expanded': 'true', 'aria-controls': 'tracker-body', title: 'Collapse or open the gas tracker', 'aria-label': 'Collapse or open the gas tracker', onclick: () => this.setOpen(this.body.hidden) }, '–');
    this.el = h('aside', { id: 'tracker', class: 'panel', 'aria-label': 'Gas tracker' },
      h('div', { class: 'panel-head' }, h('h3', {}, 'Gas tracker'), this.toggle), this.body, this.live);
    document.getElementById('hud-right').prepend(this.el);
    this.setOpen(app.settings.get('tracker') !== false, true);
  }
  setOpen(on, silent) {
    this.body.hidden = !on; this.toggle.textContent = on ? '–' : '+'; this.toggle.setAttribute('aria-expanded', String(on));
    this.el.classList.toggle('collapsed', !on);
    if (!silent) this.app.settings.set('tracker', on);
  }
  setDetail(on) {
    this.detail = !!on; this.app.settings.set('trackerDetail', this.detail);
    if (this.detail) this.app.store.flag('trackerView', true);
    this.expandBtn.setAttribute('aria-expanded', String(this.detail)); this.expandBtn.textContent = this.detail ? 'Simple view ▴' : 'Advanced view ▾';
    const d = this.body.querySelector('#tracker-detail'); if (d) { d.hidden = !this.detail; if (this.detail && d.scrollIntoView) d.scrollIntoView({ block: 'nearest' }); }
    this.el.classList.toggle('detail', this.detail);
  }
  /** follow oxygen or carbon dioxide */
  setGas(g) {
    if (this.app.store.data.path === g) return;
    this.app.store.data.path = g; this.app.store.flag('pathSwitched'); this.app.store.save(); this.stage = null;
  }

  /** called each frame; re-renders only when the stage, gas or intensity changes */
  update() {
    const st = this.app.currentStopDef(); if (!st) return;
    const stage = TRACKER_STAGE[st.id];
    this.el.hidden = !stage;
    if (!stage) return;
    const w = sceneIntensity(this.app.world.current), gas = this.app.store.data.path === 'co2' ? 'co2' : 'o2';
    if (stage === this.stage && w === this.w && gas === this.gas) return;
    const changed = stage !== this.stage;
    this.stage = stage; this.w = w; this.gas = gas;
    const seen = { ...(this.app.store.data.flags.trackerStages || {}) };
    if (!seen[stage]) { seen[stage] = true; this.app.store.flag('trackerStages', seen); }
    this.render(stage, w, gas);
    if (changed) { const S = STAGES.find(x => x.id === stage); this.live.textContent = `Gas tracker: ${S.name}.`; }
  }

  render(stage, w, gas) {
    const D = trackerData(stage, w), T = D.t, b = this.body; b.innerHTML = '';
    const order = gas === 'co2' ? CO2_ORDER : STAGES.map(s => s.id), idx = order.indexOf(stage);
    b.append(h('div', { class: 'seg small', role: 'group', 'aria-label': 'Gas to follow' },
      ...['o2', 'co2'].map(g => h('button', { 'aria-pressed': String(gas === g), onclick: () => { this.setGas(g); this.update(); } }, subIcon(g, 13), ' ', g === 'o2' ? 'Follow O₂' : 'Follow CO₂'))));
    b.append(h('ol', { class: 'tr-stages', 'aria-label': `Stage ${idx + 1} of ${order.length} on the ${NAME[gas].toLowerCase()} route` },
      order.map((id, i) => { const s = STAGES.find(x => x.id === id); return h('li', { class: i === idx ? 'on' : i < idx ? 'past' : '', title: s.name, 'aria-current': i === idx ? 'step' : null }, h('span', { class: 'sr-only' }, s.name)); })),
      h('p', { class: 'tr-stage' }, h('strong', {}, D.stage.name), h('span', { class: 'tr-act' }, w > 0 ? ` · exercise (${Math.round(T.o2.rate * 10) / 10}× resting rate)` : ' · at rest')));
    // compact bars: concentration of each gas here, relative to its highest value on the route
    // V1.1: the default view is deliberately simple (route, where you are, two bars, where the gas goes next); everything
    // else moves to the advanced view so the panel stays small and does not cover the 3D scene.
    const bars = h('div', { class: 'tr-bars', title: 'How concentrated each gas is here (bar full = its highest value on the route)' });
    ['o2', 'co2'].forEach(id => {
      const p = T[id].p, pc = Math.min(100, 100 * p / MAX[id]);
      bars.append(h('div', { class: `tr-bar-row tr-${id}`, role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(pc)), 'aria-valuetext': `${NAME[id]}: ${Math.round(pc)} % of its highest value on the route (${fmt(p)} kPa)` },
        h('span', { class: 'tr-lbl' }, subIcon(id, 14), ' ', id === 'o2' ? 'O₂' : 'CO₂'),
        h('span', { class: 'tr-track', 'aria-hidden': 'true' }, h('span', { class: 'tr-fill', style: { width: Math.max(pc > 0 ? 1.5 : 0, pc) + '%', background: SUBSTANCES.find(s => s.id === id).color } })),
        h('span', { class: 'tr-pct' }, `${Math.round(pc)} %`)));
    });
    b.append(bars);
    const G = T[gas];
    const nextTxt = gas === 'o2' ? (G.next ? G.nextName : 'used here – it reacts with glucose and becomes part of water molecules')
      : (stage === 'atmosphere' ? 'breathed out into the atmosphere' : prevName(stage));
    b.append(h('p', { class: 'tr-next' }, subIcon(gas, 13), ' ', h('strong', {}, NAME[gas]), ' goes next to: ', nextTxt, '.'));
    const extra = [h('p', { class: 'tr-denom small' }, 'Bars: how concentrated each gas is here (bar full = its highest value on the route).'),
      T.o2.saturation != null ? h('p', { class: 'tr-next' }, 'Haemoglobin is ', h('strong', {}, `${Math.round(T.o2.saturation * 100)} %`), ' loaded with oxygen here.') : null,
      T.glucose ? h('p', { class: 'tr-next' }, subIcon('glucose', 13), ' Glucose is here too (', stage === 'cell' || stage === 'mito' ? 'used in respiration' : 'carried in the plasma', ').') : null].filter(Boolean);
    // advanced view
    const det = h('div', { class: 'tr-detail', id: 'tracker-detail' }); det.hidden = !this.detail;
    det.append(...extra, h('p', { class: 'tr-insight small' }, insight(stage, gas, T)));
    det.append(h('div', { class: 'tr-mini', html: profileSVG(D.prof, stage) }));
    const M = D.m;
    det.append(h('table', { class: 'tr-table small' }, h('caption', { class: 'sr-only' }, 'The whole body in one minute'),
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Whole body, one minute'), h('th', { scope: 'col' }, 'mmol'), h('th', { scope: 'col' }, 'cm³ of gas'))),
      h('tbody', {},
        row('Oxygen breathed in', M.o2.inhaled), row('Oxygen absorbed into the blood', M.o2.absorbed), row('Oxygen used in mitochondria', M.o2.used), row('Oxygen breathed out', M.o2.exhaled),
        row('Carbon dioxide made by respiration', M.co2.made), row('Carbon dioxide breathed out', M.co2.exhaled),
        row('Glucose used', M.glucose.total, false), row('Water made by respiration', M.water.made, false), M.lactic.made > 0 ? row('Lactic acid made (anaerobic)', M.lactic.made, false) : null)));
    det.append(h('p', { class: 'tr-note small muted' }, `Partial pressure is a measure of concentration used for gases (Beyond GCSE). Here: O₂ ${fmt(T.o2.p)} kPa, CO₂ ${fmt(T.co2.p)} kPa. Gases always diffuse from higher to lower partial pressure. Aerobic respiration: ${REACTIONS.aerobic.word}.`));
    det.append(h('p', { class: `tr-check small ${D.ok ? 'ok' : 'bad'}` }, D.ok ? '✓ Conservation check: oxygen in = oxygen out + oxygen used; carbon from glucose = carbon in CO₂ (+ lactic acid).' : '⚠ Model conservation check failed.'));
    b.append(h('div', { class: 'tr-foot' }, this.expandBtn, D.ok ? null : h('span', { class: 'tr-ok small bad' }, '⚠ check failed')), det);
    this.el.classList.toggle('detail', this.detail);
  }
}
const row = (label, mmol, gas = true) => h('tr', {}, h('th', { scope: 'row' }, label), h('td', {}, fmt(mmol)), h('td', {}, gas ? fmt(mmol * 24) : '–'));
function prevName(stage) {
  const i = CO2_ORDER.indexOf(stage), nxt = CO2_ORDER[i + 1];
  if (stage === 'musclecap') return 'the veins → vena cava → right side of the heart → pulmonary artery → lung capillaries';
  if (stage === 'arterial') return 'the lung capillaries (it arrived from the body in the pulmonary artery)';
  return nxt ? STAGES.find(s => s.id === nxt).name : 'the atmosphere';
}
function profileSVG(prof, stage) {
  const W = 300, H = 120, L = 30, R = 6, T = 8, B = 28, n = prof.length;
  const X = (i) => L + i * (W - L - R) / (n - 1), Y = (v) => T + (H - T - B) * (1 - v / 22);
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Line graph: oxygen falls and carbon dioxide rises from the atmosphere to the mitochondria.">`;
  [0, 10, 20].forEach(v => { s += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="ch-grid"/><text x="${L - 4}" y="${Y(v) + 3}" text-anchor="end" class="ch-tick">${v}</text>`; });
  s += `<text x="4" y="${T + 4}" class="ch-tick">kPa</text>`;
  const i0 = prof.findIndex(p => p.id === stage);
  s += `<line x1="${X(i0)}" x2="${X(i0)}" y1="${T}" y2="${H - B}" class="ch-cursor"/>`;
  [['o2', '#4fc3f7', ''], ['co2', '#ffa94d', '5 3']].forEach(([k, c, d]) => { s += `<polyline fill="none" stroke="${c}" stroke-width="2" ${d ? `stroke-dasharray="${d}"` : ''} points="${prof.map((p, i) => `${X(i).toFixed(1)},${Y(p[k]).toFixed(1)}`).join(' ')}"/>`; });
  prof.forEach((p, i) => { if (i % 2 === 0 || i === n - 1) s += `<text x="${X(i)}" y="${H - B + 12}" text-anchor="middle" class="ch-tick">${p.short.split(' ')[0]}</text>`; });
  s += `<text x="${W - R}" y="${H - 3}" text-anchor="end" class="ch-tick">— O₂   - - CO₂</text>`;
  return s + '</svg>';
}
function insight(stage, gas, T) {
  const co2 = gas === 'co2';
  switch (stage) {
    case 'atmosphere': return co2 ? 'Carbon dioxide ends its journey here: exhaled air is about 4 % CO₂, a hundred times more than inhaled air (0.04 %).' : 'Air is about 21 % oxygen; almost all the rest is nitrogen and other gases. Only part of the oxygen you breathe in is absorbed.';
    case 'airways': return 'The airways only carry air: their walls are too thick for gas exchange. The air is warmed, moistened and filtered on the way.';
    case 'alveoli': return co2 ? 'Carbon dioxide diffuses from the blood into the alveoli, because its concentration is lower in the alveolar air.' : 'Breathing keeps the alveolar air rich in oxygen, so the concentration gradient into the blood stays steep.';
    case 'pulmcap': return co2 ? 'Blood arriving from the body has more CO₂ than the alveolar air, so CO₂ diffuses out. Most is carried in the plasma.' : `Oxygen diffuses into the blood and binds to haemoglobin: ${Math.round((T.o2.saturation || 0) * 100)} % loaded by the end of the capillary.`;
    case 'arterial': return co2 ? 'This is the oxygenated route. CO₂ returns to the lungs by a different route: veins → right side of the heart → pulmonary artery.' : 'Oxygenated blood: pulmonary vein → left atrium → left ventricle → aorta → arteries. Oxygen never goes straight from the lungs to the muscles.';
    case 'musclecap': return co2 ? 'CO₂ diffuses from the muscle into the blood and is carried away in the plasma.' : 'In the muscle capillaries haemoglobin releases oxygen. It diffuses out, down its concentration gradient.';
    case 'tissuefluid': return 'Substances cross the tissue fluid between the capillary and the cells by diffusion.';
    case 'cell': return co2 ? 'CO₂ made in the mitochondria diffuses out through the cytoplasm.' : 'Oxygen concentration is low inside the cell because the mitochondria keep using it – so oxygen keeps diffusing in.';
    case 'mito': return co2 ? 'CO₂ is made here: its carbon atoms come from glucose.' : 'Aerobic respiration: glucose + oxygen → carbon dioxide + water. The oxygen atoms end up in water.';
    default: return '';
  }
}
