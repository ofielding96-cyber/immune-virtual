import * as THREE from 'three';

// Shared asset library — organic surfaces from signed distance fields (new in Respiratory Expedition 1.1).
//
// Anatomy is rarely made of primitives joined edge to edge: branches flare into each other, alveoli share their
// walls, lobes are separated by thin fissures. A signed distance field (SDF) builds such shapes naturally:
//   * smooth union (smin) gives flared, organic junctions between airway branches;
//   * smooth subtraction carves the cardiac notch, the diaphragmatic surface and the fissures;
//   * shell(t) turns a solid into a hollow organ with a real wall thickness (airways, alveolar septa).
// The field is sampled on a grid, only near each primitive (a "narrow band"), so building is fast enough for a
// school laptop. The mesh is extracted with Naive Surface Nets (smooth, watertight, no texture seams) and shaded
// with normals taken from the field gradient. Surfaces have no UVs: materials use world-space (triplanar) detail.

const BIG = 1e3;

/** polynomial smooth minimum (k = blend radius in world units) */
export function smin(a, b, k) {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
export const smax = (a, b, k) => -smin(-a, -b, k);

/** distance to a cone-capped capsule from a (radius ra) to b (radius rb) */
export function sdRoundCone(px, py, pz, a, b, ra, rb) {
  const bax = b.x - a.x, bay = b.y - a.y, baz = b.z - a.z, pax = px - a.x, pay = py - a.y, paz = pz - a.z;
  const l2 = bax * bax + bay * bay + baz * baz;
  const h = l2 > 0 ? Math.max(0, Math.min(1, (pax * bax + pay * bay + paz * baz) / l2)) : 0;
  const dx = pax - bax * h, dy = pay - bay * h, dz = paz - baz * h;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * h);
}

export class SDFGrid {
  /**
   * min, max: world-space box; h: voxel size. All fields start "far outside".
   */
  constructor(min, max, h) {
    this.h = h; this.min = min.clone();
    this.nx = Math.ceil((max.x - min.x) / h) + 1; this.ny = Math.ceil((max.y - min.y) / h) + 1; this.nz = Math.ceil((max.z - min.z) / h) + 1;
    this.d = new Float32Array(this.nx * this.ny * this.nz).fill(BIG);
  }
  idx(i, j, k) { return i + this.nx * (j + this.ny * k); }
  /** visit every voxel inside a world box, expanded by pad; f(x, y, z, index) */
  each(bmin, bmax, pad, f) {
    const { h, min, nx, ny, nz } = this;
    const i0 = Math.max(0, Math.floor((bmin.x - pad - min.x) / h)), i1 = Math.min(nx - 1, Math.ceil((bmax.x + pad - min.x) / h));
    const j0 = Math.max(0, Math.floor((bmin.y - pad - min.y) / h)), j1 = Math.min(ny - 1, Math.ceil((bmax.y + pad - min.y) / h));
    const k0 = Math.max(0, Math.floor((bmin.z - pad - min.z) / h)), k1 = Math.min(nz - 1, Math.ceil((bmax.z + pad - min.z) / h));
    for (let k = k0; k <= k1; k++) { const z = min.z + k * h; for (let j = j0; j <= j1; j++) { const y = min.y + j * h; let o = i0 + nx * (j + ny * k); for (let i = i0; i <= i1; i++, o++) f(min.x + i * h, y, z, o); } }
  }
  /** combine an arbitrary field inside its bounding box. op: 'union' | 'sub' | 'inter' */
  apply(bmin, bmax, fn, { k = 0, op = 'union', pad } = {}) {
    const d = this.d, p = pad ?? (k + this.h * 3);
    this.each(bmin, bmax, p, (x, y, z, o) => {
      const v = fn(x, y, z);
      d[o] = op === 'union' ? smin(d[o], v, k) : op === 'sub' ? smax(d[o], -v, k) : smax(d[o], v, k);
    });
    return this;
  }
  roundCone(a, b, ra, rb, opts = {}) {
    const r = Math.max(ra, rb), mn = a.clone().min(b).subScalar(r), mx = a.clone().max(b).addScalar(r);
    return this.apply(mn, mx, (x, y, z) => sdRoundCone(x, y, z, a, b, ra, rb), opts);
  }
  sphere(c, r, opts = {}) {
    return this.apply(c.clone().subScalar(r), c.clone().addScalar(r), (x, y, z) => Math.hypot(x - c.x, y - c.y, z - c.z) - r, opts);
  }
  /** approximate ellipsoid distance (good near the surface) */
  ellipsoid(c, rx, ry, rz, opts = {}) {
    const m = Math.max(rx, ry, rz), lo = Math.min(rx, ry, rz);
    return this.apply(c.clone().sub(new THREE.Vector3(rx, ry, rz)), c.clone().add(new THREE.Vector3(rx, ry, rz)), (x, y, z) => {
      const X = (x - c.x) / rx, Y = (y - c.y) / ry, Z = (z - c.z) / rz, k0 = Math.hypot(X, Y, Z);
      const k1 = Math.hypot(X / rx, Y / ry, Z / rz);
      return k1 > 0 ? k0 * (k0 - 1) / k1 : -lo;
    }, opts);
  }
  /** every voxel: d = f(d, x, y, z) */
  map(f) {
    const { d, nx, ny, nz, h, min } = this; let o = 0;
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, o++) d[o] = f(d[o], min.x + i * h, min.y + j * h, min.z + k * h);
    return this;
  }
  /** hollow the solid into a wall of thickness t centred on the old surface */
  shell(t) { return this.map(v => (v >= BIG * 0.5 ? v : Math.abs(v) - t / 2)); }
  /** value at a world point (trilinear) */
  sample(x, y, z) {
    const { h, min, nx, ny, nz, d } = this;
    let fx = (x - min.x) / h, fy = (y - min.y) / h, fz = (z - min.z) / h;
    fx = Math.max(0, Math.min(nx - 1.001, fx)); fy = Math.max(0, Math.min(ny - 1.001, fy)); fz = Math.max(0, Math.min(nz - 1.001, fz));
    const i = Math.floor(fx), j = Math.floor(fy), k = Math.floor(fz), u = fx - i, v = fy - j, w = fz - k;
    const g = (a, b, c) => d[(i + a) + nx * ((j + b) + ny * (k + c))];
    const c00 = g(0, 0, 0) * (1 - u) + g(1, 0, 0) * u, c10 = g(0, 1, 0) * (1 - u) + g(1, 1, 0) * u, c01 = g(0, 0, 1) * (1 - u) + g(1, 0, 1) * u, c11 = g(0, 1, 1) * (1 - u) + g(1, 1, 1) * u;
    return (c00 * (1 - v) + c10 * v) * (1 - w) + (c01 * (1 - v) + c11 * v) * w;
  }

  /**
   * Naive Surface Nets. Returns an indexed BufferGeometry with gradient normals.
   * colour(x, y, z, nx, ny, nz) -> [r, g, b] (0–1) adds vertex colours. smooth: Laplacian passes on vertex positions.
   */
  mesh({ colour = null, smooth = 1 } = {}) {
    const { d, nx, ny, nz, h, min } = this, sx = 1, sy = nx, sz = nx * ny;
    const vid = new Int32Array(nx * ny * nz).fill(-1), pos = [];
    const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
    const val = new Float32Array(8);
    const OFF = C.map(([a, b, c]) => a * sx + b * sy + c * sz);
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) {
      const row = nx * (j + ny * k);
      for (let i = 0; i < nx - 1; i++) {
      const o = row + i;
      // fast reject: all eight corners on the same side (most cells)
      const s0 = d[o] < 0;
      if (s0 === (d[o + 1] < 0) && s0 === (d[o + sy] < 0) && s0 === (d[o + sy + 1] < 0) && s0 === (d[o + sz] < 0) && s0 === (d[o + sz + 1] < 0) && s0 === (d[o + sy + sz] < 0) && s0 === (d[o + sy + sz + 1] < 0)) continue;
      let mask = 0;
      for (let c = 0; c < 8; c++) { const v = d[o + OFF[c]]; val[c] = v; if (v < 0) mask |= 1 << c; }
      let ax = 0, ay = 0, az = 0, n = 0;
      for (const [a, b] of E) {
        if (((mask >> a) & 1) === ((mask >> b) & 1)) continue;
        const t = val[a] / (val[a] - val[b]);
        ax += C[a][0] + (C[b][0] - C[a][0]) * t; ay += C[a][1] + (C[b][1] - C[a][1]) * t; az += C[a][2] + (C[b][2] - C[a][2]) * t; n++;
      }
      vid[o] = pos.length / 3;
      pos.push(min.x + (i + ax / n) * h, min.y + (j + ay / n) * h, min.z + (k + az / n) * h);
    } }
    const idx = [];
    const quad = (a, b, c, e, flip) => { if (a < 0 || b < 0 || c < 0 || e < 0) return; if (flip) idx.push(a, b, c, a, c, e); else idx.push(a, c, b, a, e, c); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const o = i + nx * (j + ny * k);
      if (vid[o] < 0) continue; // a sign change on an edge from this voxel always gives this cell a vertex
      const inside = d[o] < 0;
      // edge along +x: cells sharing it are (i, j-1..j, k-1..k)
      if (i < nx - 1 && inside !== (d[o + sx] < 0)) quad(vid[o - sy - sz], vid[o - sz], vid[o], vid[o - sy], inside);
      if (j < ny - 1 && inside !== (d[o + sy] < 0)) quad(vid[o - sx - sz], vid[o - sx], vid[o], vid[o - sz], inside);
      if (k < nz - 1 && inside !== (d[o + sz] < 0)) quad(vid[o - sx - sy], vid[o - sy], vid[o], vid[o - sx], inside);
    }
    // optional Laplacian smoothing (removes the faint voxel terracing)
    const P = new Float32Array(pos);
    if (smooth > 0 && idx.length) {
      const nV = P.length / 3, acc = new Float32Array(P.length), cnt = new Uint16Array(nV);
      for (let s = 0; s < smooth; s++) {
        acc.fill(0); cnt.fill(0);
        for (let t = 0; t < idx.length; t += 3) for (let e = 0; e < 3; e++) {
          const a = idx[t + e], b = idx[t + (e + 1) % 3];
          acc[a * 3] += P[b * 3]; acc[a * 3 + 1] += P[b * 3 + 1]; acc[a * 3 + 2] += P[b * 3 + 2]; cnt[a]++;
        }
        for (let v = 0; v < nV; v++) if (cnt[v]) for (let c = 0; c < 3; c++) P[v * 3 + c] = P[v * 3 + c] * 0.5 + 0.5 * acc[v * 3 + c] / cnt[v];
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setIndex(idx.length > 65535 * 3 || P.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
    // normals from the field gradient (smoother than face normals at this resolution)
    const N = new Float32Array(P.length), e = h * 0.75;
    for (let v = 0; v < P.length; v += 3) {
      const x = P[v], y = P[v + 1], z = P[v + 2];
      let gx = this.sample(x + e, y, z) - this.sample(x - e, y, z), gy = this.sample(x, y + e, z) - this.sample(x, y - e, z), gz = this.sample(x, y, z + e) - this.sample(x, y, z - e);
      const l = Math.hypot(gx, gy, gz) || 1; N[v] = gx / l; N[v + 1] = gy / l; N[v + 2] = gz / l;
    }
    g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    if (colour) {
      const Cc = new Float32Array(P.length);
      for (let v = 0; v < P.length; v += 3) { const c = colour(P[v], P[v + 1], P[v + 2], N[v], N[v + 1], N[v + 2]); Cc[v] = c[0]; Cc[v + 1] = c[1]; Cc[v + 2] = c[2]; }
      g.setAttribute('color', new THREE.BufferAttribute(Cc, 3));
    }
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

/**
 * Mesh a field function fn(x, y, z) -> signed distance (negative = solid) over a large box in chunks of
 * `chunk` voxels. Neighbouring chunks share two layers of samples, so the surfaces join without cracks.
 * Chunks whose centre is further from the surface than their half-diagonal are skipped without sampling.
 * keep(cx, cy, cz) (triangle centroid) can drop triangles, e.g. where a finer mesh takes over.
 * Returns one BufferGeometry per non-empty chunk (each can be frustum-culled on its own).
 */
export function meshField(fn, min, max, h, { chunk = 48, colour = null, keep = null, smooth = 1 } = {}) {
  const out = [], span = chunk * h;
  const nX = Math.ceil((max.x - min.x) / span), nY = Math.ceil((max.y - min.y) / span), nZ = Math.ceil((max.z - min.z) / span);
  for (let cz = 0; cz < nZ; cz++) for (let cy = 0; cy < nY; cy++) for (let cx = 0; cx < nX; cx++) {
    const lo = new THREE.Vector3(min.x + cx * span - h, min.y + cy * span - h, min.z + cz * span - h);
    const hi = lo.clone().addScalar(span + 2 * h);
    const c = lo.clone().add(hi).multiplyScalar(0.5), half = hi.clone().sub(lo).length() / 2;
    if (Math.abs(fn(c.x, c.y, c.z)) > half * 1.05) continue; // field is roughly distance-like: no surface here
    const g = new SDFGrid(lo, hi, h);
    sampleSparse(g, fn);
    const geo = g.mesh({ colour, smooth: 0 });
    if (!geo.index.count) continue;
    if (smooth > 0) relaxInterior(geo, lo, hi, h, smooth);
    if (keep) filterTris(geo, keep);
    if (geo.index.count) out.push(geo);
  }
  return out;
}

/**
 * Fill a grid from fn, skipping blocks of 4³ voxels that are clearly far from the surface (the block centre's distance
 * exceeds the block's half-diagonal): those voxels only need the right sign. Assumes fn is roughly distance-like.
 */
export function sampleSparse(g, fn, B = 4) {
  const { nx, ny, nz, h, min, d } = g, rad = Math.sqrt(3) * B * h * 0.5 * 1.25;
  for (let bk = 0; bk < nz; bk += B) for (let bj = 0; bj < ny; bj += B) for (let bi = 0; bi < nx; bi += B) {
    const i1 = Math.min(nx, bi + B), j1 = Math.min(ny, bj + B), k1 = Math.min(nz, bk + B);
    const cv = fn(min.x + (bi + i1 - 1) * 0.5 * h, min.y + (bj + j1 - 1) * 0.5 * h, min.z + (bk + k1 - 1) * 0.5 * h);
    const far = Math.abs(cv) > rad;
    for (let k = bk; k < k1; k++) for (let j = bj; j < j1; j++) { let o = bi + nx * (j + ny * k); for (let i = bi; i < i1; i++, o++) d[o] = far ? cv : fn(min.x + i * h, min.y + j * h, min.z + k * h); }
  }
  return g;
}

/** Laplacian smoothing that leaves vertices near the box faces fixed (so chunk seams stay closed) */
export function relaxInterior(geo, lo, hi, h, passes = 1) {
  const P = geo.attributes.position.array, I = geo.index.array, nV = P.length / 3, m = 1.6 * h;
  const fixed = new Uint8Array(nV);
  for (let v = 0; v < nV; v++) { const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2]; fixed[v] = (x < lo.x + m || x > hi.x - m || y < lo.y + m || y > hi.y - m || z < lo.z + m || z > hi.z - m) ? 1 : 0; }
  const acc = new Float32Array(P.length), cnt = new Uint16Array(nV);
  for (let s = 0; s < passes; s++) {
    acc.fill(0); cnt.fill(0);
    for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const a = I[t + e], b = I[t + (e + 1) % 3]; acc[a * 3] += P[b * 3]; acc[a * 3 + 1] += P[b * 3 + 1]; acc[a * 3 + 2] += P[b * 3 + 2]; cnt[a]++; }
    for (let v = 0; v < nV; v++) if (cnt[v] && !fixed[v]) for (let c = 0; c < 3; c++) P[v * 3 + c] = P[v * 3 + c] * 0.5 + 0.5 * acc[v * 3 + c] / cnt[v];
  }
  geo.attributes.position.needsUpdate = true; geo.computeBoundingSphere();
}

/** drop triangles whose centroid fails keep(x, y, z) */
export function filterTris(geo, keep) {
  const P = geo.attributes.position.array, I = geo.index.array, out = [];
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
    if (keep((P[a] + P[b] + P[c]) / 3, (P[a + 1] + P[b + 1] + P[c + 1]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3)) out.push(I[t], I[t + 1], I[t + 2]);
  }
  geo.setIndex(P.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(out, 1) : new THREE.Uint16BufferAttribute(out, 1));
  return geo;
}

/**
 * Mesh a smooth union of round cones ([a, b, ra, rb] each) in chunks: only chunks that a cone overlaps are sampled,
 * and only near each cone (narrow band), so long thin branching structures (airway trees, capillary beds) are cheap.
 */
export function meshCones(cones, min, max, h, { chunk = 40, k = 0.03, smooth = 1 } = {}) {
  const out = [], span = chunk * h, pad = k + 3 * h;
  const bb = cones.map(([a, b, ra, rb]) => { const r = Math.max(ra, rb) + pad; return [Math.min(a.x, b.x) - r, Math.min(a.y, b.y) - r, Math.min(a.z, b.z) - r, Math.max(a.x, b.x) + r, Math.max(a.y, b.y) + r, Math.max(a.z, b.z) + r]; });
  const nX = Math.ceil((max.x - min.x) / span), nY = Math.ceil((max.y - min.y) / span), nZ = Math.ceil((max.z - min.z) / span);
  for (let cz = 0; cz < nZ; cz++) for (let cy = 0; cy < nY; cy++) for (let cx = 0; cx < nX; cx++) {
    const lo = new THREE.Vector3(min.x + cx * span - h, min.y + cy * span - h, min.z + cz * span - h), hi = lo.clone().addScalar(span + 2 * h);
    const mine = []; for (let i = 0; i < cones.length; i++) { const q = bb[i]; if (q[3] >= lo.x && q[0] <= hi.x && q[4] >= lo.y && q[1] <= hi.y && q[5] >= lo.z && q[2] <= hi.z) mine.push(cones[i]); }
    if (!mine.length) continue;
    const g = new SDFGrid(lo, hi, h);
    for (const [a, b, ra, rb] of mine) g.roundCone(a, b, ra, rb, { k });
    const geo = g.mesh({ smooth: 0 });
    if (!geo.index.count) continue;
    if (smooth > 0) relaxInterior(geo, lo, hi, h, smooth);
    out.push(geo);
  }
  return out;
}
