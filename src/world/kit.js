import * as THREE from 'three';
import { SUB } from './symbols.js';
import { V, redBloodCellGeo } from './parts.js';
import { bioMat } from './materials.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Shared building blocks for the respiratory environments (adapted from the Renal Expedition's shared kit).
// Flow particles are SYMBOLS with a fixed shape + colour everywhere (scenes, tracker, legends), so colour is never the
// only cue: oxygen = two joined pale-blue spheres, carbon dioxide = three orange spheres in a line, glucose = yellow
// hexagon, water = blue drop, lactic acid = pink diamond, ethanol = green cross, red blood cell = biconcave disc.
// They are NOT molecular models: real structures are shown only in the molecules environment (ball-and-stick, CPK).

export const PICK = Object.fromEntries(Object.entries(SUB).map(([k, v]) => [k, v.name.toLowerCase()]));
const col = (id) => new THREE.Color(SUB[id] ? SUB[id].color : '#d8d0c0');

function plusGeo(s) {
  const a = new THREE.BoxGeometry(s * 1.6, s * 0.5, s * 0.5), b = new THREE.BoxGeometry(s * 0.5, s * 1.6, s * 0.5), c = new THREE.BoxGeometry(s * 0.5, s * 0.5, s * 1.0);
  return mergeGeometries([a, b, c]);
}
function dropGeo(s) {
  const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12, y = (t - 0.5) * 2 * s; const r = s * Math.sin(Math.PI * t) * (0.55 + 0.45 * t); pts.push(new THREE.Vector2(Math.max(0.0001, r), y)); }
  return new THREE.LatheGeometry(pts, 10);
}
/** a simple Y shape (used for small antitoxin / antibody symbols) */
export function yGeo(s) {
  const stem = new THREE.CylinderGeometry(s * 0.09, s * 0.09, s * 0.5, 6); stem.translate(0, -s * 0.25, 0);
  const a1 = new THREE.CylinderGeometry(s * 0.08, s * 0.08, s * 0.5, 6); a1.translate(0, s * 0.25, 0); a1.rotateZ(0.6);
  const a2 = new THREE.CylinderGeometry(s * 0.08, s * 0.08, s * 0.5, 6); a2.translate(0, s * 0.25, 0); a2.rotateZ(-0.6);
  [stem, a1, a2].forEach(g => g.deleteAttribute('uv'));
  return mergeGeometries([stem, a1, a2]);
}
function beads(n, r, gap, mid = 1) {
  const gs = [];
  for (let i = 0; i < n; i++) { const g = new THREE.SphereGeometry(r * (i === (n - 1) / 2 ? mid : 1), 12, 8); g.translate((i - (n - 1) / 2) * gap, 0, 0); g.deleteAttribute('uv'); gs.push(g); }
  return mergeGeometries(gs);
}
/** geometry for a substance symbol; s = overall size (world units) */
export function subGeo(id, s = 1) {
  switch (id) {
    // toxin: small spiky star (an irregular hazard shape); antitoxin: small Y (it is an antibody)
    case 'toxin': { const g = new THREE.OctahedronGeometry(s * 0.42, 0); const g2 = new THREE.OctahedronGeometry(s * 0.42, 0); g2.rotateY(Math.PI / 4); g2.rotateX(Math.PI / 4); return mergeGeometries([g, g2]); }
    case 'antitoxin': return yGeo(s * 0.8);
    case 'acid': return new THREE.SphereGeometry(s * 0.22, 8, 6);
    case 'antibiotic': { const g = new THREE.CylinderGeometry(s * 0.45, s * 0.45, s * 0.22, 5); g.rotateX(Math.PI / 2); return g; }
    case 'painkiller': return new THREE.TetrahedronGeometry(s * 0.45, 0);
    case 'hcg': return beads(3, s * 0.26, s * 0.36, 1.25);
    case 'enzyme': return new THREE.TorusGeometry(s * 0.32, s * 0.13, 6, 10, Math.PI * 1.6);
    case 'signal': return new THREE.SphereGeometry(s * 0.2, 6, 4);
    case 'drug': return new THREE.IcosahedronGeometry(s * 0.3, 0);
    case 'rbc': return redBloodCellGeo(s);
    case 'dust': return new THREE.IcosahedronGeometry(s * 0.5, 0);
    default: return new THREE.SphereGeometry(s * 0.4, 8, 6);
  }
}
const SUB_MATS = new Set(); let particleFocus = null;
const applyFocus = (m) => { const on = !particleFocus || m.userData.subId === particleFocus; m.transparent = !on || m.userData.baseTransparent; m.opacity = on ? m.userData.baseOpacity : 0.1; m.depthWrite = on; m.needsUpdate = true; };
export function subMat(id, extra = {}) {
  const c = col(id);
  const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, metalness: 0, emissive: c, emissiveIntensity: id === 'rbc' ? 0.04 : id === 'dust' ? 0.02 : 0.25, ...(id === 'rbc' ? { roughness: 0.72 } : {}), ...(id === 'dust' ? { roughness: 0.95, flatShading: true } : {}), ...extra });
  m.userData.subId = id; m.userData.baseOpacity = m.opacity; m.userData.baseTransparent = m.transparent; SUB_MATS.add(m);
  if (particleFocus) applyFocus(m);
  return m;
}
/** "isolate a substance": every other particle type fades to 10 % (they stay visible as faint context). null = all. */
export function setParticleFocus(id) { particleFocus = id || null; SUB_MATS.forEach(applyFocus); }
export const getParticleFocus = () => particleFocus;
/** substance ids that have particles in an environment's scene */
export function particleIds(group) { const s = new Set(); group.traverse(o => { const id = o.material && o.material.userData && o.material.userData.subId; if (id) s.add(id); }); return [...s]; }
/** red blood cell material: colour shows oxygenation (bright red oxygenated, dark red deoxygenated – never blue) */
export const OXY = new THREE.Color(0xd2232f), DEOXY = new THREE.Color(0x6e1420);
export function rbcColour(sat, target = new THREE.Color()) { return target.copy(DEOXY).lerp(OXY, Math.max(0, Math.min(1, sat))); }

/** smooth tube along a curve */
export function tubeMesh(curve, r, mat, seg = 64, radial = 16) { return new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r, radial, false), mat); }
export const curve = (pts, closed = false) => new THREE.CatmullRomCurve3(pts.map(p => Array.isArray(p) ? V(...p) : p), closed, 'centripetal');

/**
 * Particles that flow along a curve, spread across the tube's cross-section.
 * types: [{ id, n, size }]. Returns { group, update(dt), speed, meshes }. Each particle type is ONE InstancedMesh (cheap).
 */
// V1.2: every flow keeps a clear space round the camera. A particle shrinks smoothly to nothing as it comes within a
// distance that grows with its size, so no red blood cell or molecule ever fills the guided view or is cut by the near plane.
let FLOW_CAM = null;
export const setFlowCamera = (c) => { FLOW_CAM = c; };
export function flowAlong(crv, { types, radius = 1, speed = 0.05, rand = Math.random, spin = true } = {}) {
  const group = new THREE.Group(), parts = [], meshes = {};
  const frames = crv.computeFrenetFrames(200, false);
  types.forEach(({ id, n, size = 1, radius: tr }) => {
    const m = new THREE.InstancedMesh(subGeo(id, size), subMat(id), n); m.userData.pick = PICK[id] || id; m.frustumCulled = false;
    group.add(m); meshes[id] = m;
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2, rr = Math.sqrt(rand()) * (tr ?? radius); // per-type spread: big particles stay near the axis so they never poke through the wall
      parts.push({ m, i, cl: Math.max(1.2, size * 3.2), u: rand(), ox: Math.cos(a) * rr, oy: Math.sin(a) * rr, sp: 0.75 + rand() * 0.5, r: new THREE.Euler(rand() * 6, rand() * 6, rand() * 6), w: (rand() - 0.5) * 2 });
    }
  });
  const M = new THREE.Matrix4(), P = V(), Q = new THREE.Quaternion(), S = V(1, 1, 1), Z = V(0, 0, 0);
  const api = {
    group, meshes, speed, hideNear: null,
    update(dt) {
      for (const p of parts) {
        const du = dt * api.speed * p.sp; if (Number.isFinite(du)) p.u = (((p.u + du) % 1) + 1) % 1;
        const k = Math.min(199, Math.floor(p.u * 200));
        crv.getPointAt(p.u, P);
        P.addScaledVector(frames.normals[k], p.ox).addScaledVector(frames.binormals[k], p.oy);
        if (spin) { p.r.x += dt * p.w; p.r.y += dt * p.w * 0.7; }
        Q.setFromEuler(p.r);
        // particles about to pass through the camera are hidden (e.g. a red blood cell filling a capillary)
        const cam = api.hideNear ? api.hideNear.cam : FLOW_CAM;
        let k2 = 1;
        if (cam) { const cl = Math.max(p.cl, api.hideNear ? api.hideNear.r : 0), d = cam.position.distanceTo(P); k2 = d <= cl ? 0 : d >= cl * 1.6 ? 1 : (d - cl) / (cl * 0.6); }
        S.setScalar(k2); M.compose(P, Q, k2 > 0 ? S : Z); p.m.setMatrixAt(p.i, M);
      }
      Object.values(meshes).forEach(m => { m.instanceMatrix.needsUpdate = true; });
    }
  };
  api.update(0);
  return api;
}

/**
 * A text label sprite (used sparingly – the real labels are the HTML hotspots).
 * V1.1: labels have a CONSTANT SIZE ON SCREEN (sizeAttenuation off), so they no longer become enormous when the camera
 * is close, and they are depth-tested, so they are hidden behind tissue instead of showing through it.
 * `scale` is kept for compatibility: values ≥ 4 give a slightly larger heading.
 */
export function labelSprite(text, { color = '#ffffff', bg = 'rgba(10,20,30,0.78)', scale = 1, font = 28, px = null } = {}) {
  const c = document.createElement('canvas'), ctx = c.getContext('2d');
  ctx.font = `600 ${font}px system-ui, sans-serif`;
  const w = Math.ceil(ctx.measureText(text).width) + 24; c.width = w; c.height = font + 18;
  ctx.font = `600 ${font}px system-ui, sans-serif`;
  ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(0, 0, w, c.height, 10) : ctx.rect(0, 0, w, c.height); ctx.fill();
  ctx.fillStyle = color; ctx.textBaseline = 'middle'; ctx.fillText(text, 12, c.height / 2 + 1);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, sizeAttenuation: false }));
  const hgt = px || (scale >= 4 ? 0.046 : 0.04); // fraction of the viewport height
  s.scale.set(w / c.height * hgt, hgt, 1); s.userData.noPick = true; s.userData.label = true; s.userData.labelText = text; s.renderOrder = 5;
  return s;
}

/** arrow made of a shaft and cone */
export function arrow(from, to, color = 0xffffff, r = 0.08) {
  const g = new THREE.Group(), d = to.clone().sub(from), L = d.length();
  const m = new THREE.MeshBasicMaterial({ color });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L * 0.8, 8), m); shaft.position.y = L * 0.4;
  const head = new THREE.Mesh(new THREE.ConeGeometry(r * 3, L * 0.2, 12), m); head.position.y = L * 0.9;
  g.add(shaft, head); g.position.copy(from); g.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  g.traverse(o => { o.userData.noPick = true; });
  return g;
}

/** a tissue-like material for organs (mottled, soft) */
export const organMat = (color, extra = {}) => bioMat({ color, roughness: 0.62, mottle: 0.3, mottleScale: 0.6, rimStrength: 0.18, ...extra });
export const vesselMat = (color, extra = {}) => bioMat({ color, roughness: 0.5, mottle: 0.18, rimStrength: 0.25, ...extra });

/**
 * V1.2: tube whose radius varies along its length (r(u), u = 0…1) with rounded, closed ends when capStart/capEnd are set.
 * Used for organs and ducts that taper or bulge (ureter, stomach, colon haustra, limbs) so they are not uniform pipes.
 */
export function varTubeGeo(crv, rFn, { seg = 64, radial = 16, capStart = false, capEnd = false, sz = 1 } = {}) {
  const fr = crv.computeFrenetFrames(seg, false), pos = [], uv = [], idx = [], P = V();
  const ring = (u, r, k) => { crv.getPointAt(u, P); for (let j = 0; j <= radial; j++) { const a = j / radial * Math.PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r * sz; pos.push(P.x + fr.normals[k].x * c + fr.binormals[k].x * s, P.y + fr.normals[k].y * c + fr.binormals[k].y * s, P.z + fr.normals[k].z * c + fr.binormals[k].z * s); uv.push(u, j / radial); } };
  const rows = [];
  const capRows = 5;
  if (capStart) for (let c = 0; c < capRows; c++) { const t = c / capRows, ang = (1 - t) * Math.PI / 2; rows.push([0, rFn(0) * Math.cos(ang), 0, -Math.sin(ang) * rFn(0)]); }
  for (let i = 0; i <= seg; i++) rows.push([i / seg, rFn(i / seg), i, 0]);
  if (capEnd) for (let c = 1; c <= capRows; c++) { const t = c / capRows, ang = t * Math.PI / 2; rows.push([1, rFn(1) * Math.cos(ang), seg, Math.sin(ang) * rFn(1)]); }
  const T = V();
  rows.forEach(([u, r, k, off]) => { const n0 = pos.length; ring(u, Math.max(r, 1e-4), Math.min(seg, k)); if (off) { crv.getTangentAt(u, T); for (let q = n0; q < pos.length; q += 3) { pos[q] += T.x * off; pos[q + 1] += T.y * off; pos[q + 2] += T.z * off; } } });
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < radial; j++) { const a = i * (radial + 1) + j, b = a + radial + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  return g;
}

/**
 * Diffusing particles: each moves RANDOMLY (Brownian jitter) with a small bias along one axis, so the NET movement is
 * down the concentration gradient while individual particles still move both ways. Particles leaving the far end are
 * returned to the source end (this stands in for ventilation / blood flow that keeps the gradient steep).
 * box: { min: V, max: V }; axis 0|1|2; dir +1|-1 = direction of the gradient (high → low).
 * Crossings of the plane `gate` (coordinate on the axis) are counted both ways, so scenes can show "net movement".
 */
export function randomWalkers({ id, n, size = 1, box, axis = 0, dir = 1, jitter = 2, drift = 0.6, gate = null, rand = Math.random, matExtra = {}, clear = null }) {
  const mesh = new THREE.InstancedMesh(subGeo(id, size), subMat(id, matExtra), n); mesh.userData.pick = PICK[id] || id; mesh.frustumCulled = false;
  const lo = box.min.toArray(), hi = box.max.toArray(), parts = [];
  for (let i = 0; i < n; i++) {
    const p = [0, 1, 2].map(k => lo[k] + rand() * (hi[k] - lo[k]));
    parts.push({ p, r: new THREE.Euler(rand() * 6, rand() * 6, rand() * 6), w: (rand() - 0.5) * 3, hold: 0 });
  }
  const M = new THREE.Matrix4(), P = V(), Q = new THREE.Quaternion(), S = V(1, 1, 1), Z = V(0, 0, 0);
  const g = () => (rand() + rand() + rand() - 1.5) * 1.15; // ≈ Gaussian
  const api = {
    mesh, parts, drift, jitter, dir, forward: 0, back: 0, enabled: true, hideNear: null, recycle: true,
    update(dt) {
      const d = api.drift * api.dir;
      for (let i = 0; i < parts.length; i++) {
        const q = parts[i];
        if (q.hold > 0) { q.hold -= dt; }
        else if (api.enabled) {
          const before = q.p[axis];
          for (let k = 0; k < 3; k++) q.p[k] += (g() * api.jitter + (k === axis ? d : 0)) * dt;
          for (let k = 0; k < 3; k++) if (k !== axis) { if (q.p[k] < lo[k]) q.p[k] = 2 * lo[k] - q.p[k]; if (q.p[k] > hi[k]) q.p[k] = 2 * hi[k] - q.p[k]; }
          if (gate != null) { if (before < gate && q.p[axis] >= gate) (api.dir > 0 ? api.forward++ : api.back++); else if (before >= gate && q.p[axis] < gate) (api.dir > 0 ? api.back++ : api.forward++); }
          const src = api.dir > 0 ? lo[axis] : hi[axis], snk = api.dir > 0 ? hi[axis] : lo[axis];
          const past = api.dir > 0 ? q.p[axis] > snk : q.p[axis] < snk, behind = api.dir > 0 ? q.p[axis] < src : q.p[axis] > src;
          if (past) { if (api.recycle) { q.p[axis] = src + (api.dir > 0 ? 1 : -1) * rand() * 0.15 * (hi[axis] - lo[axis]); for (let k = 0; k < 3; k++) if (k !== axis) q.p[k] = lo[k] + rand() * (hi[k] - lo[k]); } else q.p[axis] = 2 * snk - q.p[axis]; }
          if (behind) q.p[axis] = 2 * src - q.p[axis];
          q.r.x += dt * q.w; q.r.y += dt * q.w * 0.7;
        }
        P.fromArray(q.p);
        let k2 = 1; const cam = FLOW_CAM;
        if (cam) { const cl = clear ?? Math.max(1.2, size * 3), dd = cam.position.distanceTo(P); k2 = dd <= cl ? 0 : dd >= cl * 1.6 ? 1 : (dd - cl) / (cl * 0.6); }
        Q.setFromEuler(q.r); S.setScalar(k2); M.compose(P, Q, k2 > 0 ? S : Z); mesh.setMatrixAt(i, M);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    netFraction() { const t = api.forward + api.back; return t ? (api.forward - api.back) / t : 0; },
    resetCounts() { api.forward = 0; api.back = 0; }
  };
  api.update(0);
  return api;
}

/** a simple key/legend sprite row placed in a scene is avoided: legends are HTML (see ui/envctrl.js) */
