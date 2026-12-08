import * as THREE from 'three';
import { h } from './dom.js';

/**
 * The controls panel for the current environment (#env-ctrl, bottom right). Rebuilt when the environment or stop
 * changes; live read-outs are refreshed by update(). Simulated numbers come from the shared model (sim/infection.js).
 */
export class EnvControls {
  constructor(app) {
    this.app = app; this.el = document.getElementById('env-ctrl'); this.envId = null; this.live = null; this.stopId = null;
    this.collapsed = false;
  }
  mount(env, stopId) {
    if (this.envId === env.id && this.stopId === stopId) return;
    this.envId = env.id; this.stopId = stopId; this.live = null;
    const el = this.el; el.innerHTML = '';
    const B = this[env.id];
    if (!B) { el.hidden = true; return; }
    const body = h('div', { class: 'ec-body', id: 'ec-body' });
    const append = body.append.bind(body); body.append = (...c) => append(...c.flat().filter(x => x != null && x !== false));
    const tg = h('button', { class: 'icon-btn', 'aria-expanded': String(!this.collapsed), 'aria-controls': 'ec-body', title: 'Show or hide the controls', onclick: () => { this.collapsed = !this.collapsed; el.classList.toggle('collapsed', this.collapsed); tg.setAttribute('aria-expanded', String(!this.collapsed)); tg.textContent = this.collapsed ? '+' : '–'; } }, this.collapsed ? '+' : '–');
    el.append(h('div', { class: 'panel-head' }, h('h3', {}, 'Controls'), tg), body);
    el.classList.toggle('collapsed', this.collapsed);
    B.call(this, env, body, stopId);
    // progressive disclosure: explanatory notes go into a "Why?" section so the controls panel stays short
    const notes = [...body.querySelectorAll(':scope > p.muted')];
    if (notes.length) body.append(h('details', { class: 'ec-why' }, h('summary', {}, 'About this model'), ...notes));
    el.hidden = !body.childNodes.length;
  }
  update() { if (this.live) this.live(); }

  seg(label, opts, cur, onPick) {
    const g = h('div', { class: 'seg', role: 'group', 'aria-label': label });
    opts.forEach(([v, l]) => { const b = h('button', { 'aria-pressed': String(v === cur), onclick: () => { g.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); onPick(v); } }, l); g.append(b); });
    return h('div', { class: 'ec-row' }, h('span', { class: 'small ec-lbl' }, label), g);
  }
  check(label, val, onChange) { const cb = h('input', { type: 'checkbox' }); cb.checked = !!val; cb.addEventListener('change', () => onChange(cb.checked)); return h('label', { class: 'chk small' }, cb, label); }
  slider(label, min, max, step, val, fmt, onInput) {
    const out = h('span', { class: 'ec-val' }, fmt(val));
    const r = h('input', { type: 'range', min, max, step, value: val, 'aria-label': label, 'aria-valuetext': fmt(val) });
    r.addEventListener('input', () => { const v = Number(r.value); out.textContent = fmt(v); r.setAttribute('aria-valuetext', fmt(v)); onInput(v); });
    return h('div', { class: 'ec-row' }, h('label', { class: 'small ec-lbl' }, label, ' ', out), r);
  }
  status() { return h('p', { class: 'small ec-stats', role: 'status', 'aria-live': 'polite' }); }
  tool(label, name) { return h('button', { class: 'btn small', onclick: () => this.app.openTool(name) }, label); }

  // ---------------- shared rows
  labels(env) { return this.check('Show labels', env.params.labels !== false, (v) => env.set('labels', v)); }
  play(env, label = 'Animation playing') { return this.check(label, env.params.play !== false, (v) => env.set('play', v)); }

  // ---------------- environments
  body(env, body) {
    body.append(this.check('Sneezing figure (droplet spread)', env.params.sneeze, (v) => env.set('sneeze', v)), this.labels(env),
      h('p', { class: 'small muted' }, 'Illustrative. Microorganisms in the air are drawn as glowing specks, hugely enlarged. Non-specific defences (4.3.1.6): skin, nose hairs and mucus, the trachea and bronchi (mucus and cilia), and stomach acid.'));
  }
  skin(env, body) {
    const st = this.status();
    body.append(this.check('Cut in the skin', env.params.wound, (v) => env.set('wound', v)), this.check('Bacteria on the surface', env.params.entry, (v) => env.set('entry', v)), this.labels(env), st,
      h('p', { class: 'small muted' }, 'Calibrated: 1 unit = 1 µm. The dead outer layer of skin and its oils form a barrier; skin also releases antimicrobial secretions. A cut opens a route straight into the tissue.'));
    let tick = 0;
    this.live = () => { if (++tick % 15) return;
      st.textContent = !env.params.wound ? 'Intact skin: bacteria stay on the dead outer layer and cannot get in.'
        : !env.params.entry ? 'A cut, but no bacteria on the surface yet.' : 'The cut breaks the barrier: bacteria from the surface fall into the living tissue below.'; };
  }
  epithelium(env, body) {
    const st = this.status();
    body.append(this.check('Cilia beating', env.params.cilia, (v) => env.set('cilia', v)), this.check('Cigarette smoke (tar)', env.params.smoke, (v) => env.set('smoke', v)), st,
      h('p', { class: 'small muted' }, 'The trachea and bronchi secrete mucus to trap pathogens; cilia move the mucus up to the throat, where it is swallowed (4.3.1.6).'));
    let last = '';
    this.live = () => { const k = `${env.params.cilia}${env.params.smoke}`; if (k === last) return; last = k;
      st.textContent = !env.params.cilia ? 'Cilia stopped: mucus and trapped pathogens stay in the airway.' : env.params.smoke ? 'Smoke: tar coats the lining, the cilia slow down and mucus builds up.' : 'Healthy: mucus and trapped pathogens move up towards the throat.'; };
  }
  pathlab(env, body) {
    body.append(this.play(env), this.labels(env), this.tool('📖 Disease casebook', 'casebook'),
      h('p', { class: 'small muted' }, 'Each model is magnified by a different amount: look at the card on each pedestal. Viruses are much smaller than bacteria.'));
  }
  infection(env, body) {
    const st = this.status();
    body.append(this.play(env, 'Bacteria dividing'), this.check('Bacteria release toxins', env.params.toxins, (v) => env.set('toxins', v)), this.labels(env), st,
      h('p', { class: 'small muted' }, 'Speeded up: one doubling every few seconds here stands for about 20 minutes in a real infection. Toxins damage tissues and make us feel ill.'),
      this.tool('Investigation: how disease spreads', 'inv:transmission'));
    let tick = 0;
    this.live = () => { if (++tick % 10) return; const g = env.generation ? env.generation() : 0;
      st.textContent = `Generation ${g}: ${g ? 2 ** g + ' bacteria' : '1 bacterium'} from one (shown up to 256)${env.params.toxins && g >= 4 ? ' · toxins released' : ''}`; };
  }
  virus(env, body) {
    body.append(this.play(env), this.labels(env),
      h('p', { class: 'small muted' }, 'Viruses live and reproduce inside cells. The cell makes many copies of the virus; when they leave, the cell is damaged. Speeded up; far fewer copies shown than in reality.'));
  }
  phago(env, body) {
    const st = this.status(), stages = env.stages || [];
    const sl = this.slider('Stage of phagocytosis', 0, 0.999, 0.001, env.params.stage || 0, v => (stages.filter(s => s.at <= v).pop() || stages[0] || { label: '' }).label.replace(/^\d+\s+/, ''), (v) => { env.set('stage', v); playCb.checked = false; });
    const playRow = this.play(env, 'Play the sequence'), playCb = playRow.querySelector('input');
    body.append(playRow, sl, this.check('Cut the phagocyte open', env.params.cut, (v) => env.set('cut', v)), this.labels(env), st,
      h('p', { class: 'small muted' }, 'Phagocytosis is NON-SPECIFIC: a phagocyte engulfs many kinds of pathogen. Enzymes from lysosomes digest the pathogen inside a vesicle.'));
    let last = '';
    this.live = () => { const v = env.params.stage || 0, s = stages.filter(x => x.at <= v).pop(); const txt = s ? s.label : ''; if (txt === last) return; last = txt; st.textContent = txt;
      const lv = sl.querySelector('.ec-val'); if (lv) lv.textContent = txt.replace(/^\d+\s+/, '');
      if (env.params.play) { const r = sl.querySelector('input'); r.value = v; } };
  }
  lymph(env, body, stopId) {
    body.append(this.play(env), this.labels(env),
      h('p', { class: 'small muted' }, 'Only lymphocytes with antibodies that fit the antigen respond (specific). The graph uses SIMULATED data: the second response is faster, bigger and lasts longer.'),
      stopId === 'ab_lymph' ? null : this.tool('Investigation: primary and secondary response', 'inv:response'),
      stopId === 'va_memory' ? this.tool('Investigation: vaccination coverage', 'inv:coverage') : null);
  }
  antibody(env, body) {
    const st = this.status();
    body.append(this.check('Antibodies that fit antigen A', env.params.antiA, (v) => env.set('antiA', v)), this.check('Antibodies that fit antigen B', env.params.antiB, (v) => env.set('antiB', v)), this.play(env), this.labels(env), st,
      h('p', { class: 'small muted' }, 'Each antibody is specific: its binding sites fit one antigen shape only. Molecules are simplified models (an antibody is about 12 nm across).'));
    let tick = 0;
    this.live = () => { if (++tick % 15 || !env.boundCount) return; st.textContent = `Antibodies bound: anti-A ${env.boundCount('A')} · anti-B ${env.boundCount('B')}`; };
  }
  population(env, body) {
    const st = this.status();
    body.append(this.slider('Vaccination coverage', 0, 0.95, 0.05, env.params.coverage, v => `${Math.round(v * 100)} %`, (v) => env.set('coverage', v)),
      h('div', { class: 'row' }, h('button', { class: 'btn small', onclick: () => env.set('run', (env.params.run || 0) + 1) }, '↺ Run the outbreak again')), this.labels(env), st,
      h('p', { class: 'small muted' }, 'SIMULATED town (260 people; fewer on the low-quality setting): white = can catch it, blue = vaccinated, red = infected, green = recovered. The vaccine is modelled as 90 % effective. Each run is random, so repeat it.'),
      this.tool('Investigation: vaccination coverage', 'inv:coverage'));
    let tick = 0;
    this.live = () => { if (++tick % 15 || !env.stats) return; const s = env.stats();
      st.textContent = `Coverage ${Math.round(s.coverage * 100)} % · people infected so far: ${s.infected} of ${s.n}${s.done ? ' (outbreak over)' : ''}`; };
  }
  medlab(env, body, stopId) {
    body.append(this.play(env), this.labels(env),
      stopId === 'md_resistance' ? this.tool('Investigation: antibiotic resistance', 'inv:resistance') : null,
      stopId === 'md_trials' || stopId === 'md_discovery' ? this.tool('Investigation: designing a fair drug trial', 'inv:trial') : null,
      h('p', { class: 'small muted' }, 'All results in this lab are SIMULATED. Antibiotics kill bacteria inside the body but cannot kill viruses; painkillers treat symptoms but do not kill pathogens.'));
  }
  mab(env, body, stopId) {
    body.append(this.play(env), this.labels(env));
    if (stopId === 'mb_preg') body.append(this.check('hCG in the urine (pregnant)', env.params.hcg, (v) => env.set('hcg', v)), this.tool('🧪 Run the pregnancy test model', 'pregtest'));
    body.append(h('p', { class: 'small muted' }, 'Higher tier (4.3.2.2). Illustrative production line: cells hugely enlarged. Monoclonal antibodies are identical copies made by one clone of hybridoma cells.'));
  }
  plant(env, body, stopId) {
    body.append(this.labels(env));
    if (stopId === 'pt_defence') body.append(this.check('Touch the sensitive plant (mimosa)', env.params.touch, (v) => env.set('touch', v)));
    body.append(h('p', { class: 'small muted' }, 'Biology only (4.3.3). Identify plant disease from stunted growth, spots, decay, growths, malformed stems or leaves, discolouration and pests; then use a gardening manual, a laboratory or testing kits.'));
  }
}
