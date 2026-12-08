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
// Biology-only and Higher Tier parts count only on pathways that include them (see curriculum.js).
const isHT = (d) => pathwayOf(d).counts.includes('ht');
export const BADGES = [
  { id: 'barrier', name: 'Barrier Explorer', icon: '🛡', desc: 'Find the four non-specific barriers (skin, nose, trachea and bronchi, stomach), watch bacteria get in through a cut, and finish the defences challenge.',
    check: d => ft(d, 'ft_barriers') && has(d, ['h_wound', 'h_acid']) && challengeDone(d, 'cp_defence') },
  { id: 'detective', name: 'Pathogen Detective', icon: '🔍', desc: 'Identify the four kinds of pathogen, read the bacterial and viral casebook entries and complete the pathogen lab challenge.',
    check: d => ft(d, 'ft_pathogens') && has(d, ['h_bact_diseases', 'h_viral_diseases']) && challengeDone(d, 'cp_lab') },
  { id: 'infection', name: 'Infection Investigator', icon: '🦠', desc: 'Follow the infection tracker through at least five stages, watch bacteria multiply and a virus replicate, and complete the infection challenge.',
    check: d => !!d.flags.trackerStages && Object.keys(d.flags.trackerStages).length >= 5 && has(d, ['h_in_multiply', 'h_vi_replicate']) && challengeDone(d, 'cp_infect') },
  { id: 'phagocyte', name: 'Phagocyte Specialist', icon: '⚪', desc: 'Look inside a phagocyte as it digests a bacterium and put the stages of phagocytosis in order.',
    check: d => ft(d, 'ft_phago') && challengeDone(d, 'cp_phago') },
  { id: 'antibody', name: 'Antibody Architect', icon: '🧷', desc: 'Show that antibodies only bind to the antigen they fit, find agglutination and antitoxins, and complete the antibody challenge.',
    check: d => ft(d, 'ft_match') && has(d, ['h_ab_agglut', 'h_ab_antitoxin']) && challengeDone(d, 'cp_antibody') },
  { id: 'immunity', name: 'Immunity Expert', icon: '💉', desc: 'Complete the primary and secondary response investigation and the vaccination challenge.',
    check: d => invDone(d, 'response') && challengeDone(d, 'cp_vaccine') },
  { id: 'resistance', name: 'Resistance Researcher', icon: '🧫', desc: 'Complete the antibiotic resistance investigation and answer the question on why antibiotics do not work against viruses.',
    check: d => invDone(d, 'resistance') && has(d, ['h_md_resist', 'h_md_reduce']) && correct(d, 'md_q3') },
  { id: 'medical', name: 'Medical Scientist', icon: '⚕', desc: 'Complete the clinical trial investigation and the medicines challenge; on the Higher and Advanced pathways, also run the pregnancy test model.',
    check: d => invDone(d, 'trial') && challengeDone(d, 'cp_medicine') && (!isHT(d) || ft(d, 'ft_preg')) },
  { id: 'plant', name: 'Plant Protector', icon: '🌿', desc: 'Diagnose the four plant problems in the garden and complete the plant challenge (Biology only).',
    check: d => ft(d, 'ft_plant') && challengeDone(d, 'cp_plant') }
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
// The five virtual investigations (none is an AQA required practical).
export const INV_NAMES = {
  transmission: 'Investigation 1: How diseases spread (KS3)', response: 'Investigation 2: Primary and secondary responses', coverage: 'Investigation 3: Vaccination coverage',
  resistance: 'Investigation 4: Antibiotic resistance', trial: 'Investigation 5: Designing a clinical trial'
};
export const INVESTIGATIONS = ['transmission', 'response', 'coverage', 'resistance', 'trial'];
export const ACTIVITIES = [];
