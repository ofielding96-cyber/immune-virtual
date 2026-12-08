import * as THREE from 'three';
import { makeEnv, vp, cytosol } from '../envkit.js';
import { bioMat } from '../materials.js';
import { V, rng, roundedBox, blobGeo } from '../parts.js';
import { labelSprite, curve } from '../kit.js';
import { cellSheetTexture, tiled } from '../textures.js';
import { applyLook } from '../lib/lighting.js';
import { flowingRBCs } from '../lib/blood.js';
import { coccusGeo, bacteriumMat, clusterOffsets } from '../lib/immune.js';

// CHECKPOINT 1 – Breaching the defences. A block of skin cut to show a cross-section (the front face, z = Z1).
// 1 world unit = 10 µm. Layer thicknesses, cell sizes, capillaries (≈ 8 µm across) and red blood cells (≈ 7.5 µm) are drawn
// to this scale; BACTERIA ARE ENLARGED 5× (a Staphylococcus is ≈ 1 µm across) so that they can be seen at all.
//   Epidermis: basal layer (dividing cells on the wavy boundary with the dermis) → spinous → granular → the outer layer of
//   flattened, dead, keratin-filled cells (stratum corneum) that forms the physical barrier and is continually shed.
//   Dermis: collagen fibres, fibroblasts, tissue fluid and capillary loops in the dermal papillae; larger vessels deeper.
// A small cut (running along z, so the front face shows its V-shaped cross-section) breaks the barrier: a blood clot is
// forming at its base and bacteria from the skin surface enter the tissue fluid of the dermis. Elsewhere the intact outer
// layer keeps them out: bacteria on the surface are shed with the dead cells.

export function buildSkin(ctx) {
  const { low } = ctx, rand = rng(23);
  const env = makeEnv('skin', { unitUm: 10, radius: 140, params: { wound: true, entry: true, labels: true } });
  const G = env.group, L = applyLook(G, 'tissue', { keyPos: [20, 60, 70] });
  env.fog = { color: 0x2a1c1a, density: 0.006 }; env.headlamp = 0.55; void L;
  const X0 = -64, X1 = 64, Z0 = -22, Z1 = 20, E = 11, DB = -50;
  const yb = (x) => -E + 2.3 * Math.sin(x * 0.25 + 0.4);                 // epidermis–dermis boundary (dermal papillae)
  const WY = -19, wHalf = (y) => y > 0 ? 3.8 : Math.max(0, 0.6 + 3.2 * (1 - y / WY)); // wound half-width at height y (V shape)
  const inWound = (x, y, pad = 0) => y > WY && Math.abs(x) < wHalf(y) + pad;
  env.inWound = inWound;

  // ---------------------------------------------------------------- epidermis cells on the cut face
  const rows = low ? [Z1 - 0.9] : [Z1 - 0.9, Z1 - 2.4];
  const cellG = roundedBox(1, 1, 1, 0.22, 2);
  const layers = [];
  const place = (list, x, y, z, sx, sy, sz, col, nuc) => list.push({ x, y, z, sx, sy, sz, col, nuc });
  const basal = [], spin = [], gran = [], corn = [];
  for (const z of rows) {
    for (let x = X0 + 0.5; x < X1; x += 1.05) { const y = yb(x) + 0.75; if (!inWound(x, y, 0.4)) place(basal, x, y, z, 0.95, 1.45, 1.0, 0xc8809a, true); }
    for (let x = X0 + 0.8; x < X1; x += 1.6) {
      const top = -4.6; let y = yb(x) + 1.5 + 0.8;
      while (y < top) { const xx = x + (rand() - 0.5) * 0.5; if (!inWound(xx, y, 0.5)) place(spin, xx, y, z + (rand() - 0.5) * 0.3, 1.5, 1.4, 1.45, 0xe7a2b0, true); y += 1.45; }
    }
    for (let x = X0 + 1; x < X1; x += 2.1) for (const y of [-4.0, -3.1]) { const xx = x + (y > -3.5 ? 1 : 0); if (!inWound(xx, y, 0.6)) place(gran, xx, y, z, 2.0, 0.8, 1.6, 0xd27e98, true); }
    for (let k = 0; k < 7; k++) { const y = -2.45 + k * 0.36; for (let x = X0 + (k % 2) * 1.5; x < X1; x += 3.0) { const xx = x + (rand() - 0.5); if (!inWound(xx, y, 0.6)) place(corn, xx, y, z, 3.0, 0.26, 2.2, 0xf0cdd0, false); } }
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V(), S = V(), col = new THREE.Color();
  const mkCells = (list, pick, mat) => {
    const im = new THREE.InstancedMesh(cellG, mat, list.length); im.userData.pick = pick;
    list.forEach((c, i) => { Q.setFromAxisAngle(V(0, 0, 1), (rand() - 0.5) * 0.12); M.compose(P.set(c.x, c.y, c.z), Q, S.set(c.sx, c.sy, c.sz)); im.setMatrixAt(i, M); im.setColorAt(i, col.setHex(c.col).offsetHSL((rand() - 0.5) * 0.02, 0, (rand() - 0.5) * 0.06)); });
    G.add(im); layers.push(im); return im;
  };
  const cellMat = bioMat({ color: 0xffffff, roughness: 0.7, mottle: 0.25, mottleScale: 2, rimStrength: 0.15 });
  mkCells(basal, 'basal layer of the epidermis (dividing cells)', cellMat);
  mkCells(spin, 'living cells of the epidermis', cellMat);
  mkCells(gran, 'cells filling with keratin (granular layer)', cellMat);
  mkCells(corn, 'outer layer of dead, flattened cells (protective barrier)', bioMat({ color: 0xffffff, roughness: 0.85, mottle: 0.15, rimStrength: 0.1 }));
  // nuclei of the living layers (the dead outer layer has none)
  const nucList = [...basal, ...spin, ...gran].filter(c => c.nuc);
  const nucIM = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), bioMat({ color: 0x5a3a7e, roughness: 0.6, mottle: 0.3, key: 'sk-nuc' }), nucList.length); nucIM.userData.pick = 'nucleus';
  nucList.forEach((c, i) => { M.compose(P.set(c.x, c.y, c.z + c.sz * 0.42), Q.identity(), S.set(c.sx * 0.28, c.sy * (c.sy < 1 ? 0.3 : 0.28), 0.22)); nucIM.setMatrixAt(i, M); });
  G.add(nucIM);
  // keratohyalin granules in the granular layer
  const kgN = gran.length * 3, kg = new THREE.InstancedMesh(new THREE.SphereGeometry(0.08, 5, 4), bioMat({ color: 0x3a2040, key: 'sk-kg' }), kgN); kg.userData.pick = 'cells filling with keratin (granular layer)';
  let ki = 0; gran.forEach(c => { for (let k = 0; k < 3; k++) { M.compose(P.set(c.x + (rand() - 0.5) * c.sx * 0.8, c.y + (rand() - 0.5) * 0.4, c.z + c.sz * 0.5), Q.identity(), S.setScalar(1)); kg.setMatrixAt(ki++, M); } });
  G.add(kg);
  // a backing sheet behind the cells (no see-through gaps) – the rest of the block, seen in the cut face
  const back = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, E + 3, 80, 4), bioMat({ color: 0xc78894, roughness: 0.8, mottle: 0.3, key: 'sk-back' }));
  { const p = back.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), t = (p.getY(i) + (E + 3) / 2) / (E + 3); const yy = yb(x) - 0.5 + t * (0 - yb(x) + 0.3); p.setY(i, yy); if (inWound(x, yy, 0.2)) p.setX(i, (x < 0 ? -1 : 1) * (wHalf(yy) + 0.2)); } back.geometry.computeVertexNormals(); }
  back.position.z = Math.min(...rows) - 0.9; back.userData.pick = 'epidermis'; G.add(back);

  // ---------------------------------------------------------------- the top surface (outer layer of dead cells), left and right of the cut
  const sq = cellSheetTexture({ base: '#ead2c8', edge: '#b89488', nucleus: '#b89488', cells: 7, seed: 41, nuclei: false, elong: 1.4, jitter: 0.9, edgeW: 0.12, tone: 0.18 });
  const topM = bioMat({ color: 0xf6dcd4, roughness: 0.82, map: tiled(sq.map, 12, 4), bumpMap: tiled(sq.bump, 12, 4), bumpScale: 0.6, mottle: 0.2, key: 'sk-top' });
  for (const side of [-1, 1]) {
    const w = (X1 - X0) / 2 - 3.8, g = new THREE.PlaneGeometry(w, Z1 - Z0 - 0.2, 40, 16); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, 0.06 * Math.sin(p.getX(i) * 1.7) * Math.cos(p.getZ(i) * 1.3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, topM); m.position.set(side * (3.8 + w / 2), 0.1, (Z0 + Z1) / 2 - 0.1); m.userData.pick = 'skin surface: outer layer of dead cells'; G.add(m);
  }
  // the walls and floor of the cut (raw tissue along z)
  const woundM = bioMat({ color: 0x8e2e3c, roughness: 0.85, mottle: 0.45, mottleScale: 1.5, rimStrength: 0.05, side: THREE.DoubleSide, key: 'sk-wound' });
  for (const side of [-1, 1]) {
    const g = new THREE.PlaneGeometry(Z1 - Z0, 1, 16, 12), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const z = p.getX(i), t = p.getY(i) + 0.5, y = WY + t * (0.2 - WY); p.setXYZ(i, side * (wHalf(y) + 0.05 + 0.15 * Math.sin(z * 0.9 + y)), y, (Z0 + Z1) / 2 + z); }
    g.computeVertexNormals(); const m = new THREE.Mesh(g, woundM); m.userData.pick = 'edge of the wound'; G.add(m);
  }
  // ---------------------------------------------------------------- dermis: the cut face
  const shape = new THREE.Shape(); shape.moveTo(X0, DB); shape.lineTo(X1, DB);
  const wR = wHalf(yb(2)), wL = wHalf(yb(-2));
  for (let x = X1; x > wR; x -= 0.5) shape.lineTo(x, yb(x));
  shape.lineTo(wR, yb(wR)); shape.lineTo(0.6, WY); shape.lineTo(-0.6, WY); shape.lineTo(-wL, yb(-wL));
  for (let x = -wL - 0.5; x >= X0; x -= 0.5) shape.lineTo(x, yb(x));
  shape.lineTo(X0, DB);
  const fibre = fibreTexture(rand);
  const dermM = bioMat({ color: 0xf2c4c8, roughness: 0.75, map: fibre, mottle: 0.25, mottleScale: 0.5, rimStrength: 0.05, key: 'sk-derm' });
  const dermG = new THREE.ShapeGeometry(shape, 8);
  { const uv = dermG.attributes.uv, p = dermG.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - X0) / 16, (p.getY(i) - DB) / 16); }
  const derm = new THREE.Mesh(dermG, dermM); derm.position.z = Z1 - 1.5; derm.userData.pick = 'dermis (connective tissue: collagen fibres and tissue fluid)'; G.add(derm);
  // the dermis block itself (top surface hidden under the epidermis; seen through the cut)
  const dBlock = new THREE.Mesh(new THREE.BoxGeometry(X1 - X0, -E - DB, Z1 - Z0 - 1.6), bioMat({ color: 0x8e2e3c, roughness: 0.85, mottle: 0.4, key: 'sk-dblock' }));
  dBlock.position.set(0, (DB - E) / 2 - 1.2, (Z0 + Z1) / 2 - 0.8); dBlock.userData.noPick = true;
  dBlock.geometry.translate(0, 0, 0); G.add(dBlock);
  // 3D collagen bundles and fibroblasts lying in the cut face
  const colM = bioMat({ color: 0xd49ca2, roughness: 0.75, mottle: 0.2, rimStrength: 0.1, key: 'sk-col' });
  const nB = low ? 30 : 70;
  for (let i = 0; i < nB; i++) {
    const y = DB + 3 + rand() * (-E - 5 - DB), x = X0 + 4 + rand() * (X1 - X0 - 8), len = 6 + rand() * 10, a = (rand() - 0.5) * 0.7;
    if (inWound(x, y, 2)) continue;
    const pts = []; for (let k = 0; k <= 6; k++) { const t = k / 6 - 0.5; pts.push(V(x + Math.cos(a) * t * len, y + Math.sin(a) * t * len + 0.4 * Math.sin(t * 9 + i), Z1 - 1.3)); }
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve(pts), 16, 0.14 + rand() * 0.14, 6), colM); m.userData.pick = 'collagen fibres (strength)'; G.add(m);
  }
  const fbG = blobGeo(0.5, { seg: 10, sx: 2.6, sy: 0.5, sz: 0.6, amp: 0.1, seed: 3 });
  const fbN = low ? 12 : 26, fb = new THREE.InstancedMesh(fbG, bioMat({ color: 0x9a5a8a, roughness: 0.6, key: 'sk-fb' }), fbN); fb.userData.pick = 'fibroblast (makes collagen)';
  for (let i = 0; i < fbN; i++) { let x, y; do { x = X0 + 4 + rand() * (X1 - X0 - 8); y = DB + 3 + rand() * (-E - 6 - DB); } while (inWound(x, y, 2)); Q.setFromAxisAngle(V(0, 0, 1), (rand() - 0.5) * 0.6); M.compose(P.set(x, y, Z1 - 1.2), Q, S.setScalar(1)); fb.setMatrixAt(i, M); }
  G.add(fb);
  // tissue fluid (straw-coloured, between the fibres)
  const tf = cytosol(low ? 300 : 700, () => { let x, y; do { x = X0 + rand() * (X1 - X0); y = DB + rand() * (-E - DB); } while (inWound(x, y)); return V(x, y, Z1 - 1.0 + rand() * 0.6); }, 0xfff0b0, 0.18, 0.4, ctx.glow, { fade: [0.4, 1.5] });
  tf.userData.noPick = true; G.add(tf);

  // ---------------------------------------------------------------- blood vessels in the cut face (red cells stay inside)
  const vesselM = new THREE.MeshStandardMaterial({ color: 0xd8707c, roughness: 0.4, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
  const flows = [];
  const vessel = (pts, r, n, pick, sat = 0.8, speed = 0.03) => {
    const c = curve(pts); const m = new THREE.Mesh(new THREE.TubeGeometry(c, Math.max(24, pts.length * 12), r, 14, false), vesselM); m.userData.pick = pick; m.renderOrder = 3; G.add(m);
    const f = flowingRBCs(c, { n, r: r * 0.55, size: Math.min(0.38, r * 0.85), speed, sat: () => sat, rand, squeeze: r < 0.6 }); f.mesh.userData.pick = 'red blood cell (inside the capillary)'; G.add(f.mesh); flows.push(f); return c;
  };
  const ZF = Z1 - 0.4;
  // capillary loops rising into the dermal papillae (from the plexus at y = −17 and back)
  const loops = [];
  for (let k = -3; k <= 3; k++) {
    const xp = (Math.PI / 2 - 0.4 + 2 * Math.PI * k) / 0.25; if (xp < X0 + 4 || xp > X1 - 4 || Math.abs(xp) < 6) continue;
    const top = yb(xp) - 0.7;
    loops.push(vessel([[xp - 1.2, -17, ZF], [xp - 0.6, -13, ZF], [xp - 0.45, top - 1, ZF], [xp, top, ZF], [xp + 0.45, top - 1, ZF], [xp + 0.6, -13, ZF], [xp + 1.2, -17, ZF]], 0.42, low ? 4 : 7, 'capillary loop (a dermal papilla)', 0.75, 0.05));
  }
  vessel([[X0, -17.5, ZF], [-30, -17, ZF], [-8, -18.2, ZF], [8, -18.5, ZF], [30, -17.2, ZF], [X1, -17.6, ZF]], 0.75, low ? 14 : 30, 'small blood vessels below the papillae', 0.8, 0.012);
  vessel([[X0, -36, ZF], [-20, -35, ZF], [10, -37, ZF], [X1, -36, ZF]], 2.1, low ? 20 : 46, 'larger blood vessel (arteriole) in the deep dermis', 0.95, 0.008);
  vessel([[X1, -41.5, ZF], [15, -42.5, ZF], [-25, -41, ZF], [X0, -42, ZF]], 2.6, low ? 20 : 46, 'larger blood vessel (venule) in the deep dermis', 0.5, 0.006);

  // ---------------------------------------------------------------- the blood clot at the base of the cut
  const clot = new THREE.Group(); clot.userData.pick = 'blood clot (platelets and fibrin seal the wound)';
  const fibM = new THREE.MeshStandardMaterial({ color: 0xf4e6c8, roughness: 0.5 });
  for (let i = 0; i < (low ? 14 : 30); i++) {
    const a = V((rand() - 0.5) * 2.4, WY + rand() * 5.5, Z0 + rand() * (Z1 - Z0)), b = a.clone().add(V((rand() - 0.5) * 3, (rand() - 0.5) * 2.5, (rand() - 0.5) * 4));
    a.x = Math.max(-wHalf(a.y) + 0.2, Math.min(wHalf(a.y) - 0.2, a.x)); b.x = Math.max(-wHalf(b.y) + 0.2, Math.min(wHalf(b.y) - 0.2, b.x)); b.y = Math.max(WY + 0.1, Math.min(WY + 6, b.y));
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 2, 0.05, 4), fibM); m.userData.pick = 'fibrin threads of a blood clot'; clot.add(m);
  }
  const clotRbcN = low ? 10 : 22, crbc = new THREE.InstancedMesh(flows[0].mesh.geometry, flows[0].mesh.material, clotRbcN); crbc.userData.pick = 'red blood cells trapped in the clot';
  for (let i = 0; i < clotRbcN; i++) { const y = WY + 0.4 + rand() * 4.6, x = (rand() - 0.5) * 2 * (wHalf(y) - 0.4); M.compose(P.set(x, y, Z1 - 0.6 - rand() * 3), Q.setFromEuler(new THREE.Euler(rand() * 6, rand() * 6, 0)), S.setScalar(1)); crbc.setMatrixAt(i, M); crbc.setColorAt(i, col.setHex(0x8a1a26)); }
  clot.add(crbc); G.add(clot);

  // ---------------------------------------------------------------- bacteria (ENLARGED ×5): on the surface, and entering through the cut
  const BR = 0.25, bG = coccusGeo(BR, 10), bM = bacteriumMat();
  const surfN = low ? 22 : 44, surf = [];
  for (let i = 0; i < surfN; i++) { const x = X0 + 2 + rand() * (X1 - X0 - 4); if (Math.abs(x) < 5) continue; const offs = clusterOffsets(3 + Math.floor(rand() * 5), BR, rand); const z = Z0 + 2 + rand() * (Z1 - Z0 - 2.5); offs.forEach(o => surf.push({ x: x + o.x, y: 0.35 + Math.abs(o.y), z: z + o.z, ph: rand() * 6 })); }
  const surfIM = new THREE.InstancedMesh(bG, bM, surf.length); surfIM.userData.pick = 'bacteria on the skin surface (enlarged)'; surfIM.frustumCulled = false; G.add(surfIM);
  // entering: each bacterium follows its own path from the surface into the cut and out into the tissue fluid of the dermis
  const entN = low ? 30 : 60, ent = [];
  for (let i = 0; i < entN; i++) {
    const side = rand() < 0.5 ? -1 : 1, ex = side * (3 + rand() * 7), z = Z1 - 0.8 - rand() * 4;
    const pts = [V(ex, 0.4, z), V(side * 2.2 * rand(), -3 - rand() * 3, z), V((rand() - 0.5) * 1.5, -10 - rand() * 6, z), V(side * (2 + rand() * 9), -14 - rand() * 12, Z1 - 0.8)];
    ent.push({ c: new THREE.CatmullRomCurve3(pts), u: rand(), sp: 0.04 + rand() * 0.04 });
  }
  const entIM = new THREE.InstancedMesh(bG, bM, entN); entIM.userData.pick = 'bacteria entering the dermis through the cut (enlarged)'; entIM.frustumCulled = false; G.add(entIM);
  // shed flakes of the outer layer carrying bacteria away (intact skin)
  const flN = low ? 6 : 12, flakes = [];
  const flakeIM = new THREE.InstancedMesh(roundedBox(3, 0.26, 2.2, 0.1, 2), bioMat({ color: 0xf0d6d0, roughness: 0.85, key: 'sk-flake' }), flN); flakeIM.userData.pick = 'dead cells being shed (with bacteria on them)'; flakeIM.frustumCulled = false;
  for (let i = 0; i < flN; i++) flakes.push({ x: X0 + 8 + rand() * (X1 - X0 - 16), z: Z0 + 4 + rand() * (Z1 - Z0 - 6), t: rand() * 10, rot: rand() * 6 });
  const flakeB = new THREE.InstancedMesh(bG, bM, flN * 3); flakeB.userData.pick = 'bacteria on a shed flake'; flakeB.frustumCulled = false;
  G.add(flakeIM, flakeB);
  flakes.forEach(f => { if (Math.abs(f.x) < 8) f.x += 14; });

  // ---------------------------------------------------------------- labels (layer names at the left of the cut face)
  const labs = [];
  const lab = (t, x, y) => { const s = labelSprite(t, { font: 24 }); s.position.set(x, y, Z1 + 0.6); G.add(s); labs.push(s); };
  lab('Outer layer: dead cells', -54, 1.4); lab('Epidermis (living cells)', -54, -6); lab('Dermis', -54, -24); lab('Blood vessels', -54, -33);
  lab('Small cut', 0, 2.6);

  // ---------------------------------------------------------------- animation
  const E2 = new THREE.Euler();
  env.updaters.push((dt, t) => {
    surf.forEach((b, i) => { M.compose(P.set(b.x, b.y + 0.03 * Math.sin(t * 0.8 + b.ph), b.z), Q.identity(), S.setScalar(1)); surfIM.setMatrixAt(i, M); });
    surfIM.instanceMatrix.needsUpdate = true;
    const on = env.params.wound && env.params.entry;
    ent.forEach((b, i) => {
      if (on) b.u += dt * b.sp; if (b.u > 1) b.u = 0;
      const k = !on ? 0 : b.u < 0.05 ? b.u / 0.05 : 1;
      b.c.getPointAt(Math.min(1, b.u), P);
      M.compose(P, Q.identity(), S.setScalar(k)); entIM.setMatrixAt(i, M);
    });
    entIM.instanceMatrix.needsUpdate = true;
    flakes.forEach((f, i) => {
      f.t += dt; const c = (f.t % 14) / 14, y = 0.5 + c * 9, a = Math.min(1, c * 6) * (1 - Math.max(0, (c - 0.85) / 0.15));
      E2.set(Math.sin(f.t * 0.4) * 0.3 * c, f.rot, Math.cos(f.t * 0.5) * 0.3 * c); Q.setFromEuler(E2);
      M.compose(P.set(f.x + c * 3, y, f.z), Q, S.setScalar(a)); flakeIM.setMatrixAt(i, M);
      for (let k = 0; k < 3; k++) { const o = V(-0.6 + k * 0.6, 0.35, (k - 1) * 0.4).applyQuaternion(Q); M.compose(P.set(f.x + c * 3 + o.x, y + o.y, f.z + o.z), Q.identity(), S.setScalar(a)); flakeB.setMatrixAt(i * 3 + k, M); }
    });
    flakeIM.instanceMatrix.needsUpdate = true; flakeB.instanceMatrix.needsUpdate = true;
    flows.forEach(f => f.update(dt));
  });
  env.onSet.labels = (v) => labs.forEach(s => { s.visible = !!v; });
  env.vps = {
    sk_intact: vp([-30, 5, 52], [-30, -12, 18]),
    sk_wound: vp([2, 2, 46], [0, -10, 18]),
    sk_entry: vp([5, -5, 31], [1.5, -11, 19])
  };
  env.anchors = {
    corneum: V(-36, 0.9, Z1), epidermis: V(-27, -6, Z1 + 0.3), basal: V(-22, yb(-22) + 0.8, Z1 + 0.3), dermis: V(-34, -27, Z1), capillary: V(loops.length ? 6.3 + 25.13 : 30, -9, Z1 + 0.5),
    surfaceBact: V(-24, 1.2, Z1 - 3), shed: V(-16, 5, 4), wound: V(0, -2, Z1 + 0.5), clot: V(0, WY + 3, Z1), entering: V(3, -12, Z1 + 0.3), tissueFluid: V(9, -24, Z1 + 0.3),
    vessels: V(-10, -36, Z1 + 1), commensal: V(30, 1.2, Z1 - 4)
  };
  env.hsRange = 120;
  return env;
}

/** a wavy-fibre texture for the dermis cut face (collagen bundles in loose and dense connective tissue) */
function fibreTexture(rand) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#f2c6ca'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 140; i++) {
    const y0 = rand() * 256, x0 = rand() * 256, len = 40 + rand() * 90, a = (rand() - 0.5) * 0.8;
    g.strokeStyle = `rgba(${200 + rand() * 40},${120 + rand() * 40},${140 + rand() * 30},${0.35 + rand() * 0.35})`; g.lineWidth = 2 + rand() * 4;
    for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { g.beginPath(); for (let k = 0; k <= 12; k++) { const t = k / 12, x = x0 + ox + Math.cos(a) * t * len, y = y0 + oy + Math.sin(a) * t * len + 3 * Math.sin(t * 10 + i); k ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  }
  const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace; return tx;
}
