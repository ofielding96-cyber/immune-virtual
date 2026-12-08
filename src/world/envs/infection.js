import * as THREE from 'three';
import { makeEnv, vp, cytosol } from '../envkit.js';
import { bioMat, membraneMat } from '../materials.js';
import { V, rng, blobGeo } from '../parts.js';
import { labelSprite, curve, varTubeGeo } from '../kit.js';
import { applyLook } from '../lib/lighting.js';
import { flowingRBCs } from '../lib/blood.js';
import { coccusGeo, bacteriumMat, clusterOffsets, tissueCellGeo, PATHOGEN_COL } from '../lib/immune.js';

// CHECKPOINT 3 – bacteria multiply in body tissue (1 world unit = 1 µm; cocci ≈ 1 µm, tissue cells ≈ 10–15 µm,
// capillary ≈ 8 µm, red blood cells ≈ 7.5 µm – all to scale).
// Bacteria that entered through the cut divide by binary fission: the number DOUBLES each generation (shown: one
// generation every 3 s of animation; in the body a generation can take as little as about 20 minutes). The counter shows
// 2ⁿ. The colony is capped at 256 drawn cells, then the cycle restarts.
// From generation 4 the bacteria release toxins (orange, enlarged molecules). Tissue cells that collect toxin are damaged:
// they darken, their membranes bleb and leak cell contents (small pale particles), and the worst-hit cell dies and breaks up.
// The damage causes the symptoms of disease. Colours: bacteria green; toxins orange; host cells warm pink.

const GEN_S = 3, MAXG = 8, HOLD = 6;

export function buildInfection(ctx) {
  const { low } = ctx, rand = rng(71);
  const env = makeEnv('infection', { unitUm: 1, radius: 60, params: { play: true, labels: true, toxins: true } });
  const G = env.group, L = applyLook(G, 'tissue', { keyPos: [15, 40, 30] });
  env.fog = { color: 0x4b3226, density: 0.018 }; env.headlamp = L.headlamp;
  const labs = []; const lab = (t, p, px = 0.03) => { const s = labelSprite(t, { font: 22, px }); s.position.copy(p); G.add(s); labs.push(s); return s; };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(1, 1, 1), P = V(), col = new THREE.Color();
  // ---------------------------------------------------------------- extracellular matrix: collagen fibres and tissue fluid
  const colM = bioMat({ color: 0xe0b8a0, roughness: 0.65, rimStrength: 0.2, key: 'inf-col' });
  for (let i = 0; i < (low ? 18 : 34); i++) {
    const y = -10 + rand() * 22, a = rand() * Math.PI, z0 = -3 * rand();
    const c = curve([[-40, y, z0 + Math.cos(a) * 8], [-12, y + (rand() - 0.5) * 4, z0], [12, y + (rand() - 0.5) * 4, z0 + (rand() - 0.5) * 6], [40, y, z0 - Math.cos(a) * 8]].map(p => [p[0] * Math.cos(a * 0.4), p[1], p[2]]));
    const f = new THREE.Mesh(varTubeGeo(c, () => 0.16 + rand() * 0.12, { seg: 40, radial: 6 }), colM); f.userData.pick = 'collagen fibre (tissue between the cells)'; f.position.z = -16 - rand() * 8; G.add(f);
  }
  const fluid = cytosol(low ? 200 : 450, () => V((rand() - 0.5) * 70, -12 + rand() * 30, -20 + rand() * 36), 0xffe0b0, 0.18, 0.28, ctx.glow, { fade: [2, 7] }); fluid.userData.noPick = true; G.add(fluid);
  // ---------------------------------------------------------------- capillary with red blood cells (behind)
  const capC = curve([[-45, -6, -10], [-15, -5, -12], [15, -7, -11], [45, -6, -9]]);
  const cap = new THREE.Mesh(varTubeGeo(capC, () => 4.2, { seg: 60, radial: 24 }), bioMat({ color: 0xd8707c, roughness: 0.5, opacity: 0.5, side: THREE.DoubleSide, rimStrength: 0.4, key: 'inf-cap' }));
  cap.userData.pick = 'capillary (white blood cells will arrive from here)'; G.add(cap);
  const rbc = flowingRBCs(capC, { n: low ? 12 : 22, r: 2.6, size: 3.75, speed: 0.01, rand }); rbc.mesh.userData.pick = 'red blood cell'; G.add(rbc.mesh);
  // ---------------------------------------------------------------- host tissue cells (nine), each with a nucleus
  const cellPos = [V(-11, 2, -3), V(-2, 7, -7), V(10, 2.5, -5), V(20, 6, -3), V(-9, -7, 0), V(4, -8, 1), V(16, -6, 2), V(-21, -3, 2), V(26, -2, -8)];
  const cells = cellPos.map((p, i) => {
    const geo = tissueCellGeo(4.6, i + 3), base = geo.attributes.position.array.slice();
    const m = bioMat({ color: 0xe8a0a0, roughness: 0.6, mottle: 0.3, mottleScale: 0.5, rimStrength: 0.25, opacity: 0.88, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, m); mesh.position.copy(p); mesh.rotation.set(rand() * 3, rand() * 3, rand() * 3); mesh.userData.pick = 'body (tissue) cell'; G.add(mesh);
    const nuc = new THREE.Mesh(blobGeo(1.8, { seg: 20, amp: 0.1, seed: i }), bioMat({ color: 0x6a3a8a, roughness: 0.5, key: 'inf-nuc' })); nuc.position.copy(p); nuc.userData.pick = 'nucleus of a body cell'; G.add(nuc);
    return { p, mesh, nuc, geo, base, dmg: 0, dist: 0, m };
  });
  // ---------------------------------------------------------------- the colony
  const C0 = V(3, 0.5, 3), BR = 0.5, NMAX = low ? 128 : 256;
  const offs = clusterOffsets(NMAX, BR, rand).map(o => o.multiplyScalar(1.02));
  offs.sort((a, b) => a.length() - b.length());
  cells.forEach(c => { c.dist = c.p.distanceTo(C0); });
  const bact = new THREE.InstancedMesh(coccusGeo(BR, 14), bacteriumMat(), NMAX); bact.userData.pick = 'bacteria dividing (binary fission)'; bact.frustumCulled = false; G.add(bact);
  // parent of cell i: the nearest earlier cell (cells i ≥ 2^(g-1) are born in generation g from a parent born before)
  const gOf = (i) => i === 0 ? 0 : Math.floor(Math.log2(i)) + 1;
  const parent = offs.map((o, i) => { if (i === 0) return 0; const lim = 1 << (gOf(i) - 1); let best = 0, bd = 1e9; for (let j = 0; j < lim; j++) { const d = offs[j].distanceTo(o); if (d < bd) { bd = d; best = j; } } return best; });
  // toxins
  const TN = low ? 120 : 260, tox = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.38, 0), bioMat({ color: PATHOGEN_COL.toxin, roughness: 0.4, rimStrength: 0.5, emissive: 0xa04000, emissiveIntensity: 0.8, key: 'inf-tox' }), TN);
  tox.userData.pick = 'toxins (poisons made by the bacteria)'; tox.frustumCulled = false; G.add(tox);
  const toxs = Array.from({ length: TN }, () => ({ on: false, p: V(), v: V(), age: 0, target: null }));
  // leaking cell contents
  const LN = low ? 80 : 160, leak = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 6, 5), bioMat({ color: 0xf8e0c8, roughness: 0.5, key: 'inf-leak' }), LN);
  leak.userData.pick = 'contents leaking from a damaged cell'; leak.frustumCulled = false; G.add(leak);
  const leaks = Array.from({ length: LN }, () => ({ on: false, p: V(), v: V(), age: 0 }));
  // counter
  let counter = null, shownG = -1;
  const setCounter = (g) => { if (g === shownG) return; shownG = g; if (counter) { G.remove(counter); counter.material.map.dispose(); }
    counter = labelSprite(`Generation ${g}: ${2 ** g} bacteria${2 ** g > NMAX ? ` (${NMAX} drawn)` : ''}  ·  the number doubles each generation`, { font: 24, px: 0.032, bg: 'rgba(30,60,20,0.85)' }); counter.position.set(3, 11, 3); counter.visible = env.params.labels; G.add(counter); };
  lab('Body cells damaged by toxins', V(-6, 9, -2)); lab('Capillary', V(-30, -1, -10));
  // ---------------------------------------------------------------- state
  let T = 0; // seconds since the colony started
  const dmgCol = new THREE.Color(0x8a5a50), okCol = new THREE.Color(0xe8a0a0);
  const step = (dt, t) => {
    rbc.update(dt);
    if (!env.params.play) return;
    T += dt; const cycle = GEN_S * MAXG + HOLD; if (T > cycle) { T = 0; cells.forEach(c => { c.dmg = 0; }); toxs.forEach(x => { x.on = false; }); }
    const gf = Math.min(MAXG, T / GEN_S), g = Math.floor(gf), f = gf - g;
    setCounter(g);
    const n = Math.min(NMAX, 2 ** g), nNext = Math.min(NMAX, 2 ** (g + 1));
    for (let i = 0; i < NMAX; i++) {
      if (i < n) { M.compose(P.copy(offs[i]).add(C0), Q.identity(), S.setScalar(1)); }
      else if (i < nNext && g < MAXG) { // being born: grows out of its parent (binary fission)
        const e = Math.max(0, (f - 0.4) / 0.6); P.copy(offs[parent[i]]).lerp(offs[i], e).add(C0); M.compose(P, Q.identity(), S.setScalar(0.6 + 0.4 * e)); if (e <= 0) M.makeScale(0, 0, 0);
      } else M.makeScale(0, 0, 0);
      bact.setMatrixAt(i, M);
    }
    bact.instanceMatrix.needsUpdate = true;
    // toxins: emitted in proportion to the number of bacteria once there are 16 or more
    const rate = env.params.toxins && g >= 4 ? Math.min(40, n / 6) : 0;
    let emit = rate * dt + (rand() < (rate * dt) % 1 ? 1 : 0);
    for (const x of toxs) {
      if (!x.on && emit >= 1) { emit -= 1; x.on = true; x.age = 0; x.p.copy(offs[Math.floor(rand() * n)]).add(C0); x.target = cells[Math.floor(rand() * 5) % cells.length];
        const near = cells.slice().sort((a, b) => a.dist - b.dist); x.target = near[Math.floor(rand() * rand() * 6)]; x.v.copy(x.target.p).sub(x.p).normalize().multiplyScalar(2 + rand() * 2); }
      if (!x.on) { M.makeScale(0, 0, 0); }
      else {
        x.age += dt; x.v.x += (rand() - 0.5) * dt * 6; x.v.y += (rand() - 0.5) * dt * 6; x.v.z += (rand() - 0.5) * dt * 6;
        x.p.addScaledVector(x.v, dt);
        if (x.p.distanceTo(x.target.p) < 5.2) { x.on = false; x.target.dmg = Math.min(1, x.target.dmg + 0.012 * (x.target.dist < 12 ? 1.6 : 1)); }
        if (x.age > 14) x.on = false;
        M.compose(x.p, Q.identity(), S.setScalar(1));
      }
      tox.setMatrixAt(toxs.indexOf(x), M);
    }
    tox.instanceMatrix.needsUpdate = true;
    // damaged cells: darken, bleb, leak; the most damaged one breaks up
    cells.forEach((c, k) => {
      c.m.color.copy(okCol).lerp(dmgCol, c.dmg);
      const pa = c.geo.attributes.position.array, b = c.base, bl = c.dmg * 0.35;
      for (let i = 0; i < pa.length; i += 3) { const w = 1 + bl * Math.max(0, Math.sin(b[i] * 1.7 + t * 0.6 + k) * Math.sin(b[i + 1] * 2.1 + k)) ** 3 - (c.dmg > 0.85 ? (c.dmg - 0.85) * 1.2 * Math.abs(Math.sin(b[i + 2] * 3)) : 0); pa[i] = b[i] * w; pa[i + 1] = b[i + 1] * w; pa[i + 2] = b[i + 2] * w; }
      c.geo.attributes.position.needsUpdate = true; if (k === 0 || (t * 10 | 0) % 9 === k) c.geo.computeVertexNormals();
      c.m.opacity = 0.88 - 0.35 * Math.max(0, c.dmg - 0.7);
      if (c.dmg > 0.3 && rand() < dt * c.dmg * 6) { const l = leaks.find(z => !z.on); if (l) { l.on = true; l.age = 0; const d = V(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(); l.p.copy(c.p).addScaledVector(d, 5.6); l.v.copy(d).multiplyScalar(1 + rand()); } }
    });
    leaks.forEach((l, i) => { if (l.on) { l.age += dt; l.p.addScaledVector(l.v, dt); if (l.age > 6) l.on = false; M.compose(l.p, Q.identity(), S.setScalar(1 - l.age / 7)); } else M.makeScale(0, 0, 0); leak.setMatrixAt(i, M); });
    leak.instanceMatrix.needsUpdate = true;
  };
  env.updaters.push(step);
  env.onSet.labels = (v) => { labs.forEach(s => { s.visible = !!v; }); if (counter) counter.visible = !!v; };
  env.warm = (secs) => { for (let k = 0; k < secs * 30; k++) env.update(1 / 30, k / 30); };
  // used by the infection tracker and tests
  env.generation = () => Math.min(MAXG, Math.floor(T / GEN_S));
  env.onEnterVp = (id) => { T = id === 'in_toxin' ? GEN_S * 6.5 : 0; if (id === 'in_toxin') cells.forEach(c => { c.dmg = Math.max(0, 0.75 - c.dist / 40); }); else cells.forEach(c => { c.dmg = 0; }); };
  env.vps = {
    in_tissue: vp([8, 5, 17], [3, 0.5, 2]),
    in_toxin: vp([-2, 6, 24], [-3, 0, -1])
  };
  env.anchors = { dividing: V(3, 3.5, 4.5), damaged: V(-3, 6, -2), capillary: V(-20, -2, -9), toxin: V(-2, 2, 4) };
  env.hsRange = 45;
  return env;
}
