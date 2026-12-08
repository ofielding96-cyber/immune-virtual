import * as THREE from 'three';
import { makeEnv, vp, cytosol } from '../envkit.js';
import { bioMat } from '../materials.js';
import { V, rng, ribosomeGeo } from '../parts.js';
import { labelSprite } from '../kit.js';
import { applyLook } from '../lib/lighting.js';
import { PATHOGEN_COL } from '../lib/immune.js';

// CHECKPOINT 3 – a virus infects a cell (1 world unit = 10 nm). A patch of a body cell's membrane (≈ 2.4 µm across; the
// membrane is ≈ 8 nm thick) with the outside of the cell above (+y) and the cytoplasm below. Virus ≈ 100 nm across.
// The membrane is drawn as a thin sheet; the cell is far larger than the patch shown.
//   1 ENTRY (x = −40): a virus drifts (it cannot move by itself) until its surface proteins meet a matching RECEPTOR
//     protein; it attaches, the membrane folds in around it and it is taken into the cell in a vesicle; the protein coat
//     breaks open and the viral genetic material (orange) is released.
//   2 REPLICATION (x ≈ 0, inside): the cell's own machinery – ribosomes (dark red) – makes viral proteins (teal) and copies
//     the viral genetic material many times. Proteins and genetic material assemble into new virus particles.
//   3 RELEASE (x = +45): a new virus pushes out through the membrane (BUDDING), wrapped in a piece of membrane that becomes
//     its envelope, then drifts away to infect another cell. Other viruses burst the cell instead; both damage the cell.
// Simplified: real replication takes hours and makes hundreds to thousands of viruses per cell; the counts are reduced.

const XE = -40, XB = 45, RC = V(0, -34, 0), VR = 5;

function virusGeo() { return new THREE.SphereGeometry(VR, 24, 16); }

export function buildVirus(ctx) {
  const { low } = ctx, rand = rng(81);
  const env = makeEnv('virus', { unitUm: 0.01, radius: 160, params: { play: true, labels: true } });
  const G = env.group, L = applyLook(G, 'cell', { keyPos: [20, 60, 40] });
  env.fog = { color: 0x2c2a34, density: 0.006 }; env.headlamp = L.headlamp;
  const labs = []; const lab = (t, p, px = 0.03) => { const s = labelSprite(t, { font: 22, px }); s.position.copy(p); G.add(s); labs.push(s); return s; };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(1, 1, 1), P = V(), up = V(0, 1, 0);
  // ---------------------------------------------------------------- membrane sheet with a dent (entry) and a bud (release)
  const W = 240, D = 90, seg = low ? 120 : 200;
  const memG = new THREE.PlaneGeometry(W, D, seg, Math.round(seg * D / W)); memG.rotateX(-Math.PI / 2);
  const base = memG.attributes.position.array.slice();
  const memM = bioMat({ color: 0xe8b0b8, roughness: 0.5, mottle: 0.3, mottleScale: 0.3, rimStrength: 0.35, opacity: 0.72, side: THREE.DoubleSide });
  const mem = new THREE.Mesh(memG, memM); mem.userData.pick = 'cell membrane of a body cell'; G.add(mem);
  const shape = { dent: 0, dentR: 7, dentX: XE, bud: 0, budX: XB, budR: 7 };
  const height = (x, z) => {
    let y = 0.8 * Math.sin(x * 0.04) * Math.cos(z * 0.05);
    const dd = Math.hypot(x - shape.dentX, z); if (shape.dent > 0) y -= shape.dent * Math.exp(-(dd * dd) / (2 * shape.dentR * shape.dentR)) * (dd < shape.dentR * 1.15 ? 1 : 1);
    const db = Math.hypot(x - shape.budX, z); if (shape.bud > 0) y += shape.bud * Math.exp(-(db * db) / (2 * shape.budR * shape.budR));
    return y;
  };
  const deform = () => { const pa = memG.attributes.position.array; for (let i = 0; i < pa.length; i += 3) pa[i + 1] = height(base[i], base[i + 2]); memG.attributes.position.needsUpdate = true; memG.computeVertexNormals(); };
  deform();
  // receptor proteins on the outer surface
  const RN = low ? 50 : 90, recG = new THREE.CylinderGeometry(0.5, 0.7, 3, 6); recG.translate(0, 1.5, 0);
  const recHead = new THREE.TorusGeometry(0.9, 0.35, 6, 10, Math.PI); recHead.rotateZ(Math.PI); recHead.translate(0, 3.6, 0);
  const recM = bioMat({ color: 0xc04890, roughness: 0.5, rimStrength: 0.3, key: 'vi-rec' });
  const recs = new THREE.InstancedMesh(recG, recM, RN), recH = new THREE.InstancedMesh(recHead, recM, RN); recs.userData.pick = recH.userData.pick = 'receptor protein on the cell membrane';
  const recPts = Array.from({ length: RN }, (_, i) => i === 0 ? V(XE, 0, 0) : V((rand() - 0.5) * (W - 10), 0, (rand() - 0.5) * (D - 10)));
  G.add(recs, recH);
  const placeRecs = () => { recPts.forEach((p, i) => { p.y = height(p.x, p.z); M.compose(p, Q.identity(), S.setScalar(0.6)); recs.setMatrixAt(i, M); recH.setMatrixAt(i, M); }); recs.instanceMatrix.needsUpdate = true; recH.instanceMatrix.needsUpdate = true; };
  // ---------------------------------------------------------------- cytoplasm: ribosomes, haze, edge of the nucleus
  const ribN = low ? 180 : 320, rib = new THREE.InstancedMesh(ribosomeGeo(0.9), bioMat({ color: 0x8a2a2a, roughness: 0.6, key: 'vi-rib' }), ribN); rib.userData.pick = 'ribosome (the cell’s protein-making machinery)';
  for (let i = 0; i < ribN; i++) { M.compose(P.set((rand() - 0.5) * W * 0.9, -6 - rand() * 60, (rand() - 0.5) * D * 0.9), Q.setFromEuler(new THREE.Euler(rand() * 6, rand() * 6, 0)), S.setScalar(1)); rib.setMatrixAt(i, M); }
  G.add(rib);
  const haze = cytosol(low ? 300 : 700, () => V((rand() - 0.5) * W, -4 - rand() * 70, (rand() - 0.5) * D), 0xffd8a0, 0.5, 0.22, ctx.glow, { fade: [4, 14] }); haze.userData.noPick = true; G.add(haze);
  const nucl = new THREE.Mesh(new THREE.SphereGeometry(140, 64, 32), bioMat({ color: 0x7a4aa0, roughness: 0.6, mottle: 0.3, rimStrength: 0.2, key: 'vi-nuc' })); nucl.position.set(10, -215, -30); nucl.userData.pick = 'nucleus of the body cell'; G.add(nucl);
  // ---------------------------------------------------------------- 1 entry
  const virM = bioMat({ color: 0x5fc8b8, roughness: 0.5, mottle: 0.3, mottleScale: 2, rimStrength: 0.35, key: 'vi-env' });
  const capM = bioMat({ color: PATHOGEN_COL.virus, roughness: 0.45, flatShading: true, key: 'vi-cap' }), rnaM = bioMat({ color: 0xffa630, roughness: 0.5, emissive: 0x402000, emissiveIntensity: 0.4, key: 'vi-rna' });
  const spikeM = bioMat({ color: 0xd8f0a0, roughness: 0.5, key: 'vi-spike' });
  const mkSpikes = (n) => { const g = new THREE.CylinderGeometry(0.35, 0.35, 2.2, 5); g.translate(0, VR + 1.1, 0); const h = new THREE.SphereGeometry(0.8, 8, 6); h.translate(0, VR + 2.4, 0);
    const a = new THREE.InstancedMesh(g, spikeM, n), b = new THREE.InstancedMesh(h, spikeM, n);
    for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), t = i * 2.39996; Q.setFromUnitVectors(up, V(Math.cos(t) * r, y, Math.sin(t) * r)); M.compose(V(), Q, S.setScalar(1)); a.setMatrixAt(i, M); b.setMatrixAt(i, M); }
    a.userData.pick = b.userData.pick = 'virus – surface proteins (fit the receptor)'; return [a, b]; };
  const mkVirus = () => { const g = new THREE.Group(); const e = new THREE.Mesh(virusGeo(), virM); e.userData.pick = 'virus (enveloped)'; g.add(e, ...mkSpikes(low ? 28 : 44));
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(VR * 0.7, 1), capM); c.userData.pick = 'virus – protein coat'; c.visible = false; g.add(c); g.userData.env = e; g.userData.cap = c; G.add(g); return g; };
  const inV = mkVirus();
  const ves = new THREE.Mesh(new THREE.SphereGeometry(VR + 1.6, 24, 16), bioMat({ color: 0xe8b0b8, roughness: 0.5, opacity: 0.45, side: THREE.DoubleSide, rimStrength: 0.4, key: 'vi-ves' })); ves.userData.pick = 'vesicle (the virus is taken into the cell)'; ves.visible = false; G.add(ves);
  const strandGeo = (() => { const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40; pts.push(V((t - 0.5) * 9, Math.sin(t * 9) * 1.2, Math.cos(t * 7) * 1.2)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.35, 5); })();
  const inRNA = new THREE.Mesh(strandGeo, rnaM); inRNA.userData.pick = 'viral genetic material'; inRNA.visible = false; G.add(inRNA);
  // ---------------------------------------------------------------- 2 replication: copies of genetic material, viral proteins, new viruses
  const CN = low ? 18 : 30, copies = new THREE.InstancedMesh(strandGeo, rnaM, CN); copies.userData.pick = 'copies of the viral genetic material (made by the cell)'; copies.frustumCulled = false; G.add(copies);
  const copyPts = Array.from({ length: CN }, () => V(RC.x + (rand() - 0.5) * 34, RC.y + (rand() - 0.5) * 16, (rand() - 0.5) * 26));
  const copyRot = Array.from({ length: CN }, () => new THREE.Euler(rand() * 6, rand() * 6, rand() * 6));
  const PN = low ? 200 : 420, prot = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.75, 0), capM, PN); prot.userData.pick = 'viral proteins (made by the cell’s ribosomes)'; prot.frustumCulled = false; G.add(prot);
  const prots = Array.from({ length: PN }, () => ({ p: V(RC.x + (rand() - 0.5) * 70, RC.y + (rand() - 0.5) * 30, (rand() - 0.5) * 40), v: V() }));
  const AN = low ? 20 : 36, asm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(VR * 0.72, 1), capM, AN); asm.userData.pick = 'new virus particles being assembled'; asm.frustumCulled = false; G.add(asm);
  const asmPts = Array.from({ length: AN }, (_, i) => V(RC.x + 6 + (rand() - 0.5) * 40, RC.y + 6 + (rand() - 0.5) * 14, (rand() - 0.5) * 30));
  // ---------------------------------------------------------------- 3 release (budding)
  const outV = mkVirus(), outCap = outV.userData.cap;
  const freed = [mkVirus(), mkVirus()];
  // labels
  lab('Outside the cell', V(-95, 22, 0)); lab('Inside the cell (cytoplasm)', V(-95, -14, 0));
  lab('1 Virus attaches to a receptor and enters', V(XE, 34, 0)); lab('2 The cell makes copies of the virus', V(0, -10, 14)); lab('3 New viruses bud out', V(XB, 34, 0));
  lab('Membrane patch ≈ 2.4 µm across · virus ≈ 100 nm', V(0, 46, 0), 0.026);
  // ---------------------------------------------------------------- timeline
  let T = 0;
  const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const step = (dt, t) => {
    if (env.params.play) T += dt;
    // entry (12 s cycle)
    const te = T % 12;
    const drift = V(XE + 12 * (1 - ss(0, 4, te)) * Math.sin(te * 1.3), VR + 2.4 + 36 * (1 - ss(0, 4, te)), 8 * (1 - ss(0, 4, te)) * Math.cos(te * 1.1));
    shape.dent = 13 * ss(5, 8, te) * (1 - ss(8.2, 9.2, te));
    if (te < 5) inV.position.copy(drift);
    else if (te < 8) inV.position.set(XE, VR + 2.4 - 16 * ss(5, 8, te), 0);
    else inV.position.set(XE + 8 * ss(9.5, 12, te), VR + 2.4 - 16 - 12 * ss(8, 9.5, te) - 6 * ss(9.5, 12, te), 0);
    inV.visible = te < 10.3;
    inV.userData.env.visible = te < 9.5; inV.children.forEach(o => { if (o.isInstancedMesh) o.visible = te < 9.5; });
    inV.userData.cap.visible = te >= 9.5 && te < 10.3;
    ves.visible = te > 8 && te < 10; ves.position.copy(inV.position);
    inRNA.visible = te > 9.8; inRNA.position.copy(inV.position).lerp(RC, ss(10, 12, te)); inRNA.rotation.set(t * 0.4, t * 0.3, 0);
    // replication: copies appear, proteins drift, capsids assemble (24 s cycle)
    const tr = T % 24;
    const nc = Math.floor(CN * ss(0, 14, tr)), na = Math.floor(AN * ss(8, 22, tr));
    for (let i = 0; i < CN; i++) { if (i < nc) { copyRot[i].x += dt * 0.2; M.compose(copyPts[i], Q.setFromEuler(copyRot[i]), S.setScalar(1)); } else M.makeScale(0, 0, 0); copies.setMatrixAt(i, M); }
    copies.instanceMatrix.needsUpdate = true;
    prots.forEach((p, i) => { p.v.x += (rand() - 0.5) * dt * 20; p.v.y += (rand() - 0.5) * dt * 20; p.v.z += (rand() - 0.5) * dt * 20; p.v.multiplyScalar(1 - dt * 1.5);
      const tgt = asmPts[i % AN]; if (i % 3 === 0) p.v.addScaledVector(P.copy(tgt).sub(p.p), dt * 0.3);
      p.p.addScaledVector(p.v, dt); if (p.p.distanceTo(RC) > 48) p.p.lerp(RC, 0.05); if (p.p.y > -4) p.p.y = -4;
      M.compose(p.p, Q.identity(), S.setScalar(i < PN * (0.3 + 0.7 * ss(2, 12, tr)) ? 1 : 0)); prot.setMatrixAt(i, M); });
    prot.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < AN; i++) { const e = i < na ? 1 : i === na ? (AN * ss(8, 22, tr)) % 1 : 0; M.compose(asmPts[i], Q.setFromEuler(new THREE.Euler(t * 0.1 + i, i, 0)), S.setScalar(e)); asm.setMatrixAt(i, M); }
    asm.instanceMatrix.needsUpdate = true;
    // budding (12 s cycle, offset)
    const tb = (T + 4) % 12;
    const from = asmPts[0];
    shape.bud = 2 * VR * ss(3, 7, tb) * (1 - ss(7.6, 8.4, tb));
    shape.budR = 5 + 3 * ss(3, 7, tb);
    if (tb < 3) { outV.position.copy(from).lerp(V(XB, -VR - 1.5, 0), ss(0, 3, tb)); }
    else if (tb < 8) outV.position.set(XB, -VR - 1.5 + (2 * VR + 3) * ss(3, 7.6, tb), 0);
    else outV.position.set(XB + 10 * ss(8, 12, tb), VR + 1.5 + 30 * ss(8, 12, tb), 4 * ss(8, 12, tb));
    const wrapped = tb > 7.6;
    outV.userData.env.visible = wrapped; outV.children.forEach(o => { if (o.isInstancedMesh) o.visible = wrapped; }); outCap.visible = !wrapped;
    freed.forEach((f, k) => { const age = ((T + 4 + 12 * (k + 1)) % 36) / 12; f.position.set(XB + 10 + 30 * age + k * 8, VR + 31 + 25 * age, 4 + k * 12 - 10 * age); f.rotation.y = t * 0.2 + k; f.visible = age < 2.6; });
    inV.rotation.y = t * 0.3;
    deform(); placeRecs();
  };
  env.updaters.push(step);
  env.onSet.labels = (v) => labs.forEach(s => { s.visible = !!v; });
  env.warm = (secs) => { for (let k = 0; k < secs * 30; k++) env.update(1 / 30, k / 30); };
  env.onEnterVp = (id) => { T = id === 'vi_attach' ? 4.5 : id === 'vi_replicate' ? 22 : 1.5; };
  env.vps = {
    vi_attach: vp([XE + 14, 24, 42], [XE, 2, 0]),
    vi_replicate: vp([10, -18, 56], [2, -32, 0]),
    vi_release: vp([XB + 10, 16, 44], [XB, 6, 0])
  };
  env.anchors = { receptor: V(XE + 3, 8, 3), replicate: V(4, -26, 10), budding: V(XB, 14, 4), membrane: V(-80, 1, 10) };
  env.hsRange = 140;
  return env;
}
