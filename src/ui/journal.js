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
import { SPECIMENS } from './scale.js';

const VL = Object.fromEntries(Object.entries(VOCAB).map(([k, v]) => [k.toLowerCase(), v]));
const esc = (t) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const VOCAB_RE = new RegExp('\\b(' + Object.keys(VOCAB).sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(s|es)?\\b', 'gi');
export function highlightVocab(text) {
  return esc(text).replace(VOCAB_RE, (m, term) => { const k = term.toLowerCase(); return VL[k] ? `<mark class="kw" tabindex="0" title="${esc(VL[k])}">${m}</mark>` : m; });
}

export const OBS_PROMPTS = {
  cp_defence: 'Which non-specific defences did you find, and how does each one stop pathogens getting in? What happened when the skin was cut?',
  cp_lab: 'Compare the four kinds of pathogen: their size, structure and one disease each causes. How is each disease spread?',
  cp_infect: 'How do bacteria and viruses each make us feel ill? Why are there no symptoms at first?',
  cp_phago: 'Describe the stages of phagocytosis in order. Why is it called non-specific?',
  cp_antibody: 'Why does an antibody bind to only one antigen? What are agglutination and antitoxins?',
  cp_vaccine: 'What does a vaccine contain, and why does it protect you? What did the population model show about herd immunity?',
  cp_medicine: 'Why do antibiotics work on bacteria but not viruses? How does resistance develop, and how are new drugs tested?',
  cp_mab: '(HT) How are monoclonal antibodies made? How does a pregnancy test use them?',
  cp_plant: 'How did you identify each plant problem? Which defences did you find, and are they physical, chemical or mechanical?'
};
const STARTERS = ['I observed that…', 'This happens because…', 'This means that…', 'Compared with…', 'The evidence suggests…'];
export const PREDICTIONS = [
  { id: 'p1', q: 'Predict how quickly the number of bacteria will rise in a cut if nothing stops them. Why might there be no symptoms for the first day or two?' },
  { id: 'p2', q: 'Predict how the antibody response to a second infection by the same pathogen will differ from the first. Explain why.' },
  { id: 'p3', q: 'Predict what will happen to the number of people infected in an outbreak as the percentage vaccinated increases.' },
  { id: 'p4', q: 'Predict what will happen to the proportion of resistant bacteria if the same antibiotic is used again and again.' }
];
export const SUMMARY_PROMPT = 'Summarise what you have learned about how pathogens cause disease and how the body and medicine fight them: the four kinds of pathogen, how disease spreads, the non-specific defences, the white blood cells, vaccination, antibiotics and drug development, monoclonal antibodies (HT) and plant disease (Biology only).';

// ---------- labelled diagrams: labels unlock as the matching hotspots are discovered ----------
const DIAG = {
  bacterium: { title: 'A bacterium and a virus (not to scale)', note: 'Schematic. A typical bacterium (≈ 2 µm) is about 10–20 times longer than a virus (≈ 100 nm); here the virus is drawn much larger than to scale.',
    svg: '<rect x="30" y="70" width="190" height="90" rx="45" fill="#8fae5a33" stroke="#8fae5a" stroke-width="3"/><rect x="38" y="78" width="174" height="74" rx="37" fill="none" stroke="#5f7d34" stroke-dasharray="4 3"/>'
      + '<path d="M70 115 c20 -25 40 25 60 0 c20 -25 40 25 50 0" stroke="#e8c84a" stroke-width="3" fill="none"/><circle cx="160" cy="95" r="8" fill="none" stroke="#e8c84a" stroke-width="2"/>'
      + '<path d="M220 115 c20 10 30 -10 50 0 c20 10 30 -10 40 0" stroke="#8fae5a" stroke-width="2" fill="none"/>'
      + '<circle cx="290" cy="190" r="26" fill="#3fb7a833" stroke="#3fb7a8" stroke-width="3"/><path d="M278 190 c6 -8 12 8 18 0 c4 -6 8 6 10 0" stroke="#e05a8a" stroke-width="2" fill="none"/>'
      + '<g stroke="#3fb7a8" stroke-width="2">' + Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2; return `<line x1="${290 + Math.cos(a) * 26}" y1="${190 + Math.sin(a) * 26}" x2="${290 + Math.cos(a) * 34}" y2="${190 + Math.sin(a) * 34}"/>`; }).join('') + '</g>',
    labels: [['h_bacteria', 'Bacterium: a cell (no nucleus)', 125, 70, 110, 35], ['h_toxins', 'Bacteria can produce toxins', 60, 150, 30, 215], ['h_virus', 'Virus: protein coat + genetic material', 290, 165, 230, 245 - 8], ['h_vi_replicate', 'Reproduces only inside cells', 315, 200, 250, 150]] },
  defence: { title: 'White blood cells and antibodies', note: 'Schematic, not to scale. An antibody (≈ 12 nm) is about a thousand times smaller than a white blood cell (≈ 10 µm).',
    svg: '<circle cx="85" cy="110" r="55" fill="#d9c6e833" stroke="#d9c6e8" stroke-width="3"/><path d="M60 95 c10 -15 25 -5 30 5 c8 -12 22 -8 20 8 c-4 16 -40 14 -50 -13z" fill="#7a5aa8"/>'
      + '<rect x="122" y="100" width="22" height="12" rx="6" fill="#8fae5a"/><path d="M118 96 q18 -12 30 14" stroke="#d9c6e8" stroke-width="3" fill="none"/>'
      + '<path d="M250 160 v-34 l-22 -26 m22 26 l22 -26" stroke="#5b9cf0" stroke-width="7" fill="none" stroke-linecap="round"/><polygon points="221,90 235,90 228,100" fill="#f2c94c"/><polygon points="265,90 279,90 272,100" fill="#f2c94c"/>'
      + '<polygon points="228,72 221,86 235,86" fill="#f2994a"/><polygon points="272,72 265,86 279,86" fill="#f2994a"/>',
    labels: [['h_ph_wbc', 'Phagocyte (white blood cell)', 60, 60, 30, 30], ['h_ph_engulf', 'Engulfs the pathogen', 135, 100, 150, 50], ['h_ph_digest', 'Pathogen digested', 120, 115, 110, 200], ['h_ab_antibody', 'Antibody (a protein)', 250, 150, 280, 200], ['h_ab_antigen', 'Antigen on the pathogen', 228, 76, 240, 30]] }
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
        h('div', { class: 'grid2' }, ['bacterium', 'defence'].map(k => h('div', { class: 'card' }, h('h3', {}, DIAG[k].title), h('div', { html: cellDiagram(k, d.hotspots) }), h('p', { class: 'small muted' }, DIAG[k].note)))),
        h('div', { class: 'card', style: { marginTop: '12px' } }, h('h3', {}, 'Compare: bacteria and viruses'),
          h('table', { class: 'data small' }, h('thead', {}, h('tr', {}, h('th', {}, ''), h('th', {}, 'Bacteria'), h('th', {}, 'Viruses'))),
            h('tbody', {}, [['Size', 'About 1–5 µm (visible with a light microscope)', 'About 20–300 nm (need an electron microscope)'], ['Living cells?', 'Yes: single-celled organisms', 'No: protein coat around genetic material'], ['Reproduce', 'Divide rapidly by themselves in the body', 'Only inside host cells, which they damage'], ['Make us ill by', 'Producing toxins that damage tissues', 'Damaging the cells they reproduce in'], ['Killed by antibiotics?', 'Yes (unless resistant)', 'No']]
              .map(r => h('tr', {}, r.map((c, i) => i ? h('td', {}, c) : h('th', { scope: 'row' }, c))))))),
        h('div', { class: 'card', style: { marginTop: '12px' } }, h('h3', {}, 'Compare: the three ways white blood cells defend the body'),
          h('table', { class: 'data small' }, h('thead', {}, h('tr', {}, h('th', {}, 'Process'), h('th', {}, 'Which cells'), h('th', {}, 'Specific?'))),
            h('tbody', {}, [['Phagocytosis: engulfing and digesting pathogens', 'Phagocytes', 'No – any pathogen'], ['Producing antibodies', 'Lymphocytes', 'Yes – one antigen'], ['Producing antitoxins', 'Lymphocytes', 'Yes – one toxin']]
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
      return h('div', {}, h('p', { class: 'small muted' }, 'All results are virtual and simulated by the expedition’s infection, immunity, population and resistance models. None of these is an AQA required practical.'),
        ...Object.keys(INV_NAMES).map(x => { const inv = store.inv(x);
          const keys = Object.keys(inv.rows || {});
          const data = x === 'transmission' && keys.length ? `Contacts per day tested: ${keys.join(', ')}.`
            : x === 'response' && (inv.match || inv.nomatch) ? `Runs: ${[inv.match && 'matching antigen', inv.nomatch && 'different antigen'].filter(Boolean).join(', ')}.`
            : x === 'coverage' && keys.length ? `Coverage tested: ${keys.join(', ')} %.`
            : x === 'resistance' && (inv.withAb || inv.withoutAb) ? `Runs: ${[inv.withAb && 'with antibiotic', inv.withoutAb && 'without antibiotic'].filter(Boolean).join(', ')}.`
            : x === 'trial' && keys.length ? `Designs run: ${keys.join(', ')}.` : '';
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
          h('li', {}, 'number of bacteria = starting number × 2ⁿ (n = number of divisions)'), h('li', {}, 'number of divisions = time ÷ mean division time'),
          h('li', {}, 'percentage = part ÷ whole × 100'), h('li', {}, '% change = (final − initial) ÷ initial × 100 (negative for a decrease)'),
          h('li', {}, 'mean = total ÷ number of values (leave out anomalies)'), h('li', {}, 'rate = change ÷ time (e.g. antibody units per day)'))),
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
          textBox(store, 'observations', 'summary', 7, 'Start with what a pathogen is…'),
          h('details', { class: 'more' }, h('summary', {}, 'Check your summary against the key points'),
            h('ul', { class: 'small' },
              h('li', {}, 'Pathogens are microorganisms that cause infectious disease: bacteria, viruses, protists and fungi. They may infect plants or animals and are spread by direct contact, by water or by air.'),
              h('li', {}, 'Bacteria and viruses reproduce rapidly in the body. Bacteria may produce toxins that damage tissues; viruses live and reproduce inside cells, causing cell damage.'),
              h('li', {}, 'Examples: measles and HIV (viruses); TMV (virus, plants); Salmonella and gonorrhoea (bacteria); rose black spot (fungus); malaria (protist, spread by mosquitoes).'),
              h('li', {}, 'Non-specific defences: skin; the nose; the trachea and bronchi (mucus and cilia); the stomach (hydrochloric acid).'),
              h('li', {}, 'White blood cells: phagocytosis, producing antibodies and producing antitoxins. Antibodies are specific to one antigen.'),
              h('li', {}, 'Vaccination introduces small quantities of dead or inactive pathogen, stimulating white blood cells to produce antibodies. A later infection is met by a fast, large antibody response. Vaccinating a large proportion of a population reduces spread (herd immunity).'),
              h('li', {}, 'Antibiotics kill bacteria inside the body but do not affect viruses; painkillers treat symptoms only. Resistant strains emerge by natural selection, so antibiotics must be used appropriately.'),
              h('li', {}, 'Drugs (digitalis from foxgloves, aspirin from willow, penicillin from Penicillium) are tested for toxicity, efficacy and dose: preclinical tests on cells, tissues and animals, then clinical trials on healthy volunteers and patients, often double blind with a placebo.'),
              h('li', {}, '(HT) Monoclonal antibodies are made by fusing a mouse lymphocyte with a tumour cell to make a hybridoma, which is cloned. They are used in pregnancy tests, in laboratories, in research and to treat some cancers, but they caused more side effects than expected.'),
              h('li', {}, '(Biology only) Plant disease is detected from signs such as stunted growth, spots, decay, growths, discolouration and pests; nitrate deficiency stunts growth and magnesium deficiency causes chlorosis. Plants defend themselves physically, chemically and mechanically.')))),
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
