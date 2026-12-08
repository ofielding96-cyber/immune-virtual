import { h } from './dom.js';
import { STAGES, stageById, runScenario, stateAt, SCENARIOS } from '../sim/infection.js';
import { TRACKER_STAGE } from '../content/stops.js';
import { t } from '../i18n/strings.js';

// The persistent INFECTION TRACKER. It follows ONE simulated infection through the expedition – bacterial (a cut becomes
// infected by toxin-producing bacteria) or viral (a respiratory virus) – and shows, at each stop, the day of the infection,
// the relative number of pathogens, phagocyte activity, antibody level, damage/symptoms, memory and treatment. Every value
// comes from the shared model (sim/infection.js), so the tracker, the investigations and the graphs in the scenes agree.
// All values are SIMULATED and relative (0–100); they show the shape of the response, not measurements.

const ROUTE = ['exposure', 'entry', 'multiply', 'phagocytes', 'symptoms', 'antibodies', 'memory'];
const BARS = [
  { k: 'pathogen', label: 'Pathogens', color: '#8fae5a', vcolor: '#3fb7a8' },
  { k: 'phago', label: 'Phagocytes', color: '#c9a8e8' },
  { k: 'antibody', label: 'Antibodies', color: '#5b9cf0' },
  { k: 'symptoms', label: 'Symptoms', color: '#e8705a' }
];

/** the scenario and day the tracker shows for a stage and pathway (pure, testable) */
export function trackerView(stageId, path = 'bacterial') {
  const S = stageById(stageId); if (!S) return null;
  const viral = path === 'viral';
  const scenario = viral ? (S.vscenario || 'viral') : (S.scenario || 'first');
  const day = viral ? S.vday : S.day;
  const run = runScenario(scenario);
  return { stage: S, scenario, day, run, state: stateAt(run, day), viral };
}

export class Tracker {
  constructor(app) {
    this.app = app; this.stage = null;
    this.detail = app.settings.get('trackerDetail') === true;
    this.live = h('div', { class: 'sr-only', 'aria-live': 'polite' });
    this.body = h('div', { class: 'tr-body', id: 'tracker-body' });
    this.expandBtn = h('button', { class: 'btn small tr-expand', 'aria-expanded': String(this.detail), 'aria-controls': 'tracker-detail', onclick: () => this.setDetail(!this.detail) }, this.detail ? 'Simple view ▴' : 'Graph and details ▾');
    this.toggle = h('button', { class: 'icon-btn', 'aria-expanded': 'true', 'aria-controls': 'tracker-body', title: 'Collapse or open the infection tracker', 'aria-label': 'Collapse or open the infection tracker', onclick: () => this.setOpen(this.body.hidden) }, '–');
    this.el = h('aside', { id: 'tracker', class: 'panel', 'aria-label': t('tracker.title') },
      h('div', { class: 'panel-head' }, h('h3', {}, t('tracker.title'), ' ', h('span', { class: 'sim-tag' }, t('tracker.sim'))), this.toggle), this.body, this.live);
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
    this.expandBtn.setAttribute('aria-expanded', String(this.detail)); this.expandBtn.textContent = this.detail ? 'Simple view ▴' : 'Graph and details ▾';
    const d = this.body.querySelector('#tracker-detail'); if (d) d.hidden = !this.detail;
    this.el.classList.toggle('detail', this.detail);
  }
  setPath(p) {
    const d = this.app.store.data; if (d.path === p) return;
    d.path = p; this.app.store.flag('pathSwitched'); this.app.store.save(); this.stage = null;
  }

  /** called each frame; re-renders only when the stage or pathway changes */
  update() {
    const st = this.app.currentStopDef(); if (!st) return;
    const stage = TRACKER_STAGE[st.id];
    this.el.hidden = !stage;
    if (!stage) return;
    const path = this.app.store.data.path === 'viral' ? 'viral' : 'bacterial';
    if (stage === this.stage && path === this.path) return;
    const changed = stage !== this.stage;
    this.stage = stage; this.path = path;
    const seen = { ...(this.app.store.data.flags.trackerStages || {}) };
    if (!seen[stage]) { seen[stage] = true; this.app.store.flag('trackerStages', seen); }
    this.render(stage, path);
    if (changed) this.live.textContent = `Infection tracker: ${stageById(stage).name}, day ${trackerView(stage, path).day}.`;
  }

  render(stageId, path) {
    const V = trackerView(stageId, path), S = V.state, b = this.body; b.innerHTML = '';
    b.append(h('div', { class: 'seg small', role: 'group', 'aria-label': 'Infection to follow' },
      ...['bacterial', 'viral'].map(p => h('button', { 'aria-pressed': String(path === p), onclick: () => { this.setPath(p); this.update(); } }, p === 'bacterial' ? '🦠 Bacterial' : '🧬 Viral'))));
    const idx = ROUTE.indexOf(stageId);
    b.append(h('ol', { class: 'tr-stages', 'aria-label': idx >= 0 ? `Stage ${idx + 1} of ${ROUTE.length}` : 'Treatment (a side branch of the story)' },
      ROUTE.map((id, i) => h('li', { class: i === idx ? 'on' : i < idx ? 'past' : '', title: stageById(id).name, 'aria-current': i === idx ? 'step' : null }, h('span', { class: 'sr-only' }, stageById(id).name)))),
      h('p', { class: 'tr-stage' }, h('strong', {}, V.stage.name), h('span', { class: 'tr-act' }, ` · day ${fmtDay(V.day)}`)));
    const bars = h('div', { class: 'tr-bars', title: 'Relative levels in the simulated infection (0–100)' });
    BARS.forEach(B => {
      const v = Math.max(0, Math.min(100, S[B.k])), lbl = B.k === 'pathogen' ? (V.viral ? 'Viruses' : 'Bacteria') : B.label;
      bars.append(h('div', { class: 'tr-bar-row', role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(v)), 'aria-valuetext': `${lbl}: ${Math.round(v)} out of 100 (simulated, relative)` },
        h('span', { class: 'tr-lbl' }, lbl),
        h('span', { class: 'tr-track', 'aria-hidden': 'true' }, h('span', { class: 'tr-fill', style: { width: Math.max(v > 0.5 ? 1.5 : 0, v) + '%', background: V.viral && B.vcolor ? B.vcolor : B.color } })),
        h('span', { class: 'tr-pct' }, String(Math.round(v)))));
    });
    b.append(bars);
    b.append(h('p', { class: 'tr-next small' }, V.stage.desc));
    b.append(h('p', { class: 'tr-next small' }, h('strong', {}, 'Memory cells: '), S.memoryState, h('br'), h('strong', {}, 'Treatment: '), S.treatment));
    const det = h('div', { class: 'tr-detail', id: 'tracker-detail' }); det.hidden = !this.detail;
    det.append(h('p', { class: 'small muted' }, `Scenario: ${SCENARIOS[V.scenario].name}.`),
      h('div', { class: 'tr-mini', html: runSVG(V.run, V.day, V.viral) }),
      h('p', { class: 'small' }, graphText(V)),
      h('p', { class: 'tr-note small muted' }, 'SIMULATED, relative values (0–100) from a simple model. They show the order and shape of events, not real measurements. Real infections vary with the pathogen, the dose and the person.'));
    b.append(h('div', { class: 'tr-foot' }, this.expandBtn), det);
    this.el.classList.toggle('detail', this.detail);
  }
}
const fmtDay = (d) => (d < 1 ? d.toFixed(2).replace(/0$/, '') : Number.isInteger(d) ? String(d) : d.toFixed(1));

/** small line graph of pathogens, antibodies and symptoms over 30 days with a cursor at the current day */
function runSVG(run, day, viral) {
  const W = 300, H = 120, L = 26, R = 6, T = 8, B = 24, max = run.t[run.t.length - 1];
  const X = (d) => L + d / max * (W - L - R), Y = (v) => T + (H - T - B) * (1 - v / 100);
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${graphText({ run, day, viral, state: stateAt(run, day) })}">`;
  [0, 50, 100].forEach(v => { s += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="ch-grid"/><text x="${L - 4}" y="${Y(v) + 3}" text-anchor="end" class="ch-tick">${v}</text>`; });
  [0, 10, 20, 30].forEach(d => { if (d <= max) s += `<text x="${X(d)}" y="${H - B + 12}" text-anchor="middle" class="ch-tick">${d}</text>`; });
  s += `<text x="${W - R}" y="${H - 2}" text-anchor="end" class="ch-tick">days</text>`;
  s += `<line x1="${X(day)}" x2="${X(day)}" y1="${T}" y2="${H - B}" class="ch-cursor"/>`;
  [['pathogen', viral ? '#3fb7a8' : '#8fae5a', ''], ['antibody', '#5b9cf0', '5 3'], ['symptoms', '#e8705a', '2 2']].forEach(([k, c, d]) => {
    s += `<polyline fill="none" stroke="${c}" stroke-width="2" ${d ? `stroke-dasharray="${d}"` : ''} points="${run.t.map((tt, i) => `${X(tt).toFixed(1)},${Y(run[k][i]).toFixed(1)}`).join(' ')}"/>`;
  });
  return s + '</svg>';
}
function graphText(V) {
  const sm = V.run.summary, p = V.viral ? 'viruses' : 'bacteria';
  return `Line graph (simulated): ${p} peak at about day ${fmtDay(sm.peakPathogenDay)}; antibodies are first detectable around day ${sm.antibodyFirstDay ?? '–'} and peak about day ${fmtDay(sm.peakAntibodyDay)}; ` +
    (sm.clearedDay != null ? `the ${p} are cleared by about day ${fmtDay(sm.clearedDay)}.` : `the ${p} are not cleared within the 30 days shown.`) + ` The cursor marks day ${fmtDay(V.day)}.`;
}
