import { h, openModal, toast, autosave } from './dom.js';
import { renderQuestion } from './quiz.js';
import { boylePressure, diffusionRate, labReading, simulateSession, oxygenDebt, recoveryTime, steady, yeastCO2, LUNG_VOLUMES, VC, TLC, cubeSAV, REACTIONS } from '../sim/respiration.js';
import { lineChartSVG, barChartSVG, tableHTML, LINE2 } from '../content/figures.js';
import { EXCHANGE_QUESTIONS } from '../content/questions.js';
import { questionCounts, pathwayOf } from '../content/curriculum.js';
import { INV_NAMES, INVESTIGATIONS, invDone } from '../core/progress.js';
import { expeditionOf } from '../content/expeditions.js';

// Six VIRTUAL investigations and one comparison activity. None is an AQA required practical: GCSE topic 4.4.2 has no
// required practical (the yeast investigation resembles a common class practical, but it is run here as a simulation).
// Each follows the same structure – aim, variables, prediction, method, results from the shared respiration model,
// analysis, conclusion, evaluation and the limits of the model – and is assessed with objective questions plus
// self-assessed written answers (no keyword marking).
const o = (t, ok, fb) => ({ t, ok: !!ok, fb });
const r = (x, dp = 1) => Math.round(x * 10 ** dp) / 10 ** dp;
/** seeded random numbers, so every pupil's "measurement variation" is reproducible (and testable) */
export function seeded(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const sortedKeys = (rows) => Object.keys(rows || {}).map(Number).sort((a, b) => a - b);
const slider = (label, min, max, step, value, unit, onInput) => {
  const lbl = h('span', { class: 'ec-val' }, `${value}${unit}`);
  const s = h('input', { type: 'range', min, max, step, value, 'aria-label': label });
  s.addEventListener('input', () => { lbl.textContent = `${s.value}${unit}`; onInput(Number(s.value)); });
  return h('div', { class: 'ec-row' }, h('label', { class: 'small' }, label, ' ', lbl), s);
};

// ------------------------------------------------------------------------------------------------ 1 · modelling ventilation (KS3)
export const SYRINGE_V0 = 50; // cm³ of air sealed in the model chest
const INV1 = {
  id: 'ventilation', aim: 'KS3: to use a model chest (a sealed syringe, like the bell-jar model) to find out how changing the volume of the chest changes the pressure of the air inside – and so which way air moves.',
  vars: { iv: 'Volume of the sealed model chest (cm³)', dv: 'Pressure of the air inside (kPa); which way air would flow if the outlet were opened', cv: 'The amount of air sealed inside (50 cm³ at 101.3 kPa); temperature; outside air pressure (101.3 kPa)' },
  predict: 'Predict: what will happen to the pressure inside the model chest when you make its volume bigger, like the chest when you breathe in?',
  method: ['Seal 50 cm³ of air in the model chest (the outlet is closed).', 'Pull the plunger (like the diaphragm moving down) or push it in, to set a new volume.', 'Select “Record” to measure the pressure inside.', 'Record the pressure at FIVE or more different volumes between 30 and 100 cm³.', 'Then open the outlet and watch which way the air moves.'],
  need: (inv) => sortedKeys(inv.rows).length >= 5 && !!inv.opened,
  needText: 'Record at least five volumes and open the outlet once.',
  model(app, inv, save) {
    let v = 50;
    const out = h('p', { class: 'small', role: 'status', 'aria-live': 'polite' }), tbl = h('div', {}), graph = h('div', {}), pic = h('div', { class: 'inv-pic' });
    const show = () => {
      const P = boylePressure(SYRINGE_V0, v), d = P - 101.3;
      out.textContent = `Volume ${v} cm³ · pressure inside ${r(P)} kPa (outside 101.3 kPa). ${Math.abs(d) < 0.05 ? 'Pressures are equal – no air would move.' : d < 0 ? 'Pressure inside is LOWER than outside – if the outlet were opened, air would be pushed IN.' : 'Pressure inside is HIGHER than outside – if the outlet were opened, air would be pushed OUT.'}`;
      const w = 60 + v * 2.2;
      pic.innerHTML = `<svg viewBox="0 0 340 90" width="340" height="90" role="img" aria-label="Model chest: a syringe holding ${v} cm³ of air"><rect x="20" y="25" width="250" height="40" rx="4" fill="none" stroke="#9fb3c8" stroke-width="2"/><rect x="20" y="27" width="${w - 20}" height="36" fill="${d < 0 ? '#cfe6ff' : '#ffe1cf'}" opacity=".7"/><rect x="${w}" y="22" width="8" height="46" fill="#5a6b7d"/><rect x="${w + 8}" y="41" width="${330 - w}" height="8" fill="#5a6b7d"/><text x="26" y="18" font-size="12" fill="currentColor">${r(P)} kPa inside</text><text x="${Math.min(w - 64, 200)}" y="84" font-size="12" fill="currentColor">${v} cm³</text></svg>`;
      const rows = inv.rows || {};
      tbl.innerHTML = tableHTML(['Volume / cm³', 'Pressure inside / kPa', 'Compared with outside', 'Air would move…'], sortedKeys(rows).map(k => [k, rows[k], rows[k] < 101.25 ? 'lower' : rows[k] > 101.35 ? 'higher' : 'equal', rows[k] < 101.25 ? 'in' : rows[k] > 101.35 ? 'out' : 'no movement']), 'Your results');
      const pts = sortedKeys(rows).map(k => [k, rows[k]]);
      graph.innerHTML = pts.length > 1 ? lineChartSVG({ title: 'Pressure inside the model chest against its volume', series: [{ name: 'Pressure', ...LINE2[0], points: pts }], xMin: 30, xMax: 100, xStep: 10, xLabel: 'Volume of the model chest / cm³', yLabel: 'Pressure / kPa', yMin: 40, yMax: 180, yStep: 20, band: [100.3, 102.3, 'outside air pressure'], markers: true }) : '';
    };
    const opened = h('p', { class: 'small' });
    const open = h('button', { class: 'btn small', onclick: () => {
      const P = boylePressure(SYRINGE_V0, v);
      opened.textContent = Math.abs(P - 101.3) < 0.05 ? 'Outlet opened: the pressures were already equal, so no air moved. Try again at a different volume.' : P < 101.3 ? `Outlet opened: air rushed IN until the pressure inside was 101.3 kPa again – just as air enters the lungs when the chest volume increases.` : 'Outlet opened: air was pushed OUT until the pressure inside was 101.3 kPa again – just as air leaves the lungs when the chest volume decreases.';
      if (Math.abs(P - 101.3) >= 0.05) save({ opened: true });
    } }, 'Open the outlet');
    const rec = h('button', { class: 'btn primary small', onclick: () => { save({ rows: { ...(inv.rows || {}), [v]: r(boylePressure(SYRINGE_V0, v)) } }); show(); } }, 'Record');
    show();
    return h('div', {}, slider('Volume of the model chest, cm³', 30, 100, 5, v, ' cm³', (x) => { v = x; show(); }), pic, h('div', { class: 'ec-row' }, rec, open), out, opened, tbl, graph);
  },
  qs: [
    { id: 'inv1_q1', type: 'mcq', ao: 'AO3', marks: 1, prompt: 'KS3: which statement describes the pattern in your results?',
      options: [o('As the volume increases, the pressure inside decreases', 1, 'Correct – the same amount of air spreads out into a bigger space.'), o('As the volume increases, the pressure inside increases', 0, 'Look at your table again.'), o('The volume has no effect on the pressure', 0, 'The pressure changed a lot.'), o('The pressure only changes when the outlet is open', 0, 'It changed while the outlet was closed.')] },
    { id: 'inv1_q2', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'KS3: in the real chest, what plays the part of pulling the plunger out?',
      options: [o('The diaphragm contracting and flattening, and the intercostal muscles moving the ribs up and out', 1, 'Correct – both increase the volume of the chest.'), o('The lungs sucking air in', 0, 'Lungs have no muscle to do this: they follow the chest wall.'), o('The heart beating', 0, 'The heart pumps blood, not air.'), o('Air pushing the ribs outwards', 0, 'The muscles move first; the air follows.')] },
    { id: 'inv1_calc', type: 'calc', ao: 'AO2', marks: 1, cmd: 'Calculate', prompt: 'The model chest holds 50 cm³ of air at 101.3 kPa. The volume is increased to 80 cm³ with the outlet closed. The pressure × volume stays the same. Calculate the new pressure. Give your answer to 1 decimal place.', answer: r(boylePressure(50, 80)), abs: 0.15, unit: 'kPa', solution: ['101.3 × 50 = new pressure × 80', 'new pressure = 5065 ÷ 80 = 63.3 kPa'] },
    { id: 'inv1_eval', type: 'short', ao: 'AO3', marks: 2, cmd: 'Evaluate', prompt: 'KS3: give TWO ways in which this model (or the bell-jar model) is different from a real chest. (2 marks)',
      points: ['A real chest has ribs and intercostal muscles that also move; the model has only one moving part', 'The real chest wall is not rigid / the real diaphragm is a dome-shaped muscle, not a plunger or rubber sheet', 'Real lungs are not balloons: they are millions of alveoli and stay attached to the chest wall (pleural membranes)', 'The real change in pressure is very small (less than 1 kPa) because air flows in as the chest expands'] }
  ],
  conclusion: 'KS3: write a conclusion: how does changing the volume of the chest make air move in and out?',
  limits: ['A sealed syringe exaggerates the pressure change: in a real breath the outlet (the airway) is open, so air flows in as the volume rises and the pressure falls by less than 1 kPa (the 3D breathing scene shows this).', 'The model assumes the temperature stays the same (Boyle’s law).', 'It has one moving part; the real chest has the diaphragm AND the intercostal muscles and ribs.', 'Real lungs are elastic and recoil when the muscles relax – that is why quiet breathing out needs no muscle contraction.']
};

// ------------------------------------------------------------------------------------------------ 2 · alveolar diffusion
export const DIFF_CASES = [
  { id: 'normal', name: 'Healthy lung at rest', area: 1, distance: 1, gradient: 1 },
  { id: 'exercise', name: 'Exercise (blood returning with less O₂ – steeper gradient)', area: 1, distance: 1, gradient: 1.6 },
  { id: 'emphysema', name: 'Emphysema (alveolar walls broken down)', area: 0.4, distance: 1, gradient: 1 },
  { id: 'fibrosis', name: 'Thickened barrier (e.g. fluid or scar tissue)', area: 1, distance: 2.5, gradient: 1 },
  { id: 'altitude', name: 'High altitude (less O₂ in each breath)', area: 1, distance: 1, gradient: 0.65 }
];
const INV2 = {
  id: 'diffusion', aim: 'To find out how the surface area, the distance and the concentration gradient affect the rate of diffusion of oxygen from the alveoli into the blood.',
  vars: { iv: 'Surface area, diffusion distance or concentration difference (change ONE at a time)', dv: 'Rate of oxygen diffusion (relative to a healthy lung at rest = 1)', cv: 'The other two factors, kept at their normal values; temperature' },
  predict: 'Predict: what will happen to the rate of diffusion if the barrier between the air and the blood becomes twice as thick?',
  method: ['Change ONE factor using its slider and keep the others at 1 (normal).', 'Select “Record” to measure the relative rate of diffusion.', 'Record at least FIVE results, including at least two for each factor you test.', 'Then test the five lung situations below and explain each one.'],
  need: (inv) => Object.keys(inv.rows || {}).length >= 5 && (inv.cases || []).length >= 3,
  needText: 'Record at least five results and test at least three lung situations.',
  model(app, inv, save) {
    const f = { area: 1, distance: 1, gradient: 1 };
    const out = h('p', { class: 'small', role: 'status', 'aria-live': 'polite' }), tbl = h('div', {}), bars = h('div', {}), caseOut = h('div', {});
    const key = () => `${f.area}|${f.distance}|${f.gradient}`;
    const show = () => {
      const rate = diffusionRate(f);
      out.textContent = `Surface area ×${f.area} · distance ×${f.distance} · concentration difference ×${f.gradient} → rate of diffusion ×${r(rate, 2)} (healthy lung at rest = 1).`;
      const rows = inv.rows || {};
      tbl.innerHTML = tableHTML(['Surface area', 'Distance', 'Concentration difference', 'Relative rate'], Object.keys(rows).map(k => [...k.split('|'), rows[k]]), 'Your results (relative to normal = 1)');
    };
    const drawCases = () => {
      const done = new Set(inv.cases || []);
      caseOut.innerHTML = '';
      caseOut.append(h('div', { class: 'station-grid' }, DIFF_CASES.map(c => h('button', { class: 'station-btn', 'aria-pressed': String(done.has(c.id)), onclick: () => { save({ cases: [...new Set([...(inv.cases || []), c.id])] }); drawCases(); } },
        h('span', {}, h('strong', {}, c.name, done.has(c.id) ? ' ✓' : ''), h('br'), h('span', { class: 'small muted' }, done.has(c.id) ? `area ×${c.area}, distance ×${c.distance}, difference ×${c.gradient} → rate ×${r(diffusionRate(c), 2)}` : 'Select to test'))))));
      const tested = DIFF_CASES.filter(c => done.has(c.id));
      bars.innerHTML = tested.length ? barChartSVG({ title: 'Relative rate of oxygen diffusion', groups: tested.map(c => ({ label: c.id, values: [r(diffusionRate(c), 2)] })), series: [{ name: 'Relative rate (healthy at rest = 1)', colour: '#338ced' }], yMax: 2, yStep: 0.5, yLabel: 'Relative rate' }) : '';
    };
    const rec = h('button', { class: 'btn primary small', onclick: () => { save({ rows: { ...(inv.rows || {}), [key()]: r(diffusionRate(f), 2) } }); show(); } }, 'Record');
    show(); drawCases();
    return h('div', {},
      slider('Surface area (× normal)', 0.25, 2, 0.25, 1, '', (x) => { f.area = x; show(); }),
      slider('Diffusion distance (× normal)', 0.5, 4, 0.5, 1, '', (x) => { f.distance = x; show(); }),
      slider('Concentration difference (× normal)', 0.25, 2, 0.25, 1, '', (x) => { f.gradient = x; show(); }),
      rec, out, tbl, h('h4', {}, 'Lung situations'), caseOut, bars);
  },
  qs: [
    { id: 'inv2_q1', type: 'mcq', ao: 'AO3', marks: 1, prompt: 'What happened to the rate of diffusion when you doubled the distance and kept everything else normal?',
      options: [o('It halved', 1, 'Correct – rate ∝ 1 ÷ distance.'), o('It doubled', 0, 'A longer distance slows diffusion.'), o('It did not change', 0, 'Check your table.'), o('It fell to zero', 0, 'Diffusion still happens, just more slowly.')] },
    { id: 'inv2_calc', type: 'calc', ao: 'AO2', marks: 1, cmd: 'Calculate', prompt: 'In the model, rate ∝ surface area × concentration difference ÷ distance. A disease halves the surface area AND doubles the distance. Calculate the new rate as a fraction of normal (give a decimal).', answer: 0.25, abs: 0.005, unit: '× normal', solution: ['rate = 0.5 × 1 ÷ 2', '= 0.25 (a quarter of normal)'] },
    { id: 'inv2_sav', type: 'calc', ao: 'AO2', marks: 1, cmd: 'Calculate', prompt: 'A cube-shaped cell model has sides of 4 cm. Calculate its surface area to volume ratio (give the answer as a number : 1).', answer: cubeSAV(4), abs: 0.01, unit: ': 1', solution: ['surface area = 6 × 4 × 4 = 96 cm²', 'volume = 4 × 4 × 4 = 64 cm³', 'ratio = 96 ÷ 64 = 1.5 : 1'] },
    { id: 'inv2_q2', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'People with emphysema are often breathless. Use your results to explain why.',
      options: [o('Broken-down alveolar walls reduce the surface area, so less oxygen diffuses into the blood each minute', 1, 'Correct.'), o('Their alveoli are thinner, so diffusion is too fast', 0, 'Emphysema reduces the AREA.'), o('Their blood carries no oxygen', 0, 'It still carries some, but less is absorbed.'), o('Their lungs make carbon dioxide', 0, 'CO₂ is made by respiration in cells.')] },
    { id: 'inv2_eval', type: 'short', ao: 'AO3', marks: 2, cmd: 'Explain', prompt: 'Explain why breathing (ventilation) and blood flow are BOTH needed to keep the rate of diffusion high in the lungs. (2 marks)',
      points: ['Breathing brings fresh air with a high oxygen concentration into the alveoli / removes carbon dioxide', 'Blood flow carries oxygenated blood away and brings deoxygenated blood', 'Together these keep a steep concentration gradient'] }
  ],
  conclusion: 'Write a conclusion: how do surface area, distance and concentration difference affect the rate of diffusion? Use numbers from your results.',
  limits: ['The model uses a simplified rule (rate ∝ area × difference ÷ distance) in relative units; real rates also depend on the gas, temperature and blood flow.', 'Factors are changed one at a time; in real disease several change together.', 'At rest, real blood is fully loaded with O₂ well before it leaves the capillary, so a small fall in diffusion rate may cause no symptoms until exercise.']
};

// ------------------------------------------------------------------------------------------------ 3 · the effect of exercise
export const EX_LEVELS = ['rest', 'light', 'moderate', 'vigorous'];
const EX_NAMES = { rest: 'Rest', light: 'Light', moderate: 'Moderate', vigorous: 'Vigorous' };
/** three repeat readings of heart rate and breathing rate at each level; one deliberate anomaly (light exercise, repeat 2) */
export function inv3Data(seed = 11) {
  const rnd = seeded(seed);
  return EX_LEVELS.map(id => {
    const L = labReading(id);
    const hr = [0, 1, 2].map(() => Math.round(L.hr * (1 + (rnd() - 0.5) * 0.06)));
    const br = [0, 1, 2].map(() => Math.round(L.br * (1 + (rnd() - 0.5) * 0.1)));
    if (id === 'light') hr[1] = Math.round(L.hr * 1.45); // e.g. the pulse was counted for too long
    return { id, hr, br, tv: r(L.tv, 1), trueHr: L.hr };
  });
}
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const INV3 = {
  id: 'exercise', aim: 'To find out how the intensity of exercise affects heart rate and breathing rate.',
  vars: { iv: 'Intensity of exercise (rest, light, moderate, vigorous)', dv: 'Heart rate (beats per minute) and breathing rate (breaths per minute)', cv: 'The same (fictional) person; 5 minutes at each intensity before measuring; same type of exercise; same room temperature' },
  predict: 'Predict: how will heart rate and breathing rate change as the exercise gets harder? Explain why.',
  method: ['For each intensity, select “Measure” to take three repeat readings after 5 minutes of exercise.', 'Check the repeats and mark any anomalous result.', 'Calculate the mean for each intensity, leaving out anomalies.', 'Plot the means on a bar chart.'],
  need: (inv) => (inv.measured || []).length >= 4,
  needText: 'Measure all four intensities.',
  model(app, inv, save) {
    const data = inv3Data();
    const box = h('div', {});
    const draw = () => {
      const m = new Set(inv.measured || []), an = inv.anom || {};
      box.innerHTML = '';
      const cell = (row, j) => {
        const k = `${row.id}:${j}`, marked = !!an[k];
        return h('td', {}, m.has(row.id) ? h('button', { class: `chip-btn ${marked ? 'anom' : ''}`, title: 'Select to mark or unmark as anomalous', 'aria-pressed': String(marked), 'aria-label': `${EX_NAMES[row.id]} heart rate repeat ${j + 1}: ${row.hr[j]}${marked ? ', marked anomalous' : ''}`, onclick: () => { save({ anom: { ...an, [k]: !marked } }); draw(); } }, String(row.hr[j])) : '–');
      };
      const hrMean = (row) => { const used = row.hr.filter((_, j) => !an[`${row.id}:${j}`]); return used.length ? mean(used) : null; };
      box.append(h('table', { class: 'data small' }, h('caption', {}, 'Heart rate / beats per minute (virtual results) and breathing rate'),
        h('thead', {}, h('tr', {}, ...['Intensity', 'HR repeat 1', 'HR repeat 2', 'HR repeat 3', 'Mean HR', 'Mean breathing rate / per min', ''].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, data.map(row => h('tr', {}, h('th', { scope: 'row' }, EX_NAMES[row.id]), cell(row, 0), cell(row, 1), cell(row, 2),
          h('td', {}, m.has(row.id) && hrMean(row) != null ? hrMean(row).toFixed(0) : '–'),
          h('td', {}, m.has(row.id) ? mean(row.br).toFixed(0) : '–'),
          h('td', {}, m.has(row.id) ? '' : h('button', { class: 'btn small primary', onclick: () => { save({ measured: [...m, row.id] }); draw(); } }, 'Measure')))))),
        h('p', { class: 'small muted' }, 'Select a heart-rate value to mark it as anomalous; it is then left out of the mean.'));
      const shown = data.filter(row => m.has(row.id));
      if (shown.length) box.append(h('div', { html: barChartSVG({ title: 'Mean heart rate and breathing rate at each intensity', groups: shown.map(row => ({ label: EX_NAMES[row.id], values: [r(hrMean(row) || 0, 0), r(mean(row.br), 0)] })), series: [{ name: 'Heart rate / beats per min', colour: '#e5484d' }, { name: 'Breathing rate / breaths per min', colour: '#338ced' }], yMax: 200, yStep: 40, yLabel: 'Rate per minute' }) }));
    };
    draw();
    return box;
  },
  qs: [
    { id: 'inv3_q1', type: 'mcq', ao: 'AO3', marks: 1, prompt: 'Describe the pattern in your results.',
      options: [o('As exercise intensity increases, both heart rate and breathing rate increase', 1, 'Correct.'), o('Heart rate increases but breathing rate stays the same', 0, 'Look at the breathing-rate column.'), o('Both rates decrease with harder exercise', 0, 'They increase.'), o('Only vigorous exercise changes the rates', 0, 'Light exercise already increases them.')] },
    { id: 'inv3_anom', type: 'mcq', ao: 'AO3', marks: 1, prompt: 'Which heart-rate result is anomalous, and what should you do with it?',
      options: [o('Repeat 2 for light exercise – it is much higher than the other two; leave it out of the mean', 1, 'Correct – then repeat the measurement if you can.'), o('All the vigorous results – they are the highest', 0, 'High, but they agree with each other.'), o('None: always include every result', 0, 'A result that does not fit the pattern of its repeats should be left out of the mean.'), o('Repeat 1 at rest', 0, 'It agrees with the other rest values.')] },
    { id: 'inv3_calc', type: 'calc', ao: 'AO2', marks: 1, cmd: 'Calculate', prompt: 'During vigorous exercise, a person takes 40 breaths per minute and each breath has a volume of 2.4 dm³. Calculate the volume of air breathed in per minute.', answer: 96, abs: 0.05, unit: 'dm³ per minute', solution: ['volume per minute = breaths per minute × volume of each breath', '= 40 × 2.4 = 96 dm³ per minute'] },
    { id: 'inv3_q2', type: 'short', ao: 'AO2', marks: 3, cmd: 'Explain', prompt: 'Explain why heart rate and breathing rate both increase during exercise. (3 marks)',
      points: ['Muscles contract more, so they need more energy', 'So the rate of (aerobic) respiration in muscle cells increases', 'More oxygen and glucose must be delivered / more carbon dioxide removed', 'Faster breathing (and deeper breaths) takes in more oxygen and removes more carbon dioxide; a faster heart rate increases blood flow to the muscles'] }
  ],
  conclusion: 'Write a conclusion that uses your mean values.',
  limits: ['Virtual results from one fictional person; the measurement variation and the anomaly are simulated.', 'Real people differ (fitness, age, size), so a real class would need many participants.', 'Readings are taken after 5 minutes; rates are still changing at the start of exercise.', 'The model links heart rate and breathing to oxygen demand only; in real life emotions and temperature also change them.']
};

// ------------------------------------------------------------------------------------------------ 4 · yeast fermentation
const INV4 = {
  id: 'yeast', aim: 'To find out how temperature affects the rate of anaerobic respiration (fermentation) in yeast.',
  vars: { iv: 'Temperature of the water bath (°C)', dv: 'Volume of carbon dioxide collected in a gas syringe in 10 minutes (cm³)', cv: 'Volume and concentration of yeast suspension; glucose concentration (5 %); time (10 minutes); no oxygen available (layer of oil)' },
  predict: 'Predict: how will the volume of carbon dioxide change as the temperature increases from 10 °C to 50 °C? Explain using what you know about enzymes.',
  method: ['Set the water-bath temperature and leave the tube for 5 minutes to reach that temperature.', 'Select “Record” to collect carbon dioxide in the gas syringe for 10 minutes.', 'Record results for at least FIVE temperatures between 5 and 50 °C.', 'Plot volume of CO₂ against temperature; find the optimum.', 'Optional: change the glucose concentration at a fixed temperature.'],
  need: (inv) => sortedKeys(inv.rows).length >= 5,
  needText: 'Record at least five temperatures (at 5 % glucose).',
  model(app, inv, save) {
    let T = 30, g = 5;
    const out = h('p', { class: 'small', role: 'status', 'aria-live': 'polite' }), tbl = h('div', {}), graph = h('div', {}), pic = h('div', { class: 'inv-pic' });
    const show = () => {
      const v = yeastCO2(T, g);
      out.textContent = `${T} °C, ${g} % glucose → ${r(v)} cm³ of carbon dioxide in 10 minutes (rate ${r(v / 10, 2)} cm³ per minute). ${T >= 45 ? 'At this temperature the enzymes in the yeast are being denatured.' : T <= 10 ? 'At low temperatures the enzymes work slowly (but are not denatured).' : ''}`;
      const fill = Math.min(1, v / 40);
      pic.innerHTML = `<svg viewBox="0 0 340 80" width="340" height="80" role="img" aria-label="Gas syringe holding ${r(v)} cm³ of carbon dioxide"><rect x="40" y="25" width="250" height="30" rx="4" fill="none" stroke="#9fb3c8" stroke-width="2"/><rect x="40" y="27" width="${250 * fill}" height="26" fill="#9fd7a8" opacity=".75"/><rect x="${40 + 250 * fill}" y="20" width="7" height="40" fill="#5a6b7d"/>${[0, 10, 20, 30, 40].map(k => `<line x1="${40 + k * 6.25}" y1="55" x2="${40 + k * 6.25}" y2="62" stroke="#9fb3c8"/><text x="${36 + k * 6.25}" y="74" font-size="10" fill="currentColor">${k}</text>`).join('')}<text x="40" y="16" font-size="12" fill="currentColor">Gas syringe / cm³</text></svg>`;
      const rows = inv.rows || {}, gr = inv.grows || {};
      tbl.innerHTML = tableHTML(['Temperature / °C', 'Volume of CO₂ in 10 min / cm³', 'Rate / cm³ per min'], sortedKeys(rows).map(k => [k, rows[k], r(rows[k] / 10, 2)]), 'Your results (5 % glucose)')
        + (Object.keys(gr).length ? tableHTML(['Glucose / %', 'Volume of CO₂ in 10 min at 30 °C / cm³'], sortedKeys(gr).map(k => [k, gr[k]]), 'Extension: glucose concentration') : '');
      const pts = sortedKeys(rows).map(k => [k, rows[k]]);
      graph.innerHTML = pts.length > 1 ? lineChartSVG({ title: 'Volume of carbon dioxide against temperature', series: [{ name: 'CO₂ in 10 minutes', ...LINE2[0], points: pts }], xMin: 0, xMax: 50, xStep: 10, xLabel: 'Temperature / °C', yLabel: 'CO₂ / cm³', yMin: 0, yMax: 40, yStep: 10, markers: true }) : '';
    };
    const rec = h('button', { class: 'btn primary small', onclick: () => {
      if (g === 5) save({ rows: { ...(inv.rows || {}), [T]: r(yeastCO2(T, 5)) } });
      else if (T === 30) save({ grows: { ...(inv.grows || {}), [g]: r(yeastCO2(30, g)) } });
      else { toast('To test glucose, set the temperature to 30 °C (keep temperature as a control variable).', 'info', 4000); return; }
      show();
    } }, 'Record');
    show();
    return h('div', {}, slider('Water-bath temperature, °C', 5, 50, 5, T, ' °C', (x) => { T = x; show(); }), slider('Glucose concentration, %', 0, 10, 1, g, ' %', (x) => { g = x; show(); }), pic, rec, out,
      h('p', { class: 'small muted' }, `Word equation: glucose → ethanol + carbon dioxide (${REACTIONS.ferment ? 'releases much less energy than aerobic respiration' : ''}).`), tbl, graph);
  },
  qs: [
    { id: 'inv4_q1', type: 'mcq', ao: 'AO3', marks: 1, prompt: 'Use your graph. What is the optimum temperature for fermentation in this yeast?',
      options: [o('About 35 °C', 1, 'Correct – the most CO₂ was produced at about 35 °C.'), o('50 °C – the highest temperature', 0, 'Almost no CO₂ was made at 50 °C.'), o('10 °C', 0, 'The rate was low at 10 °C.'), o('There is no optimum', 0, 'The volume rises then falls.')] },
    { id: 'inv4_q2', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'Why was almost no carbon dioxide produced at 50 °C?',
      options: [o('The enzymes controlling respiration were denatured – their active sites changed shape', 1, 'Correct.'), o('The yeast had used up all the glucose', 0, 'Glucose was the same at every temperature.'), o('The enzymes were killed', 0, 'Enzymes are not alive: they are denatured.'), o('Yeast respires aerobically at high temperatures', 0, 'No oxygen was available.')] },
    { id: 'inv4_calc', type: 'calc', ao: 'AO2', marks: 1, cmd: 'Calculate', prompt: `At 30 °C, ${r(yeastCO2(30, 5))} cm³ of carbon dioxide was collected in 10 minutes. Calculate the mean rate of carbon dioxide production in cm³ per minute.`, answer: r(r(yeastCO2(30, 5)) / 10, 2), abs: 0.01, unit: 'cm³ per minute', solution: [`rate = volume ÷ time = ${r(yeastCO2(30, 5))} ÷ 10 = ${r(r(yeastCO2(30, 5)) / 10, 2)} cm³ per minute`] },
    { id: 'inv4_q3', type: 'mcq', ao: 'AO1', marks: 1, prompt: 'Which are the products of anaerobic respiration in yeast?',
      options: [o('Ethanol and carbon dioxide', 1, 'Correct.'), o('Lactic acid only', 0, 'That is anaerobic respiration in muscle.'), o('Carbon dioxide and water', 0, 'Those are the products of aerobic respiration.'), o('Ethanol and oxygen', 0, 'Oxygen is not produced.')] },
    { id: 'inv4_eval', type: 'short', ao: 'AO3', marks: 2, cmd: 'Suggest', prompt: 'Suggest TWO improvements to make a real version of this investigation more accurate or repeatable. (2 marks)',
      points: ['Repeat each temperature (at least three times) and calculate a mean', 'Leave the yeast to reach the water-bath temperature before starting the timer / use a thermostatically controlled water bath', 'Use a gas syringe rather than counting bubbles (bubbles vary in size)', 'Cover the mixture with oil so that no oxygen reaches it (anaerobic conditions)'] }
  ],
  conclusion: 'Write a conclusion: how does temperature affect the rate of fermentation, and why?',
  limits: ['Values are model means with no measurement variation; a real gas syringe would show scatter between repeats.', 'The model has one fixed optimum (about 35 °C); different yeast strains differ.', 'Real yeast may still have some oxygen at the start, and some CO₂ dissolves in the liquid.', 'The model ignores the time the yeast needs to warm up or cool down.']
};

// ------------------------------------------------------------------------------------------------ 5 · oxygen debt and recovery
export const DEBT_LEVELS = { light: 0.3, moderate: 0.55, vigorous: 0.85 };
export function debtRun(id) {
  const s = simulateSession([{ w: 0, min: 2 }, { w: DEBT_LEVELS[id], min: 6 }, { w: 0, min: 24 }]);
  const d = oxygenDebt(s);
  return { s, debt: d, peakLac: Math.max(...s.map(x => x.lactate)), recovery: recoveryTime(s) };
}
const INV5 = {
  id: 'debt', aim: 'To find out how the intensity of exercise affects the oxygen debt, the lactic acid in the blood and the recovery time.',
  vars: { iv: 'Intensity of a 6-minute exercise session (light, moderate, vigorous)', dv: 'Oxygen debt (extra oxygen taken in during recovery, dm³); highest lactic acid concentration; recovery time of heart rate', cv: 'The same fictional person; 2 minutes of rest before; 6 minutes of exercise; 24 minutes of recovery' },
  predict: 'Predict: after which session will the oxygen debt be largest? Explain why.',
  method: ['Choose an intensity and select “Run session”.', 'Study the graphs of oxygen uptake and lactic acid against time.', 'Record the oxygen debt, the highest lactic acid concentration and the recovery time.', 'Run all three intensities and compare.'],
  need: (inv) => (inv.runs || []).length >= 3,
  needText: 'Run all three sessions.',
  model(app, inv, save) {
    let sel = 'vigorous';
    const box = h('div', {}), tbl = h('div', {});
    const drawTable = () => {
      const runs = inv.runs || [];
      tbl.innerHTML = tableHTML(['Session', 'Oxygen debt / dm³', 'Highest lactic acid / mmol per dm³', 'Heart-rate recovery time / min'], Object.keys(DEBT_LEVELS).filter(k => runs.includes(k)).map(k => { const R = debtRun(k); return [k, r(R.debt.total, 1), r(R.peakLac, 1), R.recovery == null ? '> 24' : r(R.recovery, 1)]; }), 'Your results');
    };
    const draw = () => {
      const R = debtRun(sel), rest = steady(0).vo2;
      box.innerHTML = '';
      box.append(h('div', { html: lineChartSVG({ title: `Oxygen uptake: ${sel} session (exercise from 2 to 8 minutes)`, series: [{ name: 'Oxygen uptake / dm³ per min', ...LINE2[0], points: R.s.filter((_, i) => i % 2 === 0).map(x => [x.t, r(x.vo2, 2)]) }, { name: 'Resting uptake', ...LINE2[1], points: [[0, rest], [32, rest]] }], xMin: 0, xMax: 32, xStep: 4, yMin: 0, yMax: 3, yStep: 0.5, yLabel: 'O₂ uptake / dm³ per min', band: { x0: 2, x1: 8, label: 'exercise' } }) }),
        h('div', { html: lineChartSVG({ title: 'Lactic acid in the blood', series: [{ name: 'Lactic acid / mmol per dm³', colour: '#e76624', dash: '', points: R.s.filter((_, i) => i % 2 === 0).map(x => [x.t, r(x.lactate, 2)]) }], xMin: 0, xMax: 32, xStep: 4, yMin: 0, yMax: 5, yStep: 1, yLabel: 'Lactic acid / mmol per dm³', band: { x0: 2, x1: 8, label: 'exercise' } }) }),
        h('p', { class: 'small' }, `Oxygen debt (area between the uptake curve and the resting line after exercise): ${r(R.debt.total, 1)} dm³ of O₂. Highest lactic acid: ${r(R.peakLac, 1)} mmol/dm³.`));
    };
    const pick = h('select', { 'aria-label': 'Exercise intensity for the session', onchange: (e) => { sel = e.target.value; draw(); } }, Object.keys(DEBT_LEVELS).map(k => h('option', { value: k, selected: k === sel }, `${k[0].toUpperCase()}${k.slice(1)} exercise`)));
    const run = h('button', { class: 'btn primary small', onclick: () => { save({ runs: [...new Set([...(inv.runs || []), sel])] }); draw(); drawTable(); } }, 'Run session');
    draw(); drawTable();
    return h('div', {}, h('div', { class: 'ec-row' }, pick, run), box, tbl);
  },
  qs: [
    { id: 'inv5_q1', type: 'mcq', ao: 'AO3', marks: 1, prompt: 'How did the intensity of exercise affect the oxygen debt?',
      options: [o('The more intense the exercise, the larger the oxygen debt', 1, 'Correct – vigorous exercise built up the most lactic acid.'), o('Intensity had no effect', 0, 'Compare the three values.'), o('Light exercise gave the largest debt', 0, 'Check your table.'), o('Only vigorous exercise caused any debt', 0, 'Even light exercise causes a small debt at the start.')] },
    { id: 'inv5_q2', type: 'mcq', ao: 'AO1', marks: 1, prompt: 'What is the oxygen debt?',
      options: [o('The amount of extra oxygen the body needs after exercise to react with the accumulated lactic acid and remove it from cells', 1, 'Correct (AQA definition).'), o('The oxygen the lungs could not breathe in because they were full', 0, 'No.'), o('Oxygen that the muscles give back after exercise', 0, 'Muscles store very little oxygen.'), o('Carbon dioxide that is waiting to be breathed out', 0, 'It is about oxygen.')] },
    { id: 'inv5_calc', type: 'calc', ao: 'AO2', marks: 1, cmd: 'Calculate', prompt: 'After a run, a person’s extra oxygen uptake above resting was 0.9, 0.6, 0.3 and 0.1 dm³ in four consecutive minutes, then zero. Calculate the oxygen debt.', answer: 1.9, abs: 0.01, unit: 'dm³', solution: ['oxygen debt = total extra oxygen during recovery', '0.9 + 0.6 + 0.3 + 0.1 = 1.9 dm³'] },
    { id: 'inv5_ht', type: 'short', ao: 'AO1', marks: 2, cmd: 'Describe', prompt: 'Higher Tier: describe how the lactic acid is removed after exercise. (2 marks)',
      points: ['Blood flowing through the muscles transports the lactic acid to the liver', 'In the liver it is converted back into glucose'] },
    { id: 'inv5_liver', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'Higher Tier: why do heart rate and breathing rate stay high for some minutes after exercise has stopped?',
      options: [o('Extra oxygen is still needed, and blood still has to carry lactic acid to the liver', 1, 'Correct – this is repaying the oxygen debt.'), o('The muscles are still contracting hard', 0, 'Exercise has stopped.'), o('The lungs are full of lactic acid', 0, 'Lactic acid is in the muscles and blood.'), o('The heart is tired', 0, 'Fatigue does not raise heart rate.')] },
    { id: 'inv5_eval', type: 'short', ao: 'AO3', marks: 2, cmd: 'Evaluate', prompt: 'Give TWO limitations of using this model to draw conclusions about real people. (2 marks)',
      points: ['Only one (fictional) person: fitness, age and body size affect the results', 'No repeats / no measurement variation', 'In reality the extra oxygen after exercise is used for more than removing lactic acid (e.g. restoring stores, cooling)', 'Lactic acid is measured in mmol per dm³ of blood, not inside the muscle cells'] }
  ],
  conclusion: 'Write a conclusion: how does the intensity of exercise affect the oxygen debt and recovery? Explain using anaerobic respiration.',
  limits: ['A simplified model of one fictional person; values are typical, not measured.', 'At GCSE the oxygen debt is linked to removing lactic acid; in reality the extra oxygen after exercise also restores oxygen stores in blood and muscle, replaces energy stores and supports a raised body temperature (Beyond GCSE).', 'Real lactate is continually made and removed even at rest; the model only tracks the net amount.', 'Heart rate and breathing respond more smoothly in the model than in a real person.']
};

// ------------------------------------------------------------------------------------------------ 6 · lung volumes (spirometer)
const SPIRO_STEPS = [
  { id: 'tidal', label: 'Breathe normally (3 breaths)', desc: 'tidal breathing' },
  { id: 'deepin', label: 'Breathe in as deeply as possible', desc: 'maximum inhalation' },
  { id: 'deepout', label: 'Breathe out as far as possible', desc: 'maximum exhalation' }
];
/** volume of air in the lungs (dm³) along the spirometer trace, as [t (s), V] points, for the steps done so far */
export function spiroTrace(done) {
  const { TV, IRV, ERV, RV } = LUNG_VOLUMES, base = RV + ERV; // resting end-expiratory volume (FRC) = 2.4
  const pts = []; let t = 0;
  const push = (v) => { pts.push([r(t, 2), r(v, 3)]); };
  push(base);
  if (done.includes('tidal')) for (let b = 0; b < 3; b++) for (let i = 1; i <= 10; i++) { t += 0.5; push(base + TV * Math.sin(Math.PI * i / 10)); }
  if (done.includes('deepin')) { for (let i = 1; i <= 8; i++) { t += 0.5; push(base + (TV + IRV) * Math.sin(Math.PI / 2 * i / 8)); } for (let i = 1; i <= 8; i++) { t += 0.5; push(base + (TV + IRV) * Math.cos(Math.PI / 2 * i / 8)); } }
  if (done.includes('deepout')) { for (let i = 1; i <= 8; i++) { t += 0.5; push(base - ERV * Math.sin(Math.PI / 2 * i / 8)); } for (let i = 1; i <= 8; i++) { t += 0.5; push(base - ERV * Math.cos(Math.PI / 2 * i / 8)); } }
  return pts;
}
const INV6 = {
  id: 'volumes', aim: 'To use a spirometer trace to measure tidal volume and vital capacity, and to calculate the volume of air breathed per minute.',
  vars: { iv: 'Type of breath (normal, deepest breath in, deepest breath out)', dv: 'Volume of air in the lungs (dm³) shown on the trace', cv: 'The same fictional person, sitting at rest; nose clip; same spirometer' },
  predict: 'Predict: how many times bigger than a normal breath do you think your deepest possible breath is?',
  method: ['Select each breathing instruction in turn to build the trace.', 'Use the grid to read the tidal volume (the height of one normal breath).', 'Read the vital capacity (from the deepest breath out to the deepest breath in).', 'Count the normal breaths per minute and calculate the volume breathed per minute.'],
  need: (inv) => SPIRO_STEPS.every(s => (inv.steps || []).includes(s.id)),
  needText: 'Record all three types of breath.',
  model(app, inv, save) {
    const box = h('div', {});
    const draw = () => {
      const done = inv.steps || [];
      box.innerHTML = '';
      const pts = spiroTrace(done), xMax = Math.max(16, Math.ceil(pts[pts.length - 1][0] / 4) * 4);
      box.append(h('div', { class: 'ec-row' }, SPIRO_STEPS.map(s => h('button', { class: `btn small ${done.includes(s.id) ? '' : 'primary'}`, disabled: done.includes(s.id), onclick: () => { save({ steps: [...done, s.id] }); draw(); } }, done.includes(s.id) ? `${s.label} ✓` : s.label))),
        h('div', { html: lineChartSVG({ title: 'Spirometer trace (volume of air in the lungs)', series: [{ name: 'Lung volume / dm³', ...LINE2[0], points: pts }], xMin: 0, xMax, xStep: 4, xLabel: 'Time / s', yMin: 0, yMax: 6.5, yStep: 0.5, yLabel: 'Volume in lungs / dm³', band: [0, LUNG_VOLUMES.RV, 'residual volume (never breathed out)'] }) }),
        h('p', { class: 'small muted' }, `At rest this person takes ${12} breaths per minute. The bottom ${LUNG_VOLUMES.RV} dm³ (residual volume) always stays in the lungs and cannot be measured with a spirometer.`));
    };
    draw();
    return box;
  },
  qs: [
    { id: 'inv6_tv', type: 'calc', ao: 'AO2', marks: 1, cmd: 'Use the trace', prompt: 'Use the trace: what is the tidal volume (the volume of one normal breath)?', answer: LUNG_VOLUMES.TV, abs: 0.06, unit: 'dm³', solution: ['Each normal breath rises from 2.4 to 2.9 dm³', 'tidal volume = 2.9 − 2.4 = 0.5 dm³'] },
    { id: 'inv6_vc', type: 'calc', ao: 'AO2', marks: 1, cmd: 'Use the trace', prompt: 'Use the trace: what is the vital capacity (from the deepest breath out to the deepest breath in)?', answer: VC, abs: 0.11, unit: 'dm³', solution: [`highest point = ${r(LUNG_VOLUMES.RV + LUNG_VOLUMES.ERV + LUNG_VOLUMES.TV + LUNG_VOLUMES.IRV, 1)} dm³; lowest point = ${LUNG_VOLUMES.RV} dm³`, `vital capacity = ${r(TLC, 1)} − ${LUNG_VOLUMES.RV} = ${VC} dm³`] },
    { id: 'inv6_mv', type: 'calc', ao: 'AO2', marks: 1, cmd: 'Calculate', prompt: 'This person takes 12 breaths per minute at rest. Calculate the volume of air they breathe in per minute.', answer: 6, abs: 0.05, unit: 'dm³ per minute', solution: ['12 breaths × 0.5 dm³ = 6 dm³ per minute'] },
    { id: 'inv6_q1', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'During exercise, which change lets the person take in more air per minute?',
      options: [o('Both a faster breathing rate and a larger volume per breath (using some of the spare capacity above a normal breath)', 1, 'Correct.'), o('Only the breathing rate increases; the volume of each breath stays the same', 0, 'Breaths also get deeper.'), o('The vital capacity increases during each exercise session', 0, 'Vital capacity is a fixed maximum for that person.'), o('The residual volume is breathed out', 0, 'It always stays in the lungs.')] },
    { id: 'inv6_rv', type: 'mcq', ao: 'AO3', marks: 1, prompt: 'Beyond GCSE: why can a spirometer not measure the residual volume?',
      options: [o('Residual volume is the air that stays in the lungs even after the deepest breath out, so it never passes through the spirometer', 1, 'Correct – it is measured by other methods.'), o('It is too small to measure', 0, 'It is about 1.2 dm³.'), o('It is made of carbon dioxide', 0, 'It is ordinary alveolar air.'), o('It only exists during exercise', 0, 'It is always there.')] },
    { id: 'inv6_eval', type: 'short', ao: 'AO3', marks: 2, cmd: 'Evaluate', prompt: 'A student says: “Tall people have a bigger vital capacity.” Describe how you could test this fairly. (2 marks)',
      points: ['Measure the height and vital capacity of many people (a large sample)', 'Repeat each vital-capacity measurement and use the mean / the best of three', 'Control other variables, e.g. similar age, same sex or same fitness, none with a lung condition', 'Plot a scatter graph to look for a correlation'] }
  ],
  conclusion: 'Write a conclusion: how much of the lungs’ capacity is used in a normal breath, and how is the spare capacity useful in exercise?',
  limits: ['A smooth, idealised trace from one fictional adult; a real trace is irregular and drifts as oxygen is used up from a real spirometer.', 'Lung volumes vary with height, age, sex and fitness.', 'Residual volume cannot be measured with a spirometer (Beyond GCSE).']
};

// ------------------------------------------------------------------------------------------------ comparison: exchange surfaces
export const SURFACES = [
  { id: 'lungs', name: 'Lungs (alveoli)', area: 'Millions of alveoli: about 70 m² in an adult', thin: 'Alveolar wall and capillary wall: each one cell thick (< 1 µm in total)', blood: 'Dense capillary network', vent: 'Breathing replaces the air', what: 'O₂ in, CO₂ out' },
  { id: 'intestine', name: 'Small intestine (villi)', area: 'Villi, and microvilli on their cells', thin: 'Wall of each villus is one cell thick', blood: 'Capillaries in each villus', vent: 'Food moves along (peristalsis)', what: 'Products of digestion absorbed' },
  { id: 'gills', name: 'Fish gills', area: 'Many filaments, each with many thin lamellae', thin: 'Lamellae are thin', blood: 'Many capillaries; blood flows opposite to the water', vent: 'Water is pumped over the gills', what: 'O₂ in, CO₂ out' },
  { id: 'roots', name: 'Plant roots', area: 'Root hair cells', thin: 'Thin cell wall and membrane', blood: '– (xylem carries water away)', vent: '–', what: 'Water and mineral ions absorbed' },
  { id: 'leaves', name: 'Leaves', area: 'Broad, flat leaves; air spaces inside', thin: 'Thin leaves; short distance to cells', blood: '– (veins)', vent: 'Stomata open and close', what: 'CO₂ in, O₂ and water vapour out' }
];
const EXCH = {
  id: 'exchange', aim: 'To compare exchange surfaces in different organisms and to explain why large, multicellular organisms need them, using surface area to volume ratio.',
  vars: { iv: 'Side length of a cube-shaped model organism (cm)', dv: 'Surface area to volume ratio', cv: 'Shape (always a cube)' },
  predict: 'Predict: what happens to the surface area to volume ratio as an organism gets bigger?',
  method: ['Change the side length of the cube and select “Record” for at least THREE sizes.', 'Compare your ratios.', 'Study the table of exchange surfaces: what do they all have in common?'],
  need: (inv) => sortedKeys(inv.rows).length >= 3,
  needText: 'Record the ratio for at least three cube sizes.',
  model(app, inv, save) {
    let s = 1;
    const out = h('p', { class: 'small', role: 'status', 'aria-live': 'polite' }), tbl = h('div', {});
    const show = () => {
      out.textContent = `Side ${s} cm: surface area = 6 × ${s} × ${s} = ${6 * s * s} cm² · volume = ${s}³ = ${s ** 3} cm³ · ratio = ${r(cubeSAV(s), 2)} : 1`;
      const rows = inv.rows || {};
      tbl.innerHTML = tableHTML(['Side / cm', 'Surface area / cm²', 'Volume / cm³', 'SA : V'], sortedKeys(rows).map(k => [k, 6 * k * k, k ** 3, `${rows[k]} : 1`]), 'Your results');
    };
    const rec = h('button', { class: 'btn primary small', onclick: () => { save({ rows: { ...(inv.rows || {}), [s]: r(cubeSAV(s), 2) } }); show(); } }, 'Record');
    show();
    return h('div', {}, slider('Side length of the cube, cm', 1, 10, 1, s, ' cm', (x) => { s = x; show(); }), rec, out, tbl,
      h('div', { html: tableHTML(['Exchange surface', 'Large surface area', 'Short distance (thin)', 'Transport / blood supply', 'Keeps the gradient by…', 'Exchanges'], SURFACES.map(x => [x.name, x.area, x.thin, x.blood, x.vent, x.what]), 'Comparing exchange surfaces') }),
      h('p', { class: 'small muted' }, 'Single-celled organisms have a large surface area to volume ratio, so diffusion across the cell membrane is enough. In large multicellular organisms the ratio is small and the distance to the middle is long, so they need exchange surfaces and a transport system.'));
  },
  qs: EXCHANGE_QUESTIONS,
  conclusion: 'Write a conclusion: why do large organisms need specialised exchange surfaces, and what features make them effective?',
  limits: ['Real organisms are not cubes; the cube only shows the trend.', 'Surface areas in the table are typical values.', 'Exchange also depends on how much each organism needs (its rate of respiration).']
};

export const INVS = { ventilation: INV1, diffusion: INV2, exercise: INV3, yeast: INV4, debt: INV5, volumes: INV6, exchange: EXCH };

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
    h('p', { class: 'inv-badge small' }, h('strong', {}, id === 'exchange' ? 'Comparison activity' : 'Virtual investigation'), ' – a simulation using the expedition’s respiration model. It is NOT an AQA required practical (topic 4.4.2 has none). ', optional ? 'Optional in your current expedition.' : ''),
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
  m = openModal({ title: 'Investigations and activities', wide: true, content: h('div', {},
    h('p', { class: 'small muted' }, 'Six VIRTUAL investigations and one comparison activity. None is an AQA required practical. All results come from the same respiration model as the 3D scenes.'),
    h('h3', {}, 'Virtual investigations'),
    h('div', { class: 'station-grid' },
      item('ventilation', 'KS3: volume and pressure in a model chest (bell-jar / syringe model)'), item('diffusion', 'Surface area, distance and gradient in the alveoli (MS 1c)'),
      item('exercise', 'Exercise, heart rate and breathing rate; repeats and anomalies (WS 3.5)'), item('yeast', 'Temperature and fermentation in yeast; optimum and denaturing (WS 2.2)'),
      item('debt', 'Oxygen debt, lactic acid and recovery (includes Higher Tier)'), item('volumes', 'Spirometer trace: tidal volume, vital capacity, volume per minute (MS 1a)')),
    h('h3', {}, 'Comparison'),
    h('div', { class: 'station-grid' }, item('exchange', 'Lungs, villi, gills, roots and leaves; surface area to volume ratio'))) });
}
export { INVESTIGATIONS };
