import * as THREE from 'three';
import { makeEnv, vp, cytosol } from '../envkit.js';
import { bioMat } from '../materials.js';
import { V, rng, blobGeo } from '../parts.js';
import { labelSprite, curve, varTubeGeo, organMat } from '../kit.js';
import { ghostMat } from '../lib/tissue.js';
import { applyLook, backdrop } from '../lib/lighting.js';
import { coccusGeo, rodGeo, bacteriumMat } from '../lib/immune.js';

// CHECKPOINT 1 – the body's first line of defence (ILLUSTRATIVE anatomy, simplified proportions; 1 unit ≈ 10 cm).
// A standing figure with glass-like skin so that the non-specific barriers inside can be seen:
//   skin (physical barrier) · nose (hairs and mucus trap particles) · trachea and bronchi (mucus and cilia) ·
//   stomach (hydrochloric acid). A second figure on the left sneezes: a cloud of droplets shows airborne spread.
//   Microorganisms are drawn as glowing specks, hugely enlarged (real bacteria are ≈ 1 µm).
// Stomach close-up (stop st_acid, ×4 at x = 40): the stomach opened to show the folded lining (rugae), the pool of
// gastric juice and hydrochloric acid particles (small red specks) released by the lining. Swallowed bacteria that
// reach the acid are killed – they turn grey and break up.

export function buildBody(ctx) {
  const { low } = ctx, rand = rng(11);
  const env = makeEnv('body', { unitUm: null, radius: 70, params: { labels: true, sneeze: true } });
  const G = env.group, L = applyLook(G, 'anatomy', { keyPos: [10, 25, 20] });
  env.fog = { color: 0x1c2733, density: 0.006 }; env.headlamp = L.headlamp;
  backdrop(G, { top: 0x3c4858, mid: 0x26303c, bottom: 0x12161c, glow: 0x4a5866 });
  const labs = []; const lab = (t, p, px = 0.03) => { const s = labelSprite(t, { font: 22, px }); s.position.copy(p); G.add(s); labs.push(s); return s; };

  // ---------------------------------------------------------------- figure (main, facing +z)
  const skinM = ghostMat(0xf0c8a8, { face: 0.05, edge: 0.6 });
  const fig = (x, ry, pick, m = skinM) => {
    const g = new THREE.Group(); g.position.x = x; g.rotation.y = ry;
    const part = (geo, p, r = [0, 0, 0]) => { const o = new THREE.Mesh(geo, m); o.position.set(...p); o.rotation.set(...r); o.userData.pick = pick; o.renderOrder = 6; g.add(o); return o; };
    part(blobGeo(1.0, { seg: 32, amp: 0.02, sx: 0.85, sy: 1.08, sz: 0.95 }), [0, 15.6, 0]);              // head
    part(new THREE.CylinderGeometry(0.42, 0.5, 1.2, 20), [0, 14.2, 0]);                                     // neck
    part(new THREE.CapsuleGeometry(1.6, 3.6, 8, 24), [0, 10.6, 0]).scale.set(1, 1, 0.62);                 // trunk
    part(new THREE.CapsuleGeometry(1.45, 1.2, 8, 24), [0, 7.3, 0]).scale.set(1.05, 1, 0.62);              // hips
    [-1, 1].forEach(s => {
      part(new THREE.CapsuleGeometry(0.42, 3.0, 6, 14), [s * 2.15, 11.2, 0], [0, 0, s * 0.12]);
      part(new THREE.CapsuleGeometry(0.34, 2.8, 6, 14), [s * 2.55, 7.6, 0.2], [0.1, 0, s * 0.05]);
      part(new THREE.CapsuleGeometry(0.62, 3.4, 6, 14), [s * 0.8, 4.4, 0]);
      part(new THREE.CapsuleGeometry(0.46, 3.4, 6, 14), [s * 0.8, 1.2, 0]);
    });
    G.add(g); return g;
  };
  const main = fig(0, 0, 'skin (a barrier that keeps pathogens out)');
  // nose (external) and nasal cavity
  const noseM = bioMat({ color: 0xe8a08e, roughness: 0.6, rimStrength: 0.25, key: 'body-nose' });
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 14), noseM); nose.rotation.x = Math.PI / 2 + 0.35; nose.position.set(0, 15.45, 1.0); nose.userData.pick = 'nose (hairs and mucus trap particles)'; G.add(nose);
  const airM = bioMat({ color: 0xe6a99a, roughness: 0.6, rimStrength: 0.25, key: 'body-air' });
  const cavity = new THREE.Mesh(varTubeGeo(curve([[0, 15.4, 1.0], [0, 15.6, 0.5], [0, 15.4, -0.1], [0, 14.9, -0.35]]), (u) => 0.12 + 0.06 * Math.sin(Math.PI * u), { seg: 24, radial: 12, sz: 1.8 }), airM);
  cavity.userData.pick = 'nose (hairs and mucus trap particles)'; G.add(cavity);
  // trachea and bronchi (with cartilage rings)
  const trC = curve([[0, 14.9, -0.35], [0, 13.6, -0.2], [0, 12.4, -0.05]]);
  const tr = new THREE.Mesh(varTubeGeo(trC, () => 0.22, { seg: 24, radial: 14 }), airM); tr.userData.pick = 'trachea (mucus and cilia)'; G.add(tr);
  const ringM = bioMat({ color: 0xf2e4d0, roughness: 0.6, key: 'body-cart' });
  for (let i = 0; i < 9; i++) { const u = 0.08 + i * 0.1, r = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.035, 6, 18), ringM); r.position.copy(trC.getPointAt(u)); r.rotation.x = Math.PI / 2; r.userData.pick = 'trachea (mucus and cilia)'; G.add(r); }
  const bronchi = [];
  [-1, 1].forEach(s => {
    const c = curve([[0, 12.4, -0.05], [s * 0.6, 11.9, 0], [s * 1.0, 11.3, 0.05], [s * 1.25, 10.6, 0]]);
    const b = new THREE.Mesh(varTubeGeo(c, (u) => 0.17 - 0.05 * u, { seg: 20, radial: 12 }), airM); b.userData.pick = 'bronchi (mucus and cilia)'; G.add(b); bronchi.push(b);
    for (let k = 0; k < 3; k++) { const p = c.getPointAt(0.95); const c2 = curve([p.toArray(), [p.x + s * (0.2 + 0.25 * k), p.y - 0.5 - 0.3 * k, p.z + (k - 1) * 0.3], [p.x + s * (0.35 + 0.35 * k), p.y - 1.1 - 0.4 * k, p.z + (k - 1) * 0.4]]);
      const b2 = new THREE.Mesh(varTubeGeo(c2, (u) => 0.1 - 0.05 * u, { seg: 12, radial: 8 }), airM); b2.userData.pick = 'bronchi (mucus and cilia)'; G.add(b2); }
  });
  // lungs (faint) so the bronchi have context
  const lungM = bioMat({ color: 0xe8a4a4, roughness: 0.6, opacity: 0.22, rimStrength: 0.3, key: 'body-lung' });
  [-1, 1].forEach(s => { const l = new THREE.Mesh(blobGeo(1, { seg: 28, amp: 0.05, sx: 1.05, sy: 2.0, sz: 0.85, seed: s + 3 }), lungM); l.position.set(s * 1.35, 10.6, 0); l.userData.pick = 'lung'; l.renderOrder = 4; G.add(l); });
  // oesophagus and stomach (J-shape on the body's left = viewer's right)
  const stomM = organMat(0xd88a86, { key: 'body-stom', rimStrength: 0.25 });
  const oes = new THREE.Mesh(varTubeGeo(curve([[0, 14.6, -0.5], [0.05, 12.5, -0.45], [0.2, 10.4, -0.3], [0.45, 9.3, -0.1]]), () => 0.1, { seg: 30, radial: 10 }), stomM); oes.userData.pick = 'oesophagus (food pipe)'; G.add(oes);
  const stC = curve([[0.45, 9.3, -0.1], [1.1, 9.15, 0.05], [1.3, 8.5, 0.1], [0.9, 7.85, 0.15], [0.1, 7.9, 0.15], [-0.45, 8.3, 0.1]]);
  const stom = new THREE.Mesh(varTubeGeo(stC, (u) => 0.18 + 0.5 * Math.sin(Math.PI * Math.min(1, u * 1.25)) * (1 - 0.55 * u), { seg: 40, radial: 16, capStart: false, capEnd: true }), stomM);
  stom.userData.pick = 'stomach (hydrochloric acid kills pathogens)'; G.add(stom);
  // the skin of a finger, opened as a hint that the skin is a cell layer (the full section is in the skin scene)
  // ---------------------------------------------------------------- microorganisms all around (most harmless)
  const microN = low ? 120 : 260;
  const micro = cytosol(microN, () => { let p; do { p = V((rand() - 0.5) * 22, rand() * 18, (rand() - 0.5) * 12); } while (Math.hypot(p.x, (p.z) * 1.4) < 2.4 && p.y < 16.8); return p; }, 0x9be08a, 0.16, 0.7, ctx.glow, { fade: [0.5, 2] });
  micro.userData.noPick = true; G.add(micro);
  const microBase = micro.geometry.attributes.position.array.slice();
  // ---------------------------------------------------------------- sneezing figure: airborne droplets
  const other = fig(-8.5, 0.9, 'person sneezing (droplets spread pathogens through the air)', ghostMat(0xd8c0e8, { face: 0.05, edge: 0.55 }));
  const DN = low ? 90 : 200, drop = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshStandardMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.75, roughness: 0.2 }), DN);
  drop.userData.pick = 'droplets from a sneeze (carry pathogens through the air)'; drop.frustumCulled = false; G.add(drop);
  const mouth = V(-8.5, 15.1, 0).add(V(Math.sin(0.9), 0, Math.cos(0.9)).multiplyScalar(1.0));
  const drops = Array.from({ length: DN }, () => ({ p: mouth.clone(), v: V(), age: 99, s: 0.5 + rand() }));
  let sneezeT = 0;
  // ---------------------------------------------------------------- stomach close-up (×4), at x = 40
  const SC = new THREE.Group(); SC.position.set(40, 8, 0); G.add(SC);
  const wallM = bioMat({ color: 0xd8848a, roughness: 0.55, mottle: 0.35, mottleScale: 2, rimStrength: 0.2, side: THREE.DoubleSide, key: 'st-wall' });
  // opened stomach: a half-shell (the front half removed) with folds (rugae) on the inside
  const shellG = new THREE.SphereGeometry(6, low ? 48 : 96, low ? 32 : 64, 0, Math.PI * 2, 0, Math.PI);
  { const p = shellG.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let r = Math.hypot(x, y, z); const rug = 0.28 * Math.max(0, Math.sin(Math.atan2(z, x) * 14 + y * 0.6)) ** 2; const k = (r - rug) / r; p.setXYZ(i, x * k * 1.35, y * k, z * k * 0.9); } shellG.computeVertexNormals(); }
  const shell = new THREE.Mesh(shellG, wallM); shell.userData.pick = 'stomach lining (folded; glands release hydrochloric acid)';
  const clipFront = new THREE.Plane(V(0, 0, -1), 0.6 + 0); // keep z < 0.6 (world: SC is at z 0)
  wallM.clippingPlanes = [clipFront];
  SC.add(shell);
  const cutRim = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(new THREE.EllipseCurve(0, 0, 7.95, 5.9).getSpacedPoints(96).slice(0, -1).map(p => V(p.x, p.y, 0)), true), 128, 0.22, 8, true), bioMat({ color: 0xa8505a, roughness: 0.6, key: 'st-cut' })); cutRim.position.z = 0.55; cutRim.userData.pick = 'cut edge of the stomach wall'; SC.add(cutRim);
  // gastric juice pool (lower part)
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshStandardMaterial({ color: 0xc8d870, transparent: true, opacity: 0.55, roughness: 0.15, side: THREE.DoubleSide, clippingPlanes: [clipFront] }));
  pool.rotation.x = -Math.PI / 2; pool.position.y = -2.6; pool.scale.set(7.0, 4.7, 1); pool.userData.pick = 'gastric juice (contains hydrochloric acid)'; SC.add(pool);
  const poolFill = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.38), new THREE.MeshStandardMaterial({ color: 0xb8c860, transparent: true, opacity: 0.32, roughness: 0.2, depthWrite: false, side: THREE.DoubleSide, clippingPlanes: [clipFront] }));
  poolFill.scale.set(6 * 1.35 * 0.97, 5.8, 6 * 0.9 * 0.97); poolFill.userData.pick = 'gastric juice (contains hydrochloric acid)'; SC.add(poolFill);
  // acid particles: small red specks released from the lining, drifting into the juice
  const AN = low ? 160 : 360, acid = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 6, 5), new THREE.MeshBasicMaterial({ color: 0xff3a3a }), AN);
  acid.userData.pick = 'hydrochloric acid (shown as red particles)'; acid.frustumCulled = false; SC.add(acid);
  const acids = Array.from({ length: AN }, () => { const a = rand() * Math.PI, b = Math.PI * (0.55 + rand() * 0.42); return { home: V(Math.cos(a) * Math.sin(b) * 6 * 1.3, Math.cos(b) * 5.6, -Math.abs(Math.sin(a) * Math.sin(b)) * 5.2), u: rand() }; });
  // swallowed bacteria arriving from the oesophagus (top), falling into the acid and being killed
  const BN = low ? 14 : 24, bGeo = rodGeo(1.3, 0.32, 10), bMat = bacteriumMat(0x8fae5a);
  const bac = new THREE.InstancedMesh(bGeo, bMat, BN); bac.userData.pick = 'swallowed bacteria (killed by the acid)'; bac.frustumCulled = false; SC.add(bac);
  const deadCol = new THREE.Color(0x6a6a6a), liveCol = new THREE.Color(0xffffff), tc = new THREE.Color();
  const bacts = Array.from({ length: BN }, (_, i) => ({ t: -i * 1.1, x: (rand() - 0.5) * 3, z: -1 - rand() * 2.5, r: new THREE.Euler(rand() * 6, rand() * 6, rand() * 6) }));
  const oesC = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 3, 24, 1, true), wallM); oesC.position.set(-2.2, 6.6, -1.5); oesC.rotation.z = 0.25; oesC.userData.pick = 'oesophagus (food, drink and mucus are swallowed)'; SC.add(oesC);
  lab('Stomach opened (×4 magnification of the organ)', V(40, 16.2, 0));
  lab('Hydrochloric acid (red particles)', V(40, 3.5, 3)); lab('Swallowed bacteria are killed', V(37, 12.3, 1));
  // ---------------------------------------------------------------- labels on the body
  lab('Skin', V(3.6, 12.6, 0.6)); lab('Nose', V(1.6, 16.2, 1)); lab('Trachea and bronchi', V(-3.2, 13.2, 0.8)); lab('Stomach', V(3.4, 8.4, 0.6));
  lab('Droplets from a sneeze', V(-5.4, 17.5, 1));
  lab('Glowing specks: microorganisms (hugely enlarged). Most are harmless.', V(0, 19, 0), 0.026);
  // ---------------------------------------------------------------- animation
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(1, 1, 1), P = V();
  const step = (dt, t) => {
    const pa = micro.geometry.attributes.position.array;
    for (let i = 0; i < microN; i++) { pa[i * 3] = microBase[i * 3] + 0.25 * Math.sin(t * 0.4 + i); pa[i * 3 + 1] = microBase[i * 3 + 1] + 0.25 * Math.sin(t * 0.33 + i * 1.7); }
    micro.geometry.attributes.position.needsUpdate = true;
    // sneeze every 7 s
    sneezeT += dt;
    if (env.params.sneeze && sneezeT > 7) { sneezeT = 0; const dir = V(Math.sin(0.9), -0.05, Math.cos(0.9)); drops.forEach(d => { d.p.copy(mouth); d.v.copy(dir).multiplyScalar(4 + rand() * 6).add(V((rand() - 0.5) * 2.5, (rand() - 0.3) * 2, (rand() - 0.5) * 2.5)); d.age = 0; }); }
    drops.forEach((d, i) => {
      d.age += dt; d.v.multiplyScalar(1 - dt * 0.9); d.v.y -= dt * 0.6 * d.s; d.p.addScaledVector(d.v, dt);
      if (d.age > 9 || d.p.y < 0) M.makeScale(0, 0, 0); else M.compose(d.p, Q.identity(), S.setScalar(d.s));
      drop.setMatrixAt(i, M);
    });
    drop.instanceMatrix.needsUpdate = true;
    // acid particles: leave the lining, drift into the juice, then are replaced
    acids.forEach((a, i) => { a.u = (a.u + dt * 0.07) % 1; P.copy(a.home).multiplyScalar(1 - 0.55 * a.u); P.y = Math.min(P.y, -2.6 + 1.4 * (1 - a.u)) - 0.6 * a.u; P.x += 0.2 * Math.sin(t + i); M.compose(P, Q, S.setScalar(1)); acid.setMatrixAt(i, M); });
    acid.instanceMatrix.needsUpdate = true;
    bacts.forEach((b, i) => {
      b.t += dt; if (b.t > 14) b.t = 0;
      const tt = Math.max(0, b.t), y = 5.2 - Math.min(tt, 3.6) * 2.2, inAcid = y <= -2.6 + 0.1, dead = Math.max(0, Math.min(1, (tt - 3.6) / 3));
      b.r.x += dt * 0.5; Q.setFromEuler(b.r);
      if (b.t < 0 || tt > 12) M.makeScale(0, 0, 0);
      else M.compose(P.set(b.x - 2.2 * Math.max(0, 1 - tt / 1.2) + 0.4 * Math.sin(tt), Math.max(-3.2, y - (inAcid ? 0.2 * dead : 0)), b.z), Q, S.setScalar(1 - 0.55 * dead));
      bac.setMatrixAt(i, M); bac.setColorAt(i, tc.copy(liveCol).lerp(deadCol, dead));
    });
    bac.instanceMatrix.needsUpdate = true; if (bac.instanceColor) bac.instanceColor.needsUpdate = true;
  };
  env.updaters.push(step);
  env.onSet.labels = (v) => labs.forEach(s => { s.visible = !!v; });
  env.vps = {
    b_body: vp([5, 13, 24], [-2, 10, 0]),
    st_acid: vp([40, 14, 16], [40, 6.5, -1.5])
  };
  env.onEnterVp = (id) => { if (id === 'b_body') sneezeT = 6.5; };
  env.warm = (secs) => { for (let k = 0; k < secs * 30; k++) env.update(1 / 30, k / 30); };
  env.anchors = { body: V(0, 17.4, 0.8), air: V(-6.2, 15.6, 1.4), skin: V(2.2, 10.2, 1.0), acid: V(40, 2.6, 2), stomach: V(1.0, 8.6, 0.6), nose: V(0, 15.5, 1.2), trachea: V(0, 13.5, 0) };
  env.hsRange = 60;
  return env;
}
