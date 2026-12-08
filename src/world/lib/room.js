import * as THREE from 'three';
import { V } from '../parts.js';
import { floorTexture, wallTexture, signTexture } from '../textures.js';

// Shared asset library – a simple school laboratory room (1 unit = 1 m): floor, three walls, a ceiling with light
// panels, soft daylight and a sign on the back wall. Used by the pathogen lab, medicines lab and biotechnology lab.
export function labRoom(G, { W = 5, D = 4, H = 3, title = 'Laboratory', sub = '', q = 1, wall = 0xdfe9ee, floor = 0xd8e4ea } = {}) {
  G.add(new THREE.HemisphereLight(0xeef6ff, 0x6a7078, 1.6));
  const sun = new THREE.DirectionalLight(0xfff4e0, 1.3); sun.position.set(-3, 7, 5); G.add(sun);
  const ft = floorTexture(q >= 1 ? 512 : 256); ft.repeat.set(W, D);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, D * 2), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.8, color: floor })); fl.rotation.x = -Math.PI / 2; fl.userData.noPick = true; G.add(fl);
  const wt = wallTexture(); wt.repeat.set(4, 1);
  const wm = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.9, color: wall, emissive: 0x3a4652, emissiveIntensity: 0.4 });
  [[0, H / 2, -D, 0, W * 2], [-W, H / 2, 0, Math.PI / 2, D * 2], [W, H / 2, 0, -Math.PI / 2, D * 2]].forEach(([x, y, z, r, w]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, H), wm); m.position.set(x, y, z); m.rotation.y = r; m.userData.noPick = true; G.add(m); });
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, D * 2), new THREE.MeshStandardMaterial({ color: 0xeef2f4, roughness: 0.95, emissive: 0x8a96a0, emissiveIntensity: 0.35 })); ceil.rotation.x = Math.PI / 2; ceil.position.y = H; ceil.userData.noPick = true; G.add(ceil);
  [-W * 0.5, 0, W * 0.5].forEach(x => { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.45), new THREE.MeshBasicMaterial({ color: 0xe6ecf2 })); p.rotation.x = Math.PI / 2; p.position.set(x, H - 0.01, -1); p.userData.noPick = true; G.add(p); });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.8), new THREE.MeshBasicMaterial({ map: signTexture(title, sub), toneMapped: false })); sign.position.set(0, H - 0.45, -D + 0.02); sign.userData.noPick = true; G.add(sign);
  return { W, D, H };
}

/** a bench (table top on four legs) at x, z with top height h */
export function bench(G, x, z, { w = 1.8, d = 0.7, h = 0.9, color = 0xb8a078, pick = 'lab bench' } = {}) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), new THREE.MeshStandardMaterial({ color, roughness: 0.7 })); top.position.y = h; g.add(top);
  const lm = new THREE.MeshStandardMaterial({ color: 0x4a5560, roughness: 0.5, metalness: 0.3 });
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, h, 0.05), lm); l.position.set(a * (w / 2 - 0.06), h / 2, b * (d / 2 - 0.06)); g.add(l); });
  g.traverse(o => { if (o.isMesh) o.userData.pick = pick; });
  G.add(g); return g;
}

/** a flat panel showing a canvas texture (for posters, screens, scale bars) */
export function panel(G, tex, w, h, pos, ry = 0, pick = null) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true }));
  m.position.copy(pos); m.rotation.y = ry; if (pick) m.userData.pick = pick; else m.userData.noPick = true; G.add(m); return m;
}

/** canvas texture helper: draw(ctx, w, h) */
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData = { c, draw }; return t;
}
/** redraw a canvasTex with a new draw function */
export function redraw(t, draw) { const c = t.userData.c; draw(c.getContext('2d'), c.width, c.height); t.needsUpdate = true; }

/** a scale bar card: bar of barPx pixels labelled `label`, plus a magnification line */
export function scaleCard(label, mag, frac = 0.5) {
  return canvasTex(512, 160, (x, w, h) => {
    x.fillStyle = 'rgba(8,19,29,0.88)'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#ffffff'; x.fillRect(30, 50, (w - 60) * frac, 14); x.fillRect(30, 40, 4, 34); x.fillRect(30 + (w - 60) * frac - 4, 40, 4, 34);
    x.font = 'bold 34px "Segoe UI", Arial, sans-serif'; x.fillText(label, 30, 118);
    x.fillStyle = '#ffd166'; x.font = '26px "Segoe UI", Arial, sans-serif'; x.fillText(mag, 30, 150);
  });
}
export { V };
