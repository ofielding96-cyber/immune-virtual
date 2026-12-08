// Takes the documentation screenshots (docs/screenshots). Usage: node tests/browser/docshots.mjs <rawOutDir>
// Raw PNGs are written to rawOutDir; scripts convert them to JPEG for the repository.
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(root, p); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }).listen(0);
const base = `http://localhost:${srv.address().port}/index.html`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 800 }, deviceScaleFactor: 2 });
await ctx.addInitScript(() => localStorage.setItem('immuneExpedition.settings.v1', JSON.stringify({ quality: 'high', cinematicSeen: true })));
const page = await ctx.newPage(); const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(base + '?intro=0');
await page.waitForFunction(() => document.getElementById('loading')?.classList.contains('done'), null, { timeout: 90000 });
const clean = () => page.evaluate(() => document.querySelectorAll('.toast').forEach(t => t.remove()));
const go = async (id, wait = 2500) => {
  await page.evaluate((id) => window.__expedition.travelToId(id), id);
  await page.waitForFunction((id) => { const a = window.__expedition; return a.currentStopDef().id === id && !a.transitioning && !a.flying; }, id, { timeout: 30000 });
  await page.waitForTimeout(wait); await clean();
};
const STOPS = ['b_body', 'st_acid', 'sk_wound', 'ep_cilia', 'pl_lab', 'pl_bact', 'pl_virus', 'in_toxin', 'vi_replicate', 'ph_digest', 'ab_bind', 'ab_antitoxin', 'va_memory', 'va_herd', 'md_antibiotic', 'md_resistance', 'md_trials', 'mb_produce', 'mb_preg', 'mb_cancer', 'pt_disease', 'pt_deficiency', 'pt_defence'];
let n = 0;
for (const id of STOPS) { await go(id, id === 'va_herd' ? 9000 : id === 'in_toxin' ? 14000 : 2500); await page.screenshot({ path: path.join(out, `${String(++n).padStart(2, '0')}_${id}.png`) }); }
// interface
await go('in_tissue', 6000);
await page.locator('#tracker .tr-expand').click(); await page.waitForTimeout(300);
await page.screenshot({ path: path.join(out, `${String(++n).padStart(2, '0')}_tracker_detail.png`) });
await page.locator('#tracker .tr-expand').click();
await go('pl_bact');
await page.locator('button.hs:visible').first().click(); await page.waitForTimeout(800); await clean();
await page.screenshot({ path: path.join(out, `${String(++n).padStart(2, '0')}_hotspot_card.png`) });
await page.keyboard.press('Escape');
for (const [tool, name] of [['casebook', 'casebook'], ['inv:resistance', 'investigation_resistance'], ['inv:trial', 'investigation_trial']]) {
  await page.evaluate((t) => window.__expedition.openTool(t), tool); await page.waitForTimeout(600);
  if (tool === 'inv:resistance') { await page.getByRole('button', { name: 'With antibiotic', exact: true }).click(); await page.getByRole('button', { name: 'Without antibiotic', exact: true }).click(); await page.waitForTimeout(400); }
  await page.screenshot({ path: path.join(out, `${String(++n).padStart(2, '0')}_${name}.png`) }); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
}
await page.evaluate(() => window.__expedition.openTool('pregtest')); await page.waitForTimeout(400);
await page.getByRole('button', { name: 'Add the sample' }).click(); await page.waitForTimeout(4200);
await page.screenshot({ path: path.join(out, `${String(++n).padStart(2, '0')}_pregnancy_test.png`) }); await page.keyboard.press('Escape');
await page.keyboard.press('KeyJ'); await page.waitForTimeout(500); await page.getByRole('tab', { name: 'Diagrams' }).click(); await page.waitForTimeout(300);
await page.screenshot({ path: path.join(out, `${String(++n).padStart(2, '0')}_journal_diagrams.png`) }); await page.keyboard.press('Escape');
await page.keyboard.press('KeyM'); await page.waitForTimeout(500);
await page.screenshot({ path: path.join(out, `${String(++n).padStart(2, '0')}_route_map.png`) }); await page.keyboard.press('Escape');
console.log(JSON.stringify({ shots: n, errors }));
await browser.close(); srv.close();
