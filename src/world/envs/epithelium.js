import * as THREE from 'three';
import { makeEnv, vp } from '../envkit.js';
import { bioMat, bioUniforms } from '../materials.js';
import { V, rng } from '../parts.js';
import { subGeo, subMat, labelSprite, arrow, curve } from '../kit.js';
import { cellSheetTexture, tiled } from '../textures.js';
import { applyLook } from '../lib/lighting.js';
import { flowingRBCs } from '../lib/blood.js';

// Version 1.1: a true PSEUDOSTRATIFIED epithelium – every cell sits on the basement membrane, but only the ciliated
// columnar and goblet cells reach the surface; small basal (stem) cells sit between their narrow bases, so the nuclei
// lie at several heights. Cilia are bent on the GPU (stiff power stroke, curled recovery stroke) in a metachronal wave;
// nothing is updated per cilium on the CPU. The periciliary (watery) layer is shown only in the cut face (no large
// transparent box over the scene), and a capillary in the connective tissue links the lining to the blood supply.
//
// Lining of a bronchus: ciliated columnar epithelium with goblet cells (1 unit = 1 µm; CALIBRATED to typical sizes,
// but far fewer cilia are drawn – a real cell has about 200). The apical surface is at y = 0. Above it:
//   periciliary (watery) layer 0–6 µm, in which the cilia beat;
//   mucus (gel) layer 6–11 µm, made by goblet cells, which traps dust and microorganisms.
// The cilia beat in a coordinated (metachronal) wave: a fast, stiff power stroke towards the pharynx (−x) and a slow,
// bent recovery stroke. The mucus moves towards the pharynx ONLY while the cilia beat. Cigarette smoke paralyses
// cilia and makes goblet cells produce more mucus, so mucus collects (smoker's cough).

export function buildEpithelium(ctx) {
  const { low } = ctx, rand = rng(61);
  const look = applyLook(new THREE.Group(), 'airway');
  const env = makeEnv('epithelium', { unitUm: 1, radius: 140, fog: { color: 0x4a3038, density: 0.0055 }, headlamp: 0.9, params: { cilia: true, smoke: false } });
  const G = env.group;
  applyLook(G, 'airway', { keyPos: [40, 80, 60] }); void look;
  const X0 = -44, X1 = 44, Z0 = -22, Z1 = 22, H = 26, CW = 3.6;
  // ---------------------------------------------------------------- cells
  const cellsPos = [];
  for (let iz = 0; Z0 + iz * CW * 1.55 <= Z1; iz++) for (let ix = 0; X0 + ix * CW * 1.8 <= X1; ix++) {
    const x = X0 + ix * CW * 1.8 + (iz % 2) * CW * 0.9 + (rand() - 0.5) * 0.4, z = Z0 + iz * CW * 1.55 + (rand() - 0.5) * 0.4;
    cellsPos.push({ x, z, goblet: rand() < 0.17 });
  }
  // ciliated columnar cell: hexagonal at the surface, slightly domed, tapering to a narrow foot on the basement membrane
  const colG = new THREE.CylinderGeometry(CW, CW * 0.6, H, 6, 8); colG.translate(0, -H / 2, 0);
  { const p = colG.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = -y / H; const sw = 1 + 0.12 * Math.sin(Math.PI * Math.min(1, t * 1.6)); p.setX(i, p.getX(i) * sw); p.setZ(i, p.getZ(i) * sw); if (y > -0.01) p.setY(i, 0.35); } colG.computeVertexNormals(); }
  const cilCellM = bioMat({ color: 0xffffff, roughness: 0.62, mottle: 0.25, rimStrength: 0.22, rim: 0xffe8e0 });
  const gobM = bioMat({ color: 0xd9c4e6, roughness: 0.55, mottle: 0.25, rimStrength: 0.25 });
  const cil = cellsPos.filter(c => !c.goblet), gob = cellsPos.filter(c => c.goblet);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V(), S = V(1, 1, 1), col = new THREE.Color();
  const cellIM = new THREE.InstancedMesh(colG, cilCellM, cil.length); cellIM.userData.pick = 'ciliated epithelial cell';
  cil.forEach((c, i) => { Q.setFromAxisAngle(V(0, 1, 0), rand() * 0.4); M.compose(P.set(c.x, 0, c.z), Q, S.set(1, 1, 1)); cellIM.setMatrixAt(i, M); cellIM.setColorAt(i, col.setHex(0xf2cfc4).offsetHSL((rand() - 0.5) * 0.02, 0, (rand() - 0.5) * 0.05)); });
  // goblet cells: narrow stem, swollen cup full of mucus granules near the surface
  const gobProf = []; for (let i = 0; i <= 14; i++) { const t = i / 14, y = -H + t * H; gobProf.push(new THREE.Vector2(CW * (0.4 + 0.8 * Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 2 * (t > 0.35 ? 1 : t / 0.35)), y)); }
  const gobG = new THREE.LatheGeometry(gobProf, 12);
  const gobIM = new THREE.InstancedMesh(gobG, gobM, gob.length); gobIM.userData.pick = 'goblet cell';
  gob.forEach((c, i) => { M.compose(P.set(c.x, 0, c.z), Q.identity(), S.set(1, 1, 1)); gobIM.setMatrixAt(i, M); });
  G.add(cellIM, gobIM);
  // the cells are packed: the space between the narrow cell feet is filled by other cells (no see-through gaps)
  const fill = new THREE.Mesh(new THREE.BoxGeometry(X1 - X0 - 14, H - 1, Z1 - Z0 - 15), bioMat({ color: 0xd9a8a0, roughness: 0.7, mottle: 0.3 }));
  fill.position.set(0, -H / 2 - 0.6, 0); fill.userData.noPick = true; G.add(fill);
  // basal (stem) cells: small cells on the basement membrane between the narrow feet of the tall cells; they do not
  // reach the surface – this is what makes the epithelium PSEUDOstratified
  const basalPos = []; cellsPos.forEach(c => { if (rand() < 0.85) basalPos.push({ x: c.x + CW * 0.9 * (rand() < 0.5 ? 1 : -1), z: c.z + (rand() - 0.5) * CW }); });
  const basG = new THREE.SphereGeometry(1, 12, 8); basG.scale(2.4, 3.2, 2.4); basG.translate(0, -H + 2.6, 0);
  { const p = basG.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < -H + 0.2) p.setY(i, -H + 0.2); } basG.computeVertexNormals(); }
  const basIM = new THREE.InstancedMesh(basG, bioMat({ color: 0xe3b4b0, roughness: 0.6, mottle: 0.2 }), basalPos.length); basIM.userData.pick = 'basal cell (stem cell)';
  basalPos.forEach((c, i) => { M.compose(P.set(c.x, 0, c.z), Q.identity(), S.set(1, 1, 1)); basIM.setMatrixAt(i, M); });
  G.add(basIM);
  // nuclei at different heights (pseudostratified epithelium) + mucus granules in goblet cells
  const NN = cellsPos.length + basalPos.length;
  const nucIM = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 9), bioMat({ color: 0x7a5a9a, roughness: 0.5, key: 'ep-nuc' }), NN); nucIM.userData.pick = 'nucleus';
  cellsPos.forEach((c, i) => { M.compose(P.set(c.x + (rand() - 0.5) * 0.6, -H * (c.goblet ? 0.8 : 0.42 + rand() * 0.2), c.z), Q.identity(), S.set(1.4, 2.6, 1.4)); nucIM.setMatrixAt(i, M); });
  basalPos.forEach((c, i) => { M.compose(P.set(c.x, -H + 2.8, c.z), Q.identity(), S.set(1.5, 1.6, 1.5)); nucIM.setMatrixAt(cellsPos.length + i, M); });
  G.add(nucIM);
  const grN = gob.length * (low ? 8 : 16), granIM = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), bioMat({ color: 0xeef2ff, roughness: 0.4, opacity: 0.9, key: 'ep-gran' }), grN); granIM.userData.pick = 'mucus granules (in goblet cell)';
  let gi = 0; gob.forEach(c => { for (let k = 0; k < grN / gob.length; k++) { const a = rand() * 6.28, r = rand() * CW * 0.6; M.compose(P.set(c.x + Math.cos(a) * r, -2 - rand() * 6, c.z + Math.sin(a) * r), Q.identity(), S.setScalar(0.6 + rand() * 0.5)); granIM.setMatrixAt(gi++, M); } });
  G.add(granIM);
  // basement membrane and connective tissue (lamina propria) below, with a blood capillary in the cut face
  const bm = new THREE.Mesh(new THREE.BoxGeometry(X1 - X0 + 12, 0.8, Z1 - Z0 + 10), bioMat({ color: 0xb898b4, roughness: 0.7, key: 'ep-bm' })); bm.position.set(0, -H - 0.4, 0); bm.userData.pick = 'basement membrane'; G.add(bm);
  const ct = new THREE.Mesh(new THREE.BoxGeometry(X1 - X0 + 12, 12, Z1 - Z0 + 10), bioMat({ color: 0xe8cbc0, roughness: 0.75, mottle: 0.5, key: 'ep-ct' })); ct.position.set(0, -H - 6.8, 0); ct.userData.pick = 'connective tissue (with blood capillaries)'; G.add(ct);
  const capC = curve([[X0 - 6, -H - 6, Z1 + 5], [-10, -H - 5.2, Z1 + 5], [12, -H - 6.4, Z1 + 5], [X1 + 6, -H - 5.6, Z1 + 5]]);
  const capT = new THREE.Mesh(new THREE.TubeGeometry(capC, 60, 4.2, 18, false), new THREE.MeshStandardMaterial({ color: 0xffb0b0, roughness: 0.3, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }));
  capT.userData.pick = 'blood capillary'; G.add(capT);
  const rbcs = flowingRBCs(capC, { n: low ? 10 : 18, r: 1.2, size: 3.4, speed: 0.012, sat: () => 0.6, rand }); G.add(rbcs.mesh);

  // ---------------------------------------------------------------- cilia: one instanced geometry, bent in the vertex shader
  const perCell = low ? 16 : 40, LC = 6;
  const ciliumG = new THREE.CylinderGeometry(0.11, 0.13, LC, 5, 10, true); ciliumG.translate(0, LC / 2, 0);
  const cpos = [], cph = [];
  cil.forEach(c => { for (let k = 0; k < perCell; k++) { const a = rand() * 6.28, r = Math.sqrt(rand()) * CW * 0.85; cpos.push(c.x + Math.cos(a) * r, 0.3, c.z + Math.sin(a) * r); cph.push(rand() * 0.12, 0.9 + rand() * 0.2); } });
  const NC = cpos.length / 3;
  const ciliaMat = bioMat({ color: 0xfff1dc, roughness: 0.5, rimStrength: 0.3 });
  const CU = { uBeat: { value: 1 }, uPhase: { value: 0 } };
  const prevC = ciliaMat.onBeforeCompile;
  ciliaMat.onBeforeCompile = (sh) => {
    prevC(sh); Object.assign(sh.uniforms, CU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aBase; attribute vec2 aPh; uniform float uBeat; uniform float uPhase;`)
      .replace('#include <begin_vertex>', `
      // centre line of a cilium in the x–y plane; phi = angle from vertical, positive = tipped towards the pharynx (−x)
      float s = clamp(position.y / ${LC.toFixed(1)}, 0.0, 1.0);
      float ph = fract(uPhase + aBase.x * 0.03 + aPh.x);
      float th, k;
      if (ph < 0.3) { float u = ph / 0.3; th = -0.95 + 1.95 * u; k = -0.25; }                  // power stroke: fast and stiff
      else { float u = (ph - 0.3) / 0.7; th = 1.0 - 1.95 * u; k = -3.2 * sin(3.14159 * u); }   // recovery: slow, curled low
      float droop = 0.5 * sin(aBase.x * 1.7 + aBase.z);                                       // paralysed cilia hang at random
      th = mix(droop, th, uBeat); k *= uBeat;
      float L = ${LC.toFixed(1)} * aPh.y * s; float kk = abs(k) < 1e-3 ? 1e-3 : k / ${LC.toFixed(1)};
      float cx = (cos(th + kk * L) - cos(th)) / kk, cy = (sin(th + kk * L) - sin(th)) / kk;
      vec3 transformed = vec3(position.x + cx, cy, position.z) + aBase;`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal;');
  };
  ciliaMat.customProgramCacheKey = () => 'cilia-bend';
  const cg = new THREE.InstancedBufferGeometry(); cg.index = ciliumG.index; cg.attributes.position = ciliumG.attributes.position; cg.attributes.normal = ciliumG.attributes.normal;
  cg.setAttribute('aBase', new THREE.InstancedBufferAttribute(new Float32Array(cpos), 3)); cg.setAttribute('aPh', new THREE.InstancedBufferAttribute(new Float32Array(cph), 2));
  cg.instanceCount = NC; cg.boundingSphere = new THREE.Sphere(V(0, 3, 0), 60);
  const ciliaMesh = new THREE.Mesh(cg, ciliaMat); ciliaMesh.userData.pick = 'cilia'; ciliaMesh.frustumCulled = false;
  G.add(ciliaMesh);
  // ---------------------------------------------------------------- periciliary layer and mucus blanket
  // the watery layer is shown in the cut face only (front and end faces), not as a box drawn over everything
  const solM = new THREE.MeshStandardMaterial({ color: 0x9fd6f2, transparent: true, opacity: 0.22, roughness: 0.2, depthWrite: false, side: THREE.DoubleSide });
  const solF = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, 6.3), solM); solF.position.set(0, 3.15 + 0.3, Z1); solF.userData.pick = 'watery (periciliary) layer'; G.add(solF);
  const solE = new THREE.Mesh(new THREE.PlaneGeometry(Z1 - Z0, 6.3), solM); solE.rotation.y = Math.PI / 2; solE.position.set(X1, 3.45, 0); solE.userData.pick = 'watery (periciliary) layer'; G.add(solE);
  const mTex = cellSheetTexture({ base: '#e8e2b8', edge: '#c8c090', nucleus: '#c8c090', cells: 6, nuclei: false, seed: 33, elong: 2.5, jitter: 1, edgeW: 0.25, tone: 0.2 });
  const mucMap = tiled(mTex.map, 3, 2);
  const mucM = bioMat({ color: 0xf6f2d6, roughness: 0.3, opacity: 0.6, map: mucMap, rimStrength: 0.35, side: THREE.FrontSide, emissive: 0x5a5430, emissiveIntensity: 1 });
  const mucus = new THREE.Mesh(new THREE.BoxGeometry(X1 - X0, 4.6, Z1 - Z0, 1, 1, 1), mucM); mucus.position.set(0, 9.0, 0); mucus.userData.pick = 'mucus'; G.add(mucus);
  // trapped particles: dust, pollen and bacteria (symbols) carried on the mucus
  const NP = low ? 18 : 34, trapped = [];
  const dustIM = new THREE.InstancedMesh(subGeo('dust', 1.6), subMat('dust'), NP); dustIM.userData.pick = 'trapped dust particle'; dustIM.frustumCulled = false;
  const bactG = new THREE.CapsuleGeometry(0.5, 1.4, 4, 8); bactG.rotateZ(Math.PI / 2);
  const bactIM = new THREE.InstancedMesh(bactG, bioMat({ color: 0x7ab86a, roughness: 0.5, key: 'ep-bact' }), Math.round(NP / 2)); bactIM.userData.pick = 'trapped bacterium (microorganism)'; bactIM.frustumCulled = false;
  for (let i = 0; i < NP; i++) trapped.push({ m: dustIM, i, x: X0 + rand() * (X1 - X0), y: 7.8 + rand() * 2.6, z: Z0 + 2 + rand() * (Z1 - Z0 - 4), r: rand() * 6 });
  for (let i = 0; i < Math.round(NP / 2); i++) trapped.push({ m: bactIM, i, x: X0 + rand() * (X1 - X0), y: 7.5 + rand() * 2.6, z: Z0 + 2 + rand() * (Z1 - Z0 - 4), r: rand() * 6 });
  G.add(dustIM, bactIM);
  // tar (smoke) droplets – shown only when 'smoke' is on
  const tarIM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.7, 8, 6), new THREE.MeshStandardMaterial({ color: 0x4a3420, roughness: 0.4 }), 40); tarIM.userData.pick = 'tar from cigarette smoke'; tarIM.visible = false;
  for (let i = 0; i < 40; i++) { M.compose(P.set(X0 + rand() * (X1 - X0), 0.5 + rand() * 9, Z0 + rand() * (Z1 - Z0)), Q.identity(), S.setScalar(0.6 + rand())); tarIM.setMatrixAt(i, M); }
  G.add(tarIM);
  // direction sign: towards the pharynx (throat) – raised above the mucus, clear of the hotspot markers
  const ar = arrow(V(14, 15.5, Z1 + 1), V(-22, 15.5, Z1 + 1), 0xfff0a0, 0.4); G.add(ar);
  const lab = labelSprite('← towards the throat (pharynx): mucus is swallowed', { font: 24 }); lab.position.set(-4, 18.6, Z1 + 1); G.add(lab);
  const lab2 = labelSprite('towards the lungs →', { font: 20, bg: 'rgba(10,20,30,0.6)' }); lab2.position.set(X1 - 14, 18.6, Z1 + 1); G.add(lab2);
  // ---------------------------------------------------------------- animation
  let t = 0, beat = 1, mucusV = 0, cyc = 0;
  const E = new THREE.Euler();
  env.onSet.smoke = (on) => { tarIM.visible = !!on; mucus.scale.y = on ? 1.6 : 1; mucus.position.y = on ? 10.2 : 9.0; };
  env.updaters.push((dt) => {
    t += dt;
    const target = !env.params.cilia ? 0 : env.params.smoke ? 0.12 : 1; beat += (target - beat) * Math.min(1, dt * 3);
    // mucus speed follows the cilia: no beating → no clearance (illustrative ≈ 4 µm/s shown; real ≈ 50–100 µm/s)
    mucusV = 4 * beat;
    mucMap.offset.x += dt * mucusV / ((X1 - X0) / 3);
    cyc += dt * 1.2 * (0.25 + 0.75 * beat); // illustrative ≈ 1.2 beats per second (real 10–20 Hz); the wave runs along x
    CU.uPhase.value = cyc % 1000; CU.uBeat.value = beat;
    for (const p of trapped) {
      p.x -= mucusV * dt; if (p.x < X0 + 1) p.x = X1 - 1; p.r += dt * 0.3 * beat;
      E.set(p.r, p.r * 0.7, 0); Q.setFromEuler(E); M.compose(P.set(p.x, p.y, p.z), Q, S.setScalar(1)); p.m.setMatrixAt(p.i, M);
    }
    dustIM.instanceMatrix.needsUpdate = true; bactIM.instanceMatrix.needsUpdate = true;
    rbcs.update(dt);
  });
  env.mucusSpeed = () => mucusV;
  env.onEnterVp = (id) => { env.set('cilia', true); env.set('smoke', id === 'e_smoke'); };
  env.vps = {
    ep_cilia: vp([10, 6, 50], [0, 1, 0]),
    ep_clear: vp([34, 34, 62], [-4, 2, 0])
  };
  env.anchors = {
    cilia: V(6, 4.5, Z1 + 0.5), goblet: V(gob[Math.floor(gob.length / 2)].x, 0.5, gob[Math.floor(gob.length / 2)].z), mucus: V(-14, 11.5, Z1), sol: V(-24, 3, Z1 + 0.5),
    trapped: V(10, 10.5, Z1), cell: V(-6, -12, Z1 + 0.5), basement: V(14, -H - 1, Z1 + 4), direction: V(24, 11.6, Z1 - 6), basal: V(basalPos[3].x, -H + 3, Z1 + 0.5), capillary: V(-10, -H - 5.2, Z1 + 9)
  };
  env.hsRange = 160;
  return env;
}
