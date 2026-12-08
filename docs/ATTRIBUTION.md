# Attribution

## Software

| Component | Version | Licence | Use |
|---|---|---|---|
| [Three.js](https://threejs.org/) | 0.187.0 | MIT | 3D rendering; bundled into `dist/app.js` (includes `BufferGeometryUtils` from the Three.js examples, MIT) |
| [esbuild](https://esbuild.github.io/) | 0.28 | MIT | Build tool only (not shipped) |
| [Playwright](https://playwright.dev/) | pre-installed | Apache-2.0 | Browser tests only (not shipped) |

Three.js licence: Copyright © 2010–2026 three.js authors. Permission is granted under the MIT licence; see `node_modules/three/LICENSE`.

## Content

- **Teaching content.** All text, questions, models, textures and diagrams were written or generated for this project, and are released under MIT with the code.
- **Models and textures.** Every 3D model and texture is generated procedurally in the browser. There are no third-party images, fonts, sounds or models.
- **Fonts.** The system font stack is used (no web fonts).
- **Sounds.** Ambient sounds are synthesised with the Web Audio API.
- **Specification.** Content is aligned to the AQA GCSE Biology (8461) specification, Topic 4.3. AQA is a registered trademark of AQA Education. This project is independent and is not endorsed by AQA. Specification wording is paraphrased; spec references are given for teachers.
- **Scientific background.** Common GCSE textbook descriptions of infection, immunity, vaccination, antibiotic resistance and drug development. Model parameters were tuned to the shapes these sources describe (see [SCIENTIFIC_DESIGN](SCIENTIFIC_DESIGN.md)). No data from any study is reproduced.

## Images not included

No photographs or micrographs are included. If a school wants to add some:

- Use openly licensed sources such as Wikimedia Commons (CC BY or CC BY-SA), the CDC Public Health Image Library (public domain), or NIAID on Flickr (CC BY).
- Record the author, licence and source URL in this file.
