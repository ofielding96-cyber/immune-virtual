// Developer tool: constrained random search for model parameters against target curve SHAPES.  node scripts/tune-model.mjs <seed>
// Prints the best parameter set found; values in src/sim/infection.js were chosen with it (see docs/SCIENTIFIC_DESIGN.md).
const M = await import(new URL('../src/sim/infection.js', import.meta.url));
const P = M.MODEL_PARAMS, base = { ...P };
const R = { lymCap:[20,80], memBoost:[1.5,4], abMake:[0.02,0.12], vaccineAg:[20,80], vaccineAgDecay:[0.1,0.4], memoryStart:[2,10], residualAb:[4,15], abKill:[0.02,0.12], beta:[0.1,0.6], burst:[2,8], vClear:[1.5,4], infDie:[0.3,1], cellKill:[0.01,0.1], abNeut:[0.02,0.15], dmgI:[1,5], expand:[0.9,1.6], expandMem:[1.2,2.5], contract:[0.2,0.6], agHalf:[2,10], phagoKill:[0.6,1.4] };
const pen = (v, lo, hi) => v == null ? 50 : v < lo ? (lo - v) / (hi - lo + 1e-9) * 10 : v > hi ? (v - hi) / (hi - lo + 1e-9) * 10 : 0;
function score() {
  const g = (id) => M.simulate({ ...M.SCENARIOS[id] });
  const f = g('first').summary, v = g('vaccinated').summary, a = g('antibiotic').summary, rr = g('resistant'), w = g('viral').summary;
  const i9 = rr.t.indexOf(9), rs = rr.resistant[i9] / (rr.resistant[i9] + rr.susceptible[i9] + 1e-9);
  const ps = M.primarySecondary(), ab27 = ps.antibody[ps.t.indexOf(27)];
  let s = 0;
  s += pen(f.peakPathogenDay, 3.5, 6) + pen(f.clearedDay, 11, 16) + pen(f.antibodyFirstDay, 5, 8) + pen(f.peakAntibodyDay, 10, 15) + pen(f.maxDamage, 30, 60) + pen(f.peakAntibody, 35, 60);
  s += pen(v.peakPathogen, 2, 20) + pen(v.clearedDay, 2, 7) + pen(v.maxDamage, 0, 10) + pen(v.antibodyFirstDay, 0, 2.5);
  s += pen(a.clearedDay, 5, 7.5);
  s += pen(rs * 100, 90, 100) + pen(rr.summary.clearedDay, 13, 22);
  s += pen(w.peakPathogen, 40, 80) + pen(w.peakPathogenDay, 3, 6) + pen(w.clearedDay, 9, 16) + pen(w.antibodyFirstDay, 5, 9) + pen(w.maxDamage, 20, 45);
  s += pen(ps.primary.lag, 5, 8) + pen(ps.primary.day, 9, 16) + pen(ps.primary.value, 20, 40) + pen(ps.secondary.lag, 0, 3) + pen(ps.secondary.afterDays, 4, 9) + pen(ps.secondary.value / ps.primary.value, 2.5, 4) + pen(ab27 / ps.primary.value, 0, 0.5);
  return s;
}
let best = null, bestS = 1e9;
const seed = (+process.argv[2]) || 1; let x = seed;
const rnd = () => { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
for (let it = 0; it < 450; it++) {
  const cand = {};
  for (const [k, [lo, hi]] of Object.entries(R)) cand[k] = best && it > 60 ? Math.min(hi, Math.max(lo, best[k] * (1 + (rnd() - 0.5) * 0.3))) : lo + rnd() * (hi - lo);
  Object.assign(P, base, cand);
  let s; try { s = score(); } catch (e) { s = 1e9; }
  if (!Number.isFinite(s)) s = 1e9;
  if (s < bestS) { bestS = s; best = cand; }
}
console.log(bestS.toFixed(2), JSON.stringify(Object.fromEntries(Object.entries(best).map(([k, v]) => [k, +v.toFixed(3)]))));
