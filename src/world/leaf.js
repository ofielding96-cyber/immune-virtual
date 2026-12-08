import * as THREE from 'three';
import { bioMat } from './materials.js';
import { V, blobGeo, roundedBox, sdRoundBox } from './parts.js';
import { noise3 } from './noise.js';

/**
 * A reusable transverse section through a dicot leaf (built for Cellular Expedition, reusable by later expeditions,
 * e.g. photosynthesis or gas exchange). Units are arbitrary; at the default size 1 unit = 2 µm, so the leaf is
 * ≈ 120 µm thick, which is typical of a thin dicot leaf.
 *
 * Layers from top to bottom: waxy cuticle → upper epidermis (no chloroplasts) → palisade mesophyll (tall, closely
 * packed columns with many chloroplasts) → spongy mesophyll (irregular cells with large air spaces) → lower
 * epidermis with stomata (each a pore between two guard cells, which do have chloroplasts) → thin lower cuticle.
 *
 * The front face (z = 0) is cut by a clipping plane, so the cells nearest the viewer are shown sliced open, as in
 * a microscope section. Every chloroplast is placed inside a cell; `check()` verifies this mathematically.
 */
export function leafSection({ rand, q = 1, width = 120, depth = 32, cutZ = 0 } = {}) {
  const G = new THREE.Group();
  const cut = new THREE.Plane(V(0, 0, -1), cutZ); // keeps z ≤ cutZ
  const clip = [cut];
  const X0 = -width / 2, X1 = width / 2, Z0 = -depth, Z1 = cutZ + 2;
  const L = { cutLo: [0, 0.5], epLo: [0.5, 6.5], spongy: [6.5, 30], palisade: [30, 52], epUp: [52, 58], cutUp: [58, 59] };
  const cells = [], chl = [], stomata = [];

  const M = {
    epi: bioMat({ color: 0xdfe8c6, opacity: 0.34, side: THREE.DoubleSide, rim: 0xf6ffe0, rimStrength: 0.45, mottle: 0.12, clip, key: 'leaf-epi' }),
    pal: bioMat({ color: 0xa6cf7a, opacity: 0.3, side: THREE.DoubleSide, rim: 0xeaffc8, rimStrength: 0.5, mottle: 0.12, clip, key: 'leaf-pal' }),
    spo: bioMat({ color: 0xb8d68e, opacity: 0.3, side: THREE.DoubleSide, rim: 0xeaffc8, rimStrength: 0.5, mottle: 0.12, clip, key: 'leaf-spo' }),
    guard: bioMat({ color: 0x8cc46a, opacity: 0.55, side: THREE.DoubleSide, rim: 0xeaffc8, rimStrength: 0.4, clip, key: 'leaf-guard' }),
    cuticle: bioMat({ color: 0xf2e6a0, opacity: 0.42, side: THREE.DoubleSide, rim: 0xfff6c8, rimStrength: 0.4, mottle: 0.05, clip, key: 'leaf-cuticle' }),
    chl: bioMat({ color: 0x2f8f2a, roughness: 0.55, rim: 0xb8ff90, rimStrength: 0.25, clip, key: 'leaf-chl' })
  };
  const add = (geo, mat, pos, pick, info) => { const m = new THREE.Mesh(geo, mat); m.position.copy(pos); m.userData.pick = pick; G.add(m); if (info) cells.push({ ...info, pos: pos.clone(), mesh: m }); return m; };

  // ---- stomata (in the lower epidermis): positions on the epidermis grid; one sits on the cut face so its two guard
  // cells are seen in section, with the pore between them opening into an air space (sub-stomatal chamber)
  const EW = 10; // epidermis cell width
  const nx = Math.floor(width / EW), nz = Math.ceil((Z1 - Z0) / EW);
  const slotX = i => X0 + EW * (i + 0.5), slotZ = j => cutZ - EW * j;
  const stomaSlots = new Set(['3,0', `${Math.floor(nx / 2)},1`, `${nx - 3},0`, `${Math.floor(nx / 2) - 3},2`, `${nx - 4},2`]);
  for (const s of stomaSlots) { const [i, j] = s.split(',').map(Number); if (i >= 0 && i < nx && j < nz) stomata.push(V(slotX(i), (L.epLo[0] + L.epLo[1]) / 2, slotZ(j))); }

  // ---- epidermis: flattened, tightly fitting, transparent cells with no chloroplasts
  const epiGeo = roundedBox(EW - 0.35, 5.7, EW - 0.35, 1.2, 2);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = slotX(i), z = slotZ(j);
    add(epiGeo, M.epi, V(x, (L.epUp[0] + L.epUp[1]) / 2, z), 'upper epidermis cell', { type: 'epidermis', h: [(EW - 0.35) / 2, 2.85, (EW - 0.35) / 2], r: 1.2 });
    if (!stomaSlots.has(`${i},${j}`)) add(epiGeo, M.epi, V(x, (L.epLo[0] + L.epLo[1]) / 2, z), 'lower epidermis cell', { type: 'epidermis', h: [(EW - 0.35) / 2, 2.85, (EW - 0.35) / 2], r: 1.2 });
  }
  // guard cells: a pair of bean-shaped cells around each pore (thicker inner walls are not modelled)
  const GR = 2.7, GT = 1.45; // ring radius and tube radius of the pair
  for (const s of stomata) {
    for (const side of [-1, 1]) {
      const geo = new THREE.TorusGeometry(GR, GT, 12, 22, Math.PI * 0.94);
      geo.rotateZ(side < 0 ? Math.PI * 0.53 : -Math.PI * 0.47); // each guard cell is one half of the ring
      geo.rotateX(Math.PI / 2); geo.scale(1, 1.4, 1.25);
      add(geo, M.guard, s, 'guard cell (stoma)', null);
      // chloroplasts inside the guard cell, along its length
      for (let k = 0; k < 5; k++) {
        const a = (side < 0 ? Math.PI : 0) + (k - 2) * 0.42;
        chl.push({ p: V(s.x + Math.cos(a) * GR, s.y + (rand() - 0.5) * 0.5, s.z + Math.sin(a) * GR * 1.25), s: 0.55, cell: 'guard' });
      }
    }
  }

  // ---- palisade mesophyll: tall, closely packed columns (≈ 13 µm wide × 42 µm tall) with many chloroplasts,
  // most of them near the top of the leaf where the light is strongest
  const PR = 3.1, PH = L.palisade[1] - L.palisade[0] - 0.6, PDX = 6.45, PDZ = 5.6;
  const palGeo = new THREE.CapsuleGeometry(PR, PH - 2 * PR, 6, 14);
  const pCy = (L.palisade[0] + L.palisade[1]) / 2;
  let row = 0;
  for (let z = cutZ; z > Z0; z -= PDZ, row++) {
    for (let x = X0 + PR + (row % 2) * PDX / 2; x < X1 - PR; x += PDX) {
      const p = V(x + (rand() - 0.5) * 0.4, pCy, z + (rand() - 0.5) * 0.4);
      const m = add(palGeo, M.pal, p, 'palisade mesophyll cell', { type: 'palisade', r: PR, half: PH / 2 - PR });
      m.scale.set(1, 1, 0.97 + rand() * 0.05);
      const n = Math.round((row < 2 ? 22 : 12) * Math.max(0.5, q));
      for (let k = 0; k < n; k++) {
        const a = rand() * Math.PI * 2, y = Math.pow(rand(), 0.8) * (PH / 2 - PR + 0.4) * (rand() < 0.62 ? 1 : -1); // a few more near the top, where the light is
        chl.push({ p: V(p.x + Math.cos(a) * (PR - 0.9), pCy + y, p.z + Math.sin(a) * (PR - 0.9)), s: 0.7, cell: 'palisade' });
      }
    }
  }

  // ---- spongy mesophyll: irregular, loosely packed cells; large air spaces between them connect to the stomata
  const spongy = [];
  const inChamber = (p, r) => stomata.some(s => Math.hypot(p.x - s.x, p.z - s.z) < 5.5 + r * 0.4 && p.y - r < 17);
  const target = Math.round((width * depth) / 62);
  for (let tries = 0; spongy.length < target && tries < 6000; tries++) {
    const r = 3.2 + rand() * 1.5, sc = [1 + rand() * 0.45, 0.75 + rand() * 0.3, 1 + rand() * 0.35];
    const p = V(X0 + 4 + rand() * (width - 8), L.spongy[0] + r * sc[1] + 0.4 + rand() * (L.spongy[1] - L.spongy[0] - 2 * r * sc[1] - 0.8), Z0 + 3 + rand() * (Z1 - Z0 - 4));
    if (inChamber(p, r)) continue;
    const ext = r * Math.max(...sc);
    if (spongy.some(o => o.p.distanceTo(p) < (ext + o.ext) * 0.86)) continue;
    spongy.push({ p, r, sc, ext, seed: spongy.length * 1.37 + 0.5 });
  }
  const AMP = 0.22, FREQ = 1.5;
  for (const c of spongy) {
    const m = add(blobGeo(c.r, { seg: 18, amp: AMP, freq: FREQ, seed: c.seed, sx: c.sc[0], sy: c.sc[1], sz: c.sc[2] }), M.spo, c.p, 'spongy mesophyll cell', { type: 'spongy', r: c.r, sc: c.sc, seed: c.seed });
    m.rotation.y = 0; // the inside test below assumes no rotation
    const n = Math.round(8 * Math.max(0.5, q));
    for (let k = 0; k < n; k++) {
      const d = V(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize();
      const edge = c.r * (1 + AMP * noise3(d.x * FREQ + c.seed, d.y * FREQ + c.seed * 1.7, d.z * FREQ - c.seed));
      chl.push({ p: c.p.clone().add(d.multiplyScalar(edge * 0.62).multiply(V(...c.sc))), s: 0.62, cell: 'spongy' });
    }
  }

  // ---- cuticle: a thin waxy, waterproof layer secreted by the epidermis (thicker on the upper surface)
  const cuW = width, cuD = Z1 - Z0;
  add(new THREE.BoxGeometry(cuW, L.cutUp[1] - L.cutUp[0], cuD), M.cuticle, V(0, (L.cutUp[0] + L.cutUp[1]) / 2, (Z0 + Z1) / 2), 'waxy cuticle', null);
  { // lower cuticle, with the stomatal pores left open
    const sh = new THREE.Shape(); sh.moveTo(X0, Z0); sh.lineTo(X1, Z0); sh.lineTo(X1, Z1); sh.lineTo(X0, Z1); sh.closePath();
    for (const s of stomata) { const h = new THREE.Path(); h.absellipse(s.x, s.z, 1.3, 2.6, 0, Math.PI * 2, true); sh.holes.push(h); }
    const g = new THREE.ExtrudeGeometry(sh, { depth: L.cutLo[1] - L.cutLo[0], bevelEnabled: false, curveSegments: 16 });
    g.rotateX(Math.PI / 2); // shape (x, z) → x, y=-depth.., z
    add(g, M.cuticle, V(0, L.cutLo[1], 0), 'waxy cuticle', null);
  }

  // ---- chloroplasts: lens-shaped, ≈ 5 µm long
  const chGeo = new THREE.SphereGeometry(1, 10, 7); chGeo.scale(1.35, 0.6, 0.95);
  const kept = chl.filter(c => c.p.z <= cutZ + 1.2);
  const inst = new THREE.InstancedMesh(chGeo, M.chl, kept.length);
  const Mx = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  kept.forEach((c, i) => { E.set(rand() * 6.28, rand() * 6.28, rand() * 6.28); Q.setFromEuler(E); Mx.compose(c.p, Q, V(c.s, c.s, c.s)); inst.setMatrixAt(i, Mx); });
  inst.instanceMatrix.needsUpdate = true; inst.userData.pick = 'chloroplast'; G.add(inst);

  // ---- anchors for labels / hotspots (on or just in front of the cut face)
  const firstStoma = stomata.find(s => Math.abs(s.z - cutZ) < 0.1) || stomata[0];
  // the largest air space on the cut face: the point furthest from any spongy cell
  let air = V(0, 18, cutZ), best = -1;
  for (let x = X0 + 8; x < X1 - 8; x += 1.5) for (let y = L.spongy[0] + 4; y < L.spongy[1] - 4; y += 1.5) {
    const p = V(x, y, cutZ - 1.5); const d = Math.min(...spongy.map(c => c.p.distanceTo(p) - c.ext));
    if (d > best) { best = d; air = p; }
  }
  const anchors = {
    cuticle: V(-30, L.cutUp[1] + 0.6, cutZ + 0.5),
    epidermis: V(-8, (L.epUp[0] + L.epUp[1]) / 2, cutZ + 0.8),
    palisade: V(6, pCy + 4, cutZ + 0.8),
    spongy: V(spongy.filter(c => c.p.z > cutZ - 4).sort((a, b) => Math.abs(a.p.x + 10) - Math.abs(b.p.x + 10))[0]?.p.x ?? -10, 18, cutZ + 0.8),
    air: V(air.x, air.y, cutZ + 0.8),
    stoma: V(firstStoma.x, firstStoma.y - 1.5, cutZ + 0.8),
    lowerEpidermis: V(firstStoma.x + 12, (L.epLo[0] + L.epLo[1]) / 2, cutZ + 0.8)
  };

  /** mathematical check that every chloroplast centre (plus a margin for its size) lies inside a cell, and that
   *  epidermis cells contain none. Returns { total, outside, inEpidermis }. */
  function check() {
    let outside = 0, inEpidermis = 0;
    const inside = (p, margin) => cells.some(c => {
      const d = p.clone().sub(c.pos);
      if (c.type === 'palisade') { const y = Math.max(0, Math.abs(d.y) - c.half); return Math.hypot(d.x, y, d.z) < c.r - margin; }
      if (c.type === 'spongy') {
        const qd = V(d.x / c.sc[0], d.y / c.sc[1], d.z / c.sc[2]); const n = qd.clone().normalize();
        const edge = c.r * (1 + AMP * noise3(n.x * FREQ + c.seed, n.y * FREQ + c.seed * 1.7, n.z * FREQ - c.seed));
        return qd.length() < edge - margin / Math.max(...c.sc);
      }
      return false;
    });
    const inGuard = (p, margin) => stomata.some(s => { const d = p.clone().sub(s); const rr = Math.hypot(d.x, d.z / 1.25); return Math.hypot(rr - GR, d.y / 1.4) < GT - margin * 0.6; });
    for (const c of kept) {
      const m = c.s * 0.6;
      if (cells.some(e => e.type === 'epidermis' && sdRoundBox(c.p.clone().sub(e.pos), e.h, e.r) < 0)) inEpidermis++;
      if (!(inside(c.p, m) || inGuard(c.p, m * 0.5))) outside++;
    }
    const byType = {}; for (const c of kept) { const m = c.s * 0.6; if (!(inside(c.p, m) || inGuard(c.p, m * 0.5))) byType[c.cell] = (byType[c.cell] || 0) + 1; }
    return { total: kept.length, outside, byType, inEpidermis, cells: cells.length, spongy: spongy.length, stomata: stomata.length };
  }

  return { group: G, anchors, layers: L, check, clipPlane: cut, stomata };
}
