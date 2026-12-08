import * as THREE from 'three';
import { makeEnv, vp, cytosol } from '../envkit.js';
import { bioMat, membraneMat } from '../materials.js';
import { V, rng, redBloodCellGeo } from '../parts.js';
import { labelSprite } from '../kit.js';
import { applyLook } from '../lib/lighting.js';
import { neutrophil, ruffleMembrane, phagocyticCupGeo, coccusGeo, bacteriumMat } from '../lib/immune.js';

// CHECKPOINT 4 – Phagocytosis. A neutrophil (the commonest phagocytic white blood cell) in tissue fluid next to a
// capillary, meeting a bacterium. 1 world unit = 1 µm: neutrophil ≈ 12 µm across, coccus ≈ 1 µm, red cells ≈ 7.5 µm.
// The sequence (one cycle; a stage slider can hold any moment):
//   0.00–0.22  recognition: chemicals from the bacterium diffuse out; the phagocyte moves towards it and its leading
//              edge bulges; it binds the bacterium's surface.
//   0.22–0.50  engulfing: the membrane extends round the bacterium as a cup (pseudopodia) that closes over it.
//   0.50–0.68  the bacterium is now inside a membrane-bound vesicle (phagosome) that moves deeper into the cell.
//   0.68–1.00  digestion: granules containing digestive enzymes fuse with the vesicle; the bacterium is broken down.
// Real neutrophils do this in a few minutes; the cycle runs in ~30 s. The cutaway removes the near half of the cell.

export const PHAGO_STAGES = [
  { at: 0, id: 'recognise', label: '1  Recognition: the phagocyte detects and moves towards the bacterium' },
  { at: 0.22, id: 'engulf', label: '2  Engulfing: the membrane flows round the bacterium' },
  { at: 0.5, id: 'vesicle', label: '3  The bacterium is enclosed in a vesicle inside the cell' },
  { at: 0.68, id: 'digest', label: '4  Digestion: enzymes from granules break the bacterium down' }
];

export function buildPhago(ctx) {
  const { low } = ctx, rand = rng(31);
  const env = makeEnv('phago', { unitUm: 1, radius: 40, params: { play: true, stage: 0, cut: false, labels: true } });
  const G = env.group, L = applyLook(G, 'tissue', { keyPos: [20, 30, 30] });
  env.fog = { color: 0x3c2a22, density: 0.022 }; env.headlamp = 1.0; void L;
  const R = 6, BR = 0.5, DIR = V(1, 0, 0);
  const CZ = 1.3, clip = [new THREE.Plane(V(0, 0, -1), CZ)];
  const cut = { on: false };
  // ---------------------------------------------------------------- the neutrophil
  const N = neutrophil({ R, seed: 7, granules: low ? 90 : 160, clip: null, lobes: 4 });
  G.add(N.group);
  const cellMats = [N.membrane.material, N.granules.material]; // the nucleus is kept whole (it lies behind the cut)
  // cut face disc (cytoplasm seen in section when the cutaway is on)
  const face = new THREE.Mesh(new THREE.CircleGeometry(Math.sqrt(R * R - CZ * CZ) * 0.99, 64), bioMat({ color: 0xe8d6ec, roughness: 0.8, mottle: 0.35, mottleScale: 2.5, opacity: 0.55, side: THREE.DoubleSide, key: 'ph-face' }));
  face.visible = false; face.position.z = CZ - 0.02; face.userData.pick = 'cytoplasm of the phagocyte'; face.renderOrder = 1; G.add(face);
  // ---------------------------------------------------------------- the bacterium (coccus, e.g. Staphylococcus)
  const bact = new THREE.Mesh(coccusGeo(BR, 18), bacteriumMat());
  bact.userData.pick = 'bacterium (pathogen)'; bact.renderOrder = 4; G.add(bact);
  // the phagocytic cup (pseudopodia) and the phagosome (vesicle)
  const cupMat = membraneMat(0xb896d8, 0.42, 0.3, { clip: null });
  const cup = new THREE.Mesh(phagocyticCupGeo(0), cupMat); cup.userData.pick = 'extending membrane (pseudopodia)'; cup.quaternion.setFromUnitVectors(V(0, 1, 0), DIR); G.add(cup);
  const vesMat = membraneMat(0xe8c6dc, 0.38, 0.6);
  const ves = new THREE.Mesh(new THREE.SphereGeometry(BR * 1.45, 28, 20), vesMat); ves.userData.pick = 'vesicle (phagosome) containing the bacterium'; ves.renderOrder = 3; G.add(ves);
  // fragments of the digested bacterium
  const fragN = 14, frag = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(BR * 0.22, 0), bacteriumMat(0x6f7f48), fragN); frag.userData.pick = 'fragments of the digested bacterium'; G.add(frag);
  const fragDir = Array.from({ length: fragN }, () => V(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize().multiplyScalar(0.3 + rand() * 0.6));
  // granules that will fuse with the vesicle: the ones closest to the vesicle's final position
  const VEND = V(1.9, -2.4, 0.7);
  N.nucleus.scale.z = 0.6; N.nucleus.position.z = -0.5;
  const order = N.granulePos.map((p, i) => [p.distanceTo(VEND), i]).sort((a, b) => a[0] - b[0]).slice(0, low ? 8 : 14).map(a => a[1]);
  // ---------------------------------------------------------------- chemical signals (attractants) diffusing from the bacterium
  const sigN = low ? 40 : 90, sig = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.8 }), sigN);
  sig.userData.pick = 'chemicals released by the bacterium (they attract phagocytes)';
  const sigs = Array.from({ length: sigN }, () => ({ d: V(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(), ph: rand() }));
  G.add(sig);
  // ---------------------------------------------------------------- surroundings: capillary wall with red cells, tissue fluid, a second bacterium
  const wallM = bioMat({ color: 0xc8707a, roughness: 0.7, mottle: 0.35, mottleScale: 0.6, opacity: 0.85, side: THREE.DoubleSide, key: 'ph-cap' });
  const capR = 4.5, capY = -16, capZ = -7;
  const capG = new THREE.CylinderGeometry(capR, capR, 80, 40, 1, true); capG.rotateZ(Math.PI / 2);
  const capM = new THREE.Mesh(capG, wallM); capM.position.set(0, capY, capZ); capM.rotation.y = 0.25; capM.userData.pick = 'capillary wall (phagocytes squeeze out of capillaries into infected tissue)'; G.add(capM);
  const rbcN = low ? 8 : 16, rbc = new THREE.InstancedMesh(redBloodCellGeo(3.75, 24, 10), bioMat({ color: 0xc8202e, roughness: 0.5, mottle: 0.1, rimStrength: 0.2, key: 'ph-rbc' }), rbcN);
  rbc.userData.pick = 'red blood cell (inside the capillary)'; G.add(rbc);
  const rbcs = Array.from({ length: rbcN }, (_, i) => ({ z: -40 + i * 80 / rbcN + rand() * 2, o: V((rand() - 0.5) * 3, (rand() - 0.5) * 3, 0), r: V(rand() * 6, rand() * 6, rand() * 6) }));
  const tf = cytosol(low ? 300 : 700, () => V((rand() - 0.5) * 60, -7 + rand() * 30, (rand() - 0.5) * 50), 0xfff0b0, 0.12, 0.35, ctx.glow, { fade: [0.5, 3] });
  tf.userData.noPick = true; G.add(tf);
  const far = new THREE.InstancedMesh(coccusGeo(BR, 12), bacteriumMat(), 7); far.userData.pick = 'more bacteria in the tissue fluid';
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(), P = V();
  [[16, 6, -8], [16.9, 6.3, -8], [16.4, 5.3, -7.6], [-14, 9, -12], [-13.2, 9.4, -12.3], [20, -2, 6], [20.8, -1.7, 6.2]].forEach((p, i) => { M.compose(P.set(...p), Q, S.setScalar(1)); far.setMatrixAt(i, M); });
  G.add(far);
  // ---------------------------------------------------------------- labels
  const stageLab = new THREE.Group(); G.add(stageLab);
  let stageIdx = -1, stageSprite = null;
  const setStageLabel = (i) => {
    if (i === stageIdx) return; stageIdx = i;
    if (stageSprite) { stageLab.remove(stageSprite); stageSprite.material.map.dispose(); stageSprite.material.dispose(); }
    stageSprite = labelSprite(PHAGO_STAGES[i].label, { font: 26, scale: 0.55 }); stageSprite.position.set(3, 8.6, 0); stageLab.add(stageSprite);
  };
  const labs = [];
  const lab = (t, p) => { const s = labelSprite(t, { font: 22, scale: 0.4 }); s.position.copy(p); G.add(s); labs.push(s); return s; };
  const lNuc = lab('Multilobed nucleus', V(-3.2, 3.6, 2)); const lGr = lab('Granules (enzymes)', V(-1.5, -4.6, 4.5));
  const lBac = lab('Bacterium', V(0, 0, 0)); const lMem = lab('Cell membrane', V(-5.3, 4.6, 0));
  // ---------------------------------------------------------------- animation
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  let s = 0, cupF = -1;
  const surfX = R + BR + 0.05;
  const pose = (st, t) => {
    // bacterium path: drifting in from x≈13 → contact → enclosed → carried inward
    const approach = sm(0, 0.2, st), inward = sm(0.5, 0.68, st), engulf = sm(0.22, 0.5, st), dig = sm(0.7, 0.98, st);
    const bx = 13 - (13 - surfX) * approach;
    const bp = V(bx, 0.6 * Math.sin(t * 0.7) * (1 - approach), 0).lerp(VEND, inward);
    // the leading edge bulges towards the bacterium as it approaches; the cell surface reaches the bacterium
    const bulge = 0.7 * sm(0.05, 0.22, st) * (1 - inward);
    ruffleMembrane(N.membrane, t, { towards: DIR, bulge, amp: 0.14, R });
    const contact = V(R + bulge * 0.92, 0, 0);
    if (st < 0.2) bp.x = Math.max(bp.x, contact.x + BR + 0.02);
    else if (st < 0.5) bp.x = contact.x + BR + 0.04 - engulf * 0.15;
    bact.position.copy(bp);
    // the cup grows from the contact ring and closes over the bacterium
    const f = st < 0.22 || st > 0.5 ? -1 : engulf;
    cup.visible = f >= 0;
    if (cup.visible) {
      const q = Math.round(f * 40) / 40;
      if (q !== cupF) { cup.geometry.dispose(); cup.geometry = phagocyticCupGeo(q, { a: BR * 1.9, H: BR * 2.2 + 0.25, th: 0.22, seg: low ? 20 : 32 }); cupF = q; }
      cup.position.set(contact.x - 0.12 - engulf * 0.15, 0, 0);
    }
    // vesicle: appears when the cup closes, carried inward with the bacterium; turns pink as enzymes enter
    ves.visible = st >= 0.48;
    ves.position.copy(bp); ves.scale.setScalar(1 - 0.2 * dig);
    vesMat.color.setHex(0xe8c6dc).lerp(new THREE.Color(0xe06aa0), sm(0.72, 0.85, st));
    // granules fuse with the vesicle
    const fuse = sm(0.68, 0.84, st);
    order.forEach((gi, k) => {
      const p0 = N.granulePos[gi], d = Math.min(1, fuse * 1.15 - k * 0.012);
      P.copy(p0).lerp(bp, Math.max(0, d) * 0.92);
      M.compose(P, Q.identity(), S.setScalar(d >= 0.98 ? 0 : 1)); N.granules.setMatrixAt(gi, M);
    });
    N.granules.instanceMatrix.needsUpdate = true;
    // digestion: the bacterium shrinks, darkens and breaks into fragments that fade
    const bs = 1 - sm(0.76, 0.92, st);
    bact.scale.setScalar(Math.max(0.001, bs)); bact.visible = bs > 0.01;
    bact.material.color.setHex(0x8fae5a).lerp(new THREE.Color(0x5a4a3a), sm(0.72, 0.9, st));
    const fr = sm(0.8, 0.9, st), fade = 1 - sm(0.92, 1, st);
    for (let i = 0; i < fragN; i++) { P.copy(bp).addScaledVector(fragDir[i], fr * 0.8); M.compose(P, Q.identity(), S.setScalar(fr > 0 ? fade * (0.6 + 0.4 * Math.sin(i)) : 0)); frag.setMatrixAt(i, M); }
    frag.instanceMatrix.needsUpdate = true;
    // attractant chemicals spread from the bacterium early on
    const sOn = 1 - sm(0.25, 0.35, st);
    sigs.forEach((g, i) => { const u = (t * 0.15 + g.ph) % 1; P.copy(bp).addScaledVector(g.d, 0.7 + u * 6); M.compose(P, Q, S.setScalar(sOn * (1 - u))); sig.setMatrixAt(i, M); });
    sig.instanceMatrix.needsUpdate = true;
    lBac.position.copy(bp).add(V(0.4, 1.4, 0.6)); lBac.visible = env.params.labels && bs > 0.3;
    setStageLabel(PHAGO_STAGES.reduce((a, x, i) => st >= x.at ? i : a, 0));
  };
  env.updaters.push((dt, t) => {
    if (env.params.play) { s = (s + dt / 30) % 1; env.params.stage = s; } else s = env.params.stage;
    pose(s, t);
    rbcs.forEach((r, i) => { r.z += dt * 2.2; if (r.z > 40) r.z -= 80; P.set(r.z, r.o.x, r.o.y).applyAxisAngle(V(0, 1, 0), 0.25).add(V(0, capY, capZ)); Q.setFromEuler(new THREE.Euler(r.r.x + t * 0.2, r.r.y, r.r.z)); M.compose(P, Q, S.setScalar(1)); rbc.setMatrixAt(i, M); });
    rbc.instanceMatrix.needsUpdate = true;
  });
  env.onSet.stage = (v) => { env.params.play = false; s = Math.max(0, Math.min(0.999, +v)); };
  env.onSet.play = (v) => { env.params.play = !!v; };
  env.onSet.cut = (v) => {
    cut.on = !!v; face.visible = cut.on;
    cellMats.forEach(m => { m.clippingPlanes = cut.on ? clip : null; m.needsUpdate = true; });
  };
  env.onSet.labels = (v) => { labs.forEach(x => { x.visible = !!v; }); stageLab.visible = !!v; };
  env.stages = PHAGO_STAGES;
  env.vps = {
    ph_approach: vp([4, 4, 21], [4, 0.5, 0]),
    ph_engulf: vp([9.6, 1.6, 3.6], [6.5, 0, 0]),
    ph_digest: vp([2.5, 2.5, 10.5], [1.8, -0.2, 0])
  };
  env.onEnterVp = (id) => {
    if (id === 'ph_approach') { env.set('cut', false); env.params.play = true; s = 0; }
    if (id === 'ph_engulf') { env.set('cut', false); env.params.play = true; s = 0.22; }
    if (id === 'ph_digest') { env.set('cut', true); env.params.play = true; s = 0.5; }
  };
  env.anchors = {
    neutrophil: V(-4, 2, 5), nucleus: V(-1.5, 1.2, 2), granules: V(-1.5, -3.2, 4), membrane: V(-5.5, 2, 2), bacterium: V(9, 0.5, 0),
    signals: V(10, 2.5, 1), cup: V(6.5, 1.3, 0.6), vesicle: V(2, 0.5, 1), digest: V(2, -0.6, 1.2), capillary: V(-6, -8.5, 0), rbc: V(4, -13, 1)
  };
  env.hsRange = 30;
  return env;
}
