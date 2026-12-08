// Browser smoke test: loads the built app, visits every stop, opens every tool and investigation, and reports any
// console errors or page errors. Usage: node tests/browser/smoke.mjs [outDir]  (serves the repo itself on a free port)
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
const port = srv.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1366, height: 800 } });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
const shots = process.env.SHOTS !== '0';
await page.goto(`http://localhost:${port}/index.html?intro=0`);
await page.waitForFunction(() => window.__expedition && document.getElementById('loading')?.hidden !== false, null, { timeout: 90000 }).catch(() => {});
await page.waitForTimeout(1500);
const n = Number(process.env.STOPS) || 36;
const timings = [];
for (let i = 0; i < n; i++) {
  const t0 = Date.now();
  await page.evaluate((i) => window.__expedition.travelTo(i), i);
  await page.waitForFunction((i) => { const a = window.__expedition; return a.currentStop === i && !a.transitioning && !a.flying; }, i, { timeout: 25000 }).catch(() => errors.push('timeout travelling to stop ' + i));
  await page.waitForTimeout(600);
  const id = await page.evaluate(() => window.__expedition.currentStopDef().id);
  const perf = await page.evaluate(async () => { const r = window.__expedition.renderer; const ts = []; let last = performance.now();
    await new Promise(res => { let n = 0; const f = () => { const t = performance.now(); ts.push(t - last); last = t; if (++n < 30) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
    ts.sort((a, b) => a - b); return { calls: r.info.render.calls, tris: r.info.render.triangles, geos: r.info.memory.geometries, tex: r.info.memory.textures, ms: +ts[15].toFixed(1) }; });
  timings.push([id, Date.now() - t0, perf]);
  if (shots) await page.screenshot({ path: path.join(out, `stop_${String(i).padStart(2, '0')}_${id}.png`) });
}
// revisit scenes that have been released from the cache: they must rebuild cleanly
for (const i of [0, 5, 10]) {
  await page.evaluate((i) => window.__expedition.travelTo(i), i);
  await page.waitForFunction((i) => { const a = window.__expedition; return a.currentStop === i && !a.transitioning && !a.flying; }, i, { timeout: 25000 }).catch(() => errors.push('timeout revisiting stop ' + i));
  await page.waitForTimeout(600);
  if (shots) await page.screenshot({ path: path.join(out, `revisit_${i}.png`) });
}
const cached = await page.evaluate(() => Object.keys(window.__expedition.world.envs).length);
if (cached > 5) errors.push('environment cache not bounded: ' + cached);
for (const tool of ['casebook', 'pregtest', 'inv:transmission', 'inv:response', 'inv:coverage', 'inv:resistance', 'inv:trial']) {
  await page.evaluate((t) => window.__expedition.openTool(t), tool);
  await page.waitForTimeout(500);
  if (shots) await page.screenshot({ path: path.join(out, `tool_${tool.replace(':', '_')}.png`) });
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
}
console.log(JSON.stringify({ stops: timings.length, errors }, null, 1));
console.log(timings.map(([id, ms, p]) => `${id}\t${ms}\t${p.calls}\t${p.tris}\t${p.geos}\t${p.tex}\t${p.ms}`).join('\n'));
fs.writeFileSync(path.join(out, 'perf.json'), JSON.stringify(timings, null, 1));
await browser.close(); srv.close();
process.exit(errors.length ? 1 : 0);
