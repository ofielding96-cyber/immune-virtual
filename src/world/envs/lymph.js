import * as THREE from 'three';
import { makeEnv, vp, cytosol } from '../envkit.js';
import { bioMat } from '../materials.js';
import { V, rng } from '../parts.js';
import { labelSprite } from '../kit.js';
import { applyLook } from '../lib/lighting.js';
import { lymphocyte, rodGeo, bacteriumMat, antibodyGeo, antibodyMat, antigenGeo, antigenMat, surfacePointsCapsule, orientTo } from '../lib/immune.js';
import { canvasTex } from '../lib/room.js';
import { primarySecondary } from '../../sim/infection.js';

// CHECKPOINTS 5–6 – inside a lymph node (1 world unit = 1 µm: lymphocytes ≈ 7.5 µm, bacteria ≈ 2 µm; antibodies are
// drawn about 50× enlarged so that their shape can be seen).
// Lymphocytes carry antibody molecules on their surface; each lymphocyte has ONE binding-site shape (cone = A, block = B,
// knob = C). Three zones, left to right:
//   ab_lymph (x = 0): a pathogen carrying cone antigens arrives. Only the lymphocyte whose antibodies fit (type A) responds:
//     it divides many times (a clone), and daughter cells become PLASMA CELLS, packed with rough ER, that release antibodies.
//   va_vaccine (x = 45): a vaccine – DEAD or INACTIVE pathogens (grey; they cannot reproduce or cause disease) still carry
//     the antigens, so the matching lymphocyte is stimulated in the same way; some of its daughters become MEMORY CELLS (gold).
//   va_memory (x = 90): years later, many memory cells are waiting. When the live pathogen arrives they respond at once and
//     plasma cells flood the area with antibodies. The panel plots the SIMULATED antibody levels of the first and second
//     responses from the shared model (sim/infection.js primarySecondary).
// Simplified: in the body these steps take days, and many other cells (e.g. T cells) are involved – not required at GCSE.

const ZX = { lymph: 0, vaccine: 45, memory: 90 };

export function buildLymph(ctx) {
  const { low } = ctx, rand = rng(91);
  const env = makeEnv('lymph', { unitUm: 1, radius: 130, params: { play: true, labels: true } });
  const G = env.group, L = applyLook(G, 'tissue', { keyPos: [20, 40, 50] });
  env.fog = { color: 0x2a2438, density: 0.008 }; env.headlamp = L.headlamp;
  const labs = []; const lab = (t, p, px = 0.03) => { const s = labelSprite(t, { font: 22, px }); s.position.copy(p); G.add(s); labs.push(s); return s; };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(1, 1, 1), P = V();
  const haze = cytosol(low ? 300 : 600, () => V(-30 + rand() * 150, -20 + rand() * 40, -25 + rand() * 40), 0xd8d0ff, 0.25, 0.25, ctx.glow, { fade: [3, 10] }); haze.userData.noPick = true; G.add(haze);
  // reticular fibres of the lymph node (background mesh)
  const fibM = bioMat({ color: 0xc8b8d8, roughness: 0.7, key: 'ly-fib' });
  for (let i = 0; i < (low ? 14 : 26); i++) { const a = V(-30 + rand() * 150, -20 + rand() * 40, -38 - rand() * 10), b = a.clone().add(V((rand() - 0.5) * 30, (rand() - 0.5) * 30, (rand() - 0.5) * 10));
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, a.distanceTo(b), 5), fibM); f.position.copy(a).lerp(b, 0.5); f.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); f.userData.pick = 'fibres of the lymph node'; G.add(f); }
  // ---------------------------------------------------------------- helpers
  const mkLym = (kind, pos, { memory = false, plasma = false, seed = 1 } = {}) => {
    const l = lymphocyte({ R: 3.8, seed, plasma, receptors: plasma ? 0 : (low ? 14 : 26), kind });
    l.group.position.copy(pos); G.add(l.group);
    const name = plasma ? 'plasma cell (releases antibodies)' : memory ? `memory cell (type ${kind} lymphocyte; stays for years)` : `lymphocyte (type ${kind}: its antibodies fit ${kind === 'A' ? 'cone' : kind === 'B' ? 'block' : 'knob'}-shaped antigens)`;
    l.group.traverse(o => { if ((o.isMesh || o.isInstancedMesh) && !/receptor/.test(o.userData.pick || '')) o.userData.pick = name; });
    if (memory) l.membrane.material = bioMat({ color: 0xffe28a, roughness: 0.5, opacity: 0.42, side: THREE.DoubleSide, rimStrength: 0.5, rim: 0xffe890, key: 'ly-mem-gold' });
    return l;
  };
  const mkPathogen = (pos, dead) => {
    const g = new THREE.Group(); g.position.copy(pos); G.add(g);
    const b = new THREE.Mesh(rodGeo(2.4, 0.55, 16), bacteriumMat(dead ? 0x8a8a84 : 0x8fae5a)); b.userData.pick = dead ? 'vaccine: dead (inactive) pathogen – still carries its antigens' : 'pathogen carrying cone-shaped antigens'; g.add(b);
    const pts = surfacePointsCapsule(14, 2.4, 0.55, rand);
    const ag = new THREE.InstancedMesh(antigenGeo('A', 0.55), antigenMat('A'), pts.length); ag.userData.pick = 'antigen (cone-shaped)';
    pts.forEach((s, i) => { orientTo(M, s.p, s.n, 1, rand() * 6); ag.setMatrixAt(i, M); }); g.add(ag);
    if (dead) { // broken: a gap in the wall
      const crack = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.08, 6, 20), bioMat({ color: 0x404040, key: 'ly-crack' })); crack.rotation.y = Math.PI / 2; crack.position.x = 0.3; crack.userData.pick = b.userData.pick; g.add(crack);
    }
    return g;
  };
  // antibody stream (shared pool)
  const AN = low ? 120 : 260, abIM = new THREE.InstancedMesh(antibodyGeo('A', 0.55, { detail: low ? 0 : 1 }), antibodyMat(), AN); abIM.userData.pick = 'antibodies (type A) released by plasma cells'; abIM.frustumCulled = false; G.add(abIM);
  const abs = Array.from({ length: AN }, () => ({ on: false, p: V(), v: V(), q: new THREE.Quaternion(), spin: V(rand() - 0.5, rand() - 0.5, rand() - 0.5), age: 0 }));
  const emitAb = (from) => { const a = abs.find(x => !x.on); if (!a) return; a.on = true; a.age = 0; const d = V(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(); a.p.copy(from).addScaledVector(d, 4.2); a.v.copy(d).multiplyScalar(3 + rand() * 3); a.q.setFromEuler(new THREE.Euler(rand() * 6, rand() * 6, rand() * 6)); };
  // a zone: one row of lymphocytes of different types; the type-A cell forms a clone
  const zone = (x0, { dead = false, memoryStart = 0, cloneN = 8 } = {}) => {
    const types = ['B', 'C', 'A', 'B', 'C'];
    const cells = types.map((k, i) => mkLym(k, V(x0 - 16 + i * 8, (i % 2) * 3 - 6, (i % 3) * 2 - 6), { seed: i + x0 }));
    const A = cells[2];
    const pathogen = mkPathogen(V(x0 - 2, 14, 4), dead);
    const clone = [];
    for (let k = 0; k < cloneN; k++) {
      const a = k / cloneN * Math.PI * 2, r = 9 + (k % 2) * 3, pos = V(x0 + Math.cos(a) * r, 3 + Math.sin(a) * r * 0.7, 6 + (k % 3) * 2);
      const kind = dead ? (k % 2 ? 'memory' : 'plasma') : (k < 2 ? 'memory' : 'plasma');
      const c = mkLym('A', pos, { plasma: kind === 'plasma', memory: kind === 'memory', seed: 40 + k + x0 }); c.kind = kind; c.home = pos; c.group.visible = false; clone.push(c);
    }
    const mem = [];
    for (let k = 0; k < memoryStart; k++) { const pos = V(x0 - 14 + (k % 5) * 7, 14 + Math.floor(k / 5) * 7 - 26, -4 - (k % 2) * 4); mem.push(mkLym('A', pos, { memory: true, seed: 70 + k })); }
    return { x0, cells, A, pathogen, clone, mem };
  };
  const Z1 = zone(ZX.lymph), Z2 = zone(ZX.vaccine, { dead: true, cloneN: 6 }), Z3 = zone(ZX.memory, { memoryStart: low ? 6 : 10, cloneN: 10 });
  // vaccine syringe tip (illustrative, NOT to scale – a needle is far larger than these cells)
  const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.2, 18, 16), new THREE.MeshStandardMaterial({ color: 0xc8d0d8, metalness: 0.7, roughness: 0.25 }));
  needle.position.set(ZX.vaccine - 14, 22, 2); needle.rotation.z = -0.9; needle.userData.pick = 'vaccine injection (symbol – not to scale)'; G.add(needle);
  // ---------------------------------------------------------------- the graph panel (simulated data)
  const ps = primarySecondary();
  const graph = canvasTex(1024, 640, (x, w, h) => {
    x.fillStyle = 'rgba(10,16,28,0.94)'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#ffd166'; x.font = 'bold 30px "Segoe UI", Arial'; x.fillText('SIMULATED DATA · antibody level after two exposures', 30, 46);
    const X0 = 110, Y0 = 560, GW = 860, GH = 430, mx = ps.t[ps.t.length - 1], my = 100;
    x.strokeStyle = '#9fb4c6'; x.lineWidth = 3; x.beginPath(); x.moveTo(X0, Y0 - GH); x.lineTo(X0, Y0); x.lineTo(X0 + GW, Y0); x.stroke();
    x.fillStyle = '#c8d4e0'; x.font = '24px "Segoe UI", Arial'; x.fillText('Time / days', X0 + GW / 2 - 50, Y0 + 52);
    x.save(); x.translate(40, Y0 - GH / 2 + 110); x.rotate(-Math.PI / 2); x.fillText('Antibody level (arbitrary units)', 0, 0); x.restore();
    for (let d = 0; d <= mx; d += 7) { const px = X0 + d / mx * GW; x.fillText(String(d), px - 10, Y0 + 26); }
    x.strokeStyle = '#4fc3f7'; x.lineWidth = 5; x.beginPath();
    ps.t.forEach((t, i) => { const px = X0 + t / mx * GW, py = Y0 - ps.antibody[i] / my * GH; if (i) x.lineTo(px, py); else x.moveTo(px, py); }); x.stroke();
    const mark = (day, txt) => { const px = X0 + day / mx * GW; x.strokeStyle = '#ffd166'; x.lineWidth = 2; x.setLineDash([8, 8]); x.beginPath(); x.moveTo(px, Y0); x.lineTo(px, Y0 - GH); x.stroke(); x.setLineDash([]); x.fillStyle = '#ffd166'; x.fillText(txt, px + 8, Y0 - GH + 24); };
    mark(0, '1st exposure (vaccine)'); mark(ps.second, '2nd exposure (live pathogen)');
    x.fillStyle = '#e8f0f6'; x.fillText(`Primary response: peak ${ps.primary.value.toFixed(0)} after ${ps.primary.afterDays} days`, X0 + 20, Y0 - 120);
    x.fillText(`Secondary response: peak ${ps.secondary.value.toFixed(0)} after ${ps.secondary.afterDays} days`, X0 + GW / 2 + 10, Y0 - GH + 70);
  });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(32, 20), new THREE.MeshBasicMaterial({ map: graph, toneMapped: false, side: THREE.DoubleSide }));
  panel.position.set(ZX.memory + 38, 5, -2); panel.rotation.y = -0.2; panel.userData.pick = 'graph: primary and secondary response (simulated data)'; G.add(panel);
  env.response = ps;
  // labels
  lab('Only the lymphocyte whose antibodies FIT the antigen responds', V(ZX.lymph, 26, 0));
  lab('It divides; plasma cells release antibodies', V(ZX.lymph, -14, 8));
  lab('Vaccine: dead or inactive pathogens with the same antigens', V(ZX.vaccine, 26, 0));
  lab('Memory cells (gold) stay for years', V(ZX.vaccine, -14, 8));
  lab('Second exposure: memory cells respond fast', V(ZX.memory, 26, 0));
  lab('Lymphocytes ≈ 7.5 µm · antibodies enlarged about 50×', V(ZX.vaccine, 34, 0), 0.025);
  // ---------------------------------------------------------------- timelines (cycle 24 s): pathogen arrives → binding → clone → antibodies
  let T = 0;
  const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const runZone = (Z, t, dt, fast) => {
    const k = fast ? 0.35 : 1;   // the secondary response runs about three times faster
    const arrive = ss(0, 4 * k, t), divide = ss(5 * k, 12 * k, t);
    Z.pathogen.position.set(Z.x0 - 2 + 2 * arrive, 14 - 9.2 * arrive + 0.3 * Math.sin(T), 4 - 4.6 * arrive);
    Z.pathogen.rotation.set(0.4, T * 0.3, 0.3 + (1 - arrive) * T * 0.4);
    Z.A.group.scale.setScalar(1 + 0.12 * Math.sin(T * 3) * (t > 4 * k && t < 12 * k ? 1 : 0));
    Z.clone.forEach((c, i) => { const born = ss(5 * k + i * 0.6 * k, 6 * k + i * 0.6 * k, t); c.group.visible = born > 0.01; c.group.position.copy(Z.A.group.position).lerp(c.home, born); c.group.scale.setScalar(0.5 + 0.5 * born);
      if (c.kind === 'plasma' && born > 0.99 && t > 12 * k && t < 22 && env.params.play && rand() < dt * (fast ? 7 : 3)) emitAb(c.group.position); });
    Z.mem.forEach(m => { m.group.position.y += 0.002 * Math.sin(T + m.group.position.x); });
    if (fast) Z.mem.forEach((m, i) => { if (t > 2 && t < 22 && rand() < dt * 2) emitAb(m.group.position); });
    return divide;
  };
  const step = (dt, t) => {
    if (env.params.play) T += dt;
    const tc = T % 24;
    runZone(Z1, tc, dt, false); runZone(Z2, tc, dt, false); runZone(Z3, tc, dt, true);
    // vaccine on: the vaccine pathogens never multiply (they are dead) – none of them divides
    abs.forEach((a, i) => { if (a.on) { a.age += dt; a.v.multiplyScalar(1 - dt * 0.5); a.v.x += (rand() - 0.5) * dt * 3; a.v.y += (rand() - 0.5) * dt * 3; a.p.addScaledVector(a.v, dt); a.q.multiply(Q.setFromEuler(new THREE.Euler(a.spin.x * dt, a.spin.y * dt, 0))); if (a.age > 12 || tc < 0.1) a.on = false; M.compose(a.p, a.q, S.setScalar(1)); } else M.makeScale(0, 0, 0); abIM.setMatrixAt(i, M); });
    abIM.instanceMatrix.needsUpdate = true;
    needle.position.y = 26 + 1.5 * Math.sin(t * 0.8);
  };
  env.updaters.push(step);
  env.onSet.labels = (v) => labs.forEach(s => { s.visible = !!v; });
  env.warm = (secs) => { for (let k = 0; k < secs * 30; k++) env.update(1 / 30, k / 30); };
  env.onEnterVp = () => { T = 0; abs.forEach(a => { a.on = false; }); };
  env.vps = {
    ab_lymph: vp([ZX.lymph + 4, 7, 32], [ZX.lymph, 2, 0]),
    va_vaccine: vp([ZX.vaccine + 2, 9, 32], [ZX.vaccine - 2, 4, 0]),
    va_memory: vp([ZX.memory + 16, 7, 46], [ZX.memory + 19, 3, 0])
  };
  env.anchors = { matching: V(ZX.lymph, 2, 6), vaccine: V(ZX.vaccine - 2, 16, 5), memory: V(ZX.memory - 8, -8, 2), graph: V(ZX.memory + 38, 15.5, -2), plasma: V(ZX.lymph + 9, 3, 8) };
  env.hsRange = 90;
  return env;
}
