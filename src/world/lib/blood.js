import * as THREE from 'three';
import { rng } from '../noise.js';

// Shared asset library — blood and vessel assets.
// SOURCE: Bloodstream Expedition 1.x (ofielding96-cyber/Circulatory-system-, src/world/cells.js, textures.js,
// materials.js, December 2026). Chosen because they are the best in the series: a single closed biconcave surface
// (no pole pin-holes or seams), a matte "light-through" material, and a cobblestone endothelial lining.
// Changes for Respiratory Expedition: oxygenation tint per instance (instanceColor) is supported; the wall
// material keeps Bloodstream's tissue mottling and wet rim but not its heartbeat vertex animation.

export const RBC_RADIUS = 0.42;

/**
 * Biconcave disc from the Evans–Fung red-cell shape equation (axis = +Y), built as ONE closed indexed surface.
 * Proportions: diameter 7.8 µm, centre ≈ 0.8 µm thick, rim ≈ 2.6 µm.   (Bloodstream: makeRBCGeometry)
 */
export function rbcGeometry(radius = RBC_RADIUS, radial = 32, prof = 12) {
  const C0 = 0.81, C1 = 7.83, C2 = -4.39, R0 = 3.91;
  const ringRho = [], ringZ = [];
  for (let i = 1; i <= prof; i++) {
    const u = i / prof, rho = Math.sin(u * Math.PI / 2);
    ringRho.push(rho * radius);
    ringZ.push(0.5 * Math.cos(u * Math.PI / 2) * (C0 + C1 * rho * rho + C2 * rho ** 4) / R0 * radius);
  }
  const zPole = 0.5 * C0 / R0 * radius;
  const pos = [0, zPole, 0], rings = [];
  for (let i = 0; i < prof; i++) rings.push([ringRho[i], ringZ[i]]);
  for (let i = prof - 2; i >= 0; i--) rings.push([ringRho[i], -ringZ[i]]);
  rings.forEach(([r, z]) => { for (let j = 0; j < radial; j++) { const a = j / radial * Math.PI * 2; pos.push(Math.cos(a) * r, z, -Math.sin(a) * r); } });
  pos.push(0, -zPole, 0);
  const idx = [], ringStart = (k) => 1 + k * radial, last = pos.length / 3 - 1;
  for (let j = 0; j < radial; j++) idx.push(0, ringStart(0) + j, ringStart(0) + (j + 1) % radial);
  for (let k = 0; k < rings.length - 1; k++) for (let j = 0; j < radial; j++) {
    const a = ringStart(k) + j, b = ringStart(k) + (j + 1) % radial, c = ringStart(k + 1) + j, d = ringStart(k + 1) + (j + 1) % radial;
    idx.push(a, c, b, b, c, d);
  }
  const lr = ringStart(rings.length - 1);
  for (let j = 0; j < radial; j++) idx.push(last, lr + (j + 1) % radial, lr + j);
  const g = new THREE.BufferGeometry();
  g.setIndex(idx); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals(); g.computeBoundingSphere();
  return g;
}

/**
 * Matte red-cell material with a faint red "light passing through" rim. An instance stretched along its axis (y)
 * is drawn as a parachute-shaped cell, as red cells deform in capillaries.   (Bloodstream: makeRBCMaterial)
 */
export function rbcMaterial({ instanced = true } = {}) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, metalness: 0, emissive: 0x0d0000 });
  mat.onBeforeCompile = (shader) => {
    if (instanced) {
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float sxz = length(instanceMatrix[0].xyz);
          float ratio = length(instanceMatrix[1].xyz) / max(1e-5, sxz);
          float deform = clamp((ratio - 1.0) / 0.6, 0.0, 1.0);
          transformed.y /= ratio;
          float rr = clamp(dot(transformed.xz, transformed.xz) / ${(RBC_RADIUS * RBC_RADIUS).toFixed(4)}, 0.0, 1.0);
          transformed.y += deform * ${(RBC_RADIUS * 0.42).toFixed(4)} * (1.0 - rr);
          transformed.xz *= 1.0 - 0.1 * deform;
        #endif`);
    }
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float rbcRim = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.0);
      outgoingLight += diffuseColor.rgb * vec3(0.32, 0.05, 0.05) * rbcRim;
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'lib-rbc' + (instanced ? 'i' : '');
  return mat;
}

/** Oxygenated (bright scarlet) and deoxygenated (dark red – never blue) blood colours used across the series. */
export const BLOOD = { oxy: new THREE.Color(0xd2232f), deoxy: new THREE.Color(0x6e1420) };

/**
 * Tileable lining: elongated cobblestone endothelial cells with darker borders, pale nuclei and faint fibres.
 * Grey-scale, so it can tint any wall colour and also serve as a bump map.   (Bloodstream: makeLiningTexture)
 */
export function endotheliumTexture(size = 512, { gx = 6, gy = 12, seed = 77, sx = 0.45 } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const ctx = c.getContext('2d'), img = ctx.createImageData(size, size), d = img.data, rand = rng(seed), pts = [];
  for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) pts.push([(i + 0.15 + 0.7 * rand()) / gx, (j + 0.15 + 0.7 * rand()) / gy]);
  for (let y = 0; y < size; y++) {
    const v = y / size, cj = Math.floor(v * gy);
    for (let x = 0; x < size; x++) {
      const u = x / size, ci = Math.floor(u * gx);
      let f1 = 9, f2 = 9;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const p = pts[((cj + dj + gy) % gy) * gx + (ci + di + gx) % gx];
        let dx = p[0] - u, dy = p[1] - v; dx -= Math.round(dx); dy -= Math.round(dy);
        const dd = Math.sqrt((dx * sx) * (dx * sx) + dy * dy);
        if (dd < f1) { f2 = f1; f1 = dd; } else if (dd < f2) f2 = dd;
      }
      const edge = Math.min(1, (f2 - f1) / 0.018), nucleus = Math.max(0, 1 - f1 / 0.022);
      const fibre = 0.5 + 0.5 * Math.sin((v * 64 + Math.sin(u * Math.PI * 4) * 0.6) * Math.PI * 2);
      const g = Math.max(0, Math.min(255, 175 + 55 * edge + 20 * nucleus - 10 * fibre)), o = (y * size + x) * 4;
      d[o] = d[o + 1] = d[o + 2] = g; d[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/**
 * Skeletal-muscle fibre surface: fine alternating A (dark) and I (light) bands across the fibre, sarcolemma
 * sheen and flattened peripheral nuclei. Based on Bloodstream's makeStriationTexture; bands made finer and
 * softer to match an H&E longitudinal section (dark A-bands, light I-bands, nuclei at the fibre edge).
 * u runs ACROSS the bands (along the fibre).
 */
export function striationTexture(size = 256, { period = 8, seed = 5, nuclei = 5 } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = size; const ctx = c.getContext('2d');
  ctx.fillStyle = '#d8a3ab'; ctx.fillRect(0, 0, size, size);
  for (let x = 0; x < size; x += period) {
    const g = ctx.createLinearGradient(x, 0, x + period, 0);
    g.addColorStop(0, 'rgba(120,34,52,0.05)'); g.addColorStop(0.25, 'rgba(120,34,52,0.42)'); g.addColorStop(0.5, 'rgba(120,34,52,0.42)');
    g.addColorStop(0.62, 'rgba(255,225,230,0.18)'); g.addColorStop(0.75, 'rgba(90,20,40,0.35)'); g.addColorStop(0.8, 'rgba(255,225,230,0.18)'); g.addColorStop(1, 'rgba(120,34,52,0.05)');
    ctx.fillStyle = g; ctx.fillRect(x, 0, period, size);
  }
  const rand = rng(seed);
  for (let i = 0; i < nuclei; i++) {
    ctx.fillStyle = 'rgba(78,44,112,0.6)';
    ctx.beginPath(); ctx.ellipse(rand() * size, rand() * size, 16, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/**
 * Instanced red cells that flow along a curve inside a lumen of radius r, in single file when r is small
 * (capillaries) and as a crowd when it is large. sat(u) gives oxygen saturation (0–1) along the curve, so cells
 * brighten as they load oxygen. Returns { mesh, update(dt) }.
 */
export function flowingRBCs(curve, { n = 40, r = 1, size = RBC_RADIUS, speed = 0.02, sat = () => 1, rand = Math.random, squeeze = false, clearOf = null, radial = 24, prof = 8 } = {}) {
  const geo = rbcGeometry(size, radial, prof), mat = rbcMaterial();
  const mesh = new THREE.InstancedMesh(geo, mat, n); mesh.frustumCulled = false; mesh.userData.pick = 'red blood cell';
  const cells = Array.from({ length: n }, (_, i) => ({ u: i / n + rand() * 0.5 / n, a: rand() * Math.PI * 2, rr: squeeze ? 0 : Math.sqrt(rand()) * r * 0.75, spin: rand() * 6, w: 0.6 + rand() * 0.8 }));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), P = new THREE.Vector3(), T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), S = new THREE.Vector3(), col = new THREE.Color(), up = new THREE.Vector3(0, 1, 0), e = new THREE.Euler();
  const place = () => {
    cells.forEach((c, i) => {
      curve.getPointAt(c.u, P); curve.getTangentAt(c.u, T);
      N.crossVectors(T, up); if (N.lengthSq() < 1e-4) N.set(1, 0, 0); N.normalize(); B.crossVectors(T, N);
      P.addScaledVector(N, Math.cos(c.a) * c.rr).addScaledVector(B, Math.sin(c.a) * c.rr);
      if (squeeze) { q.setFromUnitVectors(up, T); S.set(1, 1.45, 1); } // parachute shape facing the flow
      else { e.set(c.spin, c.spin * 0.7, c.a); q.setFromEuler(e); S.set(1, 1, 1); }
      m.compose(P, q, S); mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, col.copy(BLOOD.deoxy).lerp(BLOOD.oxy, Math.max(0, Math.min(1, sat(c.u)))));
    });
    mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };
  place();
  return {
    mesh,
    update(dt) { cells.forEach(c => { c.u = (c.u + dt * speed * c.w * (squeeze ? 1 : 0.7 + 0.3 * (1 - c.rr / r))) % 1; c.spin += dt * 0.3 * c.w; }); place(); }
  };
}
