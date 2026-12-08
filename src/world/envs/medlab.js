import * as THREE from 'three';
import { makeEnv, vp } from '../envkit.js';
import { bioMat } from '../materials.js';
import { V, rng, blobGeo } from '../parts.js';
import { labelSprite, curve } from '../kit.js';
import { rodGeo, coccusGeo, bacteriumMat, tissueCellGeo, PATHOGEN_COL } from '../lib/immune.js';
import { labRoom, bench, canvasTex, redraw } from '../lib/room.js';

// CHECKPOINT 7 – the medicines lab (room: 1 unit = 1 m). Magnified models stand on the benches.
//   md_antibiotic: three tanks, each a model magnified ≈ ×20 000 (molecules enlarged further so they show):
//     (1) bacteria + antibiotic (blue): the antibiotic damages the cell walls and the bacteria burst;
//     (2) viruses and a virus-infected cell + the same antibiotic: nothing happens – antibiotics do not kill viruses;
//     (3) bacteria + painkiller (purple): the bacteria are unharmed – painkillers treat symptoms only.
//   md_resistance: a model culture plate. A few bacteria carry a random mutation giving resistance (red-violet). Each round
//     the antibiotic kills the susceptible bacteria (green); the resistant ones survive and reproduce into the space, so the
//     resistant proportion rises – natural selection. The plate's count is ILLUSTRATIVE; investigation inv4 uses the model.
//   md_discovery: foxglove (digitalis), willow bark (aspirin) and Fleming's plate: a Penicillium colony with a clear zone in
//     a lawn of bacterial colonies.
//   md_trials: a flow chart of drug testing and a double-blind trial display (coded identical bottles, random groups).

export function buildMedlab(ctx) {
  const { q, low } = ctx, rand = rng(101);
  const env = makeEnv('medlab', { unitUm: null, radius: 9, params: { play: true, labels: true } });
  const G = env.group; env.fog = { color: 0xc8d2da, density: 0.02 }; env.headlamp = 0;
  labRoom(G, { W: 6, D: 3.2, H: 3, title: 'Medicines lab', sub: 'Magnified models · simulated and illustrative data', q });
  const labs = []; const lab = (t, p, px = 0.028) => { const s = labelSprite(t, { font: 22, px }); s.position.copy(p); G.add(s); labs.push(s); return s; };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(1, 1, 1), P = V(), col = new THREE.Color();
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.12, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide });
  // ================================================================ 1 antibiotics vs viruses vs painkillers (x ≈ −3.6)
  bench(G, -3.6, -2.2, { w: 2.6, d: 0.8 });
  const tanks = [-4.45, -3.6, -2.75].map((x, i) => { const g = new THREE.Group(); g.position.set(x, 1.2, -2.2); G.add(g);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 0.56), glassM); t.userData.noPick = true; g.add(t);
    const fl = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.01, 0.54), new THREE.MeshStandardMaterial({ color: [0x9cc8a8, 0x9cb8c8, 0xb8a8c8][i], roughness: 0.6 })); fl.position.y = -0.27; fl.userData.noPick = true; g.add(fl); return g; });
  const molG = new THREE.IcosahedronGeometry(0.011, 0);
  const mols = (g, n, color, pick) => { const im = new THREE.InstancedMesh(molG, bioMat({ color, roughness: 0.4, emissive: color, emissiveIntensity: 0.3 }), n); im.userData.pick = pick; im.frustumCulled = false; g.add(im);
    return { im, ps: Array.from({ length: n }, () => ({ p: V((rand() - 0.5) * 0.7, (rand() - 0.5) * 0.5, (rand() - 0.5) * 0.5), v: V() })) }; };
  const stepMols = (m, dt) => { m.ps.forEach((x, i) => { x.v.x += (rand() - 0.5) * dt * 0.6; x.v.y += (rand() - 0.5) * dt * 0.6; x.v.z += (rand() - 0.5) * dt * 0.6; x.v.multiplyScalar(1 - dt * 2); x.p.add(x.v.clone().multiplyScalar(dt));
    ['x', 'y', 'z'].forEach((k, j) => { const lim = [0.36, 0.26, 0.26][j]; if (Math.abs(x.p[k]) > lim) { x.p[k] = Math.sign(x.p[k]) * lim; x.v[k] *= -1; } }); M.compose(x.p, Q.identity(), S.setScalar(1)); m.im.setMatrixAt(i, M); }); m.im.instanceMatrix.needsUpdate = true; };
  // (1) bacteria killed by the antibiotic
  const BN = 8, b1 = new THREE.InstancedMesh(rodGeo(0.09, 0.025, 10), bacteriumMat(), BN); b1.userData.pick = 'bacteria being killed by the antibiotic'; tanks[0].add(b1);
  const b1s = Array.from({ length: BN }, (_, i) => ({ p: V((rand() - 0.5) * 0.55, (rand() - 0.5) * 0.35, (rand() - 0.5) * 0.35), r: new THREE.Euler(rand() * 6, rand() * 6, 0), off: i * 0.9 }));
  const frags = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.01), bacteriumMat(0x6a7a4a), BN * 6); frags.userData.pick = 'remains of burst bacteria'; frags.frustumCulled = false; tanks[0].add(frags);
  const ab1 = mols(tanks[0], low ? 60 : 110, 0x3a8ae8, 'antibiotic molecules (blue)');
  // (2) viruses + infected cell: unaffected
  const cell = new THREE.Mesh(tissueCellGeo(0.13, 4), bioMat({ color: 0xe8a0a0, roughness: 0.6, opacity: 0.85, key: 'md-cell' })); cell.position.set(0.08, -0.06, 0); cell.userData.pick = 'body cell infected by a virus'; tanks[1].add(cell);
  const VN = 24, vir = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.012, 1), bioMat({ color: PATHOGEN_COL.virus, roughness: 0.45, flatShading: true, key: 'md-vir' }), VN); vir.userData.pick = 'virus particles (antibiotics do not affect them)'; vir.frustumCulled = false; tanks[1].add(vir);
  const virs = Array.from({ length: VN }, (_, i) => ({ p: i < 10 ? V((rand() - 0.5) * 0.12, (rand() - 0.5) * 0.12, (rand() - 0.5) * 0.12).add(cell.position) : V((rand() - 0.5) * 0.6, (rand() - 0.5) * 0.4, (rand() - 0.5) * 0.4) }));
  const ab2 = mols(tanks[1], low ? 60 : 110, 0x3a8ae8, 'antibiotic molecules (blue): no effect on viruses');
  // (3) painkiller: bacteria unharmed
  const b3 = new THREE.InstancedMesh(rodGeo(0.09, 0.025, 10), bacteriumMat(), BN); b3.userData.pick = 'bacteria (not killed by painkillers)'; tanks[2].add(b3);
  const b3s = Array.from({ length: BN }, () => ({ p: V((rand() - 0.5) * 0.55, (rand() - 0.5) * 0.35, (rand() - 0.5) * 0.35), r: new THREE.Euler(rand() * 6, rand() * 6, 0) }));
  const pk = mols(tanks[2], low ? 50 : 90, 0x9a5ad8, 'painkiller molecules (purple): relieve symptoms, do not kill pathogens');
  lab('Antibiotic + bacteria', V(-4.45, 1.62, -2.2)); lab('Antibiotic + viruses', V(-3.6, 1.62, -2.2)); lab('Painkiller + bacteria', V(-2.75, 1.62, -2.2));
  lab('Models magnified about ×20 000', V(-3.6, 0.8, -1.78), 0.022);
  // ================================================================ 2 antibiotic resistance plate (x ≈ 0)
  bench(G, 0, -2.2, { w: 1.8, d: 0.8 });
  const PR = 0.42, plate = new THREE.Group(); plate.position.set(0, 0.95, -2.2); G.add(plate);
  const agar = new THREE.Mesh(new THREE.CylinderGeometry(PR, PR, 0.02, 64), bioMat({ color: 0xe8d8a0, roughness: 0.4, opacity: 0.9, key: 'md-agar' })); agar.position.y = 0.01; agar.userData.pick = 'culture plate (model of a bacterial population)'; plate.add(agar);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(PR + 0.01, PR + 0.01, 0.045, 64, 1, true), glassM); rim.position.y = 0.02; rim.userData.noPick = true; plate.add(rim);
  const pts = []; for (let r = 0.02; r < PR - 0.02; r += 0.024) { const n = Math.max(1, Math.round(2 * Math.PI * r / 0.024)); for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + r * 7; pts.push(V(Math.cos(a) * r, 0.03, Math.sin(a) * r)); } }
  const NP = pts.length, pop = new THREE.InstancedMesh(coccusGeo(0.01, 10), bacteriumMat(0xffffff), NP); pop.userData.pick = 'bacteria (green: killed by the antibiotic · red-violet: resistant)'; pop.frustumCulled = false; plate.add(pop);
  const nb = pts.map((p, i) => pts.map((q2, j) => [j, p.distanceTo(q2)]).filter(([j, d]) => j !== i && d < 0.034).map(([j]) => j));
  const st = new Array(NP).fill('S'); // S susceptible, R resistant, E empty
  const resetPop = () => { for (let i = 0; i < NP; i++) st[i] = rand() < 0.015 ? 'R' : 'S'; };
  resetPop();
  const fog = new THREE.Mesh(new THREE.CylinderGeometry(PR - 0.01, PR - 0.01, 0.05, 64), new THREE.MeshBasicMaterial({ color: 0x3a8ae8, transparent: true, opacity: 0, depthWrite: false })); fog.position.y = 0.04; fog.userData.noPick = true; plate.add(fog);
  const stat = canvasTex(1024, 256, () => {}); const statM = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), new THREE.MeshBasicMaterial({ map: stat, toneMapped: false })); statM.position.set(0, 1.5, -2.55); statM.userData.pick = 'plate counter (illustrative)'; G.add(statM);
  let round = 1, phase = 'grow', pt = 0;
  const drawStat = () => { const r = st.filter(x => x === 'R').length, all = st.filter(x => x !== 'E').length; redraw(stat, (x, w, h) => { x.fillStyle = '#0d1824'; x.fillRect(0, 0, w, h); x.fillStyle = '#ffd166'; x.font = 'bold 40px "Segoe UI", Arial'; x.fillText(`Round ${round}: ${phase === 'kill' ? 'antibiotic added' : phase === 'regrow' ? 'survivors reproduce' : 'population before treatment'}`, 24, 62);
    x.fillStyle = '#e8f0f6'; x.font = '40px "Segoe UI", Arial'; x.fillText(`Resistant: ${all ? Math.round(r / all * 100) : 0} % of the bacteria (illustrative)`, 24, 140); x.fillStyle = '#9fb4c6'; x.font = '28px "Segoe UI", Arial'; x.fillText('Green: susceptible · red-violet: resistant (random mutation)', 24, 210); }); };
  const sCol = new THREE.Color(0x8fae5a), rCol = new THREE.Color(0xc0408a);
  const drawPop = () => { for (let i = 0; i < NP; i++) { M.compose(pts[i], Q.identity(), S.setScalar(st[i] === 'E' ? 0 : 1)); pop.setMatrixAt(i, M); pop.setColorAt(i, st[i] === 'R' ? rCol : sCol); } pop.instanceMatrix.needsUpdate = true; if (pop.instanceColor) pop.instanceColor.needsUpdate = true; };
  drawPop(); drawStat();
  const stepPlate = (dt) => {
    pt += dt;
    if (phase === 'grow' && pt > 3) { phase = 'kill'; pt = 0; drawStat(); }
    else if (phase === 'kill') { fog.material.opacity = 0.25 * Math.min(1, pt); if (rand() < dt * 8) { for (let k = 0; k < 40; k++) { const i = Math.floor(rand() * NP); if (st[i] === 'S') st[i] = 'E'; } drawPop(); } if (pt > 4) { for (let i = 0; i < NP; i++) if (st[i] === 'S') st[i] = 'E'; phase = 'regrow'; pt = 0; drawPop(); drawStat(); } }
    else if (phase === 'regrow') { fog.material.opacity = Math.max(0, 0.25 - pt * 0.1); if (rand() < dt * 10) { const cand = []; for (let i = 0; i < NP; i++) if (st[i] === 'E' && nb[i].some(j => st[j] !== 'E')) cand.push(i); for (let k = 0; k < Math.min(cand.length, 30); k++) { const i = cand[Math.floor(rand() * cand.length)]; const par = nb[i].filter(j => st[j] !== 'E'); st[i] = st[par[Math.floor(rand() * par.length)]]; } drawPop(); }
      if (pt > 6) { // empty patches are recolonised by a few susceptible bacteria too (from elsewhere), then the next round
        for (let i = 0; i < NP; i++) if (st[i] === 'E') st[i] = rand() < 0.5 ? 'S' : 'E';
        round++; phase = 'grow'; pt = 0; if (round > 4) { round = 1; resetPop(); } drawPop(); drawStat(); } }
  };
  // advice poster
  const adv = canvasTex(768, 768, (x, w, h) => { x.fillStyle = '#fffaf0'; x.fillRect(0, 0, w, h); x.fillStyle = '#b02a3a'; x.fillRect(0, 0, w, 90); x.fillStyle = '#fff'; x.font = 'bold 40px "Segoe UI", Arial'; x.fillText('Slow down resistance', 30, 60);
    x.fillStyle = '#20303c'; x.font = '32px "Segoe UI", Arial'; ['• Do not prescribe antibiotics', '  for non-serious or viral', '  infections.', '• Complete the course, so all', '  the bacteria are killed.', '• Restrict the use of', '  antibiotics in farming.'].forEach((t, i) => x.fillText(t, 30, 160 + i * 64)); });
  const advM = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: adv, toneMapped: false })); advM.position.set(1.4, 1.7, -3.18); advM.userData.pick = 'poster: how to slow antibiotic resistance'; G.add(advM);
  lab('Natural selection on a plate', V(0, 1.85, -2.2));
  // ================================================================ 3 drug discovery (x ≈ 3.4)
  bench(G, 3.4, -2.2, { w: 2.4, d: 0.8 });
  // foxglove: a tall spike of purple bell flowers
  const fox = new THREE.Group(); fox.position.set(2.65, 0.93, -2.2); G.add(fox);
  const potM = new THREE.MeshStandardMaterial({ color: 0xb86a48, roughness: 0.8 });
  const pot = (g) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.14, 20), potM); p.position.y = 0.07; g.add(p); };
  pot(fox);
  const stemM = bioMat({ color: 0x4a7a3a, roughness: 0.7, key: 'md-stem' }), leafM = bioMat({ color: 0x5a8a40, roughness: 0.7, side: THREE.DoubleSide, key: 'md-leaf' }), flM = bioMat({ color: 0xb05ab8, roughness: 0.5, side: THREE.DoubleSide, key: 'md-fox' });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.7, 8), stemM); stem.position.y = 0.48; fox.add(stem);
  for (let k = 0; k < 6; k++) { const lf = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 6), leafM); lf.scale.set(1.6, 0.15, 0.6); lf.position.set(Math.cos(k * 2.1) * 0.07, 0.16 + k * 0.012, Math.sin(k * 2.1) * 0.07); lf.rotation.y = -k * 2.1; fox.add(lf); }
  for (let k = 0; k < 14; k++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.008, 0.05, 10, 1, true), flM); const a = k * 2.4; b.position.set(Math.cos(a) * 0.025, 0.5 + k * 0.026, Math.sin(a) * 0.025); b.rotation.set(Math.cos(a) * 1.2, 0, -Math.sin(a) * 1.2 + 0.2); fox.add(b); }
  fox.traverse(o => { if (o.isMesh) o.userData.pick = 'foxglove (source of the heart drug digitalis)'; });
  // willow: a log section with bark, and a branch with narrow leaves
  const wil = new THREE.Group(); wil.position.set(3.35, 0.93, -2.2); G.add(wil);
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.18, 24), bioMat({ color: 0x6a5440, roughness: 0.9, mottle: 0.6, mottleScale: 40, key: 'md-bark' })); log.position.y = 0.09; log.rotation.z = Math.PI / 2; wil.add(log);
  const ring = new THREE.Mesh(new THREE.CircleGeometry(0.115, 24), bioMat({ color: 0xd8c098, roughness: 0.8, key: 'md-wood' })); ring.position.set(0.091, 0.09, 0); ring.rotation.y = Math.PI / 2; wil.add(ring);
  const br = new THREE.Mesh(new THREE.TubeGeometry(curve([[-0.05, 0.18, 0], [-0.02, 0.4, 0.02], [0.08, 0.6, 0]]), 16, 0.006, 6), bioMat({ color: 0x7a6040, key: 'md-br' })); wil.add(br);
  for (let k = 0; k < 10; k++) { const lf = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 4), leafM); lf.scale.set(0.15, 1, 0.12); const p = curve([[-0.05, 0.18, 0], [-0.02, 0.4, 0.02], [0.08, 0.6, 0]]).getPointAt(0.3 + k * 0.07); lf.position.copy(p).add(V(k % 2 ? 0.03 : -0.03, -0.02, 0)); lf.rotation.z = k % 2 ? -0.8 : 0.8; wil.add(lf); }
  wil.traverse(o => { if (o.isMesh) o.userData.pick = 'willow bark (source of the painkiller aspirin)'; });
  // Fleming's plate
  const fp = new THREE.Group(); fp.position.set(4.15, 0.95, -2.2); G.add(fp);
  const fa = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.015, 48), bioMat({ color: 0xe8d8a0, roughness: 0.4, key: 'md-agar2' })); fa.position.y = 0.008; fp.add(fa);
  const fr = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.03, 48, 1, true), glassM); fr.position.y = 0.015; fp.add(fr);
  const mould = new THREE.Mesh(blobGeo(0.045, { seg: 24, amp: 0.25, seed: 4, sy: 0.35 }), bioMat({ color: 0x5aa07a, roughness: 0.9, mottle: 0.7, mottleScale: 120, key: 'md-mould' })); mould.position.set(-0.05, 0.02, 0.03); fp.add(mould);
  const colN = 90, colIM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.009, 8, 4), bioMat({ color: 0xf4f0d8, roughness: 0.5, key: 'md-col' }), colN); colIM.userData.pick = 'bacterial colonies (none grow near the mould)';
  for (let i = 0, k = 0; k < colN; i++) { const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 0.18; const p = V(Math.cos(a) * r, 0.016, Math.sin(a) * r); if (p.distanceTo(V(-0.05, 0.016, 0.03)) < 0.1) continue; M.compose(p, Q.identity(), S.set(1, 0.4, 1)); colIM.setMatrixAt(k++, M); }
  fp.add(colIM);
  fp.traverse(o => { if (o.isMesh && !o.userData.pick) o.userData.pick = 'Penicillium mould on a culture plate (source of penicillin)'; });
  lab('Foxglove: digitalis', V(2.65, 1.75, -2.2)); lab('Willow: aspirin', V(3.35, 1.7, -2.2)); lab('Penicillium: penicillin', V(4.15, 1.3, -2.2));
  lab('Clear zone: bacteria do not grow near the mould', V(4.15, 1.17, -1.9), 0.02);
  // ================================================================ 4 drug trials (right wall)
  const flow = canvasTex(1024, 1024, (x, w, h) => { x.fillStyle = '#f6f8fa'; x.fillRect(0, 0, w, h); x.fillStyle = '#20303c'; x.font = 'bold 50px "Segoe UI", Arial'; x.fillText('Testing a new drug', 40, 70);
    const box = (y, title, lines, c) => { x.fillStyle = c; x.fillRect(40, y, w - 80, 170); x.fillStyle = '#fff'; x.font = 'bold 36px "Segoe UI", Arial'; x.fillText(title, 64, y + 50); x.font = '28px "Segoe UI", Arial'; lines.forEach((t, i) => x.fillText(t, 64, y + 95 + i * 36)); };
    box(110, '1 Preclinical testing (laboratory)', ['Cells → tissues → live animals', 'Tests for toxicity, efficacy and dose'], '#4a7ab0');
    box(320, '2 Clinical trial: healthy volunteers', ['Very low doses first, to check it is safe'], '#3a8a6a');
    box(530, '3 Clinical trials: patients', ['If safe: find the optimum dose', 'Double-blind trial with a placebo group'], '#8a5ab0');
    box(740, '4 Results checked by other scientists', ['Peer review before publication'], '#b06a3a');
    x.fillStyle = '#20303c'; for (const y of [290, 500, 710]) { x.beginPath(); x.moveTo(w / 2 - 20, y); x.lineTo(w / 2 + 20, y); x.lineTo(w / 2, y + 25); x.fill(); } });
  const flowM = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: flow, toneMapped: false })); flowM.position.set(5.98, 1.6, -1.6); flowM.rotation.y = -Math.PI / 2; flowM.userData.pick = 'chart: the stages of testing a new drug'; G.add(flowM);
  // double-blind table: two identical coded bottles and a sealed envelope; patient tokens in two random groups
  bench(G, 5.2, 0.2, { w: 0.7, d: 1.4, pick: 'double-blind trial table' });
  const tbl = new THREE.Group(); tbl.position.set(5.2, 0.93, 0.2); G.add(tbl);
  const btM = new THREE.MeshStandardMaterial({ color: 0xf0f0f0, roughness: 0.3 }), capMt = new THREE.MeshStandardMaterial({ color: 0x40464c });
  [-0.25, 0.25].forEach((z, i) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 20), btM); b.position.set(0, 0.08, z); tbl.add(b); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 20), capMt); c.position.set(0, 0.18, z); tbl.add(c);
    const lb = canvasTex(256, 128, (x) => { x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#20303c'; x.font = 'bold 56px "Segoe UI", Arial'; x.fillText(`Batch ${i ? 'B' : 'A'}`, 20, 82); });
    const l = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.055), new THREE.MeshBasicMaterial({ map: lb, toneMapped: false })); l.position.set(-0.061, 0.08, z); l.rotation.y = -Math.PI / 2; tbl.add(l); });
  const env1 = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.12, 0.18), new THREE.MeshStandardMaterial({ color: 0xe8d8b0 })); env1.position.set(0, 0.02, 0); env1.rotation.z = Math.PI / 2; tbl.add(env1);
  tbl.traverse(o => { if (o.isMesh) o.userData.pick = 'double-blind trial: identical coded bottles (drug or placebo); the code stays sealed until the end'; });
  const tokens = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.025, 0.025, 0.01, 12), new THREE.MeshStandardMaterial({ color: 0xffffff }), 24); tokens.userData.pick = 'patients allocated at random to the two groups'; tbl.add(tokens);
  for (let i = 0; i < 24; i++) { M.compose(P.set(-0.2 + (i % 4) * 0.05 - 0.08, 0.005, (i < 12 ? -0.45 : 0.3) + Math.floor((i % 12) / 4) * 0.06), Q.identity(), S.setScalar(1)); tokens.setMatrixAt(i, M); tokens.setColorAt(i, col.setHSL(rand(), 0.3, 0.7)); }
  lab('Double-blind trial: neither doctors nor patients know who gets the placebo', V(5.2, 1.5, 0.2), 0.022);
  // ================================================================ animation
  let T = 0;
  const rq = new THREE.Quaternion();
  const step = (dt, t) => {
    if (!env.params.play) return; T += dt;
    stepMols(ab1, dt); stepMols(ab2, dt); stepMols(pk, dt);
    // bacteria in tank 1 swell and burst in turn (12 s cycle); fragments drift
    b1s.forEach((b, i) => { const c = ((T + b.off * 1.3) % 12) / 12, burst = c > 0.6; b.r.y += dt * 0.3; rq.setFromEuler(b.r);
      M.compose(b.p, rq, S.set(burst ? 0 : 1 + c * 0.4, burst ? 0 : 1 + c * 0.8, burst ? 0 : 1 + c * 0.8)); b1.setMatrixAt(i, M);
      for (let k = 0; k < 6; k++) { const d = V(Math.cos(k * 1.1 + i), Math.sin(k * 2.3), Math.cos(k * 3.7 + i)).normalize(); M.compose(P.copy(b.p).addScaledVector(d, burst ? (c - 0.6) * 0.15 : 0), rq, S.setScalar(burst ? 1 : 0)); frags.setMatrixAt(i * 6 + k, M); } });
    b1.instanceMatrix.needsUpdate = true; frags.instanceMatrix.needsUpdate = true;
    b3s.forEach((b, i) => { b.r.y += dt * 0.3; b.p.x += Math.sin(t + i) * dt * 0.01; M.compose(b.p, rq.setFromEuler(b.r), S.setScalar(1)); b3.setMatrixAt(i, M); }); b3.instanceMatrix.needsUpdate = true;
    virs.forEach((v, i) => { M.compose(P.copy(v.p).add(V(0.01 * Math.sin(t + i), 0.01 * Math.cos(t * 0.7 + i), 0)), Q.identity(), S.setScalar(1)); vir.setMatrixAt(i, M); }); vir.instanceMatrix.needsUpdate = true;
    stepPlate(dt);
  };
  env.updaters.push(step);
  env.onSet.labels = (v) => labs.forEach(s => { s.visible = !!v; });
  env.warm = (secs) => { for (let k = 0; k < secs * 30; k++) env.update(1 / 30, k / 30); };
  env.vps = {
    md_lab: vp([0, 1.8, 3.2], [0, 1.1, -2]),
    md_antibiotic: vp([-3.6, 1.55, -0.6], [-3.6, 1.15, -2.2]),
    md_resistance: vp([0.35, 1.9, -0.9], [0, 1.0, -2.2]),
    md_discovery: vp([3.4, 1.6, -0.55], [3.4, 1.15, -2.2]),
    md_trials: vp([3.6, 1.65, 0.9], [5.6, 1.3, -0.6])
  };
  env.anchors = {
    bench: V(0, 2.3, -2.2), antibiotic: V(-4.45, 1.45, -1.95), virus: V(-3.6, 1.45, -1.95), painkiller: V(-2.75, 1.45, -1.95),
    dish: V(0, 1.15, -2.0), advice: V(1.4, 2.1, -3.1), foxglove: V(2.65, 1.6, -2.1), willow: V(3.35, 1.35, -2.1), penicillium: V(4.15, 1.08, -2.1),
    stages: V(5.9, 2.25, -1.6), blind: V(5.2, 1.25, 0.2)
  };
  env.hsRange = 10;
  return env;
}
