// Functional browser tests: real clicks and key presses on the built app (dist/app.js).
// Usage: node tests/browser/functional.mjs [outDir]   Exit code 0 = all passed.
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const out = process.argv[2] || path.join(root, 'tests/browser/out');
fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.map': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, path.normalize(p));
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); res.end(d); });
}).listen(0);
const base = `http://localhost:${srv.address().port}/index.html`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let pass = 0; const fails = [];
const ok = (c, m) => { if (c) { pass++; console.log('  ✓ ' + m); } else { fails.push(m); console.log('  ✗ ' + m); } };
const shot = (page, name) => page.screenshot({ path: path.join(out, name + '.png') });

async function open(url, { viewport = { width: 1366, height: 800 }, init } = {}) {
  const ctx = await browser.newContext({ viewport, acceptDownloads: true });
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage(); page.errors = [];
  page.on('console', m => { if (m.type() === 'error') page.errors.push(m.text()); });
  page.on('pageerror', e => page.errors.push(e.message));
  await page.goto(url);
  await page.waitForFunction(() => document.getElementById('loading')?.classList.contains('done') || !!document.querySelector('#fatal:not([hidden])'), null, { timeout: 90000 }).catch(() => {});
  await page.waitForTimeout(1200);
  return page;
}
const arrived = (page, id) => page.waitForFunction((id) => { const a = window.__expedition; return a && a.currentStopDef().id === id && !a.transitioning && !a.flying; }, id, { timeout: 25000 }).then(() => true).catch(() => false);

// 1. first visit: intro briefing, name, start
console.log('1. First visit and intro');
{
  const page = await open(base);
  const intro = await page.locator('.modal').first().textContent().catch(() => '');
  ok(/Immune Expedition|Defenders/i.test(intro || ''), 'intro briefing shown on first visit');
  await shot(page, 'f01_intro');
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  ok(!(await page.locator('.modal').count()), 'intro closes with Escape');
  ok(await arrived(page, 'b_body'), 'starts at the body overview');
  // keyboard: N moves to the next stop
  await page.keyboard.press('KeyN');
  ok(await arrived(page, 'sk_intact'), 'N key travels to the next stop');
  await page.keyboard.press('KeyM'); await page.waitForTimeout(400);
  ok(/Route map|map/i.test(await page.locator('.modal').first().textContent().catch(() => '')), 'M key opens the route map');
  await page.keyboard.press('Escape');
  ok(page.errors.length === 0, 'no console errors (first visit) ' + page.errors.slice(0, 2).join(' | '));
  await page.context().close();
}

// 2. hotspot discovery by clicking a marker, then answering its quick check
console.log('2. Hotspots');
{
  const page = await open(base + '?intro=0&stop=pl_bact');
  ok(await arrived(page, 'pl_bact'), '?stop= link opens the bacteria stop');
  await page.waitForTimeout(800);
  const btn = page.locator('button.hs:visible').first();
  const n = await page.locator('button.hs').count();
  ok(n >= 1, `hotspot markers rendered as buttons (${n})`);
  await btn.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(600);
  const found = await page.evaluate(() => Object.keys(window.__expedition.store.data.hotspots).length);
  ok(found >= 1, 'opening a hotspot with the keyboard records a discovery');
  await shot(page, 'f02_hotspot_card');
  ok(page.errors.length === 0, 'no console errors (hotspots) ' + page.errors.slice(0, 2).join(' | '));
  await page.context().close();
}

// 3. mission link and pathway
console.log('3. Missions and pathways');
{
  const page = await open(base + '?mission=vaccination&pathway=foundation');
  const d = await page.evaluate(() => ({ ex: window.__expedition.store.data.expedition, pw: window.__expedition.store.data.pathway }));
  ok(d.ex === 'vaccination', '?mission=vaccination selects the mission');
  ok(d.pw === 'foundation', '?pathway=foundation selects the pathway');
  await shot(page, 'f03_mission_intro');
  await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  const st = await page.evaluate(() => window.__expedition.currentStopDef().id);
  ok(/^(ab_|va_)/.test(st), `mission starts at a vaccination stop (${st})`);
  ok(page.errors.length === 0, 'no console errors (mission) ' + page.errors.slice(0, 2).join(' | '));
  await page.context().close();
}

// 4. challenge: answer a multiple-choice question by clicking
console.log('4. Checkpoint challenge');
{
  const page = await open(base + '?intro=0&stop=md_antibiotic');
  await arrived(page, 'md_antibiotic');
  await page.evaluate(() => window.__expedition.openChallenge('cp_medicine'));
  await page.waitForTimeout(500);
  const sel = page.locator('.modal select');
  const c = await sel.count();
  ok(c >= 2, `challenge shows answer controls (${c} drop-downs)`);
  for (let i = 0; i < c && i < 3; i++) { const v = await sel.nth(i).locator('option').nth(1).getAttribute('value'); await sel.nth(i).selectOption(v); }
  await page.getByRole('button', { name: 'Check answers' }).first().click(); await page.waitForTimeout(300);
  const answered = await page.evaluate(() => Object.keys(window.__expedition.store.data.answers).length);
  ok(answered >= 1, 'answering records the answer');
  await shot(page, 'f04_challenge');
  await page.keyboard.press('Escape');
  ok(page.errors.length === 0, 'no console errors (challenge) ' + page.errors.slice(0, 2).join(' | '));
  await page.context().close();
}

// 5. investigations: run, record results, complete the data requirement
console.log('5. Investigations');
{
  const page = await open(base + '?intro=0&stop=md_resistance');
  await arrived(page, 'md_resistance');
  ok(!/null/.test(await page.locator('#env-ctrl').textContent()), 'controls panel has no stray text');
  await page.evaluate(() => window.__expedition.openTool('inv:resistance')); await page.waitForTimeout(500);
  for (const label of ['With antibiotic', 'Without antibiotic']) await page.getByRole('button', { name: label, exact: true }).click().catch(() => {});
  await page.waitForTimeout(400);
  const inv = await page.evaluate(() => window.__expedition.store.data.investigations.resistance || {});
  ok(inv.withAb && inv.withoutAb, 'resistance investigation: both runs recorded');
  await shot(page, 'f05_inv_resistance');
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.evaluate(() => window.__expedition.openTool('inv:coverage')); await page.waitForTimeout(500);
  const run = page.locator('.modal button.btn.primary').first();
  await run.click(); await page.waitForTimeout(800);
  const cov = await page.evaluate(() => window.__expedition.store.data.investigations.coverage || {});
  ok(cov.rows && Object.keys(cov.rows).length >= 1, 'coverage investigation: a run is recorded in the table');
  await shot(page, 'f05_inv_coverage');
  await page.keyboard.press('Escape');
  ok(page.errors.length === 0, 'no console errors (investigations) ' + page.errors.slice(0, 2).join(' | '));
  await page.context().close();
}

// 6. tools: pregnancy test both ways sets the flag; casebook filter
console.log('6. Tools');
{
  const page = await open(base + '?intro=0&stop=mb_preg');
  await arrived(page, 'mb_preg');
  await page.evaluate(() => window.__expedition.openTool('pregtest')); await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'Add the sample' }).click(); await page.waitForTimeout(4000);
  ok(/POSITIVE/.test(await page.locator('.modal').textContent()), 'with hCG: positive result (two lines)');
  await shot(page, 'f06_pregtest_positive');
  await page.getByRole('button', { name: 'Sample WITHOUT hCG' }).click();
  await page.getByRole('button', { name: 'Add the sample' }).click(); await page.waitForTimeout(4000);
  ok(/NEGATIVE/.test(await page.locator('.modal').textContent()), 'without hCG: negative result (control line only)');
  ok(await page.evaluate(() => !!window.__expedition.store.data.flags.pregBoth), 'running both samples completes the field-task flag');
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.evaluate(() => window.__expedition.openTool('casebook')); await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Fungi' }).click(); await page.waitForTimeout(200);
  ok(await page.locator('.case-card').count() === 1, 'casebook filter: fungi shows one disease (rose black spot)');
  await page.keyboard.press('Escape');
  ok(page.errors.length === 0, 'no console errors (tools) ' + page.errors.slice(0, 2).join(' | '));
  await page.context().close();
}

// 7. tracker: switching bacterial ⇄ viral
console.log('7. Infection tracker');
{
  const page = await open(base + '?intro=0&stop=in_tissue');
  await arrived(page, 'in_tissue');
  const t1 = await page.locator('#tracker').textContent();
  ok(/Bacteria/.test(t1) && /SIMULATED|Simulated/i.test(t1), 'tracker shows bacteria and is labelled simulated');
  await page.locator('#tracker button', { hasText: 'Viral' }).click(); await page.waitForTimeout(300);
  ok(/Viruses/.test(await page.locator('#tracker').textContent()), 'tracker switches to the viral infection');
  await page.locator('#tracker .tr-expand').click(); await page.waitForTimeout(200);
  ok(await page.locator('#tracker svg[role="img"]').count() >= 1, 'tracker graph has a text alternative (role=img, aria-label)');
  await shot(page, 'f07_tracker_viral');
  ok(page.errors.length === 0, 'no console errors (tracker) ' + page.errors.slice(0, 2).join(' | '));
  await page.context().close();
}

// 8. journal and report export
console.log('8. Journal and export');
{
  const page = await open(base + '?intro=0');
  await page.keyboard.press('KeyJ'); await page.waitForTimeout(500);
  ok(await page.getByRole('tab', { name: 'Diagrams' }).count() === 1, 'J opens the journal with tabs');
  await page.getByRole('tab', { name: 'Diagrams' }).click(); await page.waitForTimeout(200);
  await shot(page, 'f08_journal_diagrams');
  await page.getByRole('tab', { name: 'Summary & export' }).click(); await page.waitForTimeout(200);
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }).catch(() => null), page.getByRole('button', { name: 'Download report (HTML)' }).click()]);
  ok(!!dl, 'report downloads as HTML');
  if (dl) { const p = path.join(out, 'report.html'); await dl.saveAs(p); const txt = fs.readFileSync(p, 'utf8'); ok(/Immune Expedition – Field Journal Report/.test(txt), 'report has the expedition title'); }
  await page.keyboard.press('Escape');
  ok(page.errors.length === 0, 'no console errors (journal) ' + page.errors.slice(0, 2).join(' | '));
  await page.context().close();
}

// 9. accessibility settings persist and apply
console.log('9. Accessibility settings');
{
  const page = await open(base + '?intro=0&stop=ab_bind');
  await page.evaluate(() => { const s = window.__expedition.settings; ['highContrast', 'largeText', 'dyslexia', 'reducedMotion'].forEach(k => s.set(k, true)); });
  await page.reload(); await page.waitForTimeout(4000);
  const cls = await page.evaluate(() => document.documentElement.className);
  ok(['high-contrast', 'large-text', 'dyslexia', 'reduce-motion'].every(c => cls.includes(c)), 'display settings persist across reload (' + cls + ')');
  const keys = await page.evaluate(() => Object.keys(localStorage));
  ok(keys.length && keys.every(k => k.startsWith('immuneExpedition')), 'localStorage uses only the immuneExpedition namespace (' + keys.join(', ') + ')');
  await shot(page, 'f09_accessibility');
  ok(page.errors.length === 0, 'no console errors (settings) ' + page.errors.slice(0, 2).join(' | '));
  await page.context().close();
}

// 10. mobile viewport
console.log('10. Small screen');
{
  const page = await open(base + '?intro=0&stop=ph_engulf', { viewport: { width: 390, height: 780 } });
  await arrived(page, 'ph_engulf');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
  ok(!overflow, 'no horizontal overflow on a 390 px wide screen');
  await shot(page, 'f10_mobile');
  ok(page.errors.length === 0, 'no console errors (mobile) ' + page.errors.slice(0, 2).join(' | '));
  await page.context().close();
}

// 12. scale tools: specimen inspector and the size ladder
console.log('12. Scale tools');
{
  const page = await open(base + '?intro=0&stop=ph_engulf');
  await arrived(page, 'ph_engulf');
  if (!(await page.locator('#btn-specimen').isVisible())) await page.locator('.scale-toggle').click();
  await page.locator('#btn-specimen').click(); await page.waitForTimeout(1500);
  ok(await page.locator('.modal canvas').count() >= 1, 'specimen inspector opens a 3D viewer');
  await page.getByRole('button', { name: 'Representative relative size' }).click(); await page.waitForTimeout(800);
  ok(/too small to see/.test(await page.locator('.modal').textContent()), 'relative-size mode flags specimens too small to see');
  await shot(page, 'f12_inspector');
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.locator('#btn-compare').click(); await page.waitForTimeout(400);
  ok(/Antibody/.test(await page.locator('.modal').textContent()), 'size ladder lists the immune specimens');
  await shot(page, 'f12_ladder');
  await page.keyboard.press('Escape');
  ok(page.errors.length === 0, 'no console errors (scale tools) ' + page.errors.slice(0, 2).join(' | '));
  await page.context().close();
}

// 11. WebGL unavailable → helpful message instead of a blank page
console.log('11. No WebGL');
{
  const page = await open(base, { init: () => { HTMLCanvasElement.prototype.getContext = function () { return null; }; } });
  const txt = await page.locator('#fatal').textContent().catch(() => '');
  ok(/WebGL/.test(txt || ''), 'WebGL fallback message shown');
  await shot(page, 'f11_no_webgl');
  await page.context().close();
}

await browser.close(); srv.close();
console.log(`\n${pass} passed, ${fails.length} failed`);
if (fails.length) { console.log(fails.map(f => '  ✗ ' + f).join('\n')); process.exit(1); }
