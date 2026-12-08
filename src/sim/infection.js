// Immune Expedition – the ONE shared simulation model.
// Every number shown anywhere in the app (persistent infection tracker, scene particle counts, graphs, investigations and
// data questions) is produced by the functions in this file, so the views can never disagree.
//
// IMPORTANT: this is a SIMPLIFIED EDUCATIONAL MODEL. All quantities are RELATIVE (0–100) and are labelled as simulated data.
// The parameters were chosen so that the curves have the qualitative shapes described in GCSE and introductory immunology
// texts (lag before antibodies appear; faster, larger secondary response; antibiotics affect bacteria only). They are NOT
// clinically validated and must never be read as predictions about a real person, disease or treatment.
//
// Bacterial and viral infections use SEPARATE mechanisms:
//   bacteria reproduce by binary fission in the tissue (logistic growth), may release toxins and are killed by phagocytes,
//   by antibodies (marking them for destruction) and by an antibiotic if they are susceptible;
//   viruses only reproduce INSIDE host cells: free virus particles infect cells, infected cells release new particles, and
//   antibodies neutralise free particles. Antibiotics have NO term in the viral model.

// ------------------------------------------------------------------------------------------------ seeded random numbers
export function rng(seed = 1) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// ------------------------------------------------------------------------------------------------ the infection model
export const DOSES = { low: { id: 'low', name: 'Small', b0: 2, v0: 1 }, medium: { id: 'medium', name: 'Medium', b0: 6, v0: 3 }, high: { id: 'high', name: 'Large', b0: 20, v0: 10 } };
export const TREATMENTS = {
  none: { id: 'none', name: 'No treatment' },
  antibiotic: { id: 'antibiotic', name: 'Antibiotic (from day 3, for 7 days)' },
  painkiller: { id: 'painkiller', name: 'Painkiller only (from day 3)' }
};
export const RESISTANCE = { none: { id: 'none', name: 'All susceptible', frac: 0 }, some: { id: 'some', name: 'A few resistant bacteria present', frac: 0.003 }, all: { id: 'all', name: 'Resistant strain', frac: 1 } };

/** the five scenarios the brief asks the tracker to support (plus two comparison scenarios) */
export const SCENARIOS = {
  first: { id: 'first', name: 'Bacterial infection – first exposure, not vaccinated', kind: 'bacterial', vaccinated: false, match: true, treatment: 'none', resistance: 'none' },
  vaccinated: { id: 'vaccinated', name: 'Bacterial infection – after vaccination (matching antigens)', kind: 'bacterial', vaccinated: true, match: true, treatment: 'none', resistance: 'none' },
  variant: { id: 'variant', name: 'Vaccinated, but the pathogen has DIFFERENT antigens', kind: 'bacterial', vaccinated: true, match: false, treatment: 'none', resistance: 'none' },
  antibiotic: { id: 'antibiotic', name: 'Bacterial infection treated with an effective antibiotic', kind: 'bacterial', vaccinated: false, match: true, treatment: 'antibiotic', resistance: 'none' },
  resistant: { id: 'resistant', name: 'Bacterial infection with some antibiotic-resistant bacteria', kind: 'bacterial', vaccinated: false, match: true, treatment: 'antibiotic', resistance: 'some' },
  viral: { id: 'viral', name: 'Viral infection – first exposure, no treatment', kind: 'viral', vaccinated: false, match: true, treatment: 'none', resistance: 'none' },
  viral_ab: { id: 'viral_ab', name: 'Viral infection – given an antibiotic (no effect on the virus)', kind: 'viral', vaccinated: false, match: true, treatment: 'antibiotic', resistance: 'none' }
};
export const SCENARIO_IDS = Object.keys(SCENARIOS);

const P = {
  // Parameters found by a constrained search (scripts/tune-model.mjs) against target SHAPES taken from GCSE / introductory
  // immunology descriptions (see docs/SCIENTIFIC_DESIGN.md §2). They are not measured values.
  // bacteria (binary fission in tissue: logistic growth)
  r: 1.7, K: 100,
  phagoRise: 1.4, phagoFall: 0.45, phagoKill: 1.4, phagoSat: 18,
  toxin: 0.9, toxinDecay: 0.5, antitoxin: 0.05,
  // lymphocytes and antibodies (memory makes a later response faster and larger)
  naive: 0.04, memoryStart: 5.716, residualAb: 10.255, expand: 1.187, expandMem: 2.023, contract: 0.379, agHalf: 2.62,
  lymCap: 59.368, memBoost: 2.3, abMake: 0.12, abDecay: 0.09, abKill: 0.072, memoryForm: 0.04, abDisplay: 1.35,
  vaccineAg: 24.146, vaccineAgDecay: 0.1,
  // antibiotic (acts on SUSCEPTIBLE bacteria only)
  abxKill: 3.2, abxStart: 3, abxDays: 7,
  // virus (replicates only inside host cells)
  beta: 0.127, burst: 6.02, vClear: 1.5, infDie: 0.3, abNeut: 0.065, cellKill: 0.029, regen: 0.06,
  // damage and symptoms
  dmgB: 0.04, dmgT: 0.05, dmgI: 2.262, heal: 0.18, painkiller: 0.6
};
export const MODEL_PARAMS = P;

/**
 * Run the infection model. opts: { kind, dose, vaccinated, match, treatment, resistance, days, toxigenic, vaccineDose }
 *   vaccineDose: true → the "pathogen" is an inactivated vaccine: antigen without reproduction (no disease, no damage).
 * Returns samples every `step` days with relative values (0–100) and a summary.
 */
export function simulate(opts = {}) {
  const o = { kind: 'bacterial', dose: 'medium', vaccinated: false, match: true, treatment: 'none', resistance: 'none', days: 30, step: 0.25, toxigenic: true, vaccineDose: false, memoryIn: 0, ...opts };
  const dose = DOSES[o.dose] || DOSES.medium, dt = 0.01;
  const memory0 = o.memoryIn || (o.vaccinated && o.match ? P.memoryStart : 0);
  const res = (RESISTANCE[o.resistance] || RESISTANCE.none).frac;
  const primed = memory0 > 0.5; // memory cells present BEFORE this exposure (from vaccination or an earlier infection)
  const s = {
    bs: o.kind === 'bacterial' && !o.vaccineDose ? dose.b0 * (1 - res) : 0, br: o.kind === 'bacterial' && !o.vaccineDose ? dose.b0 * res : 0,
    ag: o.vaccineDose ? P.vaccineAg : 0,           // vaccine antigen (decays; cannot reproduce)
    v: o.kind === 'viral' && !o.vaccineDose ? dose.v0 : 0, h: 1, inf: 0,
    phago: 0, tox: 0, lym: P.naive + memory0, ab: memory0 ? P.residualAb : 0, mem: memory0, dmg: 0
  };
  const out = { t: [], pathogen: [], susceptible: [], resistant: [], antibody: [], phago: [], toxin: [], damage: [], symptoms: [], lymph: [], memory: [], antibiotic: [], infectedCells: [] };
  const abxOn = (t) => o.treatment === 'antibiotic' && t >= P.abxStart && t < P.abxStart + P.abxDays;
  const pkOn = (t) => o.treatment === 'painkiller' && t >= P.abxStart && t < P.abxStart + P.abxDays;
  const nSteps = Math.round(o.days / dt), every = Math.round(o.step / dt);
  const record = (t) => {
    const B = s.bs + s.br;
    const pathogen = o.kind === 'viral' ? Math.min(100, s.v * 2.2) : Math.min(100, B);
    const symptomsRaw = Math.min(100, s.dmg * 0.8 + s.tox * 0.4 + (pathogen > 1 ? 10 : 0) * Math.min(1, pathogen / 20));
    out.t.push(+t.toFixed(2));
    out.pathogen.push(pathogen);
    out.susceptible.push(Math.min(100, s.bs)); out.resistant.push(Math.min(100, s.br));
    out.antibody.push(Math.min(100, s.ab / P.abDisplay));
    out.phago.push(Math.min(100, s.phago * 100));
    out.toxin.push(o.kind === 'bacterial' && o.toxigenic ? Math.min(100, s.tox) : 0);
    out.damage.push(Math.min(100, s.dmg));
    out.symptoms.push(pkOn(t) ? symptomsRaw * (1 - P.painkiller) : symptomsRaw);
    out.lymph.push(Math.min(100, s.lym * 2));
    out.memory.push(s.mem);
    out.antibiotic.push(abxOn(t) ? 1 : 0);
    out.infectedCells.push(Math.min(100, s.inf * 100));
  };
  for (let i = 0; i <= nSteps; i++) {
    const t = i * dt;
    if (i % every === 0) record(t);
    const B = s.bs + s.br;
    // antigen seen by the immune system: bacteria, free virus + infected cells, or vaccine antigen
    const antigen = o.kind === 'viral' ? s.v + s.inf * 40 : B + s.ag;
    // ---- innate: phagocyte activity (0–1) rises quickly when pathogens are present (non-specific)
    const signal = (o.kind === 'viral' ? s.v * 0.5 + s.inf * 20 : B + s.ag * 0.3);
    s.phago += (P.phagoRise * signal / (signal + 6) * (1 - s.phago) - P.phagoFall * s.phago) * dt;
    // ---- specific: lymphocytes multiply while their antigen is present; memory cells start a bigger, faster response
    const stim = antigen / (antigen + P.agHalf), rate = primed ? P.expandMem : P.expand;
    s.lym += (rate * stim * s.lym - P.contract * (1 - stim) * Math.max(0, s.lym - P.naive - s.mem)) * dt;
    s.lym = Math.min(s.lym, P.lymCap * (primed ? P.memBoost : 1));
    s.mem += P.memoryForm * stim * s.lym * dt * (s.mem < 3 ? 1 : 0);
    // memory-derived responses make antibody faster and in larger amounts (supporting context: memory cells → plasma cells)
    s.ab += (P.abMake * (primed ? P.memBoost : 1) * Math.max(0, s.lym - P.naive - s.mem * 0.9) - P.abDecay * s.ab) * dt;
    s.ab = Math.max(0, s.ab);
    // ---- the pathogen
    if (o.kind === 'bacterial') {
      const kill = P.phagoKill * s.phago / (1 + B / P.phagoSat) + P.abKill * s.ab;
      const grow = P.r * (1 - B / P.K);
      const abx = abxOn(t) ? P.abxKill : 0;
      s.bs += (grow - kill - abx) * s.bs * dt;
      s.br += (grow - kill) * s.br * dt;
      if (s.bs < 0.01) s.bs = 0; if (s.br < 0.01) s.br = 0;
      if (o.toxigenic) s.tox += (P.toxin * B - P.toxinDecay * s.tox - P.antitoxin * s.ab * s.tox) * dt;
      s.dmg += (P.dmgB * B + P.dmgT * s.tox - P.heal * s.dmg * (B < 1 ? 1.5 : 0.4)) * dt;
    } else {
      // viruses: no antibiotic term – antibiotics do not affect viral replication
      const newInf = P.beta * s.h * s.v * dt;
      s.h += (P.regen * (1 - s.h - s.inf)) * dt - newInf;
      s.inf += newInf - (P.infDie + P.cellKill * s.lym) * s.inf * dt;
      s.v += (P.burst * s.inf * 10 - P.vClear * s.v - P.abNeut * s.ab * s.v) * dt;
      if (s.v < 0.01) s.v = 0; if (s.inf < 2e-3 && s.v < 0.5) s.inf = 0; s.h = Math.max(0, s.h);
      s.dmg += (P.dmgI * s.inf * 100 * 0.05 - P.heal * s.dmg * (s.inf < 0.002 ? 1.5 : 0.4)) * dt;
    }
    s.ag = Math.max(0, s.ag - P.vaccineAgDecay * s.ag * dt - P.abKill * s.ab * s.ag * dt);
    s.dmg = Math.max(0, s.dmg); s.tox = Math.max(0, s.tox);
  }
  out.final = { mem: s.mem };
  out.summary = summarise(out, o);
  out.opts = o;
  return out;
}

function summarise(out, o) {
  const pk = (arr) => { let m = -1, i = 0; arr.forEach((v, k) => { if (v > m) { m = v; i = k; } }); return { value: m, day: out.t[i] }; };
  const p = pk(out.pathogen), a = pk(out.antibody), d = pk(out.damage);
  // cleared: first time after the peak that the pathogen falls below 0.5 % of capacity
  let cleared = null; const ip = out.t.indexOf(p.day);
  for (let i = ip; i < out.t.length; i++) if (out.pathogen[i] < 0.5) { cleared = out.t[i]; break; }
  // antibodies first detectable (above 5 % of the scale)
  let abStart = null; for (let i = 0; i < out.t.length; i++) if (out.antibody[i] > 5) { abStart = out.t[i]; break; }
  // share of resistant bacteria among those still alive when the antibiotic course ends (or at the end of the run)
  let iEnd = out.t.findIndex(x => x >= P.abxStart + P.abxDays - 0.5); if (iEnd < 0) iEnd = out.t.length - 1;
  const tot = out.susceptible[iEnd] + out.resistant[iEnd];
  return {
    peakPathogen: p.value, peakPathogenDay: p.day, peakAntibody: a.value, peakAntibodyDay: a.day, antibodyFirstDay: abStart,
    maxDamage: d.value, clearedDay: o.vaccineDose ? null : cleared,
    resistantShareEnd: o.kind === 'bacterial' && tot > 0.01 ? out.resistant[iEnd] / tot : null,
    symptomatic: d.value > 15
  };
}
/** value of a series at time t (linear interpolation) */
export function at(run, key, t) {
  const T = run.t, A = run[key]; if (t <= T[0]) return A[0]; if (t >= T[T.length - 1]) return A[A.length - 1];
  const step = T[1] - T[0], i = Math.floor((t - T[0]) / step), f = (t - T[i]) / step;
  return A[i] + (A[i + 1] - A[i]) * f;
}
const cache = new Map();
/** cached run for a scenario id (+ optional overrides) */
export function runScenario(id, over = {}) {
  const k = id + JSON.stringify(over);
  if (!cache.has(k)) { const sc = SCENARIOS[id] || SCENARIOS.first; cache.set(k, simulate({ ...sc, ...over })); }
  return cache.get(k);
}
/** state of a run at time t, for the tracker and the scenes (all relative 0–100) */
export function stateAt(run, t) {
  const g = (k) => at(run, k, t);
  const abx = g('antibiotic') > 0.5, o = run.opts;
  return {
    day: t, pathogen: g('pathogen'), susceptible: g('susceptible'), resistant: g('resistant'), antibody: g('antibody'), phago: g('phago'),
    toxin: g('toxin'), damage: g('damage'), symptoms: g('symptoms'), lymph: g('lymph'), memory: g('memory'), infectedCells: g('infectedCells'),
    memoryState: g('memory') > 0.5 ? (o.vaccinated && o.match && t < 0.3 ? 'present (from vaccination)' : 'memory cells present') : 'none yet',
    treatment: o.treatment === 'antibiotic' ? (abx ? (o.kind === 'viral' ? 'antibiotic given – NO effect on the virus' : 'antibiotic acting on susceptible bacteria') : t < P.abxStart ? 'antibiotic not yet started' : 'antibiotic course finished')
      : o.treatment === 'painkiller' ? 'painkiller: relieves symptoms only' : 'none',
    kind: o.kind
  };
}

// ------------------------------------------------------------------------------------------------ the main story
// The guided expedition follows ONE infection: an unvaccinated person's skin wound becomes infected by a toxin-producing
// bacterium. Each stop shows the tracker at a day of that story (vaccination and treatment stops switch scenario).
export const STORY = { scenario: 'first' };
/** moments of the story shown by the tracker at each stop (stop → stage in content/stops.js TRACKER_STAGE).
 *  day: day of the infection (bacterial story); vday: the same moment in the viral story; scenario overrides the story. */
export const STAGES = [
  { id: 'exposure', name: 'Exposure', day: 0, vday: 0, desc: 'Pathogens are on the skin and in the air. The non-specific defences keep most of them out.' },
  { id: 'entry', name: 'Entry', day: 0.15, vday: 0.15, desc: 'A few pathogens get past the barriers (here, through a cut).' },
  { id: 'multiply', name: 'Multiplying', day: 2.2, vday: 1.6, desc: 'Bacteria divide rapidly in the tissue fluid; viruses replicate inside cells. Symptoms are still mild: there are not yet enough pathogens to cause much damage.' },
  { id: 'phagocytes', name: 'Phagocytes arrive', day: 3, vday: 2.2, desc: 'White blood cells leave the capillaries and engulf pathogens. This response is fast but cannot keep up with rapid division.' },
  { id: 'symptoms', name: 'Symptoms', day: 4.8, vday: 3, desc: 'Damage by toxins (bacteria) or by viruses bursting out of cells causes symptoms. The number of pathogens is near its peak.' },
  { id: 'antibodies', name: 'Antibodies', day: 10, vday: 7, desc: 'Lymphocytes that match the antigen have multiplied and make antibodies. The number of pathogens falls.' },
  { id: 'memory', name: 'Recovery and memory', day: 20, vday: 16, desc: 'The pathogens have been destroyed. Memory cells remain: a second infection would be met by a faster, bigger response.' },
  { id: 'treatment', name: 'Treatment', day: 4.5, vday: 4.5, scenario: 'antibiotic', vscenario: 'viral_ab', desc: 'An antibiotic kills susceptible bacteria – but has no effect on viruses.' }
];
export const stageById = (id) => STAGES.find(s => s.id === id);

// ------------------------------------------------------------------------------------------------ immune response curves
/** primary response to a vaccine dose at day 0 followed by a second dose (or exposure) at `second` days. */
export function primarySecondary({ second = 28, days = 56, match = true } = {}) {
  const a = simulate({ kind: 'bacterial', vaccineDose: true, days: second, step: 0.5 });
  const mem = a.final.mem;
  const b = simulate({ kind: 'bacterial', vaccineDose: true, days: days - second, step: 0.5, memoryIn: match ? mem : 0 });
  // antibody carried over from the first dose decays into the second period
  const carry = a.antibody[a.antibody.length - 1];
  const t = [...a.t, ...b.t.slice(1).map(x => +(x + second).toFixed(2))];
  const ab = [...a.antibody, ...b.antibody.slice(1).map((v, i) => Math.min(100, v + carry * Math.exp(-P.abDecay * b.t[i + 1])))];
  const peak = (arr, from, to) => { let m = -1, d = 0; t.forEach((x, i) => { if (x >= from && x < to && arr[i] > m) { m = arr[i]; d = x; } }); return { value: m, day: d }; };
  const p1 = peak(ab, 0, second), p2 = peak(ab, second, days);
  const lag = (from) => { const i = t.findIndex((x, k) => x >= from && ab[k] > (from ? carry + 5 : 5)); return i < 0 ? null : t[i] - from; };
  return { t, antibody: ab, second, primary: { ...p1, lag: lag(0), afterDays: p1.day }, secondary: { ...p2, lag: lag(second), afterDays: +(p2.day - second).toFixed(1) } };
}

// ------------------------------------------------------------------------------------------------ population transmission
/**
 * Stochastic model of a FICTIONAL population (agent-based, seeded so repeat trials are reproducible but different).
 *   n people; each infectious person meets `contacts` random people per day; each meeting with a susceptible person
 *   transmits with probability `pTransmit`. People are infectious for `infectiousDays`, then recover (immune).
 *   `coverage` (0–1) of people are vaccinated before the outbreak; vaccination reduces the chance of infection by
 *   `efficacy` (it does not guarantee protection). Returns daily counts.
 */
export function outbreak({ n = 400, contacts = 6, pTransmit = 0.08, infectiousDays = 5, coverage = 0, efficacy = 0.9, initial = 3, days = 80, seed = 1 } = {}) {
  const rand = rng(seed * 7919 + 13), S = 0, I = 1, R = 2;
  const st = new Uint8Array(n), left = new Float32Array(n), vac = new Uint8Array(n);
  const order = Array.from({ length: n }, (_, i) => i).sort(() => rand() - 0.5);
  const nv = Math.round(coverage * n); for (let i = 0; i < nv; i++) vac[order[i]] = 1;
  // seed infections among unvaccinated people where possible
  let seeded = 0; for (let i = n - 1; i >= 0 && seeded < initial; i--) { const k = order[i]; if (!vac[k]) { st[k] = I; left[k] = infectiousDays; seeded++; } }
  const series = { day: [], susceptible: [], infectious: [], recovered: [], newCases: [], vaccinatedInfected: [] };
  let total = seeded, vacInf = 0;
  for (let d = 0; d <= days; d++) {
    let nI = 0, nS = 0, nR = 0; for (let i = 0; i < n; i++) { if (st[i] === I) nI++; else if (st[i] === S) nS++; else nR++; }
    series.day.push(d); series.susceptible.push(nS); series.infectious.push(nI); series.recovered.push(nR); series.vaccinatedInfected.push(vacInf);
    let newC = 0; const infNow = [];
    for (let i = 0; i < n; i++) if (st[i] === I) infNow.push(i);
    for (const i of infNow) {
      for (let c = 0; c < contacts; c++) {
        const j = Math.floor(rand() * n); if (j === i || st[j] !== S) continue;
        const p = pTransmit * (vac[j] ? 1 - efficacy : 1);
        if (rand() < p) { st[j] = I; left[j] = infectiousDays + 0.999; newC++; total++; if (vac[j]) vacInf++; }
      }
    }
    for (const i of infNow) { left[i] -= 1; if (left[i] <= 0) st[i] = R; }
    series.newCases.push(newC);
  }
  const peak = Math.max(...series.infectious);
  return { ...series, n, total, peak, peakDay: series.infectious.indexOf(peak), attackRate: total / n, vaccinatedInfected: vacInf, nVaccinated: nv,
    unvaccinatedAttack: (total - vacInf) / Math.max(1, n - nv), R0: contacts * pTransmit * infectiousDays };
}
/** mean of several seeded trials */
export function outbreakTrials(opts, trials = 5, seed0 = 1) {
  const runs = Array.from({ length: trials }, (_, k) => outbreak({ ...opts, seed: seed0 + k }));
  const mean = (f) => runs.reduce((a, r) => a + f(r), 0) / runs.length;
  return { runs, meanTotal: mean(r => r.total), meanPeak: mean(r => r.peak), meanAttack: mean(r => r.attackRate), R0: runs[0].R0 };
}

// ------------------------------------------------------------------------------------------------ antibiotic resistance
/**
 * Natural selection in a bacterial population over generations (deterministic expected values, optional noise).
 *   Each generation with the antibiotic present, a fraction `killS` of susceptible bacteria and `killR` of resistant bacteria
 *   are killed; survivors then reproduce back up to the carrying capacity. Resistance genes are INHERITED by offspring.
 *   A very small number of new resistant bacteria arise by chance mutation (`mutation`), whether or not the antibiotic is present –
 *   the antibiotic does not cause the mutation, it selects for it.
 */
export function resistanceSelection({ generations = 10, start = 0.01, antibiotic = true, killS = 0.8, killR = 0.05, mutation = 1e-5, cap = 10000, costR = 0.02, seed = 0 } = {}) {
  const rand = seed ? rng(seed) : null, noise = () => rand ? 1 + (rand() - 0.5) * 0.1 : 1;
  let s = cap * (1 - start), r = cap * start; const rows = [];
  for (let g = 0; g <= generations; g++) {
    rows.push({ gen: g, susceptible: Math.round(s), resistant: Math.round(r), total: Math.round(s + r), pctResistant: +(100 * r / (s + r)).toFixed(1) });
    if (antibiotic) { s *= (1 - killS) * noise(); r *= (1 - killR) * noise(); }
    // reproduction to the carrying capacity; resistant bacteria grow slightly slower without the antibiotic (a fitness cost)
    const fitR = antibiotic ? 1 : 1 - costR, tot = s + r * fitR;
    const ns = cap * s / tot, nr = cap * r * fitR / tot;
    const mut = ns * mutation; s = ns - mut; r = nr + mut;
  }
  return rows;
}

// ------------------------------------------------------------------------------------------------ clinical trial generator
/**
 * A FICTIONAL double-blind trial of "Drug X" for a fictional infection-related condition.
 *   Outcome: recovered within 7 days. baseline: recovery with no treatment; placebo adds a small (placebo) effect to the
 *   reported outcome; the drug adds a real effect. Without blinding, investigators who know who received the drug record
 *   slightly more "recoveries" in that group (observer bias). Random allocation spreads a confounding factor (age) evenly;
 *   non-random allocation gives the drug to younger (faster-recovering) volunteers.
 */
export function clinicalTrial({ n = 100, drugEffect = 0.2, baseline = 0.4, placebo = 0.08, adverseDrug = 0.12, adversePlacebo = 0.05, blinded = true, randomised = true, usePlacebo = true, seed = 1 } = {}) {
  const rand = rng(seed * 104729 + 7);
  const people = Array.from({ length: n * 2 }, () => ({ young: rand() < 0.5 }));
  let groups;
  if (randomised) { const sh = [...people].sort(() => rand() - 0.5); groups = [sh.slice(0, n), sh.slice(n)]; }
  else { const sorted = [...people].sort((a, b) => (b.young ? 1 : 0) - (a.young ? 1 : 0)); groups = [sorted.slice(0, n), sorted.slice(n)]; }
  const outcome = (p, drug) => {
    let pr = baseline + (p.young ? 0.1 : -0.1) + (drug ? drugEffect : 0) + (drug || usePlacebo ? placebo : 0);
    if (!blinded && drug) pr += 0.07; // observer bias when the investigators know who had the drug
    return rand() < Math.max(0, Math.min(0.98, pr));
  };
  const res = groups.map((g, k) => {
    const drug = k === 0; const rec = g.filter(p => outcome(p, drug)).length;
    const adv = g.filter(() => rand() < (drug ? adverseDrug : usePlacebo ? adversePlacebo : 0.01)).length;
    return { name: drug ? 'Drug X' : usePlacebo ? 'Placebo' : 'No treatment', n: g.length, recovered: rec, pct: +(100 * rec / g.length).toFixed(1), adverse: adv, adversePct: +(100 * adv / g.length).toFixed(1), young: g.filter(p => p.young).length };
  });
  return { groups: res, difference: +(res[0].pct - res[1].pct).toFixed(1), blinded, randomised, usePlacebo, n };
}

// ------------------------------------------------------------------------------------------------ helpers used by questions
export const pct = (part, whole) => 100 * part / whole;
export const pctChange = (a, b) => 100 * (b - a) / a;
