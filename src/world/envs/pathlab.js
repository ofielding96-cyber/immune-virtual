import * as THREE from 'three';
import { makeEnv, vp } from '../envkit.js';
import { bioMat, membraneMat } from '../materials.js';
import { V, rng, bacterium, blobGeo } from '../parts.js';
import { labelSprite, curve } from '../kit.js';
import { rbcGeometry } from '../lib/blood.js';
import { PATHOGEN_COL } from '../lib/immune.js';
import { labRoom, panel, scaleCard, canvasTex } from '../lib/room.js';

// CHECKPOINT 2 – the pathogen lab (room scale: 1 unit = 1 m). Four pedestals each hold a MAGNIFIED MODEL of one kind of
// pathogen. The magnifications differ – each pedestal has its own scale bar:
//   bacterium ×150 000 (a 2 µm cell → 0.3 m) · viruses ×2 000 000 (100 nm → 0.2 m; ten times the bacterium's
//   magnification) · fungus ×5 000 (hyphae ≈ 5 µm across → 2.5 cm) · protist ×40 000 (red blood cell 7.5 µm → 0.3 m).
// The bacterium shows a prokaryotic cell (no nucleus; loop of DNA; plasmids; flagellum) releasing toxin molecules (orange,
// enlarged). The viruses show three shapes: an enveloped spherical virus with surface proteins (cut open to show its genetic
// material), a rod-shaped virus (helical protein coat, as in tobacco mosaic virus) and a many-sided (icosahedral) virus.
// The fungus shows branching hyphae spreading through host tissue and spore-bearing structures releasing spores. The
// protist pedestal shows Plasmodium (malaria): a healthy red blood cell, an infected cell, and a cell bursting to release
// many new parasites. A mosquito model (×40) stands beside it: the vector of malaria. Specimen models are illustrative.

const SX = { bact: -3.3, virus: -1.1, fungus: 1.1, protist: 3.3 }, PZ = -1.6, TOP = 1.0;

export function buildPathlab(ctx) {
  const { q, low } = ctx, rand = rng(61);
  const env = makeEnv('pathlab', { unitUm: null, radius: 9, params: { labels: true, play: true } });
  const G = env.group; env.fog = { color: 0xc8d2da, density: 0.02 }; env.headlamp = 0;
  labRoom(G, { W: 5.5, D: 3, H: 3, title: 'Pathogen lab', sub: 'Magnified models · each pedestal has its own scale bar', q });
  const labs = []; const lab = (t, p, px = 0.03) => { const s = labelSprite(t, { font: 22, px }); s.position.copy(p); G.add(s); labs.push(s); return s; };
  // ---------------------------------------------------------------- pedestals with glass domes
  const pedM = new THREE.MeshStandardMaterial({ color: 0x2a3440, roughness: 0.4, metalness: 0.2 });
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.1, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide });
  const plinths = [];
  for (const [k, x] of Object.entries(SX)) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, TOP, 32), pedM); p.position.set(x, TOP / 2, PZ); p.userData.pick = 'specimen pedestal'; G.add(p); plinths.push(p);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.015, 8, 48), new THREE.MeshBasicMaterial({ color: { bact: 0x8fae5a, virus: 0x3fb7a8, fungus: 0xb8a68a, protist: 0x9a6ad0 }[k] })); ring.rotation.x = Math.PI / 2; ring.position.set(x, TOP + 0.005, PZ); ring.userData.noPick = true; G.add(ring);
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.05, 40, 1, true), glassM); dome.position.set(x, TOP + 0.52, PZ); dome.userData.noPick = true; G.add(dome);
  }
  const card = (k, label, mag, barM) => panel(G, scaleCard(label, mag, barM / (0.5 * 452 / 512)), 0.5, 0.156, V(SX[k], 0.86, PZ + 0.49), 0, null);
  const BACT = new THREE.Group(), VIR = new THREE.Group(), FUN = new THREE.Group(), PRO = new THREE.Group();
  [[BACT, 'bact'], [VIR, 'virus'], [FUN, 'fungus'], [PRO, 'protist']].forEach(([g, k]) => { g.position.set(SX[k], TOP + 0.5, PZ); G.add(g); });

  // ---------------------------------------------------------------- 1 bacterium ×200 000 (1 µm = 0.2 m)
  const b = bacterium({ L: 40, R: 9, q: low ? 0.5 : 0.9, seed: 8, plasmids: 3 });
  b.scale.setScalar(0.0075); b.position.set(0.17, 0, 0.17); b.rotation.y = -Math.PI / 4; BACT.add(b);
  b.traverse(o => { if (o.isMesh || o.isInstancedMesh) { const pk = o.userData.pick || o.parent?.userData.pick; o.userData.pick = pk && pk !== 'bacterium' ? `bacterium – ${pk}` : 'bacterium (single-celled; no nucleus)'; } });
  card('bact', '1 µm', 'Bacterium · magnified ×150 000', 0.15);
  // toxins: orange molecules released by the bacterium (molecules enlarged further so that they show)
  const TN = low ? 24 : 45, tox = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.008, 0), bioMat({ color: PATHOGEN_COL.toxin, roughness: 0.4, rimStrength: 0.3, key: 'pl-tox' }), TN);
  tox.userData.pick = 'toxins (poisons released by the bacterium)'; tox.frustumCulled = false; BACT.add(tox);
  const toxs = Array.from({ length: TN }, () => ({ u: rand(), d: V(rand() - 0.5, (rand() - 0.5) * 0.8, rand() - 0.5).normalize() }));
  lab('Bacterium', V(SX.bact, 2.2, PZ)); lab('Toxins (orange)', V(SX.bact + 0.3, 1.8, PZ + 0.3));

  // ---------------------------------------------------------------- 2 viruses ×2 000 000 (100 nm = 0.2 m)
  const virM = bioMat({ color: PATHOGEN_COL.virus, roughness: 0.45, mottle: 0.2, rimStrength: 0.35, key: 'pl-vir' });
  const spikeM = bioMat({ color: 0xd8f0a0, roughness: 0.5, key: 'pl-spike' }), rnaM = bioMat({ color: 0xffb347, roughness: 0.5, key: 'pl-rna' });
  // (a) enveloped spherical virus (≈ 120 nm), front quarter cut away to show the genetic material and the protein shell
  const env1 = new THREE.Group(); env1.position.set(-0.2, 0.08, 0.05); VIR.add(env1);
  const envR = 0.12, cut = new THREE.Plane(V(-0.6, 0, -0.8).normalize(), 0); // cut-away set in the update (world space)
  const envelope = new THREE.Mesh(new THREE.SphereGeometry(envR, 40, 28), bioMat({ color: 0x5fc8b8, roughness: 0.5, mottle: 0.3, mottleScale: 60, side: THREE.DoubleSide, clip: [cut], rimStrength: 0.3 }));
  envelope.userData.pick = 'virus – envelope (outer membrane)'; env1.add(envelope);
  const capsid = new THREE.Mesh(new THREE.IcosahedronGeometry(envR * 0.72, 1), bioMat({ color: 0x2f8f84, roughness: 0.5, flatShading: true, side: THREE.DoubleSide, clip: [cut], key: 'pl-caps' })); capsid.userData.pick = 'virus – protein coat'; env1.add(capsid);
  const gPts = []; for (let i = 0; i < 160; i++) { const a = i / 160 * Math.PI * 10; gPts.push(V(Math.cos(a) * envR * 0.45 * Math.sin(i / 160 * Math.PI), (i / 160 - 0.5) * envR * 1.0, Math.sin(a) * envR * 0.45 * Math.sin(i / 160 * Math.PI))); }
  const gen = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(gPts), 320, envR * 0.035, 6), rnaM); gen.userData.pick = 'virus – genetic material'; env1.add(gen);
  const SN = low ? 40 : 70, spikeG = new THREE.CylinderGeometry(0.004, 0.004, 0.028, 5); spikeG.translate(0, 0.014, 0);
  const headG = new THREE.SphereGeometry(0.009, 8, 6); headG.translate(0, 0.03, 0);
  const sp1 = new THREE.InstancedMesh(spikeG, spikeM, SN), sp2 = new THREE.InstancedMesh(headG, spikeM, SN); sp1.userData.pick = sp2.userData.pick = 'virus – surface proteins';
  const M = new THREE.Matrix4(), Qt = new THREE.Quaternion(), S1 = V(1, 1, 1), P = V();
  const spikeDirs = [];
  for (let i = 0; i < SN; i++) { const y = 1 - 2 * (i + 0.5) / SN, r = Math.sqrt(1 - y * y), a = i * 2.39996; const n = V(Math.cos(a) * r, y, Math.sin(a) * r); spikeDirs.push(n); Qt.setFromUnitVectors(V(0, 1, 0), n); M.compose(n.clone().multiplyScalar(envR * 0.98), Qt, S1); sp1.setMatrixAt(i, M); sp2.setMatrixAt(i, M); }
  env1.add(sp1, sp2);
  // (b) rod-shaped virus: helical protein coat around a helical strand of RNA (as in tobacco mosaic virus, 300 × 18 nm)
  const rod = new THREE.Group(); rod.position.set(0.12, 0.12, -0.1); rod.rotation.set(0.3, 0.4, 0.9); VIR.add(rod);
  const RL = 0.6, RR = 0.018, per = low ? 300 : 600;
  const sub = new THREE.InstancedMesh(new THREE.SphereGeometry(RR * 0.38, 6, 5), virM, per); sub.userData.pick = 'virus – rod-shaped protein coat';
  for (let i = 0; i < per; i++) { const a = i * (Math.PI * 2 / 16.3), y = (i / per - 0.5) * RL; M.compose(P.set(Math.cos(a) * RR * 0.72, y, Math.sin(a) * RR * 0.72), Qt.identity(), S1.set(1.2, 0.8, 1.2)); sub.setMatrixAt(i, M); }
  rod.add(sub);
  // (c) icosahedral virus (≈ 90 nm): 20 triangular faces made of protein subunits (capsomeres)
  const ico = new THREE.Group(); ico.position.set(0.14, -0.2, 0.12); VIR.add(ico);
  const icoM = new THREE.Mesh(new THREE.IcosahedronGeometry(0.085, 0), bioMat({ color: 0x48c0b0, roughness: 0.5, flatShading: true, key: 'pl-ico' })); icoM.userData.pick = 'virus – many-sided protein coat'; ico.add(icoM);
  const capG = new THREE.IcosahedronGeometry(0.085, 2), cp = capG.attributes.position, seen = new Set(), capPts = [];
  for (let i = 0; i < cp.count; i++) { const v = V(cp.getX(i), cp.getY(i), cp.getZ(i)); const k = v.toArray().map(n => n.toFixed(3)).join(); if (!seen.has(k)) { seen.add(k); capPts.push(v); } }
  const caps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.011, 8, 6), virM, capPts.length); caps.userData.pick = 'virus – protein subunits (capsomeres)';
  capPts.forEach((v, i) => { M.compose(v, Qt.identity(), S1.set(1, 1, 1)); caps.setMatrixAt(i, M); }); ico.add(caps);
  card('virus', '100 nm', 'Viruses · magnified ×2 000 000', 0.2);
  lab('Viruses (not cells)', V(SX.virus, 2.2, PZ)); lab('Here a bacterium would be about 4 m long', V(SX.virus, 1.98, PZ), 0.024);

  // ---------------------------------------------------------------- 3 fungus ×5 000 (20 µm = 0.1 m)
  const host = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.12, 48), bioMat({ color: 0x9cbc6a, roughness: 0.7, mottle: 0.5, mottleScale: 25, key: 'pl-host' }));
  host.position.y = -0.44; host.userData.pick = 'host tissue (leaf) being invaded'; FUN.add(host);
  const hyM = bioMat({ color: 0xe8e0d0, roughness: 0.6, rimStrength: 0.3, rim: 0xffffff, key: 'pl-hy' });
  const hyR = 0.0125, hyphae = [];
  const grow = (p, dir, len, depth) => {
    const pts = [p.clone()]; const d = dir.clone();
    for (let i = 0; i < len; i++) { d.x += (rand() - 0.5) * 0.5; d.z += (rand() - 0.5) * 0.5; d.y = 0; d.normalize(); const n = pts[pts.length - 1].clone().addScaledVector(d, 0.035); if (Math.hypot(n.x, n.z) > 0.36) break; n.y = -0.375 + 0.01 * Math.sin(i); pts.push(n);
      if (depth < 3 && rand() < 0.16) grow(n, V(-d.z, 0, d.x).multiplyScalar(rand() < 0.5 ? 1 : -1).add(d).normalize(), Math.floor(len * 0.6), depth + 1); }
    if (pts.length > 2) hyphae.push(pts);
  };
  for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; grow(V(0, -0.375, 0), V(Math.cos(a), 0, Math.sin(a)), 12, 0); }
  hyphae.forEach(pts => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 3, hyR, 6), hyM); m.userData.pick = 'fungus – hyphae (thin threads)'; FUN.add(m); });
  // spore-bearing structures: upright hyphae with heads of spores
  const sporeM = bioMat({ color: 0x5a4a3a, roughness: 0.6, key: 'pl-spore' }), heads = [];
  for (let k = 0; k < 4; k++) {
    const base = hyphae[k % hyphae.length][Math.min(4, hyphae[k % hyphae.length].length - 1)], top = base.clone().add(V((rand() - 0.5) * 0.06, 0.32 + rand() * 0.18, (rand() - 0.5) * 0.06));
    const st = new THREE.Mesh(new THREE.TubeGeometry(curve([base, base.clone().lerp(top, 0.5).add(V(0.02, 0, 0)), top]), 16, hyR * 0.8, 6), hyM); st.userData.pick = 'fungus – hypha carrying spores'; FUN.add(st);
    const hd = new THREE.Mesh(blobGeo(0.04, { seg: 16, amp: 0.15, seed: k }), sporeM); hd.position.copy(top); hd.userData.pick = 'fungal spores (spread by wind, water or contact)'; FUN.add(hd); heads.push(top);
  }
  const SPN = low ? 40 : 90, spores = new THREE.InstancedMesh(new THREE.SphereGeometry(0.007, 6, 5), sporeM, SPN); spores.userData.pick = 'fungal spores (spread by wind, water or contact)'; spores.frustumCulled = false; FUN.add(spores);
  const sp = Array.from({ length: SPN }, (_, i) => ({ h: heads[i % heads.length], u: rand(), d: V(rand() - 0.5, rand() * 0.6, rand() - 0.5).normalize() }));
  card('fungus', '20 µm', 'Fungus · magnified ×5 000', 0.1);
  lab('Fungus: hyphae and spores', V(SX.fungus, 2.2, PZ));

  // ---------------------------------------------------------------- 4 protist ×40 000 (5 µm = 0.2 m): Plasmodium in red blood cells
  const rbcG = rbcGeometry(0.15, 40, 14), rbcM = bioMat({ color: 0xc83038, roughness: 0.6, rimStrength: 0.2, key: 'pl-rbc' }), rbcGhost = bioMat({ color: 0xd04048, roughness: 0.5, opacity: 0.45, side: THREE.DoubleSide, rimStrength: 0.3, key: 'pl-rbcg' });
  const plM = bioMat({ color: PATHOGEN_COL.protist, roughness: 0.5, rimStrength: 0.35, rim: 0xe8d0ff, key: 'pl-plas' }), plNuc = bioMat({ color: 0x3a1a6a, roughness: 0.5, key: 'pl-pn' });
  const healthy = new THREE.Mesh(rbcG, rbcM); healthy.position.set(-0.2, 0.18, -0.05); healthy.rotation.set(1.2, 0.3, 0); healthy.userData.pick = 'red blood cell (healthy)'; PRO.add(healthy);
  const inf = new THREE.Mesh(rbcG, rbcGhost); inf.position.set(0.16, 0.12, 0.05); inf.rotation.set(1.35, -0.2, 0.2); inf.userData.pick = 'red blood cell infected by Plasmodium'; PRO.add(inf);
  const troph = new THREE.Group(); troph.position.copy(inf.position);
  [[0.03, 0.01, 0], [-0.04, -0.02, 0.01]].forEach(([x, y, z], i) => { const m = new THREE.Mesh(blobGeo(0.035, { seg: 16, amp: 0.25, seed: 9 + i, sx: 1.4, sy: 1, sz: 0.6 }), plM); m.position.set(x, y, z); m.userData.pick = 'plasmodium (protist, has a nucleus) inside a red blood cell'; troph.add(m); const n = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), plNuc); n.position.set(x + 0.012, y, z + 0.01); n.userData.pick = 'plasmodium – nucleus (protists are eukaryotes)'; troph.add(n); });
  PRO.add(troph);
  // bursting cell: membrane fragments and merozoites moving outwards (loop)
  const burstC = V(0.02, -0.22, 0);
  const frag = new THREE.Mesh(rbcG, rbcGhost); frag.position.copy(burstC); frag.rotation.set(1.3, 0, 0); frag.userData.pick = 'red blood cell bursting'; PRO.add(frag);
  const MN = 12, mero = new THREE.InstancedMesh(new THREE.SphereGeometry(0.024, 12, 8), plM, MN); mero.userData.pick = 'plasmodium (new protists released from a burst red blood cell)'; mero.frustumCulled = false; PRO.add(mero);
  const meros = Array.from({ length: MN }, (_, i) => ({ d: V(Math.cos(i * 2.4) * 0.8, (rand() - 0.5) * 0.6, Math.sin(i * 2.4) * 0.8).normalize() }));
  card('protist', '5 µm', 'Protist (Plasmodium) · magnified ×40 000', 0.2);
  lab('Protist: Plasmodium (malaria)', V(SX.protist, 2.2, PZ));
  // mosquito (×40) on its own small stand
  const MZ = new THREE.Group(); MZ.position.set(4.55, 1.25, -1.1); MZ.rotation.y = -0.9; G.add(MZ);
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.05, 24), pedM); stand.position.set(4.55, 0.525, -1.1); stand.userData.pick = 'specimen pedestal'; G.add(stand);
  const mozM = bioMat({ color: 0x4a3a30, roughness: 0.6, mottle: 0.4, mottleScale: 30, key: 'pl-moz' }), wingM = new THREE.MeshStandardMaterial({ color: 0xdfe8f0, transparent: true, opacity: 0.35, side: THREE.DoubleSide, roughness: 0.3 });
  const mz = (geo, p, r = [0, 0, 0], m = mozM) => { const o = new THREE.Mesh(geo, m); o.position.set(...p); o.rotation.set(...r); o.userData.pick = 'mosquito (vector: carries the malaria protist)'; MZ.add(o); return o; };
  mz(new THREE.CapsuleGeometry(0.018, 0.12, 4, 10), [-0.06, 0.05, 0], [0, 0, Math.PI / 2 - 0.25]);   // abdomen
  mz(new THREE.SphereGeometry(0.03, 12, 10), [0.04, 0.07, 0]);                                       // thorax
  mz(new THREE.SphereGeometry(0.018, 10, 8), [0.085, 0.075, 0]);                                     // head
  mz(new THREE.CylinderGeometry(0.0025, 0.0015, 0.09, 5), [0.13, 0.05, 0], [0, 0, 1.1]);              // proboscis
  [-1, 1].forEach(s => { const w = mz(new THREE.PlaneGeometry(0.16, 0.035), [-0.03, 0.1, s * 0.05], [Math.PI / 2 - s * 0.35, 0, -0.15], wingM); void w;
    for (let k = 0; k < 3; k++) { const x = 0.02 + k * 0.02; mz(new THREE.TubeGeometry(curve([[x, 0.06, 0], [x + (k - 1) * 0.04, 0.03, s * 0.08], [x + (k - 1) * 0.07, -0.05, s * 0.12]]), 10, 0.0025, 4), [0, 0, 0]); } });
  lab('Mosquito (×40): the vector of malaria', V(4.55, 1.62, -1.1));
  // ---------------------------------------------------------------- casebook lectern
  const book = canvasTex(1024, 640, (x, w, h) => {
    x.fillStyle = '#f4ecd8'; x.fillRect(0, 0, w, h); x.fillStyle = '#c8b890'; x.fillRect(w / 2 - 3, 0, 6, h);
    x.fillStyle = '#3a2a1a'; x.font = 'bold 48px Georgia, serif'; x.fillText('Disease casebook', 40, 80);
    x.font = '30px Georgia, serif'; ['Viral: measles, HIV, TMV', 'Bacterial: Salmonella, gonorrhoea', 'Fungal: rose black spot', 'Protist: malaria'].forEach((t, i) => x.fillText(t, 40, 160 + i * 60));
    x.font = 'italic 28px Georgia, serif'; x.fillText('Symptoms · spread · treatment · prevention', w / 2 + 30, 160); x.fillText('Open a hotspot to read each case.', w / 2 + 30, 220);
  });
  const lect = new THREE.Group(); lect.position.set(-4.6, 0, -0.6); lect.rotation.y = 0.7; G.add(lect);
  const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.05, 12), pedM); lp.position.y = 0.52; lect.add(lp);
  const lt = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.03, 0.42), new THREE.MeshStandardMaterial({ color: 0x6a4a2a, roughness: 0.7 })); lt.position.y = 1.08; lt.rotation.x = -0.35; lect.add(lt);
  const pg = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.36), new THREE.MeshBasicMaterial({ map: book, toneMapped: false })); pg.position.set(0, 1.1, 0.008); pg.rotation.x = -0.35 - Math.PI / 2; lect.add(pg);
  lect.traverse(o => { if (o.isMesh) o.userData.pick = 'disease casebook'; });
  lab('Disease casebook', V(-4.6, 1.5, -0.6));
  // ---------------------------------------------------------------- animation
  const Pw = V(), N = V();
  env.updaters.push((dt, t) => {
    if (!env.params.play) return;
    b.rotation.y = -Math.PI / 4 + 0.15 * Math.sin(t * 0.2); if (b.userData.parts.flagellum) b.userData.parts.flagellum.rotation.x = t * 6;
    toxs.forEach((x, i) => { x.u = (x.u + dt * 0.08) % 1; M.compose(P.copy(x.d).multiplyScalar(0.09 + x.u * 0.25).add(V(0.17, 0, 0.17)), Qt.identity(), S1.setScalar(1 - 0.5 * x.u)); tox.setMatrixAt(i, M); });
    tox.instanceMatrix.needsUpdate = true;
    VIR.rotation.y = 0.3 * Math.sin(t * 0.15); env1.rotation.y = t * 0.2;
    // keep the cut-away of the enveloped virus facing the viewer's side (world-space plane through its centre)
    env1.getWorldPosition(Pw); N.set(-0.55, 0.1, -0.83).normalize(); cut.normal.copy(N); cut.constant = -N.dot(Pw) - 0.0;
    sp.forEach((s, i) => { s.u = (s.u + dt * 0.06) % 1; M.compose(P.copy(s.h).addScaledVector(s.d, 0.03 + s.u * 0.35).add(V(0, -s.u * s.u * 0.25, 0)), Qt.identity(), S1.setScalar(1)); spores.setMatrixAt(i, M); });
    spores.instanceMatrix.needsUpdate = true;
    const bu = (t % 8) / 8;
    meros.forEach((m, i) => { M.compose(P.copy(burstC).addScaledVector(m.d, 0.02 + bu * 0.22), Qt.identity(), S1.setScalar(1)); mero.setMatrixAt(i, M); });
    mero.instanceMatrix.needsUpdate = true; frag.scale.setScalar(1 - 0.35 * bu);
    troph.rotation.z = 0.2 * Math.sin(t * 0.5);
    MZ.position.y = 1.25 + 0.01 * Math.sin(t * 2);
  });
  env.onSet.labels = (v) => labs.forEach(s => { s.visible = !!v; });
  env.warm = (secs) => { for (let k = 0; k < secs * 30; k++) env.update(1 / 30, k / 30); };
  env.vps = {
    pl_lab: vp([0, 1.75, 2.6], [0, 1.25, -1.6]),
    pl_bact: vp([SX.bact + 0.25, 1.65, PZ + 1.15], [SX.bact, 1.45, PZ]),
    pl_virus: vp([SX.virus + 0.15, 1.6, PZ + 0.95], [SX.virus, 1.48, PZ]),
    pl_fungus: vp([SX.fungus + 0.1, 1.85, PZ + 1.0], [SX.fungus, 1.2, PZ]),
    pl_protist: vp([SX.protist + 0.55, 1.65, PZ + 1.2], [SX.protist + 0.35, 1.4, PZ])
  };
  env.anchors = {
    pedestals: V(0, 2.3, PZ), bacterium: V(SX.bact - 0.15, 1.7, PZ + 0.2), toxin: V(SX.bact + 0.3, 1.3, PZ + 0.3), casebook: V(-4.6, 1.35, -0.6),
    virus: V(SX.virus - 0.2, 1.75, PZ + 0.2), hyphae: V(SX.fungus + 0.15, 1.15, PZ + 0.3), plasmodium: V(SX.protist + 0.16, 1.75, PZ + 0.2), mosquito: V(4.55, 1.45, -1.1)
  };
  env.hsRange = 12;
  return env;
}
