import * as THREE from 'three';
import { makeEnv, vp } from '../envkit.js';
import { bioMat } from '../materials.js';
import { V, rng, blobGeo } from '../parts.js';
import { labelSprite, arrow } from '../kit.js';
import { lymphocyte, antibodyGeo, antibodyMat, antigenGeo, antigenMat, surfacePointsSphere, orientTo, tissueCellGeo, abTip } from '../lib/immune.js';
import { labRoom, bench, canvasTex } from '../lib/room.js';

// CHECKPOINT 8 – monoclonal antibodies (Higher Tier, Biology only). A biotechnology lab (1 unit = 1 m) with magnified
// models (cells ≈ ×20 000; antibodies further enlarged):
//   mb_produce: the production line along one bench – (1) a mouse is injected with the antigen; (2) one of its lymphocytes
//     makes the matching antibody; (3) a tumour cell, which divides without stopping; (4) the two are fused into a
//     HYBRIDOMA cell, which can both divide and make the antibody; (5) one hybridoma is cloned into many identical cells;
//     (6) their antibodies – all identical, all fitting ONE antigen – are collected and purified.
//   mb_preg: a pregnancy test stick magnified ×10 with the strip exposed: urine moves along the strip; mobile antibodies
//     carrying a coloured label bind hCG; fixed antibodies at the TEST line catch hCG-antibody complexes (a line appears);
//     fixed antibodies at the CONTROL line catch labelled antibodies whether or not hCG is present. Toggle hcg in Controls.
//   mb_cancer: a cancer cell (magenta antigens) among normal cells; monoclonal antibodies carrying a toxic drug (yellow)
//     bind only to the cancer cell's antigen, and the cancer cell is damaged. A poster sets out the limitations.

export function buildMab(ctx) {
  const { q, low } = ctx, rand = rng(111);
  const env = makeEnv('mab', { unitUm: null, radius: 9, params: { play: true, labels: true, hcg: true } });
  const G = env.group; env.fog = { color: 0xc8d2da, density: 0.02 }; env.headlamp = 0;
  labRoom(G, { W: 6, D: 3.2, H: 3, title: 'Biotechnology lab', sub: 'Monoclonal antibodies · Higher Tier · Biology only', q });
  const labs = []; const lab = (t, p, px = 0.026) => { const s = labelSprite(t, { font: 22, px }); s.position.copy(p); G.add(s); labs.push(s); return s; };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(1, 1, 1), P = V();
  // ================================================================ production line (bench along the back wall)
  bench(G, -1.6, -2.4, { w: 4.6, d: 0.7 });
  const Y = 1.2, Z = -2.4, X = [-3.6, -2.8, -2.0, -1.2, -0.3, 0.55];
  // (1) mouse with syringe
  const mouse = new THREE.Group(); mouse.position.set(X[0], 0.95, Z); G.add(mouse);
  const fur = bioMat({ color: 0xece4dc, roughness: 0.9, key: 'mb-mouse' }), pink = bioMat({ color: 0xe8a0a8, roughness: 0.6, key: 'mb-pink' });
  const mb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 14), fur); mb.scale.set(1.5, 0.8, 0.9); mb.position.y = 0.08; mouse.add(mb);
  const mh = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.13, 16), fur); mh.rotation.z = -Math.PI / 2; mh.position.set(0.19, 0.09, 0); mouse.add(mh);
  [-1, 1].forEach(s => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), pink); e.scale.set(0.4, 1, 1); e.position.set(0.15, 0.15, s * 0.04); mouse.add(e); });
  const tail = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.007, 6, 20, Math.PI), pink); tail.position.set(-0.24, 0.06, 0); mouse.add(tail);
  const syr = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.18, 12), new THREE.MeshStandardMaterial({ color: 0xe0f0ff, transparent: true, opacity: 0.7 })); syr.position.set(-0.05, 0.3, 0.05); syr.rotation.z = 0.5; mouse.add(syr);
  mouse.traverse(o => { if (o.isMesh) o.userData.pick = 'mouse injected with the antigen (step 1)'; });
  // (2) lymphocyte making antibody A
  const lym = lymphocyte({ R: 3.8, seed: 3, receptors: low ? 10 : 18, kind: 'A' }); lym.group.scale.setScalar(0.13 / 3.8); lym.group.position.set(X[1], Y, Z); G.add(lym.group);
  lym.group.traverse(o => { if (o.isMesh || o.isInstancedMesh) o.userData.pick = 'lymphocyte from the mouse: makes the antibody, but cannot divide in culture (step 2)'; });
  // (3) tumour cell
  const tum = new THREE.Mesh(blobGeo(0.15, { seg: 32, amp: 0.2, freq: 2, seed: 7 }), bioMat({ color: 0xc89070, roughness: 0.6, opacity: 0.75, side: THREE.DoubleSide, key: 'mb-tum' })); tum.position.set(X[2], Y, Z); G.add(tum);
  const tn = new THREE.Mesh(blobGeo(0.08, { seg: 20, amp: 0.2, seed: 8 }), bioMat({ color: 0x5a2a6a, roughness: 0.6, key: 'mb-tn' })); tn.position.copy(tum.position); G.add(tn);
  [tum, tn].forEach(o => { o.userData.pick = 'tumour cell: divides again and again (step 3)'; });
  // (4) hybridoma
  const hyb = new THREE.Group(); hyb.position.set(X[3], Y, Z); G.add(hyb);
  const hm = new THREE.Mesh(blobGeo(0.17, { seg: 32, amp: 0.1, seed: 9 }), bioMat({ color: 0xb8a0d8, roughness: 0.55, opacity: 0.65, side: THREE.DoubleSide, rimStrength: 0.4, key: 'mb-hyb' })); hyb.add(hm);
  const hn = new THREE.Mesh(blobGeo(0.085, { seg: 20, amp: 0.12, seed: 10 }), bioMat({ color: 0x4a2a7a, roughness: 0.6, key: 'mb-hn' })); hyb.add(hn);
  hyb.traverse(o => { if (o.isMesh) o.userData.pick = 'hybridoma cell: lymphocyte fused with a tumour cell – divides AND makes the antibody (step 4)'; });
  // (5) cloned hybridomas in a flask
  const flask = new THREE.Group(); flask.position.set(X[4], 0.95, Z); G.add(flask);
  const fg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.2, 0.36, 24, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xe0f4ff, transparent: true, opacity: 0.25, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false })); fg.position.y = 0.18; flask.add(fg);
  const med = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.195, 0.14, 24), new THREE.MeshStandardMaterial({ color: 0xf0a0b0, transparent: true, opacity: 0.55 })); med.position.y = 0.07; flask.add(med);
  const clones = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 10, 8), bioMat({ color: 0xb8a0d8, roughness: 0.5, key: 'mb-cl' }), 40);
  for (let i = 0; i < 40; i++) { const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 0.15; M.compose(P.set(Math.cos(a) * r, 0.03 + rand() * 0.1, Math.sin(a) * r), Q.identity(), S.setScalar(1)); clones.setMatrixAt(i, M); }
  flask.add(clones);
  flask.traverse(o => { if (o.isMesh || o.isInstancedMesh) o.userData.pick = 'clone: many identical hybridoma cells grown from ONE hybridoma (step 5)'; });
  // (6) purified monoclonal antibodies (vial) and a few enlarged antibody models
  const vial = new THREE.Group(); vial.position.set(X[5], 0.95, Z); G.add(vial);
  const vg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.14, 20), new THREE.MeshPhysicalMaterial({ color: 0xe0f4ff, transparent: true, opacity: 0.35, roughness: 0.05, depthWrite: false })); vg.position.y = 0.07; vial.add(vg);
  const vl = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.08, 20), new THREE.MeshStandardMaterial({ color: 0xa8c8f0, transparent: true, opacity: 0.7 })); vl.position.y = 0.04; vial.add(vl);
  const big = new THREE.InstancedMesh(antibodyGeo('A', 0.06), antibodyMat(), 5);
  for (let i = 0; i < 5; i++) { M.compose(P.set(-0.05 + i * 0.04, 0.3 + (i % 2) * 0.06, 0), Q.setFromEuler(new THREE.Euler(0, 0, (i - 2) * 0.25)), S.setScalar(1)); big.setMatrixAt(i, M); }
  vial.add(big);
  vial.traverse(o => { if (o.isMesh || o.isInstancedMesh) o.userData.pick = 'monoclonal antibodies: collected and purified – all identical, all fit ONE antigen (step 6)'; });
  for (let i = 0; i < 5; i++) { const a = arrow(V(X[i] + 0.2, Y + 0.02, Z + 0.2), V(X[i + 1] - 0.2, Y + 0.02, Z + 0.2), 0x2b4258, 0.008); a.traverse(o => { o.userData.noPick = true; }); G.add(a); }
  ['1 Inject mouse', '2 Lymphocyte', '3 Tumour cell', '4 Hybridoma', '5 Clone', '6 Purify antibodies'].forEach((t, i) => lab(t, V(X[i], 1.55, Z)));
  // ================================================================ pregnancy test (×10) on a stand
  const PT = new THREE.Group(); PT.position.set(2.6, 1.1, -2.2); PT.rotation.y = -0.25; G.add(PT);
  bench(G, 2.6, -2.2, { w: 1.8, d: 0.7 });
  const caseM = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.22), caseM); body.position.y = 0.0; PT.add(body);
  // strip (exposed): a canvas texture redrawn as the urine front moves
  const SW = 1.2, strip = canvasTex(1024, 128, () => {});
  const stripM = new THREE.Mesh(new THREE.PlaneGeometry(SW, 0.12), new THREE.MeshBasicMaterial({ map: strip, toneMapped: false })); stripM.rotation.x = -Math.PI / 2; stripM.position.set(0, 0.031, 0); PT.add(stripM);
  [body, stripM].forEach(o => { o.userData.pick = 'pregnancy test strip (magnified ×10)'; });
  const zx = (f) => -SW / 2 + f * SW; // position along the strip, f = 0 (sample end) … 1
  const ZONES = { mobile: 0.25, test: 0.6, control: 0.78 };
  // mobile labelled antibodies, hCG molecules and the fixed antibodies (enlarged models above the strip)
  const fixed = new THREE.InstancedMesh(antibodyGeo('C', 0.03), antibodyMat(), 16); fixed.userData.pick = 'fixed antibodies (stuck to the strip)';
  for (let i = 0; i < 16; i++) { const isT = i < 8; M.compose(P.set(zx(isT ? ZONES.test : ZONES.control), 0.06, -0.045 + (i % 8) * 0.013), Q.identity(), S.setScalar(1)); fixed.setMatrixAt(i, M); }
  PT.add(fixed);
  const MN = 20, mob = new THREE.InstancedMesh(antibodyGeo('C', 0.03), antibodyMat(), MN); mob.userData.pick = 'mobile antibodies carrying a coloured label (bind hCG)'; mob.frustumCulled = false; PT.add(mob);
  const labelBead = new THREE.InstancedMesh(new THREE.SphereGeometry(0.007, 8, 6), new THREE.MeshBasicMaterial({ color: 0x3050d0 }), MN); labelBead.userData.pick = 'coloured label on a mobile antibody'; labelBead.frustumCulled = false; PT.add(labelBead);
  const HN = 12, hcg = new THREE.InstancedMesh(antigenGeo('C', 0.04), antigenMat('C'), HN); hcg.userData.pick = 'hCG hormone (in the urine of a pregnant woman)'; hcg.frustumCulled = false; PT.add(hcg);
  const mobs = Array.from({ length: MN }, (_, i) => ({ z: -0.045 + (i % 10) * 0.01, f: ZONES.mobile + (rand() - 0.5) * 0.06, withH: -1, stuck: null }));
  const hcgs = Array.from({ length: HN }, (_, i) => ({ z: -0.045 + rand() * 0.09, f: 0.02 + rand() * 0.06, bound: -1 }));
  lab('Pregnancy test (×10): T = test line · C = control line', V(2.6, 1.55, -2.2));
  let front = 0, PTt = 0;
  const drawStrip = (tl, cl) => { const c = strip.userData.c, x = c.getContext('2d'), w = c.width, h = c.height;
    x.fillStyle = '#f8f8f4'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(240,220,120,0.55)'; x.fillRect(0, 0, w * front, h);
    x.fillStyle = 'rgba(120,140,220,0.35)'; x.fillRect(w * (ZONES.mobile - 0.05), 0, w * 0.1, h);
    const line = (f, a, lbl) => { x.fillStyle = `rgba(40,60,200,${a})`; x.fillRect(w * f - 24, 0, 48, h); x.strokeStyle = '#778'; x.lineWidth = 3; x.strokeRect(w * f - 26, 2, 52, h - 4); x.fillStyle = '#334'; x.font = 'bold 30px Arial'; x.fillText(lbl, w * f + 30, 40); };
    line(ZONES.test, tl, 'T'); line(ZONES.control, cl, 'C'); x.fillStyle = '#556'; x.font = '24px Arial'; x.fillText('urine →', 10, h - 14); strip.needsUpdate = true; };
  const resetPT = () => { front = 0; PTt = 0; mobs.forEach((m, i) => { m.f = ZONES.mobile + (rand() - 0.5) * 0.06; m.withH = -1; m.stuck = null; }); hcgs.forEach(h => { h.f = 0.02 + rand() * 0.06; h.bound = -1; }); };
  // ================================================================ cancer targeting (magnified ×20 000; right side)
  const CA = new THREE.Group(); CA.position.set(4.6, 1.35, -0.4); G.add(CA);
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.9, 32), new THREE.MeshStandardMaterial({ color: 0x2a3440, roughness: 0.4 })); stand.position.set(4.6, 0.45, -0.4); stand.userData.pick = 'model stand'; G.add(stand);
  const normals = [V(-0.28, -0.05, 0.1), V(0.3, 0.05, -0.12), V(0.05, 0.28, -0.2), V(0.1, -0.12, 0.3)].map((p, i) => { const m = new THREE.Mesh(tissueCellGeo(0.1, i + 2), bioMat({ color: 0xe8a8a0, roughness: 0.6, key: 'mb-norm' })); m.position.copy(p); m.userData.pick = 'normal body cell (no cancer antigen: antibodies do not bind)'; CA.add(m); return m; });
  void normals;
  const cancerM = bioMat({ color: 0xc87090, roughness: 0.6, mottle: 0.4, rimStrength: 0.3 });
  const cancer = new THREE.Mesh(blobGeo(0.14, { seg: 32, amp: 0.15, freq: 1.6, seed: 12 }), cancerM); cancer.userData.pick = 'cancer cell (carries a cancer-cell antigen)'; CA.add(cancer);
  const cpts = surfacePointsSphere(18, 0.14, rand), cag = new THREE.InstancedMesh(antigenGeo('C', 0.08), antigenMat('C'), cpts.length); cag.userData.pick = 'antigen found on cancer cells';
  cpts.forEach((s, i) => { orientTo(M, s.p, s.n, 1, 0); cag.setMatrixAt(i, M); }); CA.add(cag);
  const dN = 12, drugAb = new THREE.InstancedMesh(antibodyGeo('C', 0.045), antibodyMat(), dN); drugAb.userData.pick = 'monoclonal antibody carrying a toxic drug (yellow)'; drugAb.frustumCulled = false; CA.add(drugAb);
  const drug = new THREE.InstancedMesh(new THREE.SphereGeometry(0.012, 10, 8), bioMat({ color: 0xf0d020, roughness: 0.4, emissive: 0x806000, emissiveIntensity: 0.5, key: 'mb-drug' }), dN); drug.userData.pick = 'toxic drug attached to the antibody'; drug.frustumCulled = false; CA.add(drug);
  const tip = abTip(0.045, 1);
  const dAbs = Array.from({ length: dN }, (_, i) => { const s = cpts[i]; const qn = new THREE.Quaternion().setFromUnitVectors(tip.dir, s.n.clone().negate()); const end = s.p.clone().addScaledVector(s.n, 0.08 * 0.32 + 0.01).sub(tip.p.clone().applyQuaternion(qn));
    return { start: s.n.clone().multiplyScalar(0.55).add(V((rand() - 0.5) * 0.2, (rand() - 0.5) * 0.2, (rand() - 0.5) * 0.2)), end, q: qn, q0: new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * 6, rand() * 6, 0)), off: i * 0.7 }; });
  const lim = canvasTex(768, 640, (x, w, h) => { x.fillStyle = '#fffaf0'; x.fillRect(0, 0, w, h); x.fillStyle = '#4a3a8a'; x.fillRect(0, 0, w, 80); x.fillStyle = '#fff'; x.font = 'bold 36px "Segoe UI", Arial'; x.fillText('Monoclonal antibodies: evaluate', 24, 54);
    x.fillStyle = '#2a6a3a'; x.font = 'bold 30px "Segoe UI", Arial'; x.fillText('Advantages', 24, 130); x.fillStyle = '#20303c'; x.font = '26px "Segoe UI", Arial'; ['• Bind only to specific cells', '• Can deliver a drug to cancer cells only', '• Fewer side effects than some drugs'].forEach((t, i) => x.fillText(t, 24, 175 + i * 40));
    x.fillStyle = '#a03030'; x.font = 'bold 30px "Segoe UI", Arial'; x.fillText('Disadvantages', 24, 330); x.fillStyle = '#20303c'; x.font = '26px "Segoe UI", Arial'; ['• More side effects than expected', '  (e.g. fever, rashes, low blood pressure)', '• Expensive to develop and make', '• Not as widely used as first hoped'].forEach((t, i) => x.fillText(t, 24, 375 + i * 40)); });
  const limM = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.75), new THREE.MeshBasicMaterial({ map: lim, toneMapped: false })); limM.position.set(5.98, 1.7, 0.8); limM.rotation.y = -Math.PI / 2; limM.userData.pick = 'poster: advantages and disadvantages of monoclonal antibodies'; G.add(limM);
  lab('Targeting a cancer cell (model ×20 000)', V(4.6, 1.85, -0.4));
  // ================================================================ animation
  let T = 0;
  const step = (dt, t) => {
    if (!env.params.play) return; T += dt;
    hyb.rotation.y = t * 0.3; lym.group.rotation.y = t * 0.2; tum.rotation.y = -t * 0.2;
    // pregnancy test: 14 s cycle
    PTt += dt; if (PTt > 14) resetPT();
    front = Math.min(1, PTt / 7);
    const hOn = !!env.params.hcg;
    hcgs.forEach((h, i) => { if (h.bound < 0) { h.f = Math.min(front, h.f + dt * 0.12); const m = mobs.find(mm => mm.withH < 0 && Math.abs(mm.f - h.f) < 0.03); if (m && h.f > ZONES.mobile - 0.04) { m.withH = i; h.bound = mobs.indexOf(m); } }
      const m = h.bound >= 0 ? mobs[h.bound] : null; const f = m ? m.f : h.f; M.compose(P.set(zx(f) + (m ? 0.018 : 0), 0.06, m ? m.z : h.z), Q.identity(), S.setScalar(hOn && f <= front + 0.001 ? 1 : 0)); hcg.setMatrixAt(i, M); });
    mobs.forEach((m, i) => { if (!m.stuck && front > m.f) { m.f += dt * 0.1; const hasH = m.withH >= 0 && hOn; if (hasH && Math.abs(m.f - ZONES.test) < 0.012) m.stuck = 'T'; else if (!hasH && i % 2 === 0 && Math.abs(m.f - ZONES.control) < 0.012) m.stuck = 'C'; else if (hasH && m.f > ZONES.test + 0.02) m.stuck = 'T'; if (m.f > 0.98) m.f = 0.98; }
      M.compose(P.set(zx(m.f), 0.075, m.z), Q.setFromEuler(new THREE.Euler(0, 0, -Math.PI / 2)), S.setScalar(1)); mob.setMatrixAt(i, M); M.compose(P.set(zx(m.f) - 0.02, 0.075, m.z), Q.identity(), S.setScalar(1)); labelBead.setMatrixAt(i, M); });
    mob.instanceMatrix.needsUpdate = true; labelBead.instanceMatrix.needsUpdate = true; hcg.instanceMatrix.needsUpdate = true;
    const nT = mobs.filter(m => m.stuck === 'T').length, nC = mobs.filter(m => m.stuck === 'C').length;
    if ((t * 10 | 0) % 2 === 0) drawStrip(Math.min(1, nT / 5), Math.min(1, nC / 4));
    // cancer targeting: 16 s cycle; antibodies approach and bind; the cancer cell is damaged (darkens, shrinks)
    const tc = T % 16;
    dAbs.forEach((a, i) => { const u = Math.max(0, Math.min(1, (tc - a.off * 0.5) / 4)), e = u * u * (3 - 2 * u); P.copy(a.start).lerp(a.end, e); const qq = a.q0.clone().slerp(a.q, e);
      M.compose(P, qq, S.setScalar(1)); drugAb.setMatrixAt(i, M); const dp = V(0, -0.045 * 1.1, 0).applyQuaternion(qq).add(P); M.compose(dp, Q.identity(), S.setScalar(tc > 13 ? 0 : 1)); drug.setMatrixAt(i, M); });
    drugAb.instanceMatrix.needsUpdate = true; drug.instanceMatrix.needsUpdate = true;
    const dmg = Math.max(0, Math.min(1, (tc - 9) / 4)); cancer.scale.setScalar(1 - 0.25 * dmg); cag.scale.setScalar(1 - 0.25 * dmg); cancerM.color.setHex(0xc87090).lerp(new THREE.Color(0x6a4a50), dmg);
    CA.rotation.y = t * 0.15;
  };
  resetPT(); drawStrip(0, 0);
  env.updaters.push(step);
  env.onSet.hcg = () => { resetPT(); };
  env.onSet.labels = (v) => labs.forEach(s => { s.visible = !!v; });
  env.warm = (secs) => { for (let k = 0; k < secs * 30; k++) env.update(1 / 30, k / 30); };
  env.vps = {
    mb_produce: vp([-1.5, 1.75, -0.4], [-1.5, 1.1, -2.4]),
    mb_preg: vp([2.55, 1.75, -1.7], [2.6, 1.1, -2.2]),
    mb_cancer: vp([4.1, 1.6, 0.7], [4.7, 1.35, -0.3])
  };
  env.anchors = { hybridoma: V(X[3], 1.5, Z + 0.1), strip: V(2.6, 1.3, -2.1), cancer: V(4.6, 1.62, -0.3), limits: V(5.95, 2.15, 0.8), mouse: V(X[0], 1.3, Z) };
  env.hsRange = 10;
  return env;
}
