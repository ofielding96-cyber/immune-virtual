// Automated content, curriculum and model checks. Run with `npm test` (Node 18+; no browser needed).
// Browser checks are separate: tests/browser/smoke.mjs (see docs/TESTING.md).
import fs from 'node:fs';
import path from 'node:path';
import { STOPS, CHECKPOINTS, SCALE_MAP, TRACKER_STAGE, CINEMATIC } from '../src/content/stops.js';
import { HOTSPOTS } from '../src/content/hotspots.js';
import { CHALLENGES, EXAM, ALL_QUESTIONS } from '../src/content/questions.js';
import { FIELD_TASKS } from '../src/content/fieldtasks.js';
import { MISCONCEPTIONS } from '../src/content/misconceptions.js';
import { VOCAB, SYL, PARTS } from '../src/content/vocab.js';
import { HOTSPOT_CLASS, QUESTION_META, qMeta, VOCAB_CLASS } from '../src/content/curriculum.js';
import { EXPEDITIONS, MISSIONS, LENGTHS } from '../src/content/expeditions.js';
import { runScenario, stateAt, STAGES, SCENARIOS, primarySecondary, outbreakTrials, resistanceSelection, clinicalTrial, simulate } from '../src/sim/infection.js';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
let pass = 0, fail = 0; const fails = [];
const ok = (cond, msg) => { if (cond) pass++; else { fail++; fails.push(msg); } };
const section = (name) => console.log('· ' + name);

// ------------------------------------------------------------------ structure
section('Structure: checkpoints and stops');
ok(CHECKPOINTS.length === 9, `9 checkpoints (found ${CHECKPOINTS.length})`);
ok(STOPS.length === 36, `36 stops (found ${STOPS.length})`);
const stopIds = new Set(STOPS.map(s => s.id));
ok(stopIds.size === STOPS.length, 'stop ids unique');
STOPS.forEach(s => ok(CHECKPOINTS.filter(c => c.stops.includes(s.id)).length === 1, `stop ${s.id} belongs to exactly one checkpoint`));
CHECKPOINTS.forEach(c => c.stops.forEach(id => ok(stopIds.has(id), `checkpoint ${c.id} stop ${id} exists`)));
const LEVELS = ['room', 'body', 'organ', 'tissue', 'cell', 'organelle', 'molecular'];
STOPS.forEach(s => { ok(LEVELS.includes(s.level), `stop ${s.id} level valid`); ok(['bacterial', 'viral', null].includes(s.path), `stop ${s.id} path valid`); ok(!!SCALE_MAP[s.subject], `stop ${s.id} subject in SCALE_MAP`); });
Object.values(SCALE_MAP).forEach(m => Object.values(m).forEach(id => ok(stopIds.has(id), `SCALE_MAP target ${id} exists`)));
STOPS.forEach(s => ok(s.id in TRACKER_STAGE, `TRACKER_STAGE has ${s.id}`));
Object.values(TRACKER_STAGE).filter(Boolean).forEach(st => ok(STAGES.some(x => x.id === st), `tracker stage ${st} exists`));
CINEMATIC.forEach(c => ok(stopIds.has(c.stop), `cinematic stop ${c.stop} exists`));

// environment sources: viewpoints and anchors (static check of the env builder files)
section('Environments: viewpoints, anchors and picks');
const envSrc = {};
for (const f of fs.readdirSync(path.join(root, 'src/world/envs'))) envSrc[f.replace('.js', '')] = fs.readFileSync(path.join(root, 'src/world/envs', f), 'utf8');
const worldSrc = fs.readFileSync(path.join(root, 'src/world/world.js'), 'utf8');
const envIds = [...new Set(STOPS.map(s => s.env))];
envIds.forEach(e => { ok(!!envSrc[e], `env file for ${e}`); ok(new RegExp(`\\b${e}\\b`).test(worldSrc), `env ${e} registered in world.js`); });
const anchorKeys = (src) => { const m = src.match(/env\.anchors\s*=\s*\{([\s\S]*?)\};/); return m ? [...m[1].matchAll(/(\w+)\s*:/g)].map(x => x[1]) : []; };
STOPS.forEach(s => ok(new RegExp(`\\b${s.id}\\s*:\\s*vp\\(`).test(envSrc[s.env] || ''), `viewpoint ${s.id} defined in env ${s.env}`));
HOTSPOTS.forEach(h => { const st = STOPS.find(s => s.id === h.stop); ok(!!st, `hotspot ${h.id} stop exists`); if (st) ok(anchorKeys(envSrc[st.env]).includes(h.anchor), `hotspot ${h.id} anchor '${h.anchor}' exists in env ${st.env}`); });
FIELD_TASKS.forEach(t => { t.stops.forEach(id => ok(stopIds.has(id), `field task ${t.id} stop ${id} exists`));
  if (t.kind === 'pick') t.targets.forEach(tg => { const src = t.stops.map(id => envSrc[STOPS.find(s => s.id === id).env]).join('\n');
    ok([tg.id, ...(tg.alt || [])].some(p => src.includes(`'${p}`)), `field task ${t.id} target '${tg.id}' has a pickable mesh`); }); });

// ------------------------------------------------------------------ hotspots
section('Hotspots');
ok(HOTSPOTS.length >= 45 && HOTSPOTS.length <= 60, `45–60 hotspots (found ${HOTSPOTS.length})`);
const hsIds = new Set(HOTSPOTS.map(h => h.id)); ok(hsIds.size === HOTSPOTS.length, 'hotspot ids unique');
HOTSPOTS.forEach(h => {
  ok(h.title && h.text && h.text.length > 60, `hotspot ${h.id} has title and text`);
  ok(!!HOTSPOT_CLASS[h.id], `hotspot ${h.id} has a curriculum classification`);
  ok(h.q && h.q.options && h.q.options.filter(o => o.ok).length === 1, `hotspot ${h.id} quick check has exactly one correct option`);
  (h.vocab || []).forEach(v => ok(Object.keys(VOCAB).some(k => k.toLowerCase() === v.toLowerCase()), `hotspot ${h.id} vocab '${v}' defined`));
});
Object.keys(HOTSPOT_CLASS).forEach(id => ok(hsIds.has(id), `classified hotspot ${id} exists`));
CHECKPOINTS.forEach(c => ok(HOTSPOTS.some(h => c.stops.includes(h.stop)), `checkpoint ${c.id} has hotspots`));

// ------------------------------------------------------------------ questions
section('Questions and exam');
const all = ALL_QUESTIONS();
const allWithFT = [...all, ...FIELD_TASKS.map(t => t.q)];
const qids = allWithFT.map(q => q.id); ok(new Set(qids).size === qids.length, 'question ids unique');
const checkQ = (q) => {
  ok(['AO1', 'AO2', 'AO3'].includes(q.ao), `${q.id} has an AO`);
  if (q.type === 'mcq') ok(q.options.filter(o => o.ok).length === 1, `${q.id} mcq has one correct option`);
  if (q.type === 'match') ok(q.pairs.every(p => q.choices.includes(p.answer)), `${q.id} match answers are in the choices`);
  if (q.type === 'order') ok(Array.isArray(q.items) && q.items.length >= 3, `${q.id} order has items`);
  if (q.type === 'calc') ok(typeof q.answer === 'number' && isFinite(q.answer), `${q.id} calc has a numeric answer`);
  if (q.type === 'short' || q.type === 'extended') ok(Array.isArray(q.points) && q.points.length >= 2, `${q.id} has indicative points`);
  if (q.type === 'extended') { ok(q.marks === 6, `${q.id} is 6 marks`); ok(Array.isArray(q.levels) && q.levels.length === 4 && !!q.model, `${q.id} has level descriptors and a model answer`); }
};
allWithFT.forEach(checkQ);
all.forEach(q => ok(!!QUESTION_META[q.id], `question ${q.id} has curriculum metadata`));
CHECKPOINTS.forEach(c => ok((CHALLENGES[c.id] || []).length >= 2, `checkpoint ${c.id} has a challenge`));
const examQs = EXAM.flatMap(s => s.questions);
const six = examQs.filter(q => q.type === 'extended');
ok(six.length >= 5, `at least five 6-mark questions (found ${six.length})`);
const aoMarks = { AO1: 0, AO2: 0, AO3: 0 }; examQs.forEach(q => aoMarks[q.ao] += q.marks || 1);
const tot = aoMarks.AO1 + aoMarks.AO2 + aoMarks.AO3;
console.log(`  exam marks by AO: AO1 ${aoMarks.AO1} · AO2 ${aoMarks.AO2} · AO3 ${aoMarks.AO3} (total ${tot})`);
ok(aoMarks.AO1 / tot >= 0.25 && aoMarks.AO1 / tot <= 0.5, 'exam AO1 share 25–50 %');
ok(aoMarks.AO2 / tot >= 0.25 && aoMarks.AO2 / tot <= 0.5, 'exam AO2 share 25–50 %');
ok(aoMarks.AO3 / tot >= 0.15 && aoMarks.AO3 / tot <= 0.4, 'exam AO3 share 15–40 %');

// ------------------------------------------------------------------ curriculum coverage
section('Curriculum coverage (AQA 8461 4.3)');
const SPEC_POINTS = ['4.3.1.1', '4.3.1.2', '4.3.1.3', '4.3.1.4', '4.3.1.5', '4.3.1.6', '4.3.1.7', '4.3.1.8', '4.3.1.9', '4.3.2.1', '4.3.2.2', '4.3.3.1', '4.3.3.2'];
const specText = (m) => m.spec || '';
SPEC_POINTS.forEach(sp => {
  const inHs = Object.values(HOTSPOT_CLASS).some(c => specText(c).includes(sp));
  const inQ = all.some(q => specText(qMeta(q)).includes(sp) || (specText(qMeta(q)).includes('4.3.1.2–4.3.1.5') && sp >= '4.3.1.2' && sp <= '4.3.1.5'));
  ok(inHs, `spec ${sp} taught by a hotspot`); ok(inQ, `spec ${sp} assessed by a question`);
});
const DISEASES = ['measles', 'HIV', 'tobacco mosaic virus', 'Salmonella', 'gonorrhoea', 'black spot', 'malaria'];
const hsText = HOTSPOTS.map(h => [h.title, h.text, h.sf, h.k3, h.deep, h.narr].filter(Boolean).join(' ')).join(' ').toLowerCase().replace(/-/g, ' ');
DISEASES.forEach(d => ok(hsText.includes(d.toLowerCase()), `disease ${d} covered in hotspots`));
['digitalis', 'aspirin', 'penicillin', 'placebo', 'double blind', 'hybridoma', 'aphid', 'nitrate', 'magnesium', 'large proportion of the population', 'antitoxin'].forEach(w => ok(hsText.includes(w), `key idea '${w}' covered`));

// ------------------------------------------------------------------ vocabulary and misconceptions
section('Vocabulary and misconceptions');
ok(Object.keys(VOCAB).length >= 80, `vocabulary ≥ 80 terms (found ${Object.keys(VOCAB).length})`);
Object.keys(SYL).forEach(k => ok(k in VOCAB || Object.keys(VOCAB).some(v => v.toLowerCase() === k.toLowerCase()), `syllable entry ${k} is a vocab term`));
Object.keys(PARTS).forEach(k => ok(k in VOCAB || Object.keys(VOCAB).some(v => v.toLowerCase() === k.toLowerCase()), `word-parts entry ${k} is a vocab term`));
Object.keys(VOCAB_CLASS).forEach(k => ok(['core', 'ht', 'support', 'beyond'].includes(VOCAB_CLASS[k]), `vocab class of ${k} valid`));
const invQs = []; // investigation questions are checked by id prefix (the UI module needs a DOM)
const invSrc = fs.readFileSync(path.join(root, 'src/ui/investigations.js'), 'utf8');
const knownIds = new Set([...hsIds, ...qids, ...FIELD_TASKS.map(t => t.id), ...[...invSrc.matchAll(/id: '(inv\d_\w+)'/g)].map(m => m[1])]);
ok(MISCONCEPTIONS.length >= 10, `≥ 10 misconceptions (found ${MISCONCEPTIONS.length})`);
MISCONCEPTIONS.forEach(m => { ok(m.links.filter(l => !l.startsWith('env:')).length >= 2, `misconception ${m.id} linked to ≥ 2 activities`);
  m.links.forEach(l => { if (l.startsWith('env:')) return; if (l.startsWith('tool:')) ok(/^tool:(casebook|pregtest)$/.test(l), `misconception link ${l} valid`); else if (l.startsWith('inv:')) ok(/^inv:(transmission|response|coverage|resistance|trial)$/.test(l), `misconception link ${l} valid`); else ok(knownIds.has(l), `misconception ${m.id} link ${l} exists`); }); });
void invQs;

// ------------------------------------------------------------------ expeditions and missions
section('Expeditions and missions');
ok(MISSIONS.length === 10, `10 missions (found ${MISSIONS.length})`); ok(LENGTHS.length === 3, '3 lengths');
const examTitles = EXAM.map(s => s.title), ftIds = new Set(FIELD_TASKS.map(t => t.id));
Object.entries(EXPEDITIONS).forEach(([k, e]) => {
  (e.stops || []).forEach(id => ok(stopIds.has(id), `expedition ${k} stop ${id}`));
  (e.hotspots || []).forEach(id => ok(hsIds.has(id), `expedition ${k} hotspot ${id}`));
  (e.fieldTasks || []).forEach(id => ok(ftIds.has(id), `expedition ${k} field task ${id}`));
  ok(typeof e.challenges === 'boolean', `expedition ${k} challenges flag`);
  (e.investigations || []).forEach(id => ok(['transmission', 'response', 'coverage', 'resistance', 'trial'].includes(id), `expedition ${k} investigation ${id}`));
  if (Array.isArray(e.exam)) e.exam.forEach(t => ok(examTitles.includes(t), `expedition ${k} exam section '${t}'`)); else ok(e.exam === 'all', `expedition ${k} exam spec`);
  (e.examOnly || []).forEach(id => ok(examQs.some(q => q.id === id), `expedition ${k} exam question ${id}`));
});

// ------------------------------------------------------------------ the models
section('Infection model');
const first = runScenario('first'), vacc = runScenario('vaccinated'), variant = runScenario('variant'), abx = runScenario('antibiotic'), res = runScenario('resistant'), viral = runScenario('viral'), viralAb = runScenario('viral_ab');
ok(first.summary.symptomatic, 'unvaccinated bacterial infection causes symptoms');
ok(first.summary.clearedDay != null && first.summary.clearedDay < 30, 'first infection is cleared within 30 days');
ok(vacc.summary.peakPathogen < first.summary.peakPathogen * 0.5, 'vaccinated: far fewer pathogens');
ok(!vacc.summary.symptomatic, 'vaccinated: no significant symptoms');
ok(variant.summary.peakPathogen > vacc.summary.peakPathogen * 2, 'vaccine with non-matching antigens gives little protection');
ok(abx.summary.peakPathogen <= first.summary.peakPathogen && abx.summary.clearedDay < first.summary.clearedDay, 'antibiotic clears susceptible bacteria sooner');
ok(res.summary.resistantShareEnd > 0.5, 'resistant scenario: survivors are mostly resistant');
const sameViral = viral.pathogen.every((v, i) => Math.abs(v - viralAb.pathogen[i]) < 1e-9);
ok(sameViral, 'antibiotic has NO effect on the virus');
ok(first.summary.peakAntibodyDay > first.summary.peakPathogenDay, 'antibodies peak after pathogens');
const ph = stateAt(first, 1.5).phago, ab = stateAt(first, 1.5).antibody; ok(ph > ab, 'phagocytes respond before antibodies (non-specific first)');
const vaccineOnly = simulate({ kind: 'bacterial', vaccineDose: true });
ok(Math.max(...vaccineOnly.damage) < 1 && vaccineOnly.final.mem > 0.5, 'a vaccine causes no damage but leaves memory cells');
STAGES.forEach(s => { const st = stateAt(runScenario(s.scenario || 'first'), s.day); ok(Object.values(st).every(v => typeof v !== 'number' || isFinite(v)), `stage ${s.id} values finite`); });
Object.keys(SCENARIOS).forEach(id => { const r = runScenario(id); ok(r.pathogen.every(v => v >= 0 && v <= 100), `scenario ${id} pathogen within 0–100`); });

section('Immune response, population, resistance and trial models');
const ps = primarySecondary({ match: true }), pn = primarySecondary({ match: false });
ok(ps.secondary.value > ps.primary.value * 2, 'secondary response peak is much higher');
ok(ps.secondary.afterDays < ps.primary.afterDays, 'secondary response peaks sooner');
ok(ps.secondary.lag < ps.primary.lag, 'secondary response starts sooner');
ok(pn.secondary.value < ps.secondary.value * 0.6, 'a different antigen gets a primary-type response');
const att = [0, 0.5, 0.9].map(c => outbreakTrials({ coverage: c }, 5, 1).meanAttack);
ok(att[0] > att[1] && att[1] > att[2], `attack rate falls as coverage rises (${att.map(a => Math.round(a * 100)).join(' → ')} %)`);
const unv = outbreakTrials({ coverage: 0.9 }, 5, 1).runs.map(r => r.unvaccinatedAttack), unv0 = outbreakTrials({ coverage: 0 }, 5, 1).runs.map(r => r.unvaccinatedAttack);
const meanA = (a) => a.reduce((x, y) => x + y, 0) / a.length;
ok(meanA(unv) < meanA(unv0) * 0.5, 'herd immunity: unvaccinated people protected at high coverage');
const rWith = resistanceSelection({ generations: 8, antibiotic: true }), rWithout = resistanceSelection({ generations: 8, antibiotic: false });
ok(rWith[rWith.length - 1].pctResistant > 50, 'antibiotic selects for resistance');
ok(rWithout[rWithout.length - 1].pctResistant < 5, 'without antibiotic, resistant bacteria stay rare');
const tr = clinicalTrial({}), trNoPlacebo = clinicalTrial({ usePlacebo: false });
ok(tr.difference > 0, 'drug group recovers more than placebo group');
ok(trNoPlacebo.difference > tr.difference, 'without a placebo the drug effect is overestimated');

// ------------------------------------------------------------------ files and deployment
section('Files and deployment');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
ok(!/(src|href)="\//.test(html), 'index.html uses only relative paths');
ok(/Immune Expedition/.test(html), 'index.html title');
ok(fs.existsSync(path.join(root, 'dist/app.js')), 'dist/app.js built');
const uiSrc = ['src/app.js', 'src/main.js', 'index.html', ...fs.readdirSync(path.join(root, 'src/ui')).map(f => 'src/ui/' + f), ...fs.readdirSync(path.join(root, 'src/core')).map(f => 'src/core/' + f)]
  .map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');
ok(!/Respiratory Expedition|sim\/respiration/.test(uiSrc), 'no leftovers from the Respiration expedition in the UI');
ok(/immuneExpedition/.test(fs.readFileSync(path.join(root, 'src/core/state.js'), 'utf8')), 'localStorage namespace immuneExpedition');
const docs = ['README.md', 'CHANGELOG.md', ...['CURRICULUM_MATRIX', 'CURRICULUM_AUDIT', 'SCIENTIFIC_DESIGN', 'MISCONCEPTIONS', 'ASSESSMENT_COVERAGE', 'VISUAL_ACCEPTANCE', 'TESTING', 'PERFORMANCE', 'QA_SUMMARY', 'LIMITATIONS', 'ATTRIBUTION', 'DEPLOYMENT'].map(d => `docs/${d}.md`)];
if (process.env.SKIP_DOCS !== '1') docs.forEach(d => ok(fs.existsSync(path.join(root, d)), `${d} exists`));

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) { console.log(fails.map(f => '  ✗ ' + f).join('\n')); process.exit(1); }
