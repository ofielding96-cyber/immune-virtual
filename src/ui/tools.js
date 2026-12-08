import { h, openModal, toast } from './dom.js';

/**
 * Two stand-alone tools:
 *  - the disease casebook: the seven diseases named in AQA 8461 4.3.1.2–4.3.1.5, side by side;
 *  - the pregnancy test model (Higher tier, 4.3.2.2): run the strip with and without hCG and see why each line appears.
 */

export const DISEASES = [
  { id: 'measles', name: 'Measles', type: 'Virus', host: 'Humans', icon: '🔴',
    symptoms: 'Fever and a red skin rash. Measles is a serious illness that can be fatal if complications arise.',
    spread: 'Inhaling droplets from the sneezes and coughs of an infected person.',
    control: 'Most young children are vaccinated against measles. Isolating infected people reduces spread.',
    spec: '4.3.1.2' },
  { id: 'hiv', name: 'HIV', type: 'Virus', host: 'Humans', icon: '🩸',
    symptoms: 'At first a flu-like illness. Unless it is controlled, the virus attacks the body’s immune cells. Late-stage HIV infection, or AIDS, happens when the immune system is so badly damaged that it can no longer deal with other infections or cancers.',
    spread: 'Sexual contact, or exchange of body fluids such as blood (for example when drug users share needles).',
    control: 'Antiretroviral drugs control the virus. Using condoms and not sharing needles reduces spread.',
    spec: '4.3.1.2' },
  { id: 'tmv', name: 'Tobacco mosaic virus (TMV)', type: 'Virus', host: 'Plants (many species, including tomatoes)', icon: '🍅',
    symptoms: 'A distinctive “mosaic” pattern of discoloured patches on the leaves. Growth is reduced because the discoloured parts photosynthesise less.',
    spread: 'Contact between plants, and on hands and tools.',
    control: 'Remove and destroy infected plants; wash hands and tools; grow resistant varieties.',
    spec: '4.3.1.2' },
  { id: 'salmonella', name: 'Salmonella food poisoning', type: 'Bacterium', host: 'Humans', icon: '🍗',
    symptoms: 'Fever, abdominal cramps, vomiting and diarrhoea, caused by the bacteria and the toxins they secrete.',
    spread: 'Eating the bacteria in food, or food prepared in unhygienic conditions.',
    control: 'In the UK, poultry are vaccinated against Salmonella. Cook food thoroughly and prepare it hygienically.',
    spec: '4.3.1.3' },
  { id: 'gonorrhoea', name: 'Gonorrhoea', type: 'Bacterium', host: 'Humans', icon: '💊',
    symptoms: 'A thick yellow or green discharge from the vagina or penis, and pain on urinating.',
    spread: 'Sexual contact (a sexually transmitted disease, STD).',
    control: 'Treated with antibiotics – penicillin worked until many resistant strains appeared. Using condoms, and treating infected people and their partners, prevents spread.',
    spec: '4.3.1.3' },
  { id: 'blackspot', name: 'Rose black spot', type: 'Fungus', host: 'Plants (roses)', icon: '🌹',
    symptoms: 'Purple or black spots on the leaves, which often turn yellow and drop early. Growth is reduced because less photosynthesis can happen.',
    spread: 'Spores spread in the environment by water or wind.',
    control: 'Treat with fungicides and/or remove and destroy the affected leaves.',
    spec: '4.3.1.4' },
  { id: 'malaria', name: 'Malaria', type: 'Protist', host: 'Humans (and mosquitoes in its life cycle)', icon: '🦟',
    symptoms: 'Recurrent episodes of fever. Malaria can be fatal.',
    spread: 'Mosquitoes are vectors: they carry the protist from person to person when they feed on blood.',
    control: 'Stop mosquitoes breeding (for example by draining standing water) and use mosquito nets to avoid being bitten.',
    spec: '4.3.1.5' }
];

export function openCasebook(app) {
  app.store.flag('casebookOpened');
  let filter = 'all';
  const grid = h('div', { class: 'casebook' });
  const render = () => {
    grid.innerHTML = '';
    DISEASES.filter(d => filter === 'all' || d.type === filter).forEach(d => grid.append(
      h('article', { class: 'case-card', 'aria-label': d.name },
        h('h3', {}, h('span', { 'aria-hidden': 'true' }, d.icon + ' '), d.name),
        h('p', { class: 'small' }, h('span', { class: 'tag' }, d.type), ' · ', d.host, ' · spec ', d.spec),
        h('dl', {},
          h('dt', {}, 'Symptoms'), h('dd', {}, d.symptoms),
          h('dt', {}, 'How it spreads'), h('dd', {}, d.spread),
          h('dt', {}, 'Prevention and treatment'), h('dd', {}, d.control)))));
  };
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Show diseases caused by' },
    ...[['all', 'All seven'], ['Virus', 'Viruses'], ['Bacterium', 'Bacteria'], ['Fungus', 'Fungi'], ['Protist', 'Protists']].map(([k, l]) => {
      const b = h('button', { 'aria-pressed': String(k === filter), onclick: () => { filter = k; seg.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); render(); } }, l);
      return b;
    }));
  render();
  return openModal({ title: 'Disease casebook', wide: true, content: h('div', {},
    h('p', { class: 'small muted' }, 'The seven communicable diseases in the AQA specification. Remember: antibiotics kill bacteria but have no effect on viruses, and vaccination and hygiene prevent disease rather than cure it.'),
    seg, grid,
    h('p', { class: 'small' }, h('strong', {}, 'Ways to reduce spread (4.3.1.1): '), 'hygiene (hand washing, disinfecting surfaces), destroying or controlling vectors, isolating infected individuals, and vaccination.')) });
}

/** the strip as an SVG: sample pad · mobile antibodies · T line · C line · wick */
function stripSvg({ moved = 0, hcg = false } = {}) {
  const W = 560, H = 120, x0 = 20, x1 = 540, T = x0 + (x1 - x0) * 0.6, C = x0 + (x1 - x0) * 0.78;
  const front = x0 + 60 + moved * (x1 - x0 - 80);
  const tOn = hcg && front > T + 6, cOn = front > C + 6;
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Pregnancy test strip. ${tOn ? 'Test line coloured. ' : 'No test line. '}${cOn ? 'Control line coloured.' : 'Control line not yet coloured.'}">`;
  s += `<rect x="${x0}" y="40" width="${x1 - x0}" height="40" rx="8" fill="#f4f1ea" stroke="#8a8578"/>`;
  s += `<rect x="${x0}" y="40" width="${front - x0}" height="40" rx="8" fill="#cfe3f5" opacity="0.7"/>`;
  s += `<rect x="${x0 + 4}" y="44" width="50" height="32" rx="5" fill="#d9cfa8"/><text x="${x0 + 29}" y="30" text-anchor="middle" font-size="12" fill="currentColor">urine in</text>`;
  s += `<rect x="${x0 + 62}" y="44" width="40" height="32" fill="${moved > 0.05 ? '#f3dbe6' : '#e07aa6'}"/><text x="${x0 + 82}" y="100" text-anchor="middle" font-size="11" fill="currentColor">mobile antibodies</text>`;
  s += `<rect x="${T - 4}" y="44" width="8" height="32" fill="${tOn ? '#c2185b' : '#eee'}" stroke="#bbb"/><text x="${T}" y="30" text-anchor="middle" font-size="12" font-weight="bold" fill="currentColor">T</text><text x="${T}" y="100" text-anchor="middle" font-size="11" fill="currentColor">fixed anti-hCG</text>`;
  s += `<rect x="${C - 4}" y="44" width="8" height="32" fill="${cOn ? '#c2185b' : '#eee'}" stroke="#bbb"/><text x="${C}" y="30" text-anchor="middle" font-size="12" font-weight="bold" fill="currentColor">C</text><text x="${C}" y="114" text-anchor="middle" font-size="11" fill="currentColor">fixed anti-antibody</text>`;
  // the moving front of coloured antibodies (with hCG bound when present)
  for (let i = 0; i < 6; i++) { const y = 50 + i * 4.5; s += `<circle cx="${front - 6 - (i % 3) * 7}" cy="${y}" r="3" fill="#e07aa6"/>${hcg ? `<circle cx="${front - 1 - (i % 3) * 7}" cy="${y}" r="1.8" fill="#6a3fb0"/>` : ''}`; }
  s += '</svg>';
  return { svg: s, tOn, cOn };
}

export function openPregTest(app) {
  const d = app.store.data; d.flags.pregRuns = d.flags.pregRuns || {};
  let hcg = true, running = false, raf = 0;
  const view = h('div', { class: 'preg-strip' });
  const out = h('div', { class: 'small', role: 'status', 'aria-live': 'polite' });
  const draw = (m) => { const r = stripSvg({ moved: m, hcg }); view.innerHTML = r.svg; return r; };
  const explain = (r) => {
    out.innerHTML = '';
    out.append(
      h('p', {}, h('strong', {}, r.tOn ? 'Result: two lines – POSITIVE (hCG detected). ' : 'Result: one line (control only) – NEGATIVE (no hCG). ')),
      h('ul', {},
        h('li', {}, hcg ? 'hCG in the urine bound to the mobile antibodies, which carry a coloured label.' : 'With no hCG in the urine, the mobile coloured antibodies have nothing to bind.'),
        h('li', {}, hcg ? 'At the T line, fixed antibodies specific to hCG trapped the hCG–antibody complexes, so colour built up: a line appears.' : 'At the T line, the fixed antibodies only bind hCG, so the coloured antibodies flowed straight past: no line.'),
        h('li', {}, 'At the C line, fixed antibodies bind the mobile antibodies themselves, so this line appears in every working test. It shows the test has worked.')));
  };
  const run = () => {
    if (running) return; running = true; cancelAnimationFrame(raf);
    const reduce = app.settings.get('reducedMotion');
    const t0 = performance.now(), dur = reduce ? 1 : 3500;
    const step = (now) => {
      const m = Math.min(1, (now - t0) / dur), r = draw(m);
      if (m < 1) { raf = requestAnimationFrame(step); return; }
      running = false; explain(r);
      d.flags.pregRuns[hcg ? 'pos' : 'neg'] = true; app.store.change('flag');
      if (d.flags.pregRuns.pos && d.flags.pregRuns.neg) { if (!d.flags.pregBoth) toast('You have run the test with and without hCG.', 'info', 3000); app.store.flag('pregBoth'); }
    };
    raf = requestAnimationFrame(step);
  };
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Urine sample' },
    ...[[true, 'Sample WITH hCG (pregnant)'], [false, 'Sample WITHOUT hCG']].map(([v, l]) => {
      const b = h('button', { 'aria-pressed': String(v === hcg), onclick: () => { if (running) return; hcg = v; seg.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); draw(0); out.textContent = 'Press “Add the sample” to run the test.'; } }, l);
      return b;
    }));
  draw(0); out.textContent = 'Choose a sample, then press “Add the sample”.';
  return openModal({ title: 'Pregnancy test model (Higher tier)', wide: true, onClose: () => cancelAnimationFrame(raf), content: h('div', {},
    h('p', { class: 'small muted' }, 'A simplified model of a lateral-flow pregnancy test. The pregnancy hormone hCG is found in the urine of pregnant women. Run the test with BOTH samples.'),
    seg, view, h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: run }, 'Add the sample')), out,
    h('p', { class: 'small' }, h('strong', {}, 'Key idea: '), 'the test works because monoclonal antibodies are specific – each binds to only one antigen (here hCG, or the mobile antibody at the control line).')) });
}
