import * as THREE from 'three';
import { makeEnv, vp } from '../envkit.js';
import { bioMat } from '../materials.js';
import { V, rng } from '../parts.js';
import { labelSprite, curve } from '../kit.js';
import { canvasTex } from '../lib/room.js';

// CHECKPOINT 9 – plant disease and defence (Biology only). A garden (1 unit = 1 m) with plants in beds and pots.
//   pt_disease: tomato plant with TOBACCO MOSAIC VIRUS (mosaic pattern of pale and dark green patches on the leaves) beside a
//     healthy tomato; rose with BLACK SPOT (purple-black spots, yellowing leaves, some leaves fallen) beside a healthy rose.
//   pt_deficiency: plant with APHIDS on its stems and young leaves (aphids enlarged ×3 so they can be seen); plant with
//     NITRATE deficiency (stunted, older leaves yellow); plant with MAGNESIUM deficiency (yellowing between the veins).
//   pt_defence: physical – a magnified leaf block with a waxy cuticle and cellulose cell walls, and a tree trunk with bark;
//     chemical – mint and witch hazel (antibacterial chemicals) and foxglove (poisons deter herbivores);
//     mechanical – a rose stem with thorns, a hairy leaf, a mimosa that folds its leaves when touched (Controls: touch), and
//     white dead-nettle (mimics a stinging nettle).
// Leaf patterns are drawn textures based on typical symptoms; plants are stylised.

function leafTex(kind, seed = 1) {
  const rand = rng(seed);
  return canvasTex(256, 256, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    const base = { healthy: '#3f7a2e', tmv: '#4a8a34', blackspot: '#3f7a2e', mg: '#b8c43a', nitrate: '#c8c860', hairy: '#5a8a48', nettle: '#3a6a2e', mint: '#4a9a40', light: '#4a8a3a' }[kind] || '#3f7a2e';
    x.fillStyle = base; x.beginPath(); x.moveTo(w / 2, 4); x.bezierCurveTo(w * 0.98, h * 0.3, w * 0.86, h * 0.8, w / 2, h - 4); x.bezierCurveTo(w * 0.14, h * 0.8, w * 0.02, h * 0.3, w / 2, 4); x.fill();
    x.save(); x.clip();
    if (kind === 'tmv') for (let i = 0; i < 26; i++) { x.fillStyle = rand() < 0.5 ? 'rgba(210,220,120,0.75)' : 'rgba(30,80,20,0.55)'; x.beginPath(); x.ellipse(rand() * w, rand() * h, 14 + rand() * 30, 10 + rand() * 22, rand() * 3, 0, 7); x.fill(); }
    if (kind === 'blackspot') { x.fillStyle = 'rgba(220,200,60,0.45)'; x.fillRect(0, h * 0.55, w, h); for (let i = 0; i < 9; i++) { const cx = rand() * w, cy = rand() * h; x.fillStyle = 'rgba(230,210,70,0.7)'; x.beginPath(); x.arc(cx, cy, 16, 0, 7); x.fill(); x.fillStyle = '#1e1020'; x.beginPath(); for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283, r = 8 + rand() * 5; x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } x.fill(); } }
    const veinCol = kind === 'mg' ? '#2f6a24' : 'rgba(200,230,160,0.7)';
    x.strokeStyle = veinCol; x.lineWidth = kind === 'mg' ? 9 : 3; x.beginPath(); x.moveTo(w / 2, 6); x.lineTo(w / 2, h - 6); x.stroke();
    x.lineWidth = kind === 'mg' ? 7 : 2; for (let k = 1; k < 7; k++) { const y = h * k / 7.5; x.beginPath(); x.moveTo(w / 2, y + 10); x.lineTo(w * 0.12, y - 14); x.moveTo(w / 2, y + 10); x.lineTo(w * 0.88, y - 14); x.stroke(); }
    if (kind === 'hairy' || kind === 'nettle') { x.strokeStyle = 'rgba(240,250,230,0.8)'; x.lineWidth = 1; for (let i = 0; i < 300; i++) { const px = rand() * w, py = rand() * h; x.beginPath(); x.moveTo(px, py); x.lineTo(px + 3, py - 3); x.stroke(); } }
    x.restore();
  });
}

export function buildPlant(ctx) {
  const { low } = ctx, rand = rng(121);
  const env = makeEnv('plant', { unitUm: null, radius: 14, params: { labels: true, play: true, touch: false } });
  const G = env.group; env.fog = { color: 0xcfe0ea, density: 0.012 }; env.headlamp = 0;
  G.add(new THREE.HemisphereLight(0xf4f8ff, 0x6a6040, 1.6));
  const sun = new THREE.DirectionalLight(0xfff0d0, 1.5); sun.position.set(6, 12, 8); G.add(sun);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(80, 24, 12), new THREE.MeshBasicMaterial({ color: 0xc8e0f4, side: THREE.BackSide, fog: false })); sky.userData.noPick = true; G.add(sky);
  const grass = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.MeshStandardMaterial({ color: 0x6a9a4a, roughness: 1 })); grass.rotation.x = -Math.PI / 2; grass.userData.noPick = true; G.add(grass);
  const soilM = new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 1 });
  const bed = (x, z, w, d) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.2, d), soilM); b.position.set(x, 0.1, z); b.userData.pick = 'soil (plants absorb mineral ions from it)'; G.add(b); };
  bed(-2.5, -1.5, 3.4, 1.4); bed(2.5, -1.5, 3.4, 1.4); bed(7.4, -1.0, 3.0, 2.4);
  const labs = []; const lab = (t, p, px = 0.026) => { const s = labelSprite(t, { font: 22, px }); s.position.copy(p); G.add(s); labs.push(s); return s; };
  const stemM = bioMat({ color: 0x4a7a32, roughness: 0.7, key: 'pt-stem' });
  const leafG = new THREE.PlaneGeometry(1, 1); leafG.translate(0, 0.5, 0);
  const TEX = {};
  const texOf = (k) => TEX[k] || (TEX[k] = leafTex(k, k.length * 7));
  const LM = {}; // one material per leaf kind, shared by every leaf of that kind
  const leafMat = (k) => LM[k] || (LM[k] = new THREE.MeshStandardMaterial({ map: texOf(k), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.7 }));
  /** a stylised plant: stem + alternate leaves; returns { g, leaves } */
  const plant = (x, z, { h = 0.8, n = 14, leaf = 'healthy', oldLeaf = null, size = 0.24, pick, fruit = null, flower = null, droop = 0 }) => {
    const g = new THREE.Group(); g.position.set(x, 0.2, z); G.add(g);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.016, h, 8), stemM); st.position.y = h / 2; g.add(st);
    const leaves = [];
    for (let i = 0; i < n; i++) {
      const y = 0.08 + i / n * h * 0.9, a = i * 2.4, old = i < n * 0.35;
      const m = new THREE.Mesh(leafG, leafMat(old && oldLeaf ? oldLeaf : leaf)); m.scale.set(size * 0.7, size, 1);
      m.position.set(0, y, 0); m.rotation.set(0, a, 0); m.rotateX(-1.25 - droop * 0.4 - (old ? 0.2 : 0)); g.add(m); leaves.push(m);
    }
    if (fruit) for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.035, 14, 10), bioMat({ color: fruit, roughness: 0.35, key: 'pt-fruit' + fruit })); f.position.set(Math.cos(i * 1.7) * 0.07, h * (0.45 + i * 0.1), Math.sin(i * 1.7) * 0.07); g.add(f); }
    if (flower) { const fl = new THREE.Group(); for (let k = 0; k < 9; k++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 6), bioMat({ color: flower, roughness: 0.5, key: 'pt-fl' + flower })); p.scale.set(1, 0.5, 0.7); p.position.set(Math.cos(k * 2.4) * 0.018, (k % 3) * 0.01, Math.sin(k * 2.4) * 0.018); p.rotation.y = k; fl.add(p); } fl.position.y = h + 0.02; g.add(fl); }
    g.traverse(o => { if (o.isMesh) o.userData.pick = pick; });
    return { g, leaves };
  };
  // ================================================================ pt_disease (left bed)
  plant(-3.6, -1.5, { leaf: 'healthy', fruit: 0xd83a2a, pick: 'healthy tomato plant' });
  const tmv = plant(-2.8, -1.5, { leaf: 'tmv', fruit: 0xd86a2a, h: 0.65, pick: 'tomato plant with tobacco mosaic virus (mosaic pattern on leaves)' });
  plant(-2.0, -1.5, { leaf: 'healthy', flower: 0xe84a6a, h: 0.7, pick: 'healthy rose' });
  const bs = plant(-1.2, -1.5, { leaf: 'blackspot', flower: 0xe84a6a, h: 0.7, n: 7, pick: 'rose with black spot (fungal disease)' });
  // fallen leaves under the black-spot rose
  for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(leafG, leafMat('blackspot')); m.scale.set(0.11, 0.15, 1); m.rotation.x = -Math.PI / 2; m.rotation.z = rand() * 6; m.position.set(-1.2 + (rand() - 0.5) * 0.4, 0.205, -1.5 + (rand() - 0.5) * 0.4); m.userData.pick = 'rose with black spot (leaves drop early)'; G.add(m); }
  lab('Healthy tomato', V(-3.6, 1.25, -1.5)); lab('Tobacco mosaic virus', V(-2.8, 1.1, -1.5)); lab('Healthy rose', V(-2.0, 1.15, -1.5)); lab('Rose black spot', V(-1.2, 1.15, -1.5));
  void tmv; void bs;
  // ================================================================ pt_deficiency (right bed)
  const aph = plant(1.4, -1.5, { leaf: 'light', h: 0.75, droop: 0.6, pick: 'plant infested with aphids' });
  const AN = low ? 40 : 80, aphids = new THREE.InstancedMesh(new THREE.SphereGeometry(0.013, 8, 6), bioMat({ color: 0xd8e060, roughness: 0.5, rimStrength: 0.4, key: 'pt-aphid' }), AN); aphids.userData.pick = 'aphids (insects that feed on phloem sap; enlarged ×3)'; G.add(aphids);
  { const M = new THREE.Matrix4(); for (let i = 0; i < AN; i++) { const y = 0.45 + rand() * 0.5, a = rand() * 6.28; M.compose(V(1.4 + Math.cos(a) * 0.016, 0.2 + y, -1.5 + Math.sin(a) * 0.016), new THREE.Quaternion(), V(1.4, 0.9, 1)); aphids.setMatrixAt(i, M); } }
  void aph;
  plant(2.5, -1.5, { leaf: 'healthy', h: 0.32, n: 6, oldLeaf: 'nitrate', size: 0.16, pick: 'plant with nitrate deficiency (stunted growth, older leaves yellow)' });
  plant(3.6, -1.5, { leaf: 'mg', oldLeaf: 'mg', h: 0.75, pick: 'plant with magnesium deficiency (yellow between the veins: chlorosis)' });
  lab('Aphids', V(1.4, 1.2, -1.5)); lab('Nitrate deficiency', V(2.5, 0.8, -1.5)); lab('Magnesium deficiency', V(3.6, 1.2, -1.5));
  // ================================================================ pt_defence (far right)
  // physical: magnified leaf block with a waxy cuticle and cellulose walls (×400, on a stand)
  const LB = new THREE.Group(); LB.position.set(6.2, 1.0, -0.1); G.add(LB);
  const standM = new THREE.MeshStandardMaterial({ color: 0x40464c, roughness: 0.5 });
  const st1 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.8, 12), standM); st1.position.set(6.2, 0.4, -0.1); st1.userData.noPick = true; G.add(st1);
  const cut = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.025, 0.36), new THREE.MeshPhysicalMaterial({ color: 0xe8f4c8, roughness: 0.1, clearcoat: 1, transparent: true, opacity: 0.85 })); cut.position.y = 0.13; cut.userData.pick = 'waxy cuticle (physical barrier on the leaf surface)'; LB.add(cut);
  const cellsG = new THREE.BoxGeometry(0.06, 0.1, 0.06), wallM = bioMat({ color: 0x7ab048, roughness: 0.6, key: 'pt-cells' });
  const cim = new THREE.InstancedMesh(cellsG, wallM, 48); cim.userData.pick = 'cells with cellulose cell walls (physical barrier)';
  { const M = new THREE.Matrix4(); let k = 0; for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) { M.compose(V(-0.21 + i * 0.062, 0.065, -0.155 + j * 0.062), new THREE.Quaternion(), V(1, 1, 1)); cim.setMatrixAt(k++, M); } }
  LB.add(cim);
  const lower = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.36), bioMat({ color: 0x9ac868, roughness: 0.7, key: 'pt-meso' })); lower.position.y = -0.05; lower.userData.pick = 'leaf tissue'; LB.add(lower);
  lab('Waxy cuticle and cell walls (leaf magnified)', V(6.2, 1.4, -0.1));
  // tree trunk with bark
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 3, 24), bioMat({ color: 0x5a4632, roughness: 0.95, mottle: 0.7, mottleScale: 18, key: 'pt-bark' })); trunk.position.set(10.2, 1.5, -4.5); trunk.userData.pick = 'tree bark (layers of dead cells; falls off, taking pathogens with it)'; G.add(trunk);
  const crown = new THREE.Mesh(new THREE.SphereGeometry(1.4, 20, 14), bioMat({ color: 0x4a7a32, roughness: 0.9, mottle: 0.5, mottleScale: 3, key: 'pt-crown' })); crown.position.set(10.2, 3.6, -4.5); crown.userData.pick = 'tree'; G.add(crown);
  lab('Bark', V(10.2, 1.9, -4.1));
  // chemical
  plant(6.6, -1.5, { leaf: 'mint', h: 0.45, n: 14, size: 0.13, pick: 'mint (makes antibacterial chemicals)' });
  plant(7.4, -1.8, { leaf: 'healthy', h: 1.0, n: 8, size: 0.13, pick: 'witch hazel (makes antibacterial chemicals)' });
  const fox = plant(8.2, -1.5, { leaf: 'healthy', h: 0.9, n: 6, size: 0.18, pick: 'foxglove (contains poisons that deter herbivores)' });
  for (let k = 0; k < 12; k++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.009, 0.05, 10, 1, true), bioMat({ color: 0xb05ab8, roughness: 0.5, side: THREE.DoubleSide, key: 'pt-fox' })); const a = k * 2.4; b.position.set(Math.cos(a) * 0.025, 0.6 + k * 0.025, Math.sin(a) * 0.025); b.rotation.set(Math.cos(a) * 1.2, 0, -Math.sin(a) * 1.2); b.userData.pick = 'foxglove (contains poisons that deter herbivores)'; fox.g.add(b); }
  lab('Mint', V(6.6, 0.85, -1.5)); lab('Witch hazel', V(7.4, 1.4, -1.8)); lab('Foxglove', V(8.2, 1.4, -1.5));
  // mechanical
  const rose = new THREE.Group(); rose.position.set(6.4, 0.2, -0.9); G.add(rose);
  const rs = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.8, 8), stemM); rs.position.y = 0.4; rose.add(rs);
  for (let k = 0; k < 10; k++) { const th = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.035, 6), bioMat({ color: 0xa86a4a, key: 'pt-thorn' })); const a = k * 2.2; th.position.set(Math.cos(a) * 0.02, 0.1 + k * 0.065, Math.sin(a) * 0.02); th.rotation.set(Math.sin(a) * 1.4, 0, -Math.cos(a) * 1.4); rose.add(th); }
  rose.traverse(o => { if (o.isMesh) o.userData.pick = 'rose stem with thorns (deter animals)'; });
  plant(7.0, -0.6, { leaf: 'hairy', h: 0.5, n: 8, size: 0.14, pick: 'plant with hairy leaves (hairs deter animals)' });
  // mimosa: leaflets fold when touched
  const mim = new THREE.Group(); mim.position.set(7.8, 0.2, -0.5); G.add(mim);
  const ms = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.45, 8), stemM); ms.position.y = 0.22; mim.add(ms);
  const leaflets = [];
  for (let b = 0; b < 4; b++) { const br = new THREE.Group(); br.position.y = 0.2 + b * 0.07; br.rotation.y = b * 1.6; mim.add(br);
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.22, 5), stemM); r.rotation.z = Math.PI / 2; r.position.x = 0.11; br.add(r);
    for (let k = 0; k < 9; k++) for (const s of [-1, 1]) { const lf = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 0.035), new THREE.MeshStandardMaterial({ color: 0x5a9a40, side: THREE.DoubleSide, roughness: 0.7 })); lf.geometry.translate(0, 0.0175, 0); const pv = new THREE.Group(); pv.position.set(0.03 + k * 0.021, 0, 0); pv.add(lf); br.add(pv); leaflets.push({ pv, s }); } }
  mim.traverse(o => { if (o.isMesh) o.userData.pick = 'mimosa (leaves fold and droop when touched)'; });
  plant(8.6, -0.5, { leaf: 'nettle', h: 0.55, n: 8, size: 0.15, flower: 0xf4f4f0, pick: 'white dead-nettle (mimicry: looks like a stinging nettle)' });
  lab('Thorns', V(6.4, 1.15, -0.9)); lab('Hairy leaves', V(7.0, 0.85, -0.6)); lab('Mimosa: touch it in Controls', V(7.8, 0.85, -0.5)); lab('White dead-nettle (mimicry)', V(8.6, 0.95, -0.5));
  // diagnosis kit / manual on a small table
  const tbl = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.04, 0.5), new THREE.MeshStandardMaterial({ color: 0xb8a078, roughness: 0.7 })); tbl.position.set(0, 0.75, 0.6); G.add(tbl);
  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.75, 0.05), new THREE.MeshStandardMaterial({ color: 0x4a5560 })); tl.position.set(0, 0.375, 0.6); G.add(tl);
  const book = canvasTex(512, 320, (x, w, h) => { x.fillStyle = '#2f5a3a'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = 'bold 36px Georgia, serif'; x.fillText('Gardening manual', 24, 60); x.font = '24px Georgia, serif'; ['Signs: stunted growth · spots · rot', 'growths · malformed stems or leaves', 'discolouration · pests', 'Lab ID · antibody test kits'].forEach((t, i) => x.fillText(t, 24, 120 + i * 44)); });
  const bk = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.24), [0, 0, new THREE.MeshBasicMaterial({ map: book, toneMapped: false }), 0, 0, 0].map(m => m || new THREE.MeshStandardMaterial({ color: 0x2f5a3a }))); bk.position.set(-0.15, 0.785, 0.6); G.add(bk);
  const kit = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.1), new THREE.MeshStandardMaterial({ color: 0xf0f0f0 })); kit.position.set(0.2, 0.795, 0.6); G.add(kit);
  [tbl, tl, bk, kit].forEach(o => { o.userData.pick = 'identifying plant disease: manual, lab, test kits with monoclonal antibodies'; });
  lab('Diagnosis: manual, lab or test kit', V(0, 1.1, 0.6));
  // ================================================================ animation
  let touchT = 99;
  env.onSet.touch = (v) => { if (v) touchT = 0; };
  env.updaters.push((dt, t) => {
    touchT += dt;
    const fold = touchT < 1 ? touchT : touchT < 6 ? 1 : Math.max(0, 1 - (touchT - 6) / 4);
    if (touchT > 10 && env.params.touch) env.params.touch = false;
    leaflets.forEach(({ pv, s }) => { pv.rotation.x = s * (1.3 - 1.2 * fold) ; pv.rotation.z = -0.4 * fold; });
    G.children.forEach(o => { if (o.isGroup && o.position.y === 0.2) o.rotation.z = 0.015 * Math.sin(t * 0.8 + o.position.x); });
  });
  env.onSet.labels = (v) => labs.forEach(s => { s.visible = !!v; });
  env.warm = (secs) => { for (let k = 0; k < secs * 30; k++) env.update(1 / 30, k / 30); };
  env.vps = {
    pt_garden: vp([2.5, 2.4, 4.6], [2.5, 0.6, -1.2]),
    pt_disease: vp([-2.4, 1.55, 0.3], [-2.4, 0.55, -1.5]),
    pt_deficiency: vp([2.5, 1.55, 0.3], [2.5, 0.55, -1.5]),
    pt_defence: vp([7.5, 1.7, 1.5], [7.5, 0.6, -1.0])
  };
  env.anchors = { signs: V(0, 1.25, 0.6), tmv: V(-2.8, 0.95, -1.4), blackspot: V(-1.2, 0.95, -1.4), aphids: V(1.4, 1.05, -1.4), nitrate: V(2.5, 0.65, -1.4), magnesium: V(3.6, 1.0, -1.4),
    cuticle: V(6.2, 1.25, -0.1), chemicals: V(7.4, 1.3, -1.7), thorns: V(6.4, 1.0, -0.85) };
  env.hsRange = 14;
  return env;
}
