import * as THREE from 'three';
import { glowTexture } from './textures.js';
import { bioUniforms } from './materials.js';
import { buildSkin } from './envs/skin.js';
import { buildPhago } from './envs/phago.js';
import { buildAntibody } from './envs/antibody.js';
import { buildBody } from './envs/body.js';
import { buildPathlab } from './envs/pathlab.js';
import { buildInfection } from './envs/infection.js';
import { buildVirus } from './envs/virus.js';
import { buildLymph } from './envs/lymph.js';
import { buildPopulation } from './envs/population.js';
import { buildMedlab } from './envs/medlab.js';
import { buildMab } from './envs/mab.js';
import { buildPlant } from './envs/plant.js';
import { buildEpithelium } from './envs/epithelium.js';
import { setFlowCamera } from './kit.js';

export const QUALITY = {
  high: { q: 1, pixelRatio: 1.5 },
  low: { q: 0.45, pixelRatio: 0.85 }
};

const BUILDERS = {
  body: buildBody, skin: buildSkin, epithelium: buildEpithelium, pathlab: buildPathlab, infection: buildInfection, virus: buildVirus, lymph: buildLymph, population: buildPopulation, medlab: buildMedlab, mab: buildMab, plant: buildPlant, phago: buildPhago, antibody: buildAntibody
};
export const ENV_IDS = Object.keys(BUILDERS);
// distance (world units) within which hotspot markers are shown, per environment (an env may also set env.hsRange)
const HS_RANGE = {};

/**
 * Holds the environments. Only the current one is visible; others are built on first visit (so loading is quick on
 * school laptops) and cached. To keep GPU memory bounded on long expeditions, only the MAX_CACHED most recently entered
 * environments are kept: older ones are removed and their GPU resources released (they are rebuilt if visited again).
 * Shared materials and textures that are released are simply uploaded again by three.js the next time they are drawn.
 */
const MAX_CACHED = 4;
export class World {
  constructor(scene, camera, renderer, qualityName = 'high') {
    this.scene = scene; this.camera = camera; this.renderer = renderer; setFlowCamera(camera);
    this.qualityName = qualityName; this.q = QUALITY[qualityName].q;
    this.envs = {}; this.current = null; this.bioPaused = false; this.recent = [];
    this.glow = glowTexture(64);
    this.clip = new THREE.Plane(new THREE.Vector3(0, 0, -1), 1000);
    renderer.localClippingEnabled = true;
    scene.fog = new THREE.FogExp2(0x101820, 0.01);
    scene.background = new THREE.Color(0x101820);
    this.ray = new THREE.Raycaster();
    this.headlamp = new THREE.PointLight(0xfff4ea, 0.6, 40, 1.2); camera.add(this.headlamp);
  }
  get low() { return this.qualityName === 'low'; }

  async build(progress = () => {}) {
    progress(0.3, 'Building the body model…');
    await new Promise(r => requestAnimationFrame(r));
    this.get(this.firstEnv || 'body');
    progress(0.8, 'Preparing the expedition…');
  }

  get(id) {
    if (!this.envs[id]) {
      const env = BUILDERS[id]({ q: this.q, glow: this.glow, clip: this.clip, low: this.low, camera: this.camera });
      // V1.1 LOD: on Low quality, per-pixel bump mapping is dropped everywhere (colour textures stay), which roughly
      // doubles the frame rate of the textured tissue scenes under software rendering
      if (this.low) env.group.traverse(o => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; ms.forEach(m => { if (m.bumpMap) { m.bumpMap = null; m.needsUpdate = true; } }); });
      env.group.visible = false; this.scene.add(env.group);
      if (!env.hsRange && HS_RANGE[id]) env.hsRange = HS_RANGE[id];
      env.pickables = []; env.group.traverse(o => { if ((o.isMesh || o.isInstancedMesh) && !o.userData.noPick) env.pickables.push(o); });
      this.envs[id] = env;
    }
    return this.envs[id];
  }

  enter(id) {
    const env = this.get(id);
    if (this.current === env) return env;
    if (this.current) { this.current.group.visible = false; this.headlamp.distance = 40; this.headlamp.decay = 1.2; }
    env.group.visible = true; this.current = env;
    this.recent = [id, ...this.recent.filter(x => x !== id)];
    this.evict();
    this.scene.fog.color.setHex(env.fog.color); this.scene.fog.density = env.fog.density;
    this.scene.background.setHex(env.fog.color);
    this.headlamp.intensity = env.walk ? 0 : (env.headlamp ?? 0.6);
    if (env.onEnter) env.onEnter();
    return env;
  }

  /** release environments beyond the most recent MAX_CACHED (never the current one) */
  evict() {
    for (const id of Object.keys(this.envs)) {
      const env = this.envs[id];
      if (env === this.current) continue;
      const rank = this.recent.indexOf(id);
      if (rank >= 0 && rank < MAX_CACHED) continue;
      this.scene.remove(env.group);
      const seen = new Set();
      const free = (x) => { if (x && !seen.has(x) && x.dispose) { seen.add(x); x.dispose(); } };
      env.group.traverse(o => {
        free(o.geometry);
        const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        ms.forEach(m => { Object.values(m).forEach(v => { if (v && v.isTexture && v !== this.glow) free(v); }); free(m); });
      });
      if (env.dispose) env.dispose();
      delete this.envs[id];
    }
  }

  /** identify what is under a screen point (NDC). Returns { id, point, object } or null */
  pick(ndc) {
    const env = this.current; if (!env) return null;
    this.ray.setFromCamera(ndc, this.camera);
    const hits = this.ray.intersectObjects(env.pickables, false);
    for (const h of hits) {
      let o = h.object; if (!o.visible) continue;
      let vis = true; for (let p = o; p; p = p.parent) if (!p.visible) { vis = false; break; }
      if (!vis) continue;
      // clipped (cut-away) parts cannot be clicked
      if (o.material && o.material.clippingPlanes && o.material.clippingPlanes.some(pl => pl.distanceToPoint(h.point) < 0)) continue;
      const id = o.userData.pick || o.parent?.userData.pick;
      const station = o.userData.station;
      if (id || station) return { id, station, point: h.point, object: o, distance: h.distance };
    }
    return null;
  }

  update(dt, t) {
    if (!this.current) return;
    // environments spanning several scales (the airways) adjust haze and headlamp to where the camera is
    if (this.current.live) this.current.live(this.camera.position, this.scene.fog, this.headlamp);
    bioUniforms.uTime.value = t;
    if (!this.bioPaused || this.current.walk) this.current.update(dt, t);
  }
}
