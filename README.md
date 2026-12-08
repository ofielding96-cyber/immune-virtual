# Immune Expedition: Defenders of the Body

**Follow an infection. Witness the immune response. Discover how medicine fights disease.**

The sixth Biology Expedition: an immersive 3D virtual expedition for **AQA GCSE Biology (8461), Topic 4.3 Infection and response**, with a KS3 introduction and an Advanced enrichment pathway. It runs entirely in the browser: no server, accounts, tracking or paid services. It is ready for GitHub Pages.

## Start

- **Online:** open `index.html` from a static host (GitHub Pages, a school web server, or `npm run serve`).
- **Offline:** download the release ZIP, unzip it and open `index.html`. Some browsers limit downloads (journal export) from `file://` pages. If that happens, use a local server.
- Needs WebGL (any current Chrome, Edge, Firefox or Safari). Without WebGL the app shows a clear message and what to try.

## What is in it

**9 checkpoints, 36 stops and 13 environments,** from the whole body down to single antibody molecules, and out to a whole town:

| # | Checkpoint | Environments | Spec |
|---|---|---|---|
| 1 | Breaching the defences | body, skin, airway lining, stomach | 4.3.1.6 |
| 2 | The pathogen lab | four pathogens under glass, each at its own magnification | 4.3.1.1–4.3.1.5 |
| 3 | Infection | bacteria multiply and release toxins; a virus enters, replicates and leaves a cell | 4.3.1.1 |
| 4 | Phagocytosis | a phagocyte engulfs and digests a bacterium (cut-away) | 4.3.1.6 |
| 5 | Antibodies | lymphocytes, specific binding, agglutination, antitoxins | 4.3.1.6 |
| 6 | Vaccination | lymph node; primary and secondary response; a simulated town | 4.3.1.7 |
| 7 | Medicines | antibiotics and painkillers, resistance, drug discovery, trials | 4.3.1.8–4.3.1.9 |
| 8 | Monoclonal antibodies (HT, Biology only) | hybridoma production line, pregnancy test, cancer | 4.3.2 |
| 9 | Plant disease and defence (Biology only) | garden: TMV, black spot, aphids, deficiencies, defences | 4.3.3 |

**Ways to explore**
- A guided expedition and free exploration.
- Choose any checkpoint from the route map (M).
- Three lengths: Express, Core and Full.
- Ten topic missions, linkable with `?mission=`:
  - `defences`, `pathogens`, `diseases`, `immunity`, `vaccination`
  - `antibiotics`, `resistance`, `drugdevelopment`, `monoclonal`, `plants`
- Four curriculum pathways, set with `&pathway=`: `ks3`, `foundation`, `higher` and `advanced`.
- Example: `index.html?mission=vaccination&pathway=foundation`.

**Learning tools**
- **Infection tracker.** Follows one simulated bacterial or viral infection through seven stages: pathogens, phagocytes, antibodies, symptoms, memory and treatment. A graph has a text alternative. It is labelled *simulated*.
- **Hotspots.** 60 in total. Each has a KS3, Foundation and Higher explanation, vocabulary, a misconception and a quick check. The 3D markers are also keyboard-accessible buttons.
- **Field tasks, checkpoint challenges and exam practice.**
  - 6 field tasks and 9 challenges.
  - Exam practice has 31 items, including six 6-mark questions with level descriptors and model answers.
  - Assessment is balanced at AO1 40 %, AO2 39 % and AO3 21 %.
- **Five virtual investigations** with simulated, repeatable results:
  1. How disease spreads.
  2. Primary and secondary response.
  3. Vaccination coverage and herd protection.
  4. Antibiotic resistance.
  5. Designing a fair drug trial.

  None is an AQA required practical (topic 4.3 has none).
- **Disease casebook.** The seven diseases in the specification.
- **Pregnancy test model.** Higher tier.
- **Specimen inspector, size ladder and scale indicator.** These show when the view changes level and what is illustrative.
- **Field journal.** Observations, labelled diagrams, comparisons, vocabulary, predictions, investigations, calculations and a summary. Export it as PDF (print) or HTML.
- **Badges and certificate.** Nine badges, from Barrier Explorer to Plant Protector, and a completion certificate.

**Accessibility**
- Full keyboard use:
  - N/P: next and previous stop.
  - M: map. J: journal. H: help.
  - B: pause the biology.
  - X: switch between bacterial and viral.
  - Esc: close.
- Reduced motion, high contrast, large text and a dyslexia-friendly mode.
- Read-aloud, syllable splitting and word parts.
- Text alternatives for every graph.
- Translation-ready strings (`src/i18n/strings.js`).

## Develop

```bash
npm install
```

```bash
npm run build
```

```bash
npm test
```

```bash
npm run serve
```

- `npm run build` writes `dist/app.js` with esbuild.
- `npm test` runs the content, curriculum and model checks (1649 checks, no browser).
- `npm run serve` serves the app at http://localhost:8080.

Browser tests use Playwright with Chromium; see [docs/TESTING.md](docs/TESTING.md). After changing content, regenerate the data-driven docs with `node scripts/gen-docs.mjs`.

**Code layout**
- `src/content/`: stops, hotspots, questions, curriculum classification, vocabulary, misconceptions and expeditions. This is the single source for all teaching content.
- `src/sim/infection.js`: the shared simulation models (infection, immune response, outbreak, resistance and clinical trial).
- `src/world/`: the 13 procedural Three.js environments. All models are generated in code; there are no downloaded assets.
- `src/ui/`: tracker, controls, hotspots, quiz, investigations, journal, report, scale and tools.
- `src/core/`: state (localStorage, namespace `immuneExpedition.*`), progress and badges, and audio.

## Documentation

| Document | Contents |
|---|---|
| [CURRICULUM_MATRIX](docs/CURRICULUM_MATRIX.md) | Every spec point, where it is taught and assessed (generated) |
| [CURRICULUM_AUDIT](docs/CURRICULUM_AUDIT.md) | How content was classified (Core, HT, Biology only, support, beyond) |
| [SCIENTIFIC_DESIGN](docs/SCIENTIFIC_DESIGN.md) | Scientific decisions, models and their limits |
| [MISCONCEPTIONS](docs/MISCONCEPTIONS.md) | Misconception register and where each is confronted (generated) |
| [ASSESSMENT_COVERAGE](docs/ASSESSMENT_COVERAGE.md) | Every assessment item by AO, spec and tier (generated) |
| [VISUAL_ACCEPTANCE](docs/VISUAL_ACCEPTANCE.md) | Visual checks of every environment |
| [TESTING](docs/TESTING.md) | Automated and browser tests and their results |
| [PERFORMANCE](docs/PERFORMANCE.md) | Measured draw calls, triangles and memory |
| [QA_SUMMARY](docs/QA_SUMMARY.md) | Overall quality summary |
| [LIMITATIONS](docs/LIMITATIONS.md) | Known limitations |
| [ATTRIBUTION](docs/ATTRIBUTION.md) | Libraries, sources and licences |
| [DEPLOYMENT](docs/DEPLOYMENT.md) | GitHub Pages and offline use |

## Licence

MIT for the code. Three.js is MIT-licensed (see [docs/ATTRIBUTION.md](docs/ATTRIBUTION.md)). AQA is a registered trademark of AQA Education. This project is independent and is not endorsed by AQA.
