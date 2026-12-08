import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bioMat, membraneMat } from '../materials.js';
import { V, blobGeo } from '../parts.js';
import { rng } from '../noise.js';

// Shared asset library – immune system and pathogen models (new in Immune Expedition).
// Conventions used in EVERY scene, the specimen inspector and the legends:
//   bacteria: green-olive (cocci = spheres in clusters; rods = capsules); viruses: teal; fungi: brown-grey; protists: violet;
//   host cells: warm pink/peach; phagocytes: pale lilac with a dark purple multilobed nucleus; lymphocytes: blue-violet;
//   antibodies: Y shapes – heavy chains mid blue, light chains pale blue, the two binding sites at the ARM TIPS coloured and
//   shaped to match ONE antigen shape (orange cone, green block or pink knob). Antigens use the same colour + shape.
// All models are illustrative. Where a scene is calibrated, the environment's unitUm says so.

export const PATHOGEN_COL = { bacterium: 0x8fae5a, bacteriumDark: 0x5f7d34, virus: 0x3fb7a8, fungus: 0x8a7a66, protist: 0x9a6ad0, toxin: 0xe07b22 };
export const ANTIGEN = {
  A: { id: 'A', name: 'cone-shaped antigen', color: 0xf08a24 },
  B: { id: 'B', name: 'block-shaped antigen', color: 0x3cbf6a },
  C: { id: 'C', name: 'knob-shaped antigen', color: 0xe060b0 },
  T: { id: 'T', name: 'toxin', color: 0xe07b22 }
};

// ------------------------------------------------------------------------------------------------ bacteria
/** a coccus (spherical bacterium), radius r; slightly irregular */
export function coccusGeo(r = 0.5, seg = 14) { const g = new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)); return g; }
/** a rod-shaped bacterium (bacillus), length L (including the rounded ends), radius r; axis = +X */
export function rodGeo(L = 2, r = 0.45, seg = 10) { const g = new THREE.CapsuleGeometry(r, Math.max(0.01, L - 2 * r), 4, seg); g.rotateZ(Math.PI / 2); return g; }
/** a dividing coccus (binary fission) – two spheres joined by a narrowing waist; f = 0 (one cell) … 1 (two cells) */
export function dividingGeo(r = 0.5, f = 0.6) {
  const a = new THREE.SphereGeometry(r, 14, 10), b = new THREE.SphereGeometry(r, 14, 10);
  a.translate(-r * f, 0, 0); b.translate(r * f, 0, 0); return mergeGeometries([a, b]);
}
export const bacteriumMat = (color = PATHOGEN_COL.bacterium, extra = {}) => bioMat({ color, roughness: 0.55, mottle: 0.25, mottleScale: 4, rimStrength: 0.3, rim: 0xe8ffc8, ...extra });

/** a Staphylococcus-like cluster of n cocci around a centre (offsets returned for instancing) */
export function clusterOffsets(n, r, rand) {
  const out = [V(0, 0, 0)];
  while (out.length < n) {
    const base = out[Math.floor(rand() * out.length)], d = V(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize().multiplyScalar(r * 1.9);
    const p = base.clone().add(d); if (out.every(q => q.distanceTo(p) > r * 1.75)) out.push(p);
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ host tissue cells
/** irregular polygonal tissue cell (for tissue environments) */
export function tissueCellGeo(r = 4, seed = 1) { return blobGeo(r, { seg: 20, amp: 0.12, freq: 1.1, seed, sx: 1.2, sy: 0.8, sz: 1.1 }); }

// ------------------------------------------------------------------------------------------------ neutrophil (phagocyte)
/**
 * A neutrophil: the commonest phagocytic white blood cell (≈ 12 µm). Returns { group, membrane, nucleus, granules, R }.
 * The nucleus has 3–5 lobes joined by thin strands (the multilobed nucleus seen on blood smears). The cytoplasm contains many
 * small granules (some contain digestive enzymes). The membrane is flexible: ruffles and pseudopodia are animated by callers.
 */
export function neutrophil({ R = 6, seed = 3, granules = 140, clip = null, lobes = 4 } = {}) {
  const rand = rng(seed), group = new THREE.Group();
  const memG = new THREE.IcosahedronGeometry(R, 5);
  const base = memG.attributes.position.array.slice();
  const membrane = new THREE.Mesh(memG, bioMat({ color: 0xd9c6e8, roughness: 0.55, mottle: 0.2, mottleScale: 1.5, rimStrength: 0.45, rim: 0xffffff, opacity: 0.62, side: THREE.DoubleSide, clip }));
  membrane.userData.pick = 'cell membrane of the phagocyte'; membrane.renderOrder = 2;
  membrane.userData.base = base;
  // nucleus: lobes along a curved chain + thin connecting strands
  const nucMat = bioMat({ color: 0x4a2a86, roughness: 0.6, mottle: 0.45, mottleScale: 2.5, rimStrength: 0.25, rim: 0xb8a0ff, clip });
  const nucleus = new THREE.Group(); nucleus.userData.pick = 'multilobed nucleus';
  const pts = []; for (let i = 0; i < lobes; i++) { const a = -1.1 + 2.2 * i / (lobes - 1); pts.push(V(Math.sin(a) * R * 0.42, Math.cos(a * 1.3) * R * 0.22 - R * 0.05, (rand() - 0.5) * R * 0.3)); }
  pts.forEach((p, i) => {
    const g = blobGeo(R * 0.21, { seg: 18, amp: 0.15, seed: seed + i, sx: 1.15, sy: 0.9, sz: 0.85 });
    const m = new THREE.Mesh(g, nucMat); m.position.copy(p); m.userData.pick = 'multilobed nucleus'; nucleus.add(m);
    if (i) { const c = new THREE.LineCurve3(pts[i - 1], p); const s = new THREE.Mesh(new THREE.TubeGeometry(c, 4, R * 0.045, 6), nucMat); s.userData.pick = 'multilobed nucleus'; nucleus.add(s); }
  });
  // granules
  const grG = new THREE.SphereGeometry(R * 0.026, 7, 5);
  const grM = bioMat({ color: 0xc87aa8, roughness: 0.45, mottle: 0.1, rimStrength: 0.2, clip });
  const granIM = new THREE.InstancedMesh(grG, grM, granules); granIM.userData.pick = 'granules (some contain digestive enzymes)';
  const gpos = []; const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(1, 1, 1);
  for (let i = 0; i < granules; i++) {
    let p; do { p = V(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(2 * R * 0.85); } while (p.length() > R * 0.82 || pts.some(q => q.distanceTo(p) < R * 0.26));
    gpos.push(p); M.compose(p, Q, S.setScalar(0.7 + rand() * 0.6)); granIM.setMatrixAt(i, M);
  }
  group.add(membrane, nucleus, granIM);
  return { group, membrane, nucleus, granules: granIM, granulePos: gpos, R, base };
}

/**
 * Animate a membrane's surface: small ruffles everywhere + an optional leading-edge bulge (lamellipodium) towards `towards`
 * (unit vector, local space) of height `bulge` (world units). Writes into the geometry in place.
 */
export function ruffleMembrane(mem, t, { towards = null, bulge = 0, amp = 0.12, R = 6, dent = null } = {}) {
  const g = mem.geometry, p = g.attributes.position, b = mem.userData.base, n = p.count, d = V();
  for (let i = 0; i < n; i++) {
    d.set(b[i * 3], b[i * 3 + 1], b[i * 3 + 2]).normalize();
    let r = R + amp * Math.sin(d.x * 7 + t * 1.3) * Math.sin(d.y * 6 - t * 0.9) + amp * 0.6 * Math.sin(d.z * 9 + t * 1.7);
    if (towards && bulge) { const c = d.dot(towards); if (c > 0.6) r += bulge * Math.pow((c - 0.6) / 0.4, 1.5); }
    if (dent) { const c = d.dot(dent.dir); if (c > dent.c0) r -= dent.depth * Math.pow((c - dent.c0) / (1 - dent.c0), 0.8); }
    p.setXYZ(i, d.x * r, d.y * r, d.z * r);
  }
  p.needsUpdate = true; g.computeVertexNormals();
}

/**
 * The phagocytic cup: a sheet of membrane (pseudopodia) that grows out of the cell surface round a pathogen and closes over it.
 * Built as a thick lathe about +Y (axis points from the cell centre towards the pathogen). f = 0 (flat) … 1 (closed over the top).
 * a = radius of the base ring on the cell surface, H = height reached at full closure, rb = pathogen radius.
 */
export function phagocyticCupGeo(f, { a = 1.6, H = 2.4, th = 0.28, seg = 28 } = {}) {
  const lip = a * (1 - f) * 1.05, h = H * Math.min(1, 0.15 + f * 1.0), outer = [], inner = [];
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    // quadratic Bézier from the base ring, bulging outwards, to the lip
    const x = (1 - t) * (1 - t) * a + 2 * (1 - t) * t * (a * 1.18) + t * t * Math.max(0.02, lip);
    const y = (1 - t) * (1 - t) * 0 + 2 * (1 - t) * t * (h * 0.55) + t * t * h;
    outer.push(new THREE.Vector2(x + th * 0.5, y)); inner.push(new THREE.Vector2(Math.max(0.01, x - th * 0.5), y));
  }
  const prof = [...outer, ...inner.reverse(), outer[0].clone()];
  return new THREE.LatheGeometry(prof, seg);
}

// ------------------------------------------------------------------------------------------------ antibodies and antigens
/**
 * An antibody (immunoglobulin G): a Y-shaped protein of two identical HEAVY chains and two identical LIGHT chains held
 * together by disulfide bonds. The two identical ANTIGEN-BINDING SITES are at the ENDS OF THE ARMS, formed by the
 * variable regions of a heavy and a light chain. kind picks the shape of the binding site (complementary to antigen kind).
 * Height ≈ 2.4·s (stem + arms). Local frame: stem along −Y, hinge at the origin, arms up and out in the X–Y plane.
 * Returns a merged geometry with vertex colours.
 */
export const AB_ARM_ANGLE = 0.62; // radians from vertical
export function antibodyGeo(kind = 'A', s = 1, { detail = 1 } = {}) {
  const parts = [], seg = detail > 0.5 ? 8 : 5;
  const heavy = new THREE.Color(0x3d78d8), light = new THREE.Color(0xa8cdf5), bond = new THREE.Color(0xf2d24a);
  const site = new THREE.Color(ANTIGEN[kind] ? ANTIGEN[kind].color : 0xffffff);
  const add = (g, c) => { g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g); };
  const cap = (r, L) => new THREE.CapsuleGeometry(r, L, 3, seg);
  // stem (Fc): the two heavy chains side by side
  for (const sx of [-1, 1]) { const g = cap(0.12 * s, 0.9 * s); g.translate(sx * 0.12 * s, -0.62 * s, 0); add(g, heavy); }
  // arms (Fab): heavy chain inner, light chain outer; binding site at the tip
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group();
    const hv = cap(0.12 * s, 0.95 * s); hv.translate(0, 0.62 * s, 0);
    const lt = cap(0.1 * s, 0.78 * s); lt.translate(sx * 0.21 * s, 0.72 * s, 0);
    const tip = tipGeo(kind, s); tip.translate(sx * 0.1 * s, 1.32 * s, 0);
    [hv, lt, tip].forEach((g, k) => { g.rotateZ(-sx * AB_ARM_ANGLE); add(g, k === 0 ? heavy : k === 1 ? light : site); });
    void arm;
  }
  // disulfide bonds at the hinge (and between heavy and light chains)
  const b1 = new THREE.BoxGeometry(0.28 * s, 0.05 * s, 0.05 * s); b1.translate(0, -0.12 * s, 0); add(b1, bond);
  const b2 = new THREE.BoxGeometry(0.28 * s, 0.05 * s, 0.05 * s); b2.translate(0, -0.26 * s, 0); add(b2, bond);
  const g = mergeGeometries(parts); g.computeVertexNormals();
  return g;
}
/** local position of an arm tip (binding site) and the arm's unit direction, for side ±1 */
export function abTip(s = 1, side = 1) {
  const p = V(side * 0.1 * s, 1.36 * s, 0).applyAxisAngle(V(0, 0, 1), -side * AB_ARM_ANGLE);
  const dir = V(0, 1, 0).applyAxisAngle(V(0, 0, 1), -side * AB_ARM_ANGLE);
  return { p, dir };
}
/** binding-site shape: an open "socket" complementary to the antigen (cone socket, block socket, round cup, star cup) */
function tipGeo(kind, s) {
  let g;
  if (kind === 'A') { g = new THREE.CylinderGeometry(0.2 * s, 0.08 * s, 0.22 * s, 3, 1, true); }
  else if (kind === 'B') { g = new THREE.CylinderGeometry(0.2 * s, 0.17 * s, 0.2 * s, 4, 1, true); g.rotateY(Math.PI / 4); }
  else if (kind === 'C') { g = new THREE.SphereGeometry(0.19 * s, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55); }
  else { g = new THREE.CylinderGeometry(0.2 * s, 0.1 * s, 0.2 * s, 5, 1, true); }
  return g;
}
export const antibodyMat = (extra = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0, side: THREE.DoubleSide, emissive: 0x0a1428, ...extra });

/** antigen proteins on a pathogen surface: shaped markers that stand out from the surface along +Y */
export function antigenGeo(kind = 'A', s = 1) {
  let g;
  if (kind === 'A') { g = new THREE.ConeGeometry(0.17 * s, 0.32 * s, 3); g.translate(0, 0.16 * s, 0); }
  else if (kind === 'B') { g = new THREE.BoxGeometry(0.24 * s, 0.3 * s, 0.24 * s); g.translate(0, 0.15 * s, 0); }
  else if (kind === 'C') { g = new THREE.SphereGeometry(0.15 * s, 10, 8); g.translate(0, 0.2 * s, 0); const st = new THREE.CylinderGeometry(0.05 * s, 0.05 * s, 0.1 * s, 6); st.translate(0, 0.05 * s, 0); g = mergeGeometries([g.toNonIndexed(), st.toNonIndexed()]); }
  else { g = new THREE.OctahedronGeometry(0.2 * s, 0); }
  // a short stalk so the antigen clearly stands proud of the membrane
  return g;
}
export const antigenMat = (kind = 'A') => bioMat({ color: ANTIGEN[kind] ? ANTIGEN[kind].color : 0xffffff, roughness: 0.4, mottle: 0.05, rimStrength: 0.25, emissive: ANTIGEN[kind] ? ANTIGEN[kind].color : 0, emissiveIntensity: 0.18 });

// ------------------------------------------------------------------------------------------------ lymphocytes
/** a lymphocyte (≈ 7–8 µm): a large round nucleus filling most of the cell, a thin rim of cytoplasm and short microvilli */
export function lymphocyte({ R = 3.8, seed = 5, plasma = false, clip = null, receptors = 0, kind = 'A' } = {}) {
  const group = new THREE.Group(), rand = rng(seed);
  const mem = new THREE.Mesh(blobGeo(R, { seg: 40, amp: 0.05, freq: 2.2, seed }), bioMat({ color: plasma ? 0xc9b5e0 : 0xb9c4ee, roughness: 0.55, opacity: 0.55, side: THREE.DoubleSide, rimStrength: 0.45, rim: 0xffffff, clip }));
  mem.userData.pick = plasma ? 'plasma cell (antibody-secreting cell)' : 'lymphocyte'; mem.renderOrder = 2;
  const nucR = plasma ? R * 0.42 : R * 0.78;
  const nuc = new THREE.Mesh(blobGeo(nucR, { seg: 28, amp: 0.06, seed: seed + 1 }), bioMat({ color: 0x3f2d78, roughness: 0.6, mottle: 0.55, mottleScale: 3, clip }));
  nuc.userData.pick = 'nucleus'; if (plasma) nuc.position.set(R * 0.45, 0, 0); else nuc.position.set(R * 0.08, 0, 0);
  group.add(mem, nuc);
  if (plasma) {
    // rough endoplasmic reticulum: many stacked curved sheets studded with ribosomes (where antibody protein is made)
    const erM = bioMat({ color: 0x8aa0d8, roughness: 0.55, side: THREE.DoubleSide, clip, mottle: 0.2 });
    for (let k = 0; k < 7; k++) {
      const r = R * (0.5 + k * 0.055);
      const g = new THREE.SphereGeometry(r, 26, 10, Math.PI * 0.62, Math.PI * 1.15, Math.PI * 0.28, Math.PI * 0.44);
      const m = new THREE.Mesh(g, erM); m.position.set(R * 0.3, 0, 0); m.userData.pick = 'rough endoplasmic reticulum (makes antibody proteins)'; group.add(m);
    }
    // Golgi region near the nucleus (packages antibodies for secretion)
    const gol = new THREE.Mesh(new THREE.TorusGeometry(R * 0.2, R * 0.05, 6, 16, Math.PI), bioMat({ color: 0xe8c070, clip }));
    gol.position.set(-R * 0.05, 0, 0); gol.rotation.y = Math.PI / 2; gol.userData.pick = 'Golgi apparatus (packages antibodies)'; group.add(gol);
  }
  // microvilli
  const n = plasma ? 0 : 60, vg = new THREE.CylinderGeometry(0.05, 0.06, 0.35, 5); vg.translate(0, 0.17, 0);
  if (n) {
    const im = new THREE.InstancedMesh(vg, bioMat({ color: 0xb9c4ee, roughness: 0.6, clip }), n); im.userData.pick = 'lymphocyte surface';
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), d = V();
    for (let i = 0; i < n; i++) { d.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(); Q.setFromUnitVectors(V(0, 1, 0), d); M.compose(d.clone().multiplyScalar(R * 0.98), Q, V(1, 1, 1)); im.setMatrixAt(i, M); }
    group.add(im);
  }
  // surface receptors: membrane-bound antibodies with the cell's ONE binding-site shape
  if (receptors) {
    const im = new THREE.InstancedMesh(antibodyGeo(kind, 0.32), antibodyMat(), receptors); im.userData.pick = 'antibody receptors on the lymphocyte surface';
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), d = V();
    for (let i = 0; i < receptors; i++) { d.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(); Q.setFromUnitVectors(V(0, 1, 0), d); M.compose(d.clone().multiplyScalar(R * 1.0 + 0.25), Q, V(1, 1, 1)); im.setMatrixAt(i, M); }
    group.add(im);
  }
  return { group, membrane: mem, nucleus: nuc, R };
}

// ------------------------------------------------------------------------------------------------ helpers
/** points on a sphere/capsule surface with outward normals (for antigens) */
export function surfacePointsCapsule(n, L, r, rand, axis = 'x') {
  const out = [];
  for (let i = 0; i < n; i++) {
    const u = rand(), half = L / 2 - r;
    let p, nrm;
    const capArea = 4 * Math.PI * r * r, cylArea = 2 * Math.PI * r * (2 * half);
    if (rand() < cylArea / (capArea + cylArea)) { const a = rand() * Math.PI * 2, x = (u * 2 - 1) * half; nrm = V(0, Math.cos(a), Math.sin(a)); p = V(x, 0, 0).addScaledVector(nrm, r); }
    else { nrm = V(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(); const c = V(Math.sign(nrm.x || 1) * half, 0, 0); if (Math.sign(nrm.x) === 0) nrm.x = 0.1; p = c.clone().addScaledVector(nrm, r); }
    if (axis !== 'x') { /* reserved */ }
    out.push({ p, n: nrm });
  }
  return out;
}
export function surfacePointsSphere(n, r, rand) {
  const out = [];
  for (let i = 0; i < n; i++) { // Fibonacci sphere + jitter: even spacing
    const y = 1 - (i + 0.5) / n * 2, rr = Math.sqrt(1 - y * y), a = i * 2.39996 + rand() * 0.3;
    const nrm = V(Math.cos(a) * rr, y, Math.sin(a) * rr).normalize(); out.push({ p: nrm.clone().multiplyScalar(r), n: nrm });
  }
  return out;
}
/** place an instanced object on a surface point, its +Y along the normal */
export function orientTo(M, p, n, scale = 1, roll = 0) {
  const Q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n);
  if (roll) Q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), roll));
  return M.compose(p, Q, V(scale, scale, scale));
}
export { membraneMat };
