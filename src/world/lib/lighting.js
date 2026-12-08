import * as THREE from 'three';

// Shared asset library — lighting and atmosphere presets (new in Respiratory Expedition 1.1).
// Derived from Bloodstream Expedition's lighting (src/world/world.js): a warm hemisphere light, a camera headlamp
// that lights whatever the pupil looks at, and depth haze tinted like the fluid the pupil is in (plasma, tissue
// fluid, cytoplasm, air in the lung) instead of a black void. Version 1.0 of this app used near-black fog in every
// scene, which made structures look like models floating in space.

export const LOOKS = {
  // body-scale anatomy, shown as a specimen in a softly lit room (not inside the body)
  anatomy: { fog: 0x1c2733, density: 0.012, sky: 0xfff6ee, ground: 0x2a2026, hemi: 1.25, key: 1.5, fill: 0.55, headlamp: 0.35 },
  // inside an airway: moist pink mucosa, warm haze
  airway: { fog: 0x6a3840, density: 0.012, sky: 0xffe6e0, ground: 0x4a1a22, hemi: 1.3, key: 0.6, fill: 0.35, headlamp: 1.9 },
  // the respiratory zone: air-filled, pale pink, light scattered by thin walls
  alveolar: { fog: 0x6a4048, density: 0.009, sky: 0xffeef0, ground: 0x4a1c26, hemi: 1.35, key: 0.9, fill: 0.45, headlamp: 1.1 },
  // inside a blood vessel (Bloodstream: lung 0x4a2a33, aorta 0x470e11)
  lumen: { fog: 0x3e0e13, density: 0.03, sky: 0xffdcd2, ground: 0x3a0d12, hemi: 1.35, key: 0.5, fill: 0.3, headlamp: 1.8 },
  // capillary bed in tissue: straw-tinted tissue fluid (Bloodstream: syscap 0x4b3226)
  tissue: { fog: 0x4b3226, density: 0.012, sky: 0xffe4d6, ground: 0x3a1a12, hemi: 1.3, key: 0.7, fill: 0.35, headlamp: 1.4 },
  // inside a cell: amber cytoplasm
  cell: { fog: 0x3a2a1c, density: 0.012, sky: 0xfff0dc, ground: 0x2a1a10, hemi: 1.3, key: 0.8, fill: 0.4, headlamp: 1.2 },
  // explanatory models (molecules, magnified cross-sections): neutral studio
  studio: { fog: 0x1a2230, density: 0.008, sky: 0xf4f6ff, ground: 0x2a2a30, hemi: 1.35, key: 1.4, fill: 0.5, headlamp: 0.3 }
};

/** adds the preset's hemisphere, key and fill lights to group and returns the fog settings for makeEnv */
export function applyLook(group, name, { keyPos = [30, 50, 40] } = {}) {
  const L = LOOKS[name];
  group.add(new THREE.HemisphereLight(L.sky, L.ground, L.hemi));
  const k = new THREE.DirectionalLight(0xffffff, L.key); k.position.set(...keyPos); group.add(k);
  const f = new THREE.DirectionalLight(0xa8c4ff, L.fill); f.position.set(-keyPos[0], -keyPos[1] * 0.4, -keyPos[2]); group.add(f);
  return { fog: { color: L.fog, density: L.density }, headlamp: L.headlamp };
}

/**
 * Soft studio backdrop for body-scale models: a large sphere with a vertical gradient and a gentle glow behind the
 * subject (instead of a flat single-colour background). Not affected by fog; drawn first.
 */
export function backdrop(group, { top = 0x46505e, mid = 0x2b313b, bottom = 0x14171c, glow = 0x5a5560, radius = 400 } = {}) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTop: { value: new THREE.Color(top) }, uMid: { value: new THREE.Color(mid) }, uBot: { value: new THREE.Color(bottom) }, uGlow: { value: new THREE.Color(glow) } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 uTop, uMid, uBot, uGlow; varying vec3 vDir;
      void main(){ float y = vDir.y; vec3 c = y > 0.0 ? mix(uMid, uTop, smoothstep(0.0, 0.7, y)) : mix(uMid, uBot, smoothstep(0.0, 0.5, -y));
        c += uGlow * 0.35 * pow(max(0.0, 1.0 - length(vDir.xy * vec2(1.0, 1.6))), 2.0);
        c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; // dither: no banding
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 16), m); s.renderOrder = -10; s.frustumCulled = false; s.userData.noPick = true;
  group.add(s); return s;
}
