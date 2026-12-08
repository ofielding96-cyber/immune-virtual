# Performance

## Measured (Chromium, headless, software WebGL / SwiftShader, 1366 × 800, automatic quality = Low)

Collected by `SHOTS=0 node tests/browser/smoke.mjs`. It visits every stop in order and samples `renderer.info` and the median of 30 frame intervals.

**Software rendering runs on the CPU, so frame times here are far slower than on any GPU.** They are useful for comparing scenes, not as absolute figures.

| Stop | Draw calls | Triangles | Median frame (ms, software) |
|---|---|---|---|
| Body overview | 62 | 39 k | 19 |
| Skin (intact / cut) | 79–81 | 422–426 k | 101–106 |
| Airway lining | 25 | 242 k | 139 |
| Stomach | 16 | 28 k | 35 |
| Pathogen lab (5 stops) | 30–140 | 16–117 k | 51–58 |
| Infected tissue (2 stops) | 55–56 | 78 k | 65–72 |
| Virus in a cell (3 stops) | 14–17 | 79–82 k | 37–46 |
| Phagocyte (3 stops) | 24–27 | 19–21 k | 31–69 |
| Lymph node (3 stops) | 56–100 | 188–313 k | 31–53 |
| Antibodies (2 stops) | 14–21 | 17–18 k | 18–19 |
| Simulated town | 43 | 47 k | 59 |
| Medicines lab (5 stops) | 36–100 | 125–135 k | 42–54 |
| Biotechnology lab (3 stops) | 22–57 | 41–65 k | 41–50 |
| Garden (4 stops) | 95–452 | 4–11 k | 35–41 |

- **Bundle:** `dist/app.js` is 1.1 MB minified (Three.js plus all content). There are no other downloads: every model and texture is generated in the browser.
- **Scene changes:** a new environment is built the first time it is entered, in about 1–3 s under software rendering. Travel within an environment is a camera flight of about 1.8–3 s.

## Memory

Before this release, every visited environment stayed in GPU memory. By the end of a full expedition that was 928 geometries and 120 textures.

Now the `World` keeps only the **four most recently entered environments**. Older ones are removed from the scene and their geometries, materials and textures are disposed. They are rebuilt if visited again; `tests/browser/smoke.mjs` revisits three of them and checks there are no errors. Measured after the change:

- Peak of about 420 geometries and about 64 textures.
- At most five environments cached at any time. This is asserted in the smoke test.

## Optimisations in place

- **Automatic quality.**
  - Low quality is chosen on software renderers, mobile devices, two-core machines and small texture limits.
  - Low quality caps the pixel ratio, drops bump maps, reduces particle and cell counts, and uses 160 people in the town instead of 260.
- **Instancing and materials.**
  - Instanced meshes are used for repeated things: red blood cells, ribosomes, antigens, antibodies, colony bacteria, cells and people.
  - Materials are shared through keyed caches. The garden now shares one material per leaf type.
- **Animation.** Only the current environment updates each frame. The *Pause biology* button (B) and reduced motion stop or simplify the animation.
- **Labels.** Labels are sprites sized as a fraction of the screen height, so they stay readable without extra geometry.

## Known heavier scenes

| Scene | Cost | Why | Possible future work |
|---|---|---|---|
| Skin | about 425 k triangles | Layered cells and the cut | Merge static cells into one mesh per layer |
| Airway lining | software frame time | Many cilia with per-frame motion | Use a shader for the cilia motion |
| Garden | 452 draw calls | Every leaf is its own mesh (so each plant can be picked whole) | Instance leaves per plant |

None of these produced errors. On GPU hardware, 450 small draw calls is well within budget. They have not been measured on school laptops with integrated GPUs; see [LIMITATIONS](LIMITATIONS.md).
