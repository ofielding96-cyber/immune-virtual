import * as THREE from 'three';
import { h } from './dom.js';
import { setParticleFocus, getParticleFocus, particleIds } from '../world/kit.js';
import { hbSaturation, bloodGas, INTENSITIES } from '../sim/respiration.js';

/**
 * The controls panel for the current environment (#env-ctrl, bottom right). Rebuilt when the environment or stop
 * changes; live read-outs are refreshed by update(). Every number shown comes from the shared model (sim/respiration.js).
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
    const tg = h('button', { class: 'icon-btn', 'aria-expanded': String(!this.collapsed), 'aria-controls': 'ec-body', title: 'Show or hide the controls', onclick: () => { this.collapsed = !this.collapsed; el.classList.toggle('collapsed', this.collapsed); tg.setAttribute('aria-expanded', String(!this.collapsed)); tg.textContent = this.collapsed ? '+' : '–'; } }, this.collapsed ? '+' : '–');
    el.append(h('div', { class: 'panel-head' }, h('h3', {}, 'Controls'), tg), body);
    el.classList.toggle('collapsed', this.collapsed);
    B.call(this, env, body, stopId);
    // progressive disclosure: explanatory notes go into a "Why?" section so the controls panel stays short
    const notes = [...body.querySelectorAll(':scope > p.muted')];
    if (notes.length) body.append(h('details', { class: 'ec-why' }, h('summary', {}, 'About this model'), ...notes));
    // V1.1: isolate one substance's particles (the others fade). Offered wherever the scene has particles.
    const ids = env.group ? particleIds(env.group) : [];
    const NAMES = { o2: 'Oxygen', co2: 'Carbon dioxide', n2: 'Nitrogen', glucose: 'Glucose', water: 'Water', lactic: 'Lactic acid', ethanol: 'Ethanol', pyruvate: 'Pyruvate', atp: 'ATP', rbc: 'Red blood cells' };
    const list = Object.keys(NAMES).filter(k => ids.includes(k));
    if (list.length > 1) {
      if (getParticleFocus() && !list.includes(getParticleFocus())) setParticleFocus(null);
      const sel = h('select', { id: 'ec-isolate', 'aria-label': 'Highlight one substance’s particles' }, h('option', { value: '' }, 'All particles'), ...list.map(k => h('option', { value: k }, NAMES[k] + ' only')));
      sel.value = getParticleFocus() || '';
      sel.addEventListener('change', () => setParticleFocus(sel.value || null));
      body.prepend(h('label', { class: 'ec-row ec-iso small' }, h('span', { class: 'ec-lbl' }, 'Highlight'), sel));
    }
    // the O₂ ⇄ CO₂ switch is in the navigation bar and the checkpoint panel; it is not repeated here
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

  // ---------------- environments
  torso(env, body, stopId) {
    const nav = this.app.nav, mech = stopId.startsWith('m_');
    const look = (v) => nav.fadeTo(() => { nav.pos.copy(v.pos); nav.setLook(v.look.clone().sub(nav.pos)); nav.applyCamera(); });
    body.append(this.seg('View', [['front', 'Front'], ['side', 'Side'], ['back', 'Back']], 'front', (v) => v === 'front' ? nav.resetPosition() : look(env.views[v])));
    body.append(this.seg('Show', [['all', 'Whole body'], ['respiratory', 'Lungs and heart'], ['airways', 'Airway tree'], ['mechanics', 'Breathing muscles']], env.params.view || 'all', (v) => env.set('view', v)));
    if (!mech) { body.append(h('p', { class: 'small muted' }, 'Illustrative model. The lungs gently move with each breath; Checkpoint 2 shows the breathing movements exaggerated.')); return; }
    body.append(this.seg('Breathing', [['quiet', 'At rest'], ['exercise', 'Exercise']], env.params.breath, (v) => env.set('breath', v)));
    const sl = this.slider('Breath (0 % = fully out, 100 % = fully in)', 0, 1, 0.01, env.params.hold ?? 0, v => `${Math.round(v * 100)} %`, (v) => env.set('hold', v));
    sl.hidden = env.params.hold == null;
    body.append(this.check('Control the breath myself', env.params.hold != null, (on) => { env.set('hold', on ? 0 : null); sl.hidden = !on; if (on) { const r = sl.querySelector('input'); r.value = 0; r.dispatchEvent(new Event('input')); } }), sl);
    const st = this.status(); body.append(st,
      h('p', { class: 'small muted' }, 'KS3 content (not examined at AQA GCSE). Air moves because the volume of the thorax changes, which changes the pressure: from higher to lower pressure. Quiet breathing out is passive. Movements exaggerated for clarity.'),
      this.tool('Investigation: modelling ventilation', 'inv:ventilation'));
    let lastHold = env.params.hold, tick = 0;
    this.live = () => {
      if (++tick % 6) return;
      const hold = env.params.hold;
      if (hold != null) {
        const d = hold - (lastHold ?? hold); lastHold = hold;
        // the muscle state always matches the position: any position above 0 % is held by contracted muscles
        const musc = hold < 0.02 ? 'diaphragm and external intercostal muscles relaxed (end of a normal breath out)'
          : `diaphragm and external intercostal muscles held CONTRACTED (diaphragm flattened, ribs raised)`;
        st.textContent = Math.abs(d) < 0.002 ? `Held at ${Math.round(hold * 100)} %: ${musc}. The pressure inside equals the pressure outside, so no air moves.`
          : d > 0 ? 'Muscles contracting → thorax getting BIGGER → pressure inside falls below atmospheric → air flows IN.'
          : 'Muscles relaxing → thorax getting SMALLER → pressure inside rises above atmospheric → air flows OUT.';
        return;
      }
      const s = env.ventState, v = env.vent; if (!s) return;
      st.textContent = `${s.phase === 'in' ? 'Breathing IN – muscles contracting' : s.forced ? 'Breathing OUT – forced (internal intercostal and abdominal muscles contract)' : 'Breathing OUT – muscles relaxing (passive)'} · pressure in the lungs ${s.dP >= 0 ? '+' : '−'}${Math.abs(s.dP * 1000).toFixed(0)} Pa compared with outside · ${v.br} breaths/min, ${v.tv} dm³ per breath`;
    };
  }
  airways(env, body) {
    body.append(h('p', { class: 'small' }, 'Trachea → bronchi → bronchioles → alveoli. The followed route ends in an alveolar duct; other small branches end in clusters of alveoli.'),
      h('p', { class: 'small muted' }, `Illustrative: ${env.stats ? env.stats.generations : 10} generations of branching shown (real lungs have about 23). Air particles are enlarged symbols; most of the air is nitrogen.`));
  }
  epithelium(env, body) {
    const st = this.status();
    body.append(this.check('Cilia beating', env.params.cilia, (v) => env.set('cilia', v)), this.check('Cigarette smoke (tar)', env.params.smoke, (v) => env.set('smoke', v)), st,
      h('p', { class: 'small muted' }, 'Cilia and mucus are examined in AQA 4.3.1.6 (non-specific defence). Mucus traps dust and pathogens; cilia move it up to the throat to be swallowed.'));
    let last = '';
    this.live = () => { const k = `${env.params.cilia}${env.params.smoke}`; if (k === last) return; last = k;
      st.textContent = !env.params.cilia ? 'Cilia stopped: the mucus and everything trapped in it stays in the airway.' : env.params.smoke ? 'Smoke: tar coats the lining, the cilia slow down and extra mucus builds up.' : 'Healthy: mucus moves towards the throat at a few millimetres per minute.'; };
  }
  alveoli(env, body, stopId) {
    body.append(this.check('Cut the cluster open', env.params.cut, (v) => env.set('cut', v)),
      this.check('Gas exchange happening', env.params.exchange, (v) => env.set('exchange', v)),
      h('p', { class: 'small muted' }, 'Red blood cells turn from dark red to bright red as they pass the alveolus – most of the change happens in the first third of the capillary. Deoxygenated blood is dark red, never blue.'),
      h('div', { class: 'btn-col' }, this.tool('Investigation: alveolar diffusion', 'inv:diffusion'), this.tool('Compare exchange surfaces', 'inv:exchange')));
  }
  barrier(env, body) {
    const st = this.status();
    body.append(this.seg('Gas', [['o2', 'Oxygen'], ['co2', 'Carbon dioxide'], ['both', 'Both']], env.params.gas, (v) => env.set('gas', v)),
      this.check('Concentration gradient maintained (blood flowing, breathing)', env.params.exchange !== false, (v) => env.set('exchange', v)),
      h('div', { class: 'row' }, h('button', { class: 'btn small', onclick: () => env.resetCounts() }, '↺ Reset the counters')), st,
      h('p', { class: 'small muted' }, 'Each molecule moves at random. The counters show how many cross each way: the NET movement is down the concentration gradient. Diffusion is passive.'),
      this.tool('Investigation: alveolar diffusion', 'inv:diffusion'));
    let tick = 0;
    this.live = () => { if (++tick % 15) return; const c = env.counts();
      st.textContent = `Crossed – oxygen: ${c.o2In} into the blood, ${c.o2Out} back (net ${c.o2In - c.o2Out}) · carbon dioxide: ${c.co2Out} out of the blood, ${c.co2In} back (net ${c.co2Out - c.co2In}) · haemoglobin sites filled ${Math.round(100 * c.bound / c.sites)} %`; };
  }
  circulation(env, body) {
    body.append(this.seg('Follow', [['o2', 'Oxygen (and glucose)'], ['co2', 'Carbon dioxide'], ['both', 'Both']], env.params.show, (v) => env.set('show', v)),
      h('p', { class: 'small' }, 'Lungs → pulmonary vein → left atrium → left ventricle → aorta → arteries → muscle capillaries → veins → vena cava → right atrium → right ventricle → pulmonary artery → lungs.'),
      h('p', { class: 'small muted' }, `Illustrative route, not to scale. Red blood cells are bright red after the lungs (≈ ${Math.round(hbSaturation(bloodGas(0).arterial.o2) * 100)} % loaded) and darker red after the muscle (≈ ${Math.round(hbSaturation(bloodGas(0).venous.o2) * 100)} %).`));
  }
  muscle(env, body) {
    const st = this.status();
    body.append(this.seg('Show', [['o2', 'Oxygen'], ['glucose', 'Glucose'], ['co2', 'Carbon dioxide'], ['all', 'All']], env.params.gas, (v) => env.set('gas', v)),
      this.seg('Muscle', [['rest', 'At rest'], ['exercise', 'Exercising']], env.params.demand, (v) => env.set('demand', v)), st,
      h('p', { class: 'small muted' }, 'Respiring muscle keeps oxygen and glucose low inside the fibre and carbon dioxide high, so they diffuse down their gradients. Exercise steepens the gradients.'));
    let tick = 0;
    this.live = () => { if (++tick % 15) return; const c = env.counts(), w = env.params.demand === 'exercise' ? INTENSITIES.moderate.w : 0, g = bloodGas(w);
      st.textContent = `Into the fibre: oxygen ${c.o2In}, glucose ${c.glIn} · out: carbon dioxide ${c.co2Out} · blood leaving ≈ ${Math.round(hbSaturation(g.venous.o2) * 100)} % loaded with oxygen`; };
  }
  mito(env, body) {
    body.append(this.check('Show ATP (Beyond GCSE)', env.params.atp, (v) => env.set('atp', v)),
      this.check('Show inner-membrane detail (Beyond GCSE)', env.params.advanced, (v) => env.set('advanced', v)),
      h('p', { class: 'small' }, 'Aerobic respiration: glucose + oxygen → carbon dioxide + water. The first stage happens in the cytoplasm; the rest in the mitochondrion.'),
      h('p', { class: 'small muted' }, 'Molecules are symbols on schematic routes. Pyruvate and ATP are Beyond GCSE.'));
  }
  molecules(env, body) {
    body.append(h('p', { class: 'small' }, 'C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O. Count the atoms of each colour: they are rearranged, not created or destroyed.'),
      h('p', { class: 'small muted' }, 'Recognising the symbols C₆H₁₂O₆, O₂ and CO₂ is GCSE core (4.4.2.1); the balanced symbol equation is supporting context. Carbon is dark grey, oxygen red and hydrogen white.'));
  }
  anaerobic(env, body) {
    body.append(this.seg('Rate', [['high', 'Fast'], ['low', 'Slow']], env.params.rate, (v) => env.set('rate', v)),
      h('p', { class: 'small' }, 'Muscle: glucose → lactic acid. Yeast: glucose → ethanol + carbon dioxide. Both happen in the cytoplasm, and both transfer much less energy per glucose than aerobic respiration.'),
      this.tool('Investigation: yeast fermentation', 'inv:yeast'));
  }
  lab(env, body) {
    const st = this.status();
    body.append(this.seg('Activity', Object.values(INTENSITIES).map(x => [x.id, x.name]), env.params.intensity, (v) => env.set('intensity', v)), st,
      h('p', { class: 'small muted' }, 'SIMULATED data for a fictional participant. Readings shown after a few minutes at each activity; “Recovery” is 3 minutes after vigorous exercise.'),
      h('div', { class: 'btn-col' }, this.tool('Investigation: the effect of exercise', 'inv:exercise'), this.tool('Investigation: oxygen debt', 'inv:debt'), this.tool('Investigation: lung volumes', 'inv:volumes')));
    let last = null;
    this.live = () => { const r = env.reading; if (!r || r === last) return; last = r;
      st.textContent = `Heart rate ${Math.round(r.hr)} beats/min · breathing rate ${Math.round(r.br)} /min · breath volume ${r.tv.toFixed(1)} dm³ · lactic acid ${r.lactate.toFixed(1)} mmol/dm³`; };
  }
}
