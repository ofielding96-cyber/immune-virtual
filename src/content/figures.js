// Static figures (SVG / HTML strings) for questions and the data lab. Pure functions – no DOM – so they can be tested in Node.
import { runScenario, primarySecondary, outbreakTrials, resistanceSelection, clinicalTrial } from '../sim/infection.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** grouped bar chart. groups: [{ label, values:[n…] }], series: [{ name, colour, pattern }]. Patterns keep it readable without colour. */
let BC_N = 0;
export function barChartSVG({ groups, series, yMax, yStep, yLabel, title, width = 520, height = 300 }) {
  const pid = 'bc' + (++BC_N) + 'p';
  const L = 62, R = 12, T = title ? 30 : 12, B = 58, W = width - L - R, Hh = height - T - B;
  const gW = W / groups.length, bW = Math.min(34, (gW - 16) / series.length);
  const y = (v) => T + Hh - (v / yMax) * Hh;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title || 'Bar chart')}" class="barchart">`;
  s += '<defs>' + series.map((sr, i) => sr.pattern === 'hatch' ? `<pattern id="${pid}${i}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="${sr.colour}"/><line x1="0" y1="0" x2="0" y2="6" stroke="#fff" stroke-width="2"/></pattern>`
    : sr.pattern === 'dots' ? `<pattern id="${pid}${i}" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="${sr.colour}"/><circle cx="3" cy="3" r="1.3" fill="#fff"/></pattern>` : '').join('') + '</defs>';
  if (title) s += `<text x="${width / 2}" y="18" text-anchor="middle" font-size="14" font-weight="600" fill="currentColor">${esc(title)}</text>`;
  for (let v = 0; v <= yMax + 1e-9; v += yStep) {
    s += `<line x1="${L}" x2="${L + W}" y1="${y(v)}" y2="${y(v)}" stroke="currentColor" stroke-opacity="${v === 0 ? 0.8 : 0.15}"/>`;
    s += `<text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="currentColor">${+v.toFixed(2)}</text>`;
  }
  s += `<text transform="translate(14 ${T + Hh / 2}) rotate(-90)" text-anchor="middle" font-size="12" fill="currentColor">${esc(yLabel)}</text>`;
  groups.forEach((g, gi) => {
    const x0 = L + gi * gW + (gW - bW * series.length) / 2;
    g.values.forEach((v, si) => {
      const sr = series[si], fill = sr.pattern ? `url(#${pid}${si})` : sr.colour, top = y(Math.min(v, yMax));
      s += `<rect x="${x0 + si * bW}" y="${top}" width="${bW - 3}" height="${Math.max(0, T + Hh - top)}" fill="${fill}" stroke="currentColor" stroke-width="0.6"><title>${esc(g.label)}, ${esc(sr.name)}: ${v}</title></rect>`;
    });
    s += `<text x="${L + gi * gW + gW / 2}" y="${T + Hh + 16}" text-anchor="middle" font-size="12" fill="currentColor">${esc(g.label)}</text>`;
  });
  series.forEach((sr, i) => {
    const lx = L + i * (W / series.length);
    s += `<rect x="${lx}" y="${height - 22}" width="14" height="12" fill="${sr.pattern ? `url(#${pid}${i})` : sr.colour}" stroke="currentColor" stroke-width="0.6"/><text x="${lx + 19}" y="${height - 12}" font-size="12" fill="currentColor">${esc(sr.name)}</text>`;
  });
  return s + '</svg>';
}

/** table HTML. rows: [[cells…]], head: [..] */
export function tableHTML(head, rows, caption) {
  return `<table class="data">${caption ? `<caption>${esc(caption)}</caption>` : ''}<thead><tr>${head.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => i ? `<td>${esc(c)}</td>` : `<th scope="row">${esc(c)}</th>`).join('')}</tr>`).join('')}</tbody></table>`;
}

// ------------------------------------------------------------------------------------------------ infection data
// Every figure is generated from the shared model (sim/infection.js), so questions, investigations, the tracker and the
// scenes agree. All values are SIMULATED (relative units 0–100 unless stated) for a fictional patient or population.
const r1 = (x) => Math.round(x * 10) / 10;
/** pathogen and antibody levels (relative units) during a first bacterial infection, sampled daily */
export function infectionSeries(id = 'first', days = 24) {
  const run = runScenario(id), out = { pathogen: [], antibody: [], symptoms: [] };
  run.t.forEach((t, i) => { if (t <= days + 1e-9 && Math.abs(t - Math.round(t)) < 1e-6) { out.pathogen.push([t, r1(run.pathogen[i])]); out.antibody.push([t, r1(run.antibody[i])]); out.symptoms.push([t, r1(run.symptoms[i])]); } });
  return out;
}
export const INFECTION_SVG = (id = 'first') => { const s = infectionSeries(id); return lineChartSVG({ title: 'A first bacterial infection (simulated)', xMax: 24, xStep: 4, yMax: 100, yStep: 20, markers: false,
  xLabel: 'Time after infection / days', yLabel: 'Relative level (0–100)', series: [{ name: 'Bacteria', ...LINE2[1], points: s.pathogen }, { name: 'Antibody', ...LINE2[0], points: s.antibody }] }); };
/** primary and secondary antibody response: dose at day 0, same antigen again at day 28 */
export function responseData() {
  const ps = primarySecondary({ second: 28, days: 56 });
  return { ...ps, points: ps.t.map((t, i) => [t, r1(ps.antibody[i])]).filter(([t]) => Math.abs(t * 2 - Math.round(t * 2)) < 1e-6) };
}
export const RESPONSE_SVG = () => { const d = responseData(); return lineChartSVG({ title: 'Antibody concentration after two exposures to the same antigen (simulated)', xMax: 56, xStep: 7, yMax: 70, yStep: 10,
  xLabel: 'Time / days (first exposure at day 0, second at day 28)', yLabel: 'Antibody (relative units)', series: [{ name: 'Antibody', ...LINE2[0], points: d.points }] }); };
/** outbreak model: mean percentage of a 400-person town infected at each vaccination coverage (5 seeded runs each) */
export const COVERAGES = [0, 30, 50, 70, 80, 90];
export const outbreakData = () => COVERAGES.map(c => { const r = outbreakTrials({ coverage: c / 100 }); return { coverage: c, infected: Math.round(r.meanAttack * 100), peak: Math.round(r.meanPeak) }; });
export const OUTBREAK_TABLE_HTML = () => tableHTML(['Percentage vaccinated', 'Percentage of the town infected', 'Most people ill at once'], outbreakData().map(r => [r.coverage, r.infected, r.peak]),
  'Simulated outbreak in a town of 400 people (mean of 5 runs; vaccine 90 % effective)');
/** natural selection of resistant bacteria while an antibiotic is present */
export const resistanceData = (antibiotic = true) => resistanceSelection({ generations: 6, antibiotic }).map(r => ({ gen: r.gen, pct: r.pctResistant, resistant: r.resistant, susceptible: r.susceptible }));
export const RESIST_TABLE_HTML = () => tableHTML(['Generation', 'Susceptible bacteria', 'Resistant bacteria', 'Percentage resistant'], resistanceData().map(r => [r.gen, r.susceptible, r.resistant, r.pct]),
  'Simulated population of 10 000 bacteria exposed to an antibiotic each generation');
/** a fictional double-blind trial of Drug X */
export const trialData = () => clinicalTrial({});
export const TRIAL_TABLE_HTML = () => { const d = trialData(); return tableHTML(['Group', 'Number of patients', 'Recovered within 7 days', 'Percentage recovered', 'Side effects reported'],
  d.groups.map(g => [g.name, g.n, g.recovered, g.pct, g.adverse]), 'Fictional double-blind, randomised trial of Drug X (simulated data)'); };
/** bacterial growth: one bacterium dividing every 20 minutes (the Biology-only calculation, 4.1.1.6) */
export const growthData = (gen = 20, hours = 3) => Array.from({ length: hours * 60 / gen + 1 }, (_, k) => ({ min: k * gen, n: 2 ** k }));
export const GROWTH_TABLE_HTML = () => tableHTML(['Time (minutes)', 'Number of bacteria'], growthData(20, 2).map(r => [r.min, r.n]), 'One bacterium dividing every 20 minutes, with unlimited nutrients');

/** Feedback-on / feedback-off line colours (validated for colour-vision deficiency on the dark panel surface); off is also dashed. */
export const LINE2 = [{ colour: '#338ced', dash: '' }, { colour: '#e76624', dash: '6 4' }];

/**
 * Accessible line chart (one y axis only). series: [{ name, colour, dash, points: [[x, y], …] }]
 * band: optional [lo, hi, label] shaded y range, or { x0, x1, label } shaded x range. markers: draw every point. Every 30th point carries a <title> tooltip; a data table is offered by the caller.
 */
export function lineChartSVG({ series, xMin = 0, xMax, yMin = 0, yMax, yStep, xStep = 30, xLabel = 'Time / minutes', yLabel = '', title = '', band = null, cursor = null, markers = false, w = 520, hgt = 220 }) {
  const L = 58, R = 12, T = title ? 26 : 10, B = 40, pw = w - L - R, ph = hgt - T - B;
  const X = (x) => L + (x - xMin) / (xMax - xMin) * pw, Y = (y) => T + ph - (Math.min(yMax, Math.max(yMin, y)) - yMin) / (yMax - yMin) * ph;
  let s = `<svg viewBox="0 0 ${w} ${hgt}" class="linechart" role="img" aria-label="${esc(title || yLabel)}: line graph of ${esc(yLabel)} against ${esc(xLabel)}${series.length > 1 ? ' for ' + series.map(x => esc(x.name)).join(' and ') : ''}.">`;
  if (title) s += `<text x="${L}" y="16" class="ch-title">${esc(title)}</text>`;
  if (band && !Array.isArray(band)) s += `<rect x="${X(band.x0)}" y="${T}" width="${X(band.x1) - X(band.x0)}" height="${ph}" class="ch-band"/><text x="${(X(band.x0) + X(band.x1)) / 2}" y="${T + ph - 6}" text-anchor="middle" class="ch-band-lbl">${esc(band.label || '')}</text>`;
  else if (band) s += `<rect x="${L}" y="${Y(band[1])}" width="${pw}" height="${Y(band[0]) - Y(band[1])}" class="ch-band"/><text x="${L + pw - 4}" y="${Y(band[1]) + 12}" text-anchor="end" class="ch-band-lbl">${esc(band[2] || 'normal range')}</text>`;
  for (let y = yMin; y <= yMax + 1e-9; y += yStep) s += `<line x1="${L}" x2="${L + pw}" y1="${Y(y)}" y2="${Y(y)}" class="ch-grid"/><text x="${L - 6}" y="${Y(y) + 4}" text-anchor="end" class="ch-tick">${+y.toFixed(2)}</text>`;
  for (let x = xMin; x <= xMax + 1e-9; x += xStep) s += `<text x="${X(x)}" y="${T + ph + 16}" text-anchor="middle" class="ch-tick">${x}</text>`;
  s += `<line x1="${L}" x2="${L + pw}" y1="${T + ph}" y2="${T + ph}" class="ch-axis"/><line x1="${L}" x2="${L}" y1="${T}" y2="${T + ph}" class="ch-axis"/>`;
  s += `<text x="${L + pw / 2}" y="${hgt - 6}" text-anchor="middle" class="ch-lbl">${esc(xLabel)}</text><text transform="translate(14 ${T + ph / 2}) rotate(-90)" text-anchor="middle" class="ch-lbl">${esc(yLabel)}</text>`;
  series.forEach(se => {
    if (!se.points.length) return;
    s += `<polyline fill="none" stroke="${se.colour}" stroke-width="2" stroke-linejoin="round" ${se.dash ? `stroke-dasharray="${se.dash}"` : ''} points="${se.points.map(([x, y]) => `${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join(' ')}"/>`;
    if (markers) se.points.forEach(([x, y]) => { s += `<circle cx="${X(x).toFixed(1)}" cy="${Y(y).toFixed(1)}" r="3.5" fill="${se.colour}"><title>${esc(se.name)}: ${+y.toFixed(2)} at ${x}</title></circle>`; });
    else se.points.forEach(([x, y], i) => { if (i % 30 === 29) s += `<circle cx="${X(x)}" cy="${Y(y)}" r="5" fill="transparent" class="ch-hit"><title>${esc(se.name)}: ${+y.toFixed(2)} at ${x} min</title></circle>`; });
  });
  if (cursor != null) s += `<line x1="${X(cursor)}" x2="${X(cursor)}" y1="${T}" y2="${T + ph}" class="ch-cursor"/>`;
  if (series.length > 1) {
    let lx = L + 6;
    series.forEach(se => { s += `<line x1="${lx}" x2="${lx + 22}" y1="${T + 8}" y2="${T + 8}" stroke="${se.colour}" stroke-width="2.5" ${se.dash ? `stroke-dasharray="${se.dash}"` : ''}/><text x="${lx + 27}" y="${T + 12}" class="ch-leg">${esc(se.name)}</text>`; lx += 40 + se.name.length * 6.4; });
  }
  return s + '</svg>';
}
