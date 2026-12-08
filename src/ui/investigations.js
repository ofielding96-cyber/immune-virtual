import { h, openModal, toast, autosave } from './dom.js';
import { renderQuestion } from './quiz.js';
import { outbreak, outbreakTrials, primarySecondary, resistanceSelection, clinicalTrial } from '../sim/infection.js';
import { lineChartSVG, barChartSVG, tableHTML, LINE2 } from '../content/figures.js';
import { questionCounts, pathwayOf } from '../content/curriculum.js';
import { INV_NAMES, INVESTIGATIONS, invDone } from '../core/progress.js';
import { expeditionOf } from '../content/expeditions.js';

// Five VIRTUAL investigations. None is an AQA required practical: topic 4.3 has none (the microbiology required practical,
// 4.1.1.6 culturing microorganisms, belongs to topic 4.1). Each follows the same structure – aim, variables, prediction,
// method, results from the shared infection model (sim/infection.js), analysis, conclusion, evaluation and the limits of
// the model – and is assessed with objective questions plus self-assessed written answers (no keyword marking).
// ALL DATA ARE SIMULATED for fictional people and populations.
const o = (t, ok, fb) => ({ t, ok: !!ok, fb });
const r = (x, dp = 1) => Math.round(x * 10 ** dp) / 10 ** dp;
/** seeded random numbers, so every pupil's "measurement variation" is reproducible (and testable) */
export function seeded(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const sortedKeys = (rows) => Object.keys(rows || {}).map(Number).sort((a, b) => a - b);
const slider = (label, min, max, step, value, unit, onInput) => {
  const lbl = h('span', { class: 'ec-val' }, `${value}${unit}`);
  const s = h('input', { type: 'range', min, max, step, value, 'aria-label': label });
  s.addEventListener('input', () => { lbl.textContent = `${s.value}${unit}`; onInput(Number(s.value)); });
  return h('div', { class: 'ec-row' }, h('label', { class: 'small' }, label, ' ', lbl), s);
};


// ------------------------------------------------------------------------------------------------ 1 · transmission (KS3)
export const CONTACTS = [2, 4, 6, 8, 10];
export const transmissionRun = (contacts, seed = 1) => outbreakTrials({ contacts, n: 400 }, 3, seed);
const INV1 = {
  id: 'transmission', aim: 'KS3: to find out how the number of people each infectious person meets every day affects how many people in a (simulated) town catch a disease spread through the air.',
  vars: { iv: 'Number of people each infectious person meets per day (2–10)', dv: 'Percentage of the town infected during the outbreak', cv: 'Town size (400 people); chance of passing the pathogen on at each meeting (8 %); days a person is infectious (5); 3 people infected at the start; no vaccination' },
  predict: 'Predict: what will happen to the percentage of people infected as each person meets more people? Explain why.',
  method: ['Choose a number of contacts per day.', 'Select “Run” – the model runs the outbreak three times (three repeats with different random meetings).', 'Record the mean percentage infected.', 'Repeat for at least four different numbers of contacts.'],
  need: (inv) => sortedKeys(inv.rows).length >= 4,
  needText: 'Run at least four different numbers of contacts.',
  model(app, inv, save) {
    let c = 6;
    const tbl = h('div', {}), graph = h('div', {}), out = h('p', { class: 'small', role: 'status', 'aria-live': 'polite' });
    const show = () => {
      const rows = inv.rows || {};
      tbl.innerHTML = tableHTML(['Contacts per day', 'Repeat 1 / %', 'Repeat 2 / %', 'Repeat 3 / %', 'Mean / %'], sortedKeys(rows).map(k => [k, ...rows[k].reps, rows[k].mean]), 'Percentage of the town infected (simulated)');
      graph.innerHTML = sortedKeys(rows).length > 1 ? barChartSVG({ title: 'Mean percentage infected', groups: sortedKeys(rows).map(k => ({ label: String(k), values: [rows[k].mean] })), series: [{ name: 'Percentage infected', colour: '#e5484d' }], yMax: 100, yStep: 20, yLabel: 'Percentage infected' }) : '';
    };
    const run = h('button', { class: 'btn primary small', onclick: () => { const t = transmissionRun(c); const reps = t.runs.map(x => Math.round(x.attackRate * 100)); save({ rows: { ...(inv.rows || {}), [c]: { reps, mean: Math.round(mean(reps)) } } }); out.textContent = `${c} contacts per day: ${reps.join(' %, ')} % infected in the three repeats.`; show(); } }, 'Run');
    show();
    return h('div', {}, slider('Contacts per infectious person per day', 2, 10, 2, c, '', (x) => { c = x; }), h('div', { class: 'ec-row' }, run), out, tbl, graph);
  },
  qs: [
    { id: 'inv1_q1', type: 'mcq', ao: 'AO3', marks: 1, prompt: 'KS3: describe the pattern in your results.',
      options: [o('The more people each infectious person meets, the higher the percentage infected', 1, 'Correct.'), o('The number of contacts makes no difference', 0, 'Look at the means again.'), o('More contacts means fewer people infected', 0, 'It is the other way round.'), o('Only 10 contacts causes any infections', 0, 'Infections happen at lower contact rates too.')] },
    { id: 'inv1_q2', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'KS3: which action would reduce the spread of an airborne pathogen in the same way as reducing contacts?',
      options: [o('Isolating infected people', 1, 'Correct – they meet fewer people.'), o('Taking painkillers', 0, 'Painkillers do not affect spread.'), o('Taking antibiotics for a viral infection', 0, 'Antibiotics do not kill viruses.'), o('Drinking more water', 0, 'No effect on spread.')] },
    { id: 'inv1_rep', type: 'mcq', ao: 'AO3', marks: 1, prompt: 'Why does the model run each outbreak three times?',
      options: [o('Who meets whom is random, so the repeats differ; a mean is more reliable', 1, 'Correct.'), o('To make the results bigger', 0, 'No.'), o('Because the first run is always wrong', 0, 'No.'), o('To change the independent variable', 0, 'The IV stays the same in repeats.')] },
    { id: 'inv1_eval', type: 'short', ao: 'AO3', marks: 2, cmd: 'Evaluate', prompt: 'Give TWO ways in which this model is simpler than a real outbreak. (2 marks)',
      points: ['Real people do not meet others at random; they meet family, classmates and colleagues more often', 'Real people differ (age, health), so the chance of catching it differs', 'People change their behaviour (e.g. stay at home when ill)', 'Real pathogens spread in several ways (air, water, contact), not just one'] }
  ],
  conclusion: 'KS3: write a conclusion that uses your mean values. Why does meeting more people spread the pathogen faster?',
  limits: ['A fictional town of 400 people with random mixing; real contact patterns are not random.', 'Everyone has the same chance of infection and is infectious for exactly 5 days.', 'Nobody changes their behaviour when they are ill; there is no treatment.', 'All data are simulated.']
};

// ------------------------------------------------------------------------------------------------ 2 · primary and secondary response
const INV2 = {
  id: 'response', aim: 'To compare the antibody response to the FIRST exposure to an antigen (e.g. a vaccine) with the response to a SECOND exposure to the same antigen.',
  vars: { iv: 'First or second exposure; whether the second pathogen has the same (matching) or different antigens', dv: 'Antibody level (arbitrary units): time until it rises, peak value, time to the peak', cv: 'Same (fictional) person; same dose; second exposure on day 28' },
  predict: 'Predict: how will the antibody response to the second exposure differ from the first? Explain why.',
  method: ['Select “Run matching antigen” to model a vaccine on day 0 and the live pathogen with the SAME antigens on day 28.', 'Read the peak antibody level and the time it takes to rise after each exposure.', 'Select “Run different antigen” to model a second pathogen with DIFFERENT antigens.', 'Compare the curves.'],
  need: (inv) => !!inv.match && !!inv.nomatch,
  needText: 'Run both the matching and the different antigen.',
  model(app, inv, save) {
    const box = h('div', {}), out = h('div', {});
    const draw = () => {
      out.innerHTML = '';
      const runs = [inv.match && ['Same antigen', primarySecondary({ match: true })], inv.nomatch && ['Different antigen', primarySecondary({ match: false })]].filter(Boolean);
      if (!runs.length) return;
      out.append(h('div', { html: lineChartSVG({ title: 'Antibody level after two exposures (simulated)', xMax: 56, xStep: 7, yMax: 70, yStep: 10, xLabel: 'Time / days', yLabel: 'Antibody level / arbitrary units',
        series: runs.map(([name, d], k) => ({ name, ...LINE2[k], points: d.t.map((t, i) => [t, d.antibody[i]]).filter((_, i) => i % 2 === 0) })) }) }));
      out.append(h('div', { html: tableHTML(['Run', 'First response: peak', 'First: days to peak', 'Second response: peak', 'Second: days to peak'], runs.map(([name, d]) => [name, d.primary.value.toFixed(1), d.primary.afterDays, d.secondary.value.toFixed(1), d.secondary.afterDays]), 'Read from the model (simulated)') }));
    };
    box.append(h('div', { class: 'ec-row' }, h('button', { class: 'btn primary small', onclick: () => { save({ match: true }); draw(); } }, 'Run matching antigen'), h('button', { class: 'btn small', onclick: () => { save({ nomatch: true }); draw(); } }, 'Run different antigen')), out);
    draw(); return box;
  },
  qs: [
    { id: 'inv2_q1', type: 'mcq', ao: 'AO3', marks: 1, prompt: 'Compare the second response (same antigen) with the first.',
      options: [o('It starts sooner, reaches a much higher peak and falls more slowly', 1, 'Correct.'), o('It is exactly the same', 0, 'Look at the peak values.'), o('It is slower and smaller', 0, 'It is faster and larger.'), o('There is no second response', 0, 'There is a large one.')] },
    { id: 'inv2_calc', type: 'calc', ao: 'AO2', marks: 2, cmd: 'Calculate', prompt: (() => { const d = primarySecondary(); return `In one run the first peak was ${d.primary.value.toFixed(1)} units and the second peak was ${d.secondary.value.toFixed(1)} units. Calculate how many times larger the second peak is. Give your answer to 1 decimal place.`; })(),
      answer: (() => { const d = primarySecondary(); return r(d.secondary.value / d.primary.value); })(), abs: 0.15, unit: 'times', solution: ['second peak ÷ first peak', 'e.g. 59.4 ÷ 19.9 = 3.0 times'] },
    { id: 'inv2_q2', type: 'mcq', ao: 'AO3', marks: 1, prompt: 'Why is there no fast second response when the second pathogen has DIFFERENT antigens?',
      options: [o('There are no memory cells for those antigens, so the body has to start a first response again', 1, 'Correct – antibodies and memory cells are specific.'), o('The vaccine has worn off completely', 0, 'Memory cells for the first antigen remain; they just do not match.'), o('Antibodies only work once', 0, 'No.'), o('The second pathogen is a virus', 0, 'The type of pathogen is not the reason.')] },
    { id: 'inv2_q3', type: 'short', ao: 'AO2', marks: 3, cmd: 'Explain', prompt: 'Explain why a vaccinated person usually does not become ill when the real pathogen enters the body. (3 marks)',
      points: ['The vaccine stimulated lymphocytes to make the matching antibodies', 'Memory cells remain in the body', 'When the same antigen enters, the correct antibodies are made quickly and in large amounts', 'The pathogens are destroyed before they can reproduce enough to cause symptoms'] }
  ],
  conclusion: 'Write a conclusion comparing the two responses, using values from your table.',
  limits: ['A simple model of one fictional person; units are arbitrary.', 'Real responses vary between people and between vaccines (some need boosters).', 'The model ignores the many cell types involved (not needed at GCSE).', 'All data are simulated.']
};

// ------------------------------------------------------------------------------------------------ 3 · vaccination coverage
export const COVER = [0, 30, 50, 70, 80, 90];
export const coverageRun = (cov) => outbreakTrials({ coverage: cov / 100, n: 400 }, 5, 1);
const INV3 = {
  id: 'coverage', aim: 'To find out how the percentage of a (simulated) population that is vaccinated affects how many people are infected in an outbreak.',
  vars: { iv: 'Percentage of the population vaccinated (0–90 %)', dv: 'Mean percentage of the population infected (5 repeats)', cv: 'Population (400); contacts per day (6); chance of passing it on (8 %); vaccine efficacy (90 %); 3 unvaccinated people infected at the start' },
  predict: 'Predict: how will the percentage infected change as more people are vaccinated?',
  method: ['Choose a vaccination coverage.', 'Select “Run 5 trials”.', 'Record the mean percentage infected and the percentage of UNVACCINATED people infected.', 'Repeat for at least five coverages.'],
  need: (inv) => sortedKeys(inv.rows).length >= 5,
  needText: 'Run at least five coverages.',
  model(app, inv, save) {
    let cov = 50;
    const tbl = h('div', {}), graph = h('div', {});
    const show = () => {
      const rows = inv.rows || {};
      tbl.innerHTML = tableHTML(['Percentage vaccinated', 'Mean percentage infected', 'Unvaccinated people infected / %'], sortedKeys(rows).map(k => [k, rows[k].all, rows[k].unvac]), 'Results (simulated, mean of 5 trials)');
      graph.innerHTML = sortedKeys(rows).length > 1 ? lineChartSVG({ title: 'Percentage infected against vaccination coverage', series: [{ name: 'Whole population', ...LINE2[0], points: sortedKeys(rows).map(k => [k, rows[k].all]) }, { name: 'Unvaccinated people', ...LINE2[1], points: sortedKeys(rows).map(k => [k, rows[k].unvac]) }], xMax: 100, xStep: 10, xLabel: 'Percentage vaccinated', yMax: 100, yStep: 20, yLabel: 'Percentage infected', markers: true }) : '';
    };
    const run = h('button', { class: 'btn primary small', onclick: () => { const t = coverageRun(cov); const unvac = Math.round(100 * mean(t.runs.map(x => x.unvaccinatedAttack))); save({ rows: { ...(inv.rows || {}), [cov]: { all: Math.round(t.meanAttack * 100), unvac } } }); show(); } }, 'Run 5 trials');
    const sel = h('select', { 'aria-label': 'Percentage vaccinated', onchange: (e) => { cov = +e.target.value; } }, ...COVER.map(c => h('option', { value: c, selected: c === cov ? '' : null }, `${c} %`)));
    show();
    return h('div', {}, h('div', { class: 'ec-row' }, h('label', { class: 'small' }, 'Percentage vaccinated ', sel), run), tbl, graph, h('p', { class: 'small muted' }, 'You can also watch a single run in the 3D town (Checkpoint 6) and change its coverage in Controls.'));
  },
  qs: [
    { id: 'inv3_q1', type: 'mcq', ao: 'AO3', marks: 1, prompt: 'Describe how the UNVACCINATED people are affected as coverage rises.',
      options: [o('Fewer of them are infected, even though they are not vaccinated', 1, 'Correct – they meet fewer people who can pass it on.'), o('More of them are infected', 0, 'Look at the second column.'), o('They are not affected', 0, 'Their percentage falls a lot.'), o('They all become immune', 0, 'They are not immune; they are just less likely to meet the pathogen.')] },
    { id: 'inv3_calc', type: 'calc', ao: 'AO2', marks: 1, cmd: 'Calculate', prompt: 'In a town of 400 people, 70 % are vaccinated. Calculate how many people are NOT vaccinated.', answer: 120, abs: 0.5, unit: 'people', solution: ['100 % − 70 % = 30 %', '30 % of 400 = 0.30 × 400 = 120'] },
    { id: 'inv3_q2', type: 'short', ao: 'AO3', marks: 3, cmd: 'Evaluate', prompt: 'A government has enough vaccine for 70 % of the population. Use your results to evaluate whether this is enough to protect the population. (3 marks)',
      points: ['At 70 % coverage the percentage infected is very low compared with no vaccination', 'Unvaccinated people are also protected, because the pathogen spreads very little', 'Higher coverage (80–90 %) reduces it further / some people are still infected', 'The model is simulated; a real pathogen may spread more easily, so a higher coverage may be needed'] }
  ],
  conclusion: 'Write a conclusion using your results, and explain why vaccinating a large proportion of people protects those who cannot be vaccinated.',
  limits: ['Random mixing in a fictional population of 400.', 'Vaccine efficacy is fixed at 90 %; real vaccines differ and protection can fade.', 'Each trial differs because meetings are random – that is why five trials are averaged.', 'All data are simulated.']
};

// ------------------------------------------------------------------------------------------------ 4 · antibiotic resistance
const INV4 = {
  id: 'resistance', aim: 'To model how the proportion of antibiotic-resistant bacteria in a population changes when an antibiotic is used, compared with when it is not.',
  vars: { iv: 'Antibiotic used each generation, or not used', dv: 'Percentage of the bacteria that are resistant after each generation', cv: 'Starting population (1 % resistant); the antibiotic kills 80 % of susceptible and 5 % of resistant bacteria; same number of generations' },
  predict: 'Predict: what will happen to the percentage of resistant bacteria if the antibiotic is used again and again?',
  method: ['Select “With antibiotic” and record the percentage resistant for each generation.', 'Select “Without antibiotic” and do the same.', 'Plot both on the same graph.'],
  need: (inv) => !!inv.withAb && !!inv.withoutAb,
  needText: 'Run the model with and without the antibiotic.',
  model(app, inv, save) {
    const out = h('div', {});
    const draw = () => {
      out.innerHTML = '';
      const runs = [inv.withAb && ['With antibiotic', resistanceSelection({ generations: 8, antibiotic: true })], inv.withoutAb && ['Without antibiotic', resistanceSelection({ generations: 8, antibiotic: false })]].filter(Boolean);
      if (!runs.length) return;
      out.append(h('div', { html: tableHTML(['Generation', ...runs.map(([n]) => `${n}: % resistant`)], runs[0][1].map((row, i) => [row.gen, ...runs.map(([, rr]) => rr[i].pctResistant)]), 'Percentage of bacteria that are resistant (simulated)') }));
      out.append(h('div', { html: lineChartSVG({ title: 'Percentage resistant against generation', series: runs.map(([name, rr], k) => ({ name, ...LINE2[k], points: rr.map(x => [x.gen, x.pctResistant]) })), xMax: 8, xStep: 1, xLabel: 'Generation', yMax: 100, yStep: 20, yLabel: 'Percentage resistant', markers: true }) }));
    };
    draw();
    return h('div', {}, h('div', { class: 'ec-row' }, h('button', { class: 'btn primary small', onclick: () => { save({ withAb: true }); draw(); } }, 'With antibiotic'), h('button', { class: 'btn small', onclick: () => { save({ withoutAb: true }); draw(); } }, 'Without antibiotic')), out);
  },
  qs: [
    { id: 'inv4_q1', type: 'mcq', ao: 'AO3', marks: 1, prompt: 'What happens to the percentage of resistant bacteria when the antibiotic is used each generation?',
      options: [o('It rises until almost all the bacteria are resistant', 1, 'Correct.'), o('It falls to zero', 0, 'The susceptible ones are killed, not the resistant ones.'), o('It stays at 1 %', 0, 'Look at the table.'), o('It rises, then all the bacteria die', 0, 'The resistant ones survive and reproduce.')] },
    { id: 'inv4_q2', type: 'order', ao: 'AO1', marks: 2, prompt: 'Put the stages of the development of resistance in order.',
      items: ['A random mutation makes a bacterium resistant', 'The antibiotic kills the susceptible bacteria', 'The resistant bacteria survive and reproduce', 'Their offspring inherit the resistance', 'The population of the resistant strain rises'] },
    { id: 'inv4_calc', type: 'calc', ao: 'AO2', marks: 1, cmd: 'Calculate', prompt: (() => { const rr = resistanceSelection({ generations: 8, antibiotic: true }); return `With the antibiotic, ${rr[2].pctResistant} % were resistant at generation 2 and ${rr[4].pctResistant} % at generation 4. Calculate the increase in percentage points.`; })(),
      answer: (() => { const rr = resistanceSelection({ generations: 8, antibiotic: true }); return r(rr[4].pctResistant - rr[2].pctResistant); })(), abs: 0.15, unit: 'percentage points', solution: ['generation 4 value − generation 2 value'] },
    { id: 'inv4_q3', type: 'short', ao: 'AO3', marks: 3, cmd: 'Evaluate', prompt: 'Use your results to explain why doctors are asked not to prescribe antibiotics for non-serious or viral infections. (3 marks)',
      points: ['Every use of an antibiotic kills susceptible bacteria and leaves resistant ones', 'Resistant bacteria then reproduce, so resistance becomes more common (natural selection)', 'Antibiotics have no effect on viruses, so using them for viral infections gives no benefit but still selects for resistance', 'Without the antibiotic, resistance does not increase (in the model it falls slightly)'] }
  ],
  conclusion: 'Write a conclusion describing how using the antibiotic changes the population, and explain it in terms of natural selection.',
  limits: ['The population is fixed at 10 000 bacteria; real populations grow and shrink.', 'Resistance is all-or-nothing and the kill fractions are fixed.', 'In the body the immune system also kills bacteria; the model ignores it.', 'All data are simulated.']
};

// ------------------------------------------------------------------------------------------------ 5 · clinical trials
const INV5 = {
  id: 'trial', aim: 'To find out how the design of a clinical trial (placebo, double-blind, random allocation) affects the result for a new drug.',
  vars: { iv: 'Trial design: placebo or no treatment; blinded or not; random or non-random allocation', dv: 'Difference in the percentage of patients who recover (drug group − comparison group)', cv: 'Number of patients (100 per group); the same drug; the same illness' },
  predict: 'Predict: will removing the placebo or the blinding make the drug look better or worse than it really is?',
  method: ['Run the fair design: placebo, double-blind, random allocation.', 'Then change ONE feature at a time and run again.', 'Compare the difference between the groups each time. (The drug’s true effect in the model is +20 percentage points.)'],
  need: (inv) => Object.keys(inv.rows || {}).length >= 3 && !!(inv.rows || {}).fair,
  needText: 'Run the fair design and at least two other designs.',
  model(app, inv, save) {
    const opts = { usePlacebo: true, blinded: true, randomised: true };
    const tbl = h('div', {});
    const key = () => (opts.usePlacebo && opts.blinded && opts.randomised) ? 'fair' : `${opts.usePlacebo ? 'P' : 'noP'}-${opts.blinded ? 'B' : 'noB'}-${opts.randomised ? 'R' : 'noR'}`;
    const desc = (k) => k === 'fair' ? 'Placebo · double-blind · random' : k.replace('noP', 'no placebo').replace('noB', 'not blind').replace('noR', 'not random').replace(/-P\b|^P-/, 'placebo-').replace(/-B\b/, '-blind').replace(/-R$/, '-random');
    const show = () => { const rows = inv.rows || {}; tbl.innerHTML = tableHTML(['Design', 'Drug group recovered / %', 'Comparison group recovered / %', 'Difference / percentage points', 'Side effects: drug / comparison'], Object.keys(rows).map(k => [desc(k), rows[k].a, rows[k].b, rows[k].diff, `${rows[k].advA} / ${rows[k].advB}`]), 'Results (simulated)'); };
    const chk = (label, k) => { const c = h('input', { type: 'checkbox', checked: '' }); c.addEventListener('change', () => { opts[k] = c.checked; }); return h('label', { class: 'small' }, c, ' ', label); };
    const run = h('button', { class: 'btn primary small', onclick: () => { const t = clinicalTrial({ ...opts }); save({ rows: { ...(inv.rows || {}), [key()]: { a: t.groups[0].pct, b: t.groups[1].pct, diff: t.difference, advA: t.groups[0].adverse, advB: t.groups[1].adverse } } }); show(); } }, 'Run trial');
    show();
    return h('div', {}, h('div', { class: 'ec-row' }, chk('Comparison group gets a placebo', 'usePlacebo'), chk('Double-blind', 'blinded'), chk('Random allocation', 'randomised'), run), tbl);
  },
  qs: [
    { id: 'inv5_q1', type: 'mcq', ao: 'AO3', marks: 1, prompt: 'Why is a placebo given to the comparison group?',
      options: [o('Some patients improve just because they think they are being treated; a placebo shows how big that effect is', 1, 'Correct.'), o('To make the comparison group ill', 0, 'No.'), o('Because the placebo contains a small amount of the drug', 0, 'A placebo contains no drug.'), o('To test for side effects of the drug', 0, 'Side effects of the drug are measured in the drug group.')] },
    { id: 'inv5_q2', type: 'mcq', ao: 'AO3', marks: 1, prompt: 'In a double-blind trial, who knows which patients receive the drug?',
      options: [o('Neither the doctors nor the patients, until the trial is complete', 1, 'Correct.'), o('Only the doctors', 0, 'That is single-blind.'), o('Only the patients', 0, 'No.'), o('Everybody', 0, 'That is an open trial.')] },
    { id: 'inv5_calc', type: 'calc', ao: 'AO2', marks: 1, cmd: 'Calculate', prompt: 'In a trial, 65 of 100 patients given the drug recovered and 44 of 100 given the placebo recovered. Calculate the difference in percentage recovered.', answer: 21, abs: 0.05, unit: 'percentage points', solution: ['65 % − 44 % = 21 percentage points'] },
    { id: 'inv5_q3', type: 'short', ao: 'AO3', marks: 3, cmd: 'Evaluate', prompt: 'Use your results to evaluate why new drugs are tested in double-blind, randomised trials with a placebo. (3 marks)',
      points: ['Without a placebo, the drug group may improve partly because of the placebo effect, so the drug looks better than it is', 'If doctors know who had the drug, their judgement can bias the results', 'Non-random allocation can put healthier/younger patients in one group', 'The fair design gives the closest result to the drug’s true effect / results are valid'] }
  ],
  conclusion: 'Write a conclusion: which design gave the most trustworthy result, and why?',
  limits: ['The true effect of the drug is set in the model (+20 points); in a real trial it is unknown.', 'One trial of 100 patients per group; real trials are repeated and peer reviewed.', 'Preclinical testing (cells, tissues, animals) and dose-finding are not modelled.', 'All data are simulated for fictional patients.']
};

export const INVS = { transmission: INV1, response: INV2, coverage: INV3, resistance: INV4, trial: INV5 };

/** finished when: data requirement met, a conclusion written, and every question that counts on this pathway answered */
export function invComplete(d, id) {
  const I = INVS[id]; if (!I) return false;
  const inv = d.investigations[id] || {}, pw = pathwayOf(d);
  return I.need(inv) && (inv.conclusion || '').trim().length > 15 && I.qs.filter(q => questionCounts(q, pw)).every(q => d.answers[q.id]?.done);
}

export function openInvestigation(app, id) {
  const I = INVS[id]; if (!I) return null;
  app.nav.exitLock();
  const store = app.store, inv = store.inv(id);
  const status = h('p', { class: 'small inv-status', role: 'status', 'aria-live': 'polite' });
  const check = () => {
    const d = store.data;
    if (invComplete(d, id) && !invDone(d, id)) { store.setInv(id, { done: true }); toast(`${INV_NAMES[id]} complete ✓`, 'info', 3500); }
    const cur = store.inv(id);
    status.textContent = invDone(d, id) ? 'Investigation complete ✓' : `To complete: ${[I.need(cur) ? null : I.needText, (cur.conclusion || '').trim().length > 15 ? null : 'write a conclusion', I.qs.filter(q => questionCounts(q, pathwayOf(d))).every(q => d.answers[q.id]?.done) ? null : 'answer the analysis questions'].filter(Boolean).join(' · ')}`;
  };
  const save = (patch) => { Object.assign(inv, patch); store.setInv(id, patch); check(); };
  const pred = h('textarea', { rows: 2, 'aria-label': 'Your prediction', placeholder: 'My prediction… because…' }); pred.value = inv.prediction || '';
  autosave(pred, (v) => save({ prediction: v }));
  const concl = h('textarea', { rows: 3, 'aria-label': 'Your conclusion', placeholder: 'My results show that… This is because…' }); concl.value = inv.conclusion || '';
  autosave(concl, (v) => save({ conclusion: v }));
  const evalTa = h('textarea', { rows: 2, 'aria-label': 'Your evaluation', placeholder: 'One limitation of this virtual investigation is…' }); evalTa.value = inv.evaluation || '';
  autosave(evalTa, (v) => save({ evaluation: v }));
  const optional = !expeditionOf(store.data).investigations.includes(id);
  const content = h('div', { class: 'inv' },
    h('p', { class: 'inv-badge small' }, h('strong', {}, 'Virtual investigation'), ' – a simulation using the expedition’s infection model. It is NOT an AQA required practical (topic 4.3 has none). All data are simulated. ', optional ? 'Optional in your current expedition.' : ''),
    h('section', {}, h('h3', {}, 'Aim'), h('p', {}, I.aim)),
    h('section', {}, h('h3', {}, 'Variables'), h('ul', { class: 'small' }, h('li', {}, h('strong', {}, 'Independent: '), I.vars.iv), h('li', {}, h('strong', {}, 'Dependent: '), I.vars.dv), h('li', {}, h('strong', {}, 'Control: '), I.vars.cv))),
    h('section', {}, h('h3', {}, 'Prediction'), h('label', { class: 'small' }, I.predict), pred),
    h('section', {}, h('h3', {}, 'Method'), h('ol', { class: 'small' }, I.method.map(m => h('li', {}, m)))),
    h('section', { class: 'card' }, h('h3', {}, 'Results'), I.model(app, inv, save)),
    h('section', {}, h('h3', {}, 'Analysis'), ...I.qs.map(q => h('div', { class: questionCounts(q, pathwayOf(store.data)) ? '' : 'optional-q' }, renderQuestion(q, store, { onDone: check })))),
    h('section', {}, h('h3', {}, 'Conclusion'), h('label', { class: 'small' }, I.conclusion), concl),
    h('section', {}, h('h3', {}, 'Evaluation'), h('h4', {}, 'Limits of this model'), h('p', { class: 'small' }, 'Limitations of this virtual investigation:'), h('ul', { class: 'small' }, I.limits.map(l => h('li', {}, l))), h('label', { class: 'small' }, 'Your evaluation (optional): how could the investigation or the model be improved?'), evalTa),
    status);
  check();
  return openModal({ title: INV_NAMES[id], wide: true, className: 'xwide', content });
}

export function openInvestigationMenu(app) {
  app.nav.exitLock();
  const d = app.store.data, ex = expeditionOf(d);
  let m;
  const item = (id, desc) => h('button', { class: 'station-btn', onclick: () => { m.close(); openInvestigation(app, id); } },
    h('span', {}, h('strong', {}, INV_NAMES[id], invDone(d, id) ? ' ✓' : ''), h('br'), h('span', { class: 'small muted' }, desc, ex.investigations.includes(id) ? '' : ' · optional in this expedition')));
  m = openModal({ title: 'Investigations', wide: true, content: h('div', {},
    h('p', { class: 'small muted' }, 'Five VIRTUAL investigations. None is an AQA required practical. All results come from the same infection model as the tracker and the 3D scenes, for fictional people.'),
    h('div', { class: 'station-grid' },
      item('transmission', 'KS3: how contacts affect the spread of a disease in a simulated town'), item('response', 'Primary and secondary antibody responses (MS 4a)'),
      item('coverage', 'Vaccination coverage and how many are infected; repeats (WS 3.5)'), item('resistance', 'Natural selection of antibiotic-resistant bacteria'),
      item('trial', 'Placebos, double-blind and random allocation in a clinical trial (WS 2.2)'))) });
}
export { INVESTIGATIONS };
