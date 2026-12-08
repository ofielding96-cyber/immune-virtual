import { STOPS, CHECKPOINTS } from '../content/stops.js';
import { HOTSPOTS } from '../content/hotspots.js';
import { CHALLENGES, EXAM } from '../content/questions.js';
import { FIELD_TASKS } from '../content/fieldtasks.js';
import { expeditionOf } from '../content/expeditions.js';
import { pathwayOf, hotspotRequired, hotspotOptional, questionCounts } from '../content/curriculum.js';

const done = (d, qid) => !!(d.answers[qid] && d.answers[qid].done);
const correct = (d, qid) => !!(d.answers[qid] && d.answers[qid].correct);
export const stopIdx = (id) => STOPS.findIndex(s => s.id === id);

/** questions that count on the learner's pathway (Higher Tier-only items are optional on Foundation; enrichment never counts) */
export const countedQs = (d, qs) => qs.filter(q => questionCounts(q, pathwayOf(d)));
export function challengeDone(d, cpId) { return countedQs(d, CHALLENGES[cpId] || []).every(q => done(d, q.id)); }
/** hotspots whose GCSE knowledge counts on this pathway; enrichment-only hotspots are optional */
export const requiredHotspot = (d, h) => hotspotRequired(h.id, pathwayOf(d));
export function hotspotsFor(cpId, d) {
  const cp = CHECKPOINTS.find(c => c.id === cpId), ex = expeditionOf(d);
  return HOTSPOTS.filter(h => cp.stops.includes(h.stop) && requiredHotspot(d, h) && (!ex.hotspots || ex.hotspots.includes(h.id)) && (!ex.stops || ex.stops.includes(h.stop)));
}
export function checkpointStatus(d, cpId) {
  const cp = CHECKPOINTS.find(c => c.id === cpId), ex = expeditionOf(d);
  const stops = cp.stops.filter(s => !ex.stops || ex.stops.includes(s));
  const visited = stops.every(s => d.visited[stopIdx(s)]);
  const hs = hotspotsFor(cpId, d);
  const found = hs.filter(h => d.hotspots[h.id]).length;
  const ch = !ex.challenges || challengeDone(d, cpId);
  return { visited, found, total: hs.length, challenge: ch, complete: visited && found === hs.length && ch, inScope: stops.length > 0 };
}
export function fieldTaskComplete(d, t) { return !!(d.fieldTasks && d.fieldTasks[t.id] && d.fieldTasks[t.id].scene && done(d, t.q.id)); }
export function invDone(d, id) { return !!(d.investigations[id] && d.investigations[id].done); }
export function examQuestions(sec, ex) { return ex && ex.examOnly ? sec.questions.filter(q => ex.examOnly.includes(q.id)) : sec.questions; }
export function examSectionDone(d, sec) { return countedQs(d, examQuestions(sec, expeditionOf(d))).every(q => done(d, q.id)); }

/** what the chosen expedition or mission includes */
export function expeditionScope(d) {
  const ex = expeditionOf(d);
  return {
    ex,
    stops: STOPS.map((s, i) => ({ s, i })).filter(({ s }) => !ex.stops || ex.stops.includes(s.id)),
    hotspots: HOTSPOTS.filter(x => requiredHotspot(d, x) && (!ex.hotspots || ex.hotspots.includes(x.id)) && (!ex.stops || ex.stops.includes(x.stop))),
    fieldTasks: FIELD_TASKS.filter(t => ex.fieldTasks.includes(t.id)),
    checkpoints: ex.challenges ? CHECKPOINTS.filter(cp => !ex.stops || cp.stops.some(s => ex.stops.includes(s))) : [],
    investigations: ex.investigations,
    exam: ex.exam === 'all' ? EXAM : EXAM.filter(s => ex.exam.includes(s.title))
  };
}

export function computeProgress(d) {
  const sc = expeditionScope(d);
  const frac = (arr, ok) => (arr.length ? arr.filter(ok).length / arr.length : null);
  const parts = [
    [0.12, frac(sc.stops, ({ i }) => d.visited[i])],
    [0.25, frac(sc.hotspots, x => d.hotspots[x.id])],
    [0.12, frac(sc.fieldTasks, t => fieldTaskComplete(d, t))],
    [0.21, frac(sc.checkpoints, cp => challengeDone(d, cp.id))],
    [0.15, frac(sc.investigations, x => invDone(d, x))],
    [0.15, frac(sc.exam, s => examSectionDone(d, s))]
  ];
  const used = parts.filter(p => p[1] !== null);
  const wsum = used.reduce((a, p) => a + p[0], 0) || 1;
  const pct = Math.round(100 * used.reduce((a, p) => a + p[0] * p[1], 0) / wsum);
  // enrichment is tracked separately and never changes the GCSE percentage
  const enr = HOTSPOTS.filter(x => hotspotOptional(x.id));
  return { pct, mode: sc.ex.id, pathway: pathwayOf(d).id, enrichment: { found: enr.filter(x => d.hotspots[x.id]).length, total: enr.length } };
}

const has = (d, ids) => ids.every(id => d.hotspots[id]);
const ft = (d, id) => fieldTaskComplete(d, FIELD_TASKS.find(t => t.id === id));
const visitedAll = (d, ids) => ids.every(id => d.visited[stopIdx(id)]);

// Badges reward demonstrated understanding (correct answers, completed tasks), not just clicking.
// Badges that depend on Higher Tier content say so; on the Foundation pathway the HT parts are not required.
const isHT = (d) => pathwayOf(d).counts.includes('ht');
export const BADGES = [
  { id: 'airway', name: 'Airway Explorer', icon: '🫁', desc: 'Follow the air from the whole body down the trachea, past the cilia and along the bronchioles to the alveoli, use the scale steps, and order the airways correctly.',
    check: d => visitedAll(d, ['t_body', 'a_trachea', 'e_cilia', 'a_bronchiole', 'a_terminal']) && !!d.flags.scaleStepped && correct(d, 'ai_q1') },
  { id: 'ventilation', name: 'Ventilation Specialist', icon: '🌬', desc: 'Take control of a breath, complete the breathing challenge and run the ventilation model.',
    check: d => ft(d, 'ft_breathe') && challengeDone(d, 'cp_mech') && invDone(d, 'ventilation') },
  { id: 'alveolar', name: 'Alveolar Investigator', icon: '🔬', desc: 'Discover the three main adaptations of the alveoli (surface area, thin walls, capillaries), correctly calculate a surface area to volume ratio and finish the alveoli challenge.',
    check: d => has(d, ['h_al_sa', 'h_al_thin', 'h_al_cap']) && correct(d, 'al_q3') && challengeDone(d, 'cp_alv') },
  { id: 'diffusion', name: 'Diffusion Detective', icon: '🔎', desc: 'Complete the alveolar diffusion investigation and the barrier challenge, and switch between the oxygen and carbon dioxide pathways.',
    check: d => invDone(d, 'diffusion') && challengeDone(d, 'cp_cross') && !!d.flags.pathSwitched },
  { id: 'courier', name: 'Oxygen Courier', icon: '🩸', desc: 'Follow the gas tracker through at least seven stages of the pathway and put the route from the lungs to the muscle in the correct order.',
    check: d => !!d.flags.trackerStages && Object.keys(d.flags.trackerStages).length >= 7 && correct(d, 'de_q1') },
  { id: 'mito', name: 'Mitochondrial Explorer', icon: '⚡', desc: 'Find the mitochondria in a muscle fibre and the aerobic respiration reaction, meet the molecules of the equation and complete its word equation.',
    check: d => has(d, ['h_mf_mito', 'h_mi_aerobic']) && ft(d, 'ft_atoms') && correct(d, 'mi_q2') },
  { id: 'ferment', name: 'Fermentation Scientist', icon: '🍞', desc: 'Spot the products of anaerobic respiration, complete the yeast investigation and match the products to each organism.',
    check: d => ft(d, 'ft_anaer') && invDone(d, 'yeast') && correct(d, 'an_q3') },
  { id: 'exercise', name: 'Exercise Physiologist', icon: '🏃', desc: 'Complete the exercise and oxygen debt investigations and the exercise lab challenge (Higher Tier items count only on the Higher and Advanced pathways).',
    check: d => invDone(d, 'exercise') && invDone(d, 'debt') && challengeDone(d, 'cp_lab') }
];

export function evaluateBadges(store) {
  const d = store.data, fresh = [];
  BADGES.forEach(b => { if (!d.badges[b.id] && b.check(d)) { d.badges[b.id] = Date.now(); fresh.push(b); } });
  if (fresh.length) store.save();
  return fresh;
}

export function certificateReady(d) {
  const sc = expeditionScope(d), missing = [];
  sc.stops.forEach(({ s, i }) => { if (!d.visited[i]) missing.push(`Visit: ${s.name}`); });
  sc.fieldTasks.forEach(t => { if (!fieldTaskComplete(d, t)) missing.push(`Field task: ${t.title}`); });
  sc.checkpoints.forEach(cp => { if (!challengeDone(d, cp.id)) missing.push(`Checkpoint ${cp.n} challenge: ${cp.title}`); });
  sc.investigations.forEach(x => { if (!invDone(d, x)) missing.push(`Investigation: ${INV_NAMES[x]}`); });
  sc.exam.forEach(s => { if (!examSectionDone(d, s)) missing.push(`Exam practice: ${s.title}`); });
  return { ready: missing.length === 0, missing, mode: sc.ex };
}
// The six virtual investigations (none is an AQA required practical) and the exchange-surfaces comparison.
export const INV_NAMES = {
  ventilation: 'Investigation 1: Modelling ventilation (KS3)', diffusion: 'Investigation 2: Alveolar diffusion', exercise: 'Investigation 3: The effect of exercise',
  yeast: 'Investigation 4: Yeast fermentation', debt: 'Investigation 5: Oxygen debt and recovery', volumes: 'Investigation 6: Lung volumes',
  exchange: 'Comparing exchange surfaces'
};
export const INVESTIGATIONS = ['ventilation', 'diffusion', 'exercise', 'yeast', 'debt', 'volumes'];
export const ACTIVITIES = ['exchange'];
