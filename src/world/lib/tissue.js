import * as THREE from 'three';
import { bioMat } from '../materials.js';

// Shared asset library — tissue surface materials (new in Respiratory Expedition 1.1).
// SDF surfaces have no UVs, so detail is generated in world space in the fragment shader.

const CELLULAR = `
  vec3 h33(vec3 p){ p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return fract(sin(p) * 43758.5453); }
  // F2 − F1 of 3D cellular (Worley) noise: ≈ 0 on the borders between cells
  float cellEdge(vec3 p){ vec3 i = floor(p), f = fract(p); float f1 = 9.0, f2 = 9.0;
    for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec3 g = vec3(float(x), float(y), float(z)), o = h33(i + g) * 0.85 + 0.075; float d = length(g + o - f);
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d; }
    return f2 - f1; }`;

/**
 * Alveolar wall: pale pink septum with a dense capillary net. The net is a world-space cellular pattern whose
 * mesh size (spacing, world units) matches the 3D capillaries built for the featured alveolus, so distant
 * walls and the detailed foreground read as the same tissue. The pattern is antialiased and fades to the
 * average tissue colour when it becomes too fine to see (no shimmering at a distance).
 * detail: true → the geometry has an aDet attribute (1 where real 3D capillaries and vertex colours are
 * used instead of the pattern, 0 where the pattern applies).
 */
export function alveolarWallMat({ spacing = 2.2, width = 0.3, capillary = 0xc8626e, gap = 0xe8b8bc, detail = false } = {}) {
  const m = bioMat({ color: 0xffffff, roughness: 0.6, mottle: 0.1, rimStrength: 0.26, rim: 0xffe2e4, vertexColors: detail, side: THREE.FrontSide });
  const prev = m.onBeforeCompile;
  const U = { uSpacing: { value: spacing }, uWidth: { value: width }, uCap: { value: new THREE.Color(capillary) }, uGap: { value: new THREE.Color(gap) } };
  m.onBeforeCompile = (sh) => {
    prev(sh); Object.assign(sh.uniforms, U);
    if (detail) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aDet; varying float vDet;').replace('#include <project_vertex>', '#include <project_vertex>\nvDet = aDet;');
    sh.fragmentShader = sh.fragmentShader
      .replace('uniform vec3 uRimColor;', `uniform float uSpacing; uniform float uWidth; uniform vec3 uCap; uniform vec3 uGap;${detail ? ' varying float vDet;' : ''}\n${CELLULAR}\nuniform vec3 uRimColor;`)
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        float ce = cellEdge(vWPos / uSpacing), fw = fwidth(ce) * 1.2;
        float capF = 1.0 - smoothstep(uWidth - fw, uWidth + fw, ce);
        float far = smoothstep(0.06, 0.22, fw);
        vec3 pat = mix(mix(uGap, uCap, capF), mix(uGap, uCap, 0.5), far);
        // gentle shading: the middle of each gap between capillaries is slightly deeper
        pat *= 0.93 + 0.07 * smoothstep(0.0, 0.6, ce) * (1.0 - far);
        ${detail ? 'diffuseColor.rgb = mix(pat, diffuseColor.rgb, vDet);' : 'diffuseColor.rgb *= pat;'}`);
  };
  m.customProgramCacheKey = () => 'alvwall' + (detail ? 'd' : '');
  return m;
}

/**
 * "Glass" body outline: almost invisible face-on, a soft skin-coloured rim at the silhouette. Shows where the
 * organs sit in the body without washing them out (version 1.0 used a uniformly translucent skin).
 */
export function ghostMat(color = 0xf0c8a8, { face = 0.03, edge = 0.5 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, transparent: true, depthWrite: false, side: THREE.FrontSide });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
      float gRim = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 1.6);
      diffuseColor.a = mix(${face.toFixed(3)}, ${edge.toFixed(3)}, gRim);
      outgoingLight += vec3(0.25, 0.18, 0.14) * gRim;
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'ghost';
  return m;
}

/**
 * Lung surface (pleura): pink, with the faint polygonal outlines of secondary lobules (≈ 1–2 cm) and sparse dark
 * specks, as on a real lung specimen. spacing is the lobule size in world units.
 */
export function lungSurfaceMat(color = 0xe8a4a4, { spacing = 0.17 } = {}) {
  const m = bioMat({ color, roughness: 0.5, mottle: 0.28, mottleScale: 3, rimStrength: 0.22, rim: 0xffe0e0 });
  const prev = m.onBeforeCompile, U = { uSp: { value: spacing } };
  m.onBeforeCompile = (sh) => {
    prev(sh); Object.assign(sh.uniforms, U);
    sh.fragmentShader = sh.fragmentShader
      .replace('uniform vec3 uRimColor;', `uniform float uSp;\n${CELLULAR}\nuniform vec3 uRimColor;`)
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        float le = cellEdge(vWPos / uSp), lfw = fwidth(le);
        diffuseColor.rgb *= 1.0 - 0.16 * (1.0 - smoothstep(0.04 - lfw, 0.08 + lfw, le));
        float sp = cellEdge(vWPos / (uSp * 0.37) + 17.0);
        diffuseColor.rgb *= 1.0 - 0.35 * step(0.9, 1.0 - sp) * step(0.6, fract(sin(dot(floor(vWPos / (uSp * 0.37)), vec3(12.9, 78.2, 37.7))) * 4375.5));`);
  };
  m.customProgramCacheKey = () => 'lungsurf';
  return m;
}
