import { h, openModal, autosave } from './dom.js';
import { CHECKPOINTS, STOPS } from '../content/stops.js';
import { HOTSPOTS } from '../content/hotspots.js';
import { CHALLENGES, EXAM } from '../content/questions.js';
import { VOCAB, SYL, PARTS } from '../content/vocab.js';
import { FIELD_TASKS } from '../content/fieldtasks.js';
import { renderQuestion } from './quiz.js';
import { computeProgress, checkpointStatus, BADGES, examSectionDone, invDone, challengeDone, certificateReady, expeditionScope, fieldTaskComplete, examQuestions, INV_NAMES, INVESTIGATIONS, countedQs } from '../core/progress.js';
import { pathwayOf, vocabClass, vocabBio, CLS, hotspotOptional, HOTSPOT_CLASS } from '../content/curriculum.js';
import { printReport, downloadReport, openCertificate, aoBreakdown } from './report.js';
import { openInvestigation, INVS } from './investigations.js';
import { AIR } from '../sim/respiration.js';
import { SPECIMENS } from './scale.js';

const VL = Object.fromEntries(Object.entries(VOCAB).map(([k, v]) => [k.toLowerCase(), v]));
const esc = (t) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const VOCAB_RE = new RegExp('\\b(' + Object.keys(VOCAB).sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(s|es)?\\b', 'gi');
export function highlightVocab(text) {
  return esc(text).replace(VOCAB_RE, (m, term) => { const k = term.toLowerCase(); return VL[k] ? `<mark class="kw" tabindex="0" title="${esc(VL[k])}">${m}</mark>` : m; });
}

export const OBS_PROMPTS = {
  cp_breath: 'Which structures does air pass through on its way to the lungs? What is the difference between breathing, gas exchange and respiration?',
  cp_mech: 'What did the diaphragm, ribs, volume and pressure do when you breathed in and out? What changed during exercise?',
  cp_air: 'How do the airways branch? How do cilia and mucus keep the lungs clean, and what does smoke do to them?',
  cp_alv: 'Which features of the alveoli make gas exchange efficient? Link each feature to its effect.',
  cp_cross: 'Which way did oxygen and carbon dioxide move across the barrier, and why? What did haemoglobin do?',
  cp_deliver: 'Describe the route oxygen takes from the lungs to a muscle cell. What happens in the muscle capillaries?',
  cp_mito: 'Where does aerobic respiration happen? Compare aerobic and anaerobic respiration in muscle and in yeast.',
  cp_lab: 'What happened to heart rate, breathing rate and lactic acid during exercise and recovery? Why?'
};
const STARTERS = ['I observed that…', 'This happens because…', 'This means that…', 'Compared with…', 'The evidence suggests…'];
export const PREDICTIONS = [
  { id: 'p1', q: 'Predict how the amounts of oxygen and carbon dioxide in exhaled air will differ from inhaled air. Will exhaled air contain any oxygen?' },
  { id: 'p2', q: 'Predict which way oxygen and carbon dioxide will diffuse across the wall of an alveolus. What keeps this happening?' },
  { id: 'p3', q: 'Predict what will happen to heart rate, breathing rate and breath volume when exercise gets harder. Explain why.' },
  { id: 'p4', q: 'Predict what happens in muscle cells if they cannot get enough oxygen during vigorous exercise.' }
];
export const SUMMARY_PROMPT = 'Summarise what you have learned about how oxygen gets from the air to your cells and how cells transfer energy: the structure of the breathing system, how breathing works (KS3), how the alveoli are adapted for gas exchange, how oxygen and carbon dioxide are transported, aerobic and anaerobic respiration (including in yeast), and how the body responds to exercise (HT: oxygen debt and the liver).';

// ---------- labelled diagrams: labels unlock as the matching hotspots are discovered ----------
const DIAG = {
  system: { title: 'The breathing system', note: 'Schematic, not to scale. Front view; the body’s right is on your left.',
    svg: '<path d="M180 18 c-14 0 -22 10 -22 24 c0 12 8 22 22 22 c14 0 22 -10 22 -22 c0 -14 -8 -24 -22 -24z" fill="#ffffff08" stroke="#55687a"/>'
      + '<path d="M180 62 V118 M180 118 l-26 18 M180 118 l26 18" stroke="#d7e2ec" stroke-width="5" fill="none" stroke-linecap="round"/>'
      + '<path d="M150 112 c-30 4 -52 40 -52 82 c0 20 10 28 28 26 l34 -6 c6 -40 4 -70 -10 -102z" fill="#d88a8e55" stroke="#d88a8e"/><path d="M210 112 c30 4 52 40 52 82 c0 20 -10 28 -28 26 l-34 -6 c-6 -40 -4 -70 10 -102z" fill="#d88a8e55" stroke="#d88a8e"/>'
      + '<path d="M180 160 c-14 0 -22 14 -16 30 l16 20 l16 -20 c6 -16 -2 -30 -16 -30z" fill="#b03a48" stroke="#e0606e"/>'
      + '<path d="M86 228 q94 -36 188 0" stroke="#c98b5a" stroke-width="4" fill="none"/><path d="M98 120 q-8 50 -4 100 M262 120 q8 50 4 100" stroke="#e8dcc8" stroke-width="2" stroke-dasharray="6 6" fill="none"/>',
    labels: [['h_nose', 'Nose and mouth', 180, 44, 280, 30], ['h_trachea_bronchi', 'Trachea', 180, 90, 40, 80], ['h_a_bronchi', 'Bronchus', 160, 132, 30, 125], ['h_lobes', 'Lung', 240, 170, 300, 150], ['h_heart', 'Heart', 182, 185, 300, 205], ['h_m_inhale', 'Diaphragm', 230, 222, 290, 240], ['h_breathing', 'Ribs and intercostal muscles', 98, 170, 20, 200]] },
  alveolus: { title: 'An alveolus and its capillary', note: 'Schematic, not to scale: the real barrier is less than 1 µm thick. Red arrows = oxygen; grey arrows = carbon dioxide.',
    svg: '<path d="M60 40 h40 v40 c-30 10 -50 40 -46 80 c4 50 50 80 110 76 c60 -4 100 -40 100 -90 c0 -50 -40 -80 -90 -76 c-20 -30 -24 -30 -24 -30 v-0" fill="#cfe6ff22" stroke="#9ec3ff" stroke-width="2"/>'
      + '<path d="M40 210 c60 40 200 40 290 -20" stroke="#c0392b" stroke-width="16" fill="none" opacity=".75"/><ellipse cx="120" cy="226" rx="9" ry="5" fill="#e74c3c"/><ellipse cx="220" cy="222" rx="9" ry="5" fill="#e74c3c"/>'
      + '<path d="M160 160 v40 m-5 -8 l5 8 l5 -8" stroke="#ff6b6b" stroke-width="2.5" fill="none"/><path d="M200 205 v-40 m-5 8 l5 -8 l5 8" stroke="#b8c2cc" stroke-width="2.5" fill="none"/>',
    labels: [['h_al_cluster', 'Alveolus (air space)', 170, 110, 250, 40], ['h_a_terminal', 'Bronchiole', 80, 50, 120, 22], ['h_al_thin', 'Thin wall: one cell thick', 112, 190, 20, 120], ['h_al_moist', 'Moist lining', 260, 130, 290, 110], ['h_al_cap', 'Capillary', 300, 200, 300, 236], ['h_al_rbc', 'Red blood cell', 120, 226, 40, 240], ['h_br_diffuse', 'Diffusion: O₂ in, CO₂ out', 180, 180, 240, 170]] }
};
export function cellDiagram(key, found) {
  const D = DIAG[key];
  let s = `<svg viewBox="0 0 360 245" class="diagram" role="img" aria-label="Labelled diagram: ${D.title}. Labels appear when you discover each structure.">${D.svg}`;
  D.labels.forEach(([id, name, ax, ay, lx, ly]) => {
    const ok = !!found[id];
    s += `<line x1="${ax}" y1="${ay}" x2="${lx}" y2="${ly}" stroke="${ok ? '#eef3f7' : '#55687a'}" stroke-width="1"/><text x="${lx}" y="${ly + (ly < ay ? -3 : 12)}" font-size="11" text-anchor="${lx > 250 ? 'start' : lx < 60 ? 'start' : 'middle'}" fill="${ok ? '#eef3f7' : '#7e8fa0'}">${ok ? name : '?'}</text>`;
  });
  return s + '</svg>';
}

function textBox(store, bucket, id, rows = 4, placeholder = '') {
  const ta = h('textarea', { rows, placeholder, 'aria-label': placeholder || 'Your response' });
  ta.value = store.data[bucket][id] || '';
  autosave(ta, (v) => store.setText(bucket, id, v));
  return ta;
}

export const JOURNAL_TABS = [
  ['observations', 'Observations'], ['diagrams', 'Diagrams'], ['comparisons', 'Specimen comparisons'], ['vocab', 'Vocabulary'], ['tasks', 'Field tasks'],
  ['predictions', 'Predictions'], ['investigations', 'Investigations'], ['calculations', 'Calculations'], ['exam', 'Exam practice'], ['summary', 'Summary & export']
];
/** every calculation question in the app, grouped by where it appears */
export function allCalcs() {
  return [
    ...Object.entries(CHALLENGES).flatMap(([cp, qs]) => qs.filter(q => q.type === 'calc').map(q => ({ q, src: `Checkpoint: ${CHECKPOINTS.find(c => c.id === cp)?.title || cp}` }))),
    ...FIELD_TASKS.filter(t => t.q.type === 'calc').map(t => ({ q: t.q, src: `Field task: ${t.title}` })),
    ...EXAM.flatMap(s => s.questions.filter(q => q.type === 'calc').map(q => ({ q, src: `Exam practice: ${s.title}` }))),
    ...Object.entries(INVS).flatMap(([k, I]) => I.qs.filter(q => q.type === 'calc').map(q => ({ q, src: INV_NAMES[k] })))
  ];
}

export function openJournal(app, startTab = 'observations') {
  const store = app.store;
  const tabBar = h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Journal sections' });
  const panel = h('div', { role: 'tabpanel', tabindex: '0' });
  const show = (key) => {
    [...tabBar.children].forEach(b => { const on = b.dataset.k === key; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    panel.innerHTML = ''; panel.append(RENDER[key]());
    panel.setAttribute('aria-label', JOURNAL_TABS.find(t => t[0] === key)[1]);
  };
  JOURNAL_TABS.forEach(([k, t]) => tabBar.append(h('button', { role: 'tab', 'data-k': k, onclick: () => show(k) }, t)));
  tabBar.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const bs = [...tabBar.children], i = bs.indexOf(document.activeElement); if (i < 0) return;
    const j = (i + (e.key === 'ArrowRight' ? 1 : bs.length - 1)) % bs.length; bs[j].focus(); show(bs[j].dataset.k);
  });
  const savedNote = () => h('p', { class: 'small muted' }, 'Autosaves in this browser as you type.');

  const RENDER = {
    observations() {
      const wrap = h('div', {}, h('p', { class: 'small muted' }, h('span', { class: 'src-tag collected' }, 'Collected information'), ' is what you discovered at hotspots. ',
        h('span', { class: 'src-tag own' }, 'My own observations'), ' is your writing. Highlighted words are key vocabulary – hover or focus for the definition.'), savedNote());
      const grid = h('div', { class: 'grid2' }); wrap.append(grid);
      CHECKPOINTS.forEach(cp => {
        const st = checkpointStatus(store.data, cp.id);
        const found = HOTSPOTS.filter(x => cp.stops.includes(x.stop) && store.data.hotspots[x.id]);
        const ta = textBox(store, 'observations', cp.id, 3, 'My observations…');
        grid.append(h('div', { class: 'card obs-card' },
          h('h3', {}, `${cp.n}. ${cp.title} `, h('span', { class: `status-pill ${st.complete ? 'ok' : 'todo'}` }, st.complete ? 'complete' : st.visited ? 'in progress' : 'not visited')),
          h('details', { class: 'more collected-box', open: found.length > 0 && found.length <= 3 },
            h('summary', {}, h('span', { class: 'src-tag collected' }, 'Collected information'), ` ${found.length}/${st.total} discoveries`),
            found.length ? h('ul', { class: 'disc-list small' }, found.map(x => h('li', {}, h('strong', {}, x.title), hotspotOptional(x.id) ? h('span', { class: 'tag obj-tag support' }, 'Optional') : null, HOTSPOT_CLASS[x.id]?.bio ? h('span', { class: 'tag bio' }, 'Biology only') : null, ' – key terms: ', h('span', { html: highlightVocab((x.vocab || []).join(', ')) })))) : h('p', { class: 'small muted' }, 'No discoveries recorded yet.')),
          h('div', { class: 'own-box' },
            h('p', { class: 'small', style: { margin: '6px 0 4px' } }, h('span', { class: 'src-tag own' }, 'My own observations')),
            h('label', { class: 'small' }, OBS_PROMPTS[cp.id]),
            h('div', { class: 'starters', role: 'group', 'aria-label': 'Sentence starters' }, h('span', { class: 'small muted' }, 'Sentence starters: '),
              STARTERS.map(t => h('button', { class: 'chip-btn', type: 'button', onclick: () => { ta.value = (ta.value ? ta.value.replace(/\s*$/, ' ') : '') + t + ' '; ta.focus(); store.setText('observations', cp.id, ta.value); } }, t))),
            ta)));
      });
      return wrap;
    },
    diagrams() {
      const d = store.data;
      return h('div', {},
        h('p', { class: 'small muted' }, 'Labels unlock as you discover each structure. Schematic diagrams (shapes simplified, not to scale).'),
        h('div', { class: 'grid2' }, ['system', 'alveolus'].map(k => h('div', { class: 'card' }, h('h3', {}, DIAG[k].title), h('div', { html: cellDiagram(k, d.hotspots) }), h('p', { class: 'small muted' }, DIAG[k].note)))),
        h('div', { class: 'card', style: { marginTop: '12px' } }, h('h3', {}, 'Compare: inhaled and exhaled air (typical values, % by volume)'),
          h('table', { class: 'data small' }, h('thead', {}, h('tr', {}, h('th', {}, 'Gas'), h('th', {}, 'Inhaled air'), h('th', {}, 'Exhaled air'))),
            h('tbody', {}, [['Oxygen', AIR.inhaled.o2, AIR.exhaled.o2], ['Carbon dioxide', AIR.inhaled.co2, AIR.exhaled.co2], ['Nitrogen (not used)', '≈ 78', '≈ 78'], ['Water vapour', 'varies', 'more (saturated)']]
              .map(r => h('tr', {}, r.map((c, i) => i ? h('td', {}, String(c)) : h('th', { scope: 'row' }, c)))))),
          h('p', { class: 'small muted' }, 'Exhaled air still contains about 16 % oxygen – only about a quarter of the oxygen breathed in is absorbed at rest.')),
        h('div', { class: 'card', style: { marginTop: '12px' } }, h('h3', {}, 'Compare: aerobic and anaerobic respiration'),
          h('table', { class: 'data small' }, h('thead', {}, h('tr', {}, h('th', {}, ''), h('th', {}, 'Aerobic'), h('th', {}, 'Anaerobic (muscle)'), h('th', {}, 'Anaerobic (yeast, plants)'))),
            h('tbody', {}, [['Oxygen needed?', 'Yes', 'No', 'No'], ['Products', 'Carbon dioxide + water', 'Lactic acid', 'Ethanol + carbon dioxide'], ['Energy transferred per glucose', 'Much more', 'Much less (incomplete oxidation)', 'Much less'], ['Where (in cells)', 'Mostly mitochondria', 'Cytoplasm', 'Cytoplasm']]
              .map(r => h('tr', {}, r.map((c, i) => i ? h('td', {}, c) : h('th', { scope: 'row' }, c))))))));
    },
    comparisons() {
      const list = Object.entries(store.data.comparisons || {});
      return h('div', {}, h('p', { class: 'small muted' }, 'Save comparisons from the Specimen inspector (scale panel). Equal display size compares shape; representative relative size compares size.'),
        h('div', { class: 'row' }, h('button', { class: 'btn small', onclick: () => app.scaleHud && import('./scale.js').then(m => m.openInspector(app)) }, 'Open the specimen inspector')),
        list.length ? h('div', { class: 'grid2' }, list.map(([k, c]) => {
          const items = c.chosen.map(id => SPECIMENS[id]).filter(Boolean), big = Math.max(...items.map(s => s.um));
          return h('div', { class: 'card' }, h('h3', {}, items.map(s => s.name).join(' vs ')),
            h('p', { class: 'small' }, `Viewed in ${c.mode === 'relative' ? 'representative relative size' : 'equal display size'} mode.`),
            h('ul', { class: 'small' }, items.map(s => h('li', {}, `${s.name}: ≈ ${s.um >= 1 ? s.um + ' µm' : s.um * 1000 + ' nm'}${s.um < big ? ` – about ${Math.round(big / s.um).toLocaleString('en-GB')}× smaller than the largest` : ''}`))),
            h('label', { class: 'small' }, 'What does this comparison show?'), textBox(store, 'observations', 'cmp_' + k, 2, 'My comparison…'));
        })) : h('p', { class: 'muted' }, 'No comparisons saved yet.'));
    },
    vocab() {
      const unlocked = new Set(HOTSPOTS.filter(x => store.data.hotspots[x.id]).flatMap(x => x.vocab.map(v => v.toLowerCase())));
      const keys = Object.keys(VOCAB).sort();
      const syl = !!app.settings.get('syllables'), wp = !!app.settings.get('wordParts');
      const sw = (key, label) => h('label', { class: 'small row', style: { gap: '6px' } }, h('input', { type: 'checkbox', class: 'switch', checked: !!app.settings.get(key), onchange: (e) => { app.settings.set(key, e.target.checked); show('vocab'); } }), label);
      const showAll = h('input', { type: 'checkbox', class: 'switch' });
      const grid = h('div', { class: 'vocab-grid' });
      const fill = () => {
        grid.innerHTML = '';
        keys.forEach(k => {
          const ok = unlocked.has(k.toLowerCase()) || showAll.checked, parts = wp ? (PARTS[k] || []) : [];
          grid.append(h('div', { class: `vocab-item ${ok ? '' : 'locked'}` }, h('strong', {}, k), h('span', { class: `tag obj-tag ${vocabClass(k)}`, title: CLS[vocabClass(k)].desc }, CLS[vocabClass(k)].short), vocabBio(k) ? h('span', { class: 'tag bio' }, 'Biology only') : null, syl && SYL[k] ? h('span', { class: 'syl' }, ` (${SYL[k]})`) : null,
            h('button', { class: 'icon-btn say', 'aria-label': `Say ${k}`, title: 'Hear the word', onclick: () => app.audio.speak(k) }, '🔊'), h('br'),
            h('span', { class: 'small' }, ok ? VOCAB[k] : 'Not yet discovered'),
            parts.length ? h('div', { class: 'small wp' }, 'Word parts: ', parts.map(([p, m]) => `${p} = ${m}`).join(' · ')) : null));
        });
      };
      showAll.addEventListener('change', fill); fill();
      return h('div', {}, h('p', { class: 'muted' }, `${keys.filter(k => unlocked.has(k.toLowerCase())).length} of ${keys.length} terms collected. Discover hotspots to unlock more.`),
        sw('syllables', 'Show syllable breakdowns (helps with saying and spelling)'), sw('wordParts', 'Show word parts (prefixes, roots, suffixes)'),
        h('label', { class: 'small row', style: { gap: '6px' } }, showAll, 'Show all definitions (for revision)'), grid);
    },
    tasks() {
      const sc = expeditionScope(store.data);
      const t = (done, text, extra) => h('li', { class: done ? 'done' : '' }, h('span', { class: 'tick' }, done ? '✓' : ''), text, extra ? h('span', { class: 'small muted' }, ` ${extra}`) : null);
      const list = h('ul', { class: 'checklist' });
      FIELD_TASKS.forEach(ft => {
        const inc = sc.fieldTasks.includes(ft), r = store.data.fieldTasks[ft.id] || {};
        list.append(t(fieldTaskComplete(store.data, ft), `${ft.title} (${STOPS.find(s => s.id === ft.stops[0]).name})`, inc ? (r.scene && !fieldTaskComplete(store.data, ft) ? '– observed; answer the follow-up question' : '') : '– optional in this expedition'));
      });
      const other = h('ul', { class: 'checklist' });
      STOPS.forEach((s, i) => other.append(t(!!store.data.visited[i], `Visit: ${s.name}`)));
      CHECKPOINTS.forEach(cp => { const st = checkpointStatus(store.data, cp.id); other.append(t(st.found === st.total, `Discover hotspots at checkpoint ${cp.n} (${st.found}/${st.total})`)); other.append(t(challengeDone(store.data, cp.id), `Checkpoint ${cp.n} challenge`)); });
      return h('div', {}, h('p', { class: 'muted' }, 'Field tasks are done in the 3D scene, from the checkpoint panel. Completed tasks are ticked automatically.'), list,
        h('details', { class: 'more' }, h('summary', {}, 'Full expedition checklist'), other));
    },
    predictions() {
      const wrap = h('div', {}, h('p', { class: 'muted' }, 'Write your predictions before investigating. Come back afterwards and reflect: were you right?'), savedNote());
      PREDICTIONS.forEach(p => wrap.append(h('div', { class: 'card', style: { marginBottom: '10px' } },
        h('h3', {}, p.q), textBox(store, 'predictions', p.id, 3, 'My prediction…'),
        h('label', { class: 'small muted' }, 'After the expedition – was your prediction supported? Explain.'), textBox(store, 'predictions', p.id + '_r', 2, 'My reflection…'))));
      return wrap;
    },
    investigations() {
      const ex = expeditionScope(store.data).ex;
      return h('div', {}, h('p', { class: 'small muted' }, 'All results are virtual and simulated by the expedition’s respiration model. None of these is an AQA required practical.'),
        ...Object.keys(INV_NAMES).map(x => { const inv = store.inv(x);
          const keys = Object.keys(inv.rows || {});
          const data = x === 'ventilation' && keys.length ? `Volumes recorded: ${keys.join(', ')} cm³.`
            : x === 'diffusion' && keys.length ? `${keys.length} results; lung situations tested: ${(inv.cases || []).join(', ') || 'none'}.`
            : x === 'exercise' && inv.measured ? `Intensities measured: ${inv.measured.join(', ')}; anomalies marked: ${Object.values(inv.anom || {}).filter(Boolean).length}.`
            : x === 'yeast' && keys.length ? `Temperatures recorded: ${keys.join(', ')} °C.`
            : x === 'debt' && inv.runs ? `Sessions run: ${inv.runs.join(', ')}.`
            : x === 'volumes' && inv.steps ? `Trace steps recorded: ${inv.steps.length} of 3.`
            : x === 'exchange' && keys.length ? `Cube sizes compared: ${keys.join(', ')} cm.` : '';
          return h('div', { class: 'card', style: { marginBottom: '10px' } },
            h('h3', {}, INV_NAMES[x], invDone(store.data, x) ? ' ✓' : ''), ex.investigations.includes(x) ? null : h('p', { class: 'small muted' }, 'Optional in this expedition.'),
            inv.prediction != null || INVESTIGATIONS.includes(x) ? h('p', { class: 'small' }, h('strong', {}, 'Prediction: '), inv.prediction || h('span', { class: 'muted' }, 'not written yet')) : null,
            data ? h('p', { class: 'small' }, h('strong', {}, 'Results: '), data) : null,
            h('button', { class: 'btn small', onclick: () => openInvestigation(app, x) }, invDone(store.data, x) ? 'Revisit' : 'Open'));
        }));
    },
    calculations() {
      const items = allCalcs();
      const done = items.filter(x => store.data.answers[x.q.id]?.done).length;
      return h('div', {}, h('p', { class: 'muted' }, `${done} of ${items.length} calculations completed. Answers in any equivalent form are accepted (e.g. 0.005, 5 × 10^-3, 5e-3), with sensible rounding. Show your working: after two attempts a worked solution appears.`),
        h('div', { class: 'card formula' }, h('h3', {}, 'Key formulae'), h('ul', { class: 'small' },
          h('li', {}, 'volume of air breathed per minute = breathing rate × volume of each breath (tidal volume)'), h('li', {}, '% change = (final − initial) ÷ initial × 100 (negative for a decrease)'),
          h('li', {}, 'rate = amount ÷ time (e.g. cm³ of CO₂ per minute)'), h('li', {}, 'mean = total ÷ number of values (leave out anomalies)'),
          h('li', {}, 'surface area to volume ratio = surface area ÷ volume'), h('li', {}, 'oxygen debt = total extra oxygen taken in during recovery'))),
        ...items.map(({ q, src }) => h('div', {}, h('p', { class: 'small muted', style: { margin: '10px 0 0' } }, src), renderQuestion(q, store, {}))));
    },
    exam() {
      const sc = expeditionScope(store.data);
      const wrap = h('div', {});
      const scoreLine = h('p', { class: 'muted', role: 'status' });
      const upd = () => {
        const qs = countedQs(store.data, EXAM.flatMap(s => s.questions)); // only items on the learner's pathway are scored
        const got = qs.reduce((a, q) => a + (store.data.answers[q.id]?.done ? (store.data.answers[q.id].score || 0) : 0), 0);
        const max = qs.reduce((a, q) => a + (q.marks || 1), 0);
        scoreLine.textContent = `${pathwayOf(store.data).name} pathway: answered ${qs.filter(q => store.data.answers[q.id]?.done).length} of ${qs.length} · Score so far ${got} / ${max}. Objective questions score your first attempt; written answers are self-assessed against the mark scheme.${pathwayOf(store.data).id === 'foundation' ? ' Higher Tier-only questions are optional and not included in your score.' : ''}`;
      };
      upd();
      wrap.append(h('p', {}, 'Original AQA-style questions. AO1 = knowledge and understanding, AO2 = application, AO3 = analysis, interpretation and evaluation. Hover a command word for what it asks you to do.'), scoreLine);
      EXAM.forEach(sec => {
        const inc = sc.exam.includes(sec), qs = examQuestions(sec, sc.ex);
        const det = h('details', { class: 'exam-sec', open: inc }, h('summary', {}, h('strong', {}, sec.title), examSectionDone(store.data, sec) && inc ? ' ✓' : '', inc ? '' : h('span', { class: 'small muted' }, ' – optional in this expedition')));
        const counted = countedQs(store.data, qs);
        sec.questions.forEach(q => det.append(h('div', { class: inc && !counted.includes(q) ? 'optional-q' : '' }, renderQuestion(q, store, { onDone: upd }))));
        wrap.append(det);
      });
      return wrap;
    },
    summary() {
      const d = store.data, pr = computeProgress(d), cert = certificateReady(d);
      const badges = BADGES.filter(b => d.badges[b.id]), ao = aoBreakdown(d);
      return h('div', {},
        h('div', { class: 'grid2' },
          h('div', { class: 'card' }, h('h3', {}, `Expedition progress: ${pr.pct}%`), h('p', { class: 'small muted' }, `${cert.mode.name} (${cert.mode.time}). Change it in Settings.`),
            h('ul', { class: 'small' },
              h('li', {}, `Locations visited: ${STOPS.filter((_, i) => d.visited[i]).length} / ${STOPS.length}`),
              h('li', {}, `Hotspots discovered: ${HOTSPOTS.filter(x => d.hotspots[x.id]).length} / ${HOTSPOTS.length}`),
              h('li', {}, `Checkpoint challenges: ${CHECKPOINTS.filter(c => challengeDone(d, c.id)).length} / ${CHECKPOINTS.length}`),
              h('li', {}, `Field tasks: ${FIELD_TASKS.filter(t => fieldTaskComplete(d, t)).length} / ${FIELD_TASKS.length}`),
              h('li', {}, `Investigations and activities: ${Object.keys(INV_NAMES).filter(x => invDone(d, x)).length} / ${Object.keys(INV_NAMES).length}`),
              h('li', {}, `Exam sections: ${EXAM.filter(s => s.questions.every(q => d.answers[q.id]?.done)).length} / ${EXAM.length}`),
              h('li', {}, `Badges: ${badges.length ? badges.map(b => b.name).join(', ') : 'none yet'}`))),
          h('div', { class: 'card' }, h('h3', {}, 'Marks by assessment objective'),
            h('table', { class: 'data small' }, h('thead', {}, h('tr', {}, h('th', {}, 'AO'), h('th', {}, 'Automatic'), h('th', {}, 'Self-assessed'), h('th', {}, 'Total'))),
              h('tbody', {}, ['AO1', 'AO2', 'AO3'].map(k => { const r = ao[k]; return h('tr', {}, h('td', {}, k), h('td', {}, `${r.auto} / ${r.autoMax}`), h('td', {}, `${r.self} / ${r.selfMax}`), h('td', {}, `${r.auto + r.self} / ${r.autoMax + r.selfMax}`)); }))),
            h('p', { class: 'small muted' }, 'Answered questions only. Automatic = marked by the app; self-assessed = your own mark against the mark scheme (ask your teacher to check).'))),
        h('div', { class: 'card', style: { marginTop: '12px' } }, h('h3', {}, 'Final expedition summary'), h('p', {}, SUMMARY_PROMPT),
          textBox(store, 'observations', 'summary', 7, 'Start with the route air takes into the lungs…'),
          h('details', { class: 'more' }, h('summary', {}, 'Check your summary against the key points'),
            h('ul', { class: 'small' },
              h('li', {}, 'Air passes through the nose or mouth, trachea, bronchi and bronchioles to the alveoli. The lungs are in the thorax, protected by the ribs and separated from the abdomen by the diaphragm.'),
              h('li', {}, '(KS3) Breathing in: the diaphragm contracts and flattens and the intercostal muscles move the ribs up and out, so the volume of the thorax increases, the pressure inside falls and air is pushed in. Breathing out reverses this.'),
              h('li', {}, 'Breathing (ventilation) moves air; gas exchange is diffusion of oxygen and carbon dioxide in the alveoli; respiration is a chemical reaction that transfers energy in every living cell.'),
              h('li', {}, 'Alveoli are adapted for gas exchange: a very large surface area, thin walls (a short diffusion distance), a moist lining, a good blood supply and ventilation that keep the concentration gradients steep.'),
              h('li', {}, 'Oxygen is carried by haemoglobin in red blood cells; the heart pumps blood in a double circulation. Carbon dioxide is carried back to the lungs mainly in the plasma.'),
              h('li', {}, 'Aerobic respiration: glucose + oxygen → carbon dioxide + water (C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O). It is exothermic and transfers more energy than anaerobic respiration.'),
              h('li', {}, 'Anaerobic respiration in muscle: glucose → lactic acid. In yeast and plant cells: glucose → ethanol + carbon dioxide (fermentation, used in bread and alcoholic drinks).'),
              h('li', {}, 'During exercise heart rate, breathing rate and breath volume increase to supply more oxygenated blood to the muscles. Muscles that work hard for long can become fatigued.'),
              h('li', {}, '(HT) Lactic acid builds up, creating an oxygen debt. Blood carries lactic acid to the liver, where it is converted back into glucose. The oxygen debt is the extra oxygen needed after exercise to react with the accumulated lactic acid.')))),
        h('div', { class: 'card', style: { marginTop: '12px' } }, h('h3', {}, 'Export your journal'),
          h('p', { class: 'small' }, 'Create a report of your observations, predictions, investigations, answers, AO marks and badges. Print it, save it as PDF, or download it.'),
          h('div', { class: 'row' },
            h('button', { class: 'btn primary', onclick: () => printReport(app) }, 'Print / save as PDF'),
            h('button', { class: 'btn', onclick: () => downloadReport(app) }, 'Download report (HTML)'),
            h('button', { class: 'btn', disabled: !cert.ready, onclick: () => openCertificate(app) }, cert.ready ? 'View certificate' : `Certificate: ${cert.missing.length} task${cert.missing.length === 1 ? '' : 's'} left`))));
    }
  };
  openModal({ title: 'Field journal', content: h('div', {}, tabBar, panel), wide: true });
  show(RENDER[startTab] ? startTab : 'observations');
}
