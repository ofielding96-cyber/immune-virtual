import * as THREE from 'three';
import { makeEnv, vp, cytosol } from '../envkit.js';
import { bioMat } from '../materials.js';
import { V, rng } from '../parts.js';
import { labelSprite } from '../kit.js';
import { applyLook, backdrop } from '../lib/lighting.js';
import { rodGeo, coccusGeo, bacteriumMat, antibodyGeo, antibodyMat, abTip, antigenGeo, antigenMat, surfacePointsCapsule, surfacePointsSphere, orientTo, ANTIGEN } from '../lib/immune.js';

// CHECKPOINT 5 – Antibodies. An explanatory model, NOT to scale: antibodies are drawn ≈ 50× larger relative to the bacteria
// (a real antibody is ≈ 0.015 µm across; a bacterium ≈ 1–2 µm), so that the shape of the binding sites can be seen.
//   • Bacterium A (rod) carries cone-shaped antigens; bacterium B (round) carries block-shaped antigens.
//   • Anti-A antibodies have binding sites complementary to the cone antigen; anti-B to the block. Each antibody drifts at
//     random; when it meets its MATCHING antigen it binds (the binding site at the arm tip fits the antigen); when it meets
//     a non-matching antigen it does not fit and drifts away. Antibodies are made by B lymphocytes for one antigen only.
//   • Agglutination: each antibody has two binding sites, so it can bind two pathogens at once – pathogens are clumped,
//     which makes them easier for phagocytes to engulf.
//   • Antitoxins: antibodies that bind toxin molecules, neutralising them.

export function buildAntibody(ctx) {
  const { low } = ctx, rand = rng(53);
  const env = makeEnv('antibody', { unitUm: null, radius: 45, params: { antiA: true, antiB: true, labels: true, play: true } });
  const G = env.group; applyLook(G, 'studio', { keyPos: [10, 25, 30] });
  env.fog = { color: 0x1a2230, density: 0.012 }; env.headlamp = 0.45;
  backdrop(G, { top: 0x2c3a4e, mid: 0x1c2534, bottom: 0x10141c, glow: 0x3a4a64, radius: 200 });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V(), S = V(1, 1, 1), up = V(0, 1, 0);
  const AS = 0.75;                        // antibody size
  const AGS = 1.0;                        // antigen size
  const agH = { A: 0.32 * AGS, B: 0.3 * AGS, T: 0.2 * AGS };
  // ---------------------------------------------------------------- the two bacteria with their antigens
  const mkBact = (kind, pos, geo, pts) => {
    const g = new THREE.Group(); g.position.copy(pos); G.add(g);
    const body = new THREE.Mesh(geo, bacteriumMat(kind === 'A' ? 0x8fae5a : 0x7fa0b8)); body.userData.pick = kind === 'A' ? 'bacterium A (rod-shaped)' : 'bacterium B (round)'; g.add(body);
    const ag = new THREE.InstancedMesh(antigenGeo(kind, AGS), antigenMat(kind), pts.length); ag.userData.pick = `antigen on bacterium ${kind} (${ANTIGEN[kind].name})`;
    pts.forEach((s, i) => { orientTo(M, s.p, s.n, 1, rand() * 6); ag.setMatrixAt(i, M); }); g.add(ag);
    return { kind, g, pts: pts.map(s => ({ ...s, taken: false })), spin: V(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(), R: kind === 'A' ? 1.0 : 1.5 };
  };
  const bA = mkBact('A', V(-6.5, 2.5, 0), rodGeo(4.6, 1.0, 20), surfacePointsCapsule(low ? 18 : 28, 4.6, 1.0, rand).map(s => ({ p: s.p.multiplyScalar(0.97), n: s.n })));
  const bB = mkBact('B', V(6.5, 2.5, 0), coccusGeo(1.5, 28), surfacePointsSphere(low ? 16 : 24, 1.47, rand));
  const bacts = [bA, bB];
  // ---------------------------------------------------------------- free antibodies (random walk; bind only to the matching antigen)
  const abGeo = { A: antibodyGeo('A', AS, { detail: low ? 0 : 1 }), B: antibodyGeo('B', AS, { detail: low ? 0 : 1 }) };
  const nEach = low ? 6 : 10;
  const abs = [], im = {};
  for (const kind of ['A', 'B']) {
    im[kind] = new THREE.InstancedMesh(abGeo[kind], antibodyMat(), nEach); im[kind].userData.pick = kind === 'A' ? 'anti-A antibody (binding sites fit the cone-shaped antigen)' : 'anti-B antibody (binding sites fit the block-shaped antigen)';
    im[kind].frustumCulled = false; G.add(im[kind]);
    for (let i = 0; i < nEach; i++) abs.push({ kind, i, pos: V((rand() - 0.5) * 20, 2.5 + (rand() - 0.5) * 9, (rand() - 0.5) * 8), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * 6, rand() * 6, rand() * 6)), vel: V(), spin: V(rand() - 0.5, rand() - 0.5, rand() - 0.5), state: 'free', timer: 2 + rand() * 6 });
  }
  const tipL = abTip(AS, 1), tipR = abTip(AS, -1);
  // pose (local to a bacterium) that puts the binding site at the arm tip onto an antigen
  const bindPose = (b, s, side) => {
    // the arm points straight at the antigen; of the possible rolls about that axis, keep the one that holds the rest of
    // the antibody (hinge and other arm) furthest from the bacterium, so nothing passes through the cell
    const tip = side > 0 ? tipL : tipR, other = side > 0 ? tipR : tipL, q0 = new THREE.Quaternion().setFromUnitVectors(tip.dir, s.n.clone().negate());
    const target = s.p.clone().addScaledVector(s.n, agH[b.kind] + 0.05);
    let best = null, bs = -1e9;
    for (let k = 0; k < 16; k++) {
      const q = q0.clone().premultiply(new THREE.Quaternion().setFromAxisAngle(s.n, k / 16 * 6.283 + rand() * 0.2));
      const p = target.clone().sub(tip.p.clone().applyQuaternion(q));
      const o = other.p.clone().applyQuaternion(q).add(p), stem = V(0, -1.1 * AS, 0).applyQuaternion(q).add(p);
      const sc = Math.min(o.length(), stem.length()) + 0.2 * (o.length() + stem.length());
      if (sc > bs) { bs = sc; best = { p, q }; }
    }
    return best;
  };
  const nofit = [0, 1, 2].map(() => { const sp = labelSprite("✕ doesn't fit", { font: 22, bg: 'rgba(150,30,40,0.85)', px: 0.032 }); sp.visible = false; G.add(sp); return { sp, t: 0 }; });
  const fitLab = [0, 1].map(() => { const sp = labelSprite('✓ binds: shapes are complementary', { font: 22, bg: 'rgba(20,110,60,0.85)', px: 0.032 }); sp.visible = false; G.add(sp); return { sp, t: 0 }; });
  const flash = (pool, p) => { const f = pool.reduce((a, x) => x.t < a.t ? x : a); f.t = 1.8; f.sp.position.copy(p).add(V(0, 1.4, 0)); };
  const box = { min: V(-13, -2.5, -5), max: V(13, 8, 5) };
  const tmpP = V(), tmpQ = new THREE.Quaternion(), wq = new THREE.Quaternion();
  let cycle = 0;
  const stepAbs = (dt, t) => {
    cycle += dt;
    if (cycle > 50) { // release everything and start again (so the binding can be watched repeatedly)
      cycle = 0; bacts.forEach(b => b.pts.forEach(s => { s.taken = false; }));
      abs.forEach(a => { if (a.state === 'bound' || a.state === 'dock') { a.state = 'free'; a.timer = 2 + rand() * 4; a.vel.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(3); } });
    }
    for (const a of abs) {
      const on = a.kind === 'A' ? env.params.antiA : env.params.antiB;
      if (!on) { M.makeScale(0, 0, 0); im[a.kind].setMatrixAt(a.i, M); if (a.state === 'bound' || a.state === 'dock') { a.site.taken = false; a.state = 'free'; } continue; }
      if (a.state === 'free') {
        a.vel.x += (rand() - 0.5) * dt * 6; a.vel.y += (rand() - 0.5) * dt * 6; a.vel.z += (rand() - 0.5) * dt * 6; a.vel.multiplyScalar(1 - dt * 0.8);
        a.pos.addScaledVector(a.vel, dt);
        for (const k of ['x', 'y', 'z']) { if (a.pos[k] < box.min[k]) { a.pos[k] = box.min[k]; a.vel[k] = Math.abs(a.vel[k]); } if (a.pos[k] > box.max[k]) { a.pos[k] = box.max[k]; a.vel[k] = -Math.abs(a.vel[k]); } }
        for (const b of bacts) { const d = a.pos.distanceTo(b.g.position), r = b.R + 2.2; if (d < r) a.pos.sub(b.g.position).setLength(r).add(b.g.position); }
        tmpQ.setFromEuler(new THREE.Euler(a.spin.x * dt, a.spin.y * dt, a.spin.z * dt)); a.q.multiply(tmpQ);
        a.timer -= dt * (env.params.play ? 1 : 0);
        if (a.timer < 0) { // head for one of the two bacteria
          const b = bacts[rand() < 0.5 ? 0 : 1];
          if (b.kind === a.kind) { const free = b.pts.filter(s => !s.taken); if (free.length) { a.site = free[Math.floor(rand() * free.length)]; a.site.taken = true; a.bact = b; a.side = rand() < 0.5 ? 1 : -1; a.pose = bindPose(b, a.site, a.side); a.from = { p: a.pos.clone(), q: a.q.clone() }; a.state = 'dock'; a.u = 0; } else a.timer = 3; }
          else { a.bact = b; const s = b.pts[Math.floor(rand() * b.pts.length)]; a.site = s; a.from = { p: a.pos.clone(), q: a.q.clone() }; a.pose = bindPose(b, s, 1); a.pose.p.addScaledVector(s.n, 0.35); a.state = 'try'; a.u = 0; }
        }
      }
      if (a.state === 'dock' || a.state === 'try') {
        a.u = Math.min(1, a.u + dt / 2.4); const e = a.u * a.u * (3 - 2 * a.u);
        tmpP.copy(a.pose.p).applyQuaternion(a.bact.g.quaternion).add(a.bact.g.position); wq.copy(a.bact.g.quaternion).multiply(a.pose.q);
        a.pos.copy(a.from.p).lerp(tmpP, e); a.q.copy(a.from.q).slerp(wq, e);
        if (a.u >= 1) {
          const wp = a.site.p.clone().applyQuaternion(a.bact.g.quaternion).add(a.bact.g.position);
          if (a.state === 'dock') { a.state = 'bound'; flash(fitLab, wp); }
          else { a.state = 'free'; a.timer = 3 + rand() * 5; a.vel.copy(a.site.n).applyQuaternion(a.bact.g.quaternion).multiplyScalar(3.2); flash(nofit, wp); }
        }
      }
      if (a.state === 'bound') {
        a.pos.copy(a.pose.p).applyQuaternion(a.bact.g.quaternion).add(a.bact.g.position); a.q.copy(a.bact.g.quaternion).multiply(a.pose.q);
      }
      M.compose(a.pos, a.q, S.set(1, 1, 1)); im[a.kind].setMatrixAt(a.i, M);
    }
    im.A.instanceMatrix.needsUpdate = true; im.B.instanceMatrix.needsUpdate = true;
    [...nofit, ...fitLab].forEach(f => { f.t -= dt; f.sp.visible = f.t > 0 && env.params.labels; });
  };

  // ---------------------------------------------------------------- agglutination: antibodies bridging several bacteria (static clump)
  const clump = new THREE.Group(); clump.position.set(-6, -6.5, 0); G.add(clump);
  {
    const r = 0.9, cells = [{ c: V(0, 0, 0) }], ab = [], agPts = [];
    const geoC = coccusGeo(r, 20), matC = bacteriumMat(0x8fae5a);
    // grow the clump: from an existing cell, an antibody bridges to a new cell along direction u
    const dirs = [V(1, 0.3, 0.2), V(-0.6, 0.9, -0.3), V(0.2, -0.9, 0.5), V(1, -0.4, -0.6), V(-1, -0.3, 0.4)];
    const from = [0, 0, 0, 1, 2];
    const h = agH.A + 0.05;
    dirs.forEach((u, k) => {
      u.normalize(); const c0 = cells[from[k]].c;
      const t1 = c0.clone().addScaledVector(u, r + h);                     // left arm tip touches cell c0's antigen
      const q = new THREE.Quaternion().setFromUnitVectors(tipR.dir, u.clone().negate());
      q.premultiply(new THREE.Quaternion().setFromAxisAngle(u, rand() * 6.28));
      const pos = t1.clone().sub(tipR.p.clone().applyQuaternion(q));
      const t2 = tipL.p.clone().applyQuaternion(q).add(pos), d2 = tipL.dir.clone().applyQuaternion(q);
      const c1 = t2.clone().addScaledVector(d2, h + r);                     // the other arm binds a second cell
      cells.push({ c: c1 }); ab.push({ pos, q });
      agPts.push({ p: c0.clone().addScaledVector(u, r), n: u.clone() }, { p: c1.clone().addScaledVector(d2, -r), n: d2.clone().negate() });
    });
    // extra antibodies bound by one arm, and other antigens round each cell
    cells.forEach(cell => { surfacePointsSphere(10, r, rand).forEach(s => agPts.push({ p: s.p.add(cell.c), n: s.n, extra: true })); });
    const cIM = new THREE.InstancedMesh(geoC, matC, cells.length); cIM.userData.pick = 'clump of bacteria stuck together by antibodies (agglutination)';
    cells.forEach((c, i) => { M.compose(c.c, Q.identity(), S.set(1, 1, 1)); cIM.setMatrixAt(i, M); });
    const okPts = agPts.filter(s => !s.extra || cells.every(c => s.p.clone().addScaledVector(s.n, 0.3).distanceTo(c.c) > r * 0.95));
    const aIM = new THREE.InstancedMesh(antigenGeo('A', AGS), antigenMat('A'), okPts.length); aIM.userData.pick = 'cone-shaped antigen';
    okPts.forEach((s, i) => { orientTo(M, s.p, s.n, 1, rand() * 6); aIM.setMatrixAt(i, M); });
    const bIM = new THREE.InstancedMesh(abGeo.A, antibodyMat(), ab.length); bIM.userData.pick = 'antibody holding two bacteria together (one binding site on each)';
    ab.forEach((a, i) => { M.compose(a.pos, a.q, S.set(1, 1, 1)); bIM.setMatrixAt(i, M); });
    clump.add(cIM, aIM, bIM);
    let cen = V(); cells.forEach(c => cen.add(c.c)); cen.multiplyScalar(1 / cells.length); [cIM, aIM, bIM].forEach(o => o.position.sub(cen));
  }

  // ---------------------------------------------------------------- antitoxins neutralising toxin molecules
  const toxZone = new THREE.Group(); toxZone.position.set(6.5, -6.5, 0); G.add(toxZone);
  const tN = low ? 8 : 12, toxGeo = antigenGeo('T', 1.6), toxMat = antigenMat('T');
  const tox = new THREE.InstancedMesh(toxGeo, toxMat, tN); tox.userData.pick = 'toxin molecule (made by bacteria; damages cells)';
  const atGeo = antibodyGeo('T', AS, { detail: low ? 0 : 1 });
  const atIM = new THREE.InstancedMesh(atGeo, antibodyMat(), tN); atIM.userData.pick = 'antitoxin (an antibody that binds the toxin and neutralises it)';
  toxZone.add(tox, atIM);
  const toxs = Array.from({ length: tN }, (_, i) => ({ p: V((rand() - 0.5) * 7, (rand() - 0.5) * 4, (rand() - 0.5) * 4), v: V(), bound: i < tN / 2, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * 6, rand() * 6, 0)), dir: V(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize() }));
  const stepTox = (dt) => {
    toxs.forEach((x, i) => {
      x.v.x += (rand() - 0.5) * dt * 3; x.v.y += (rand() - 0.5) * dt * 3; x.v.z += (rand() - 0.5) * dt * 3; x.v.multiplyScalar(1 - dt);
      x.p.addScaledVector(x.v, dt * (x.bound ? 0.4 : 1)); for (const [k, m] of [['x', 3.8], ['y', 2.4], ['z', 2.4]]) if (Math.abs(x.p[k]) > m) { x.p[k] = Math.sign(x.p[k]) * m; x.v[k] *= -1; }
      M.compose(x.p, x.q, S.set(1, 1, 1)); tox.setMatrixAt(i, M);
      if (x.bound) {
        const q = new THREE.Quaternion().setFromUnitVectors(tipL.dir, x.dir.clone().negate());
        const pos = x.p.clone().addScaledVector(x.dir, 0.28 * 1.6 + 0.02).sub(tipL.p.clone().applyQuaternion(q));
        M.compose(pos, q, S.set(1, 1, 1));
      } else M.makeScale(0, 0, 0);
      atIM.setMatrixAt(i, M);
    });
    tox.instanceMatrix.needsUpdate = true; atIM.instanceMatrix.needsUpdate = true;
  };
  // background haze particles (body fluid)
  const haze = cytosol(low ? 120 : 260, () => V((rand() - 0.5) * 40, -12 + rand() * 26, (rand() - 0.5) * 20), 0xbcd4ff, 0.08, 0.25, ctx.glow, { fade: [1, 4] });
  haze.userData.noPick = true; G.add(haze);

  // ---------------------------------------------------------------- labels
  const labs = [];
  const lab = (t, p, px = 0.034) => { const s = labelSprite(t, { font: 22, px }); s.position.copy(p); G.add(s); labs.push(s); return s; };
  lab('Bacterium A: cone-shaped antigens', V(-6.5, 6.6, 0)); lab('Bacterium B: block-shaped antigens', V(6.5, 6.6, 0));
  lab('Agglutination: antibodies clump pathogens together', V(-6, -3.4, 0)); lab('Antitoxins bind toxins and neutralise them', V(6.5, -3.4, 0));
  lab('Not to scale: antibodies enlarged about 50×', V(0, 9.5, 0), 0.03);

  env.updaters.push((dt, t) => {
    bacts.forEach(b => { b.g.rotateOnAxis(b.spin, dt * 0.12); b.g.position.y = 2.5 + 0.15 * Math.sin(t * 0.5 + b.R); });
    clump.rotation.y += dt * 0.1; clump.rotation.x = 0.2 * Math.sin(t * 0.2);
    stepAbs(dt, t); stepTox(dt);
  });
  env.onSet.labels = (v) => labs.forEach(s => { s.visible = !!v; });
  // fast-forward: dev/test helper to show the state after some seconds of binding
  env.boundCount = (kind) => abs.filter(a => a.kind === kind && a.state === 'bound').length;
  env.warm = (secs) => { for (let k = 0; k < secs * 30; k++) { env.update(1 / 30, k / 30); } };
  env.vps = {
    ab_bind: vp([0, 3.5, 19], [0, 1.5, 0]),
    ab_match: vp([-5, 4, 8.5], [-6.5, 2.5, 0]),
    ab_agglut: vp([-4, -4.5, 8.5], [-6, -6.5, 0]),
    ab_antitoxin: vp([8.5, -4.5, 8], [6.5, -6.5, 0])
  };
  env.anchors = {
    bactA: V(-6.5, 4, 1), bactB: V(6.5, 4.2, 1), antigenA: V(-4.3, 3.2, 0.6), antigenB: V(5, 3.6, 1), antibody: V(0, 4, 2), bindingSite: V(-3.8, 2.8, 1.4),
    mismatch: V(4.5, 1.5, 1.5), agglut: V(-6, -5, 1.5), toxin: V(6.5, -5.5, 2), antitoxin: V(7.5, -7, 2)
  };
  env.hsRange = 40;
  return env;
}
