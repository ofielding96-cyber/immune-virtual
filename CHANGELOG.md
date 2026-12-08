# Changelog

## 1.0.0 (2026-12-08)

First release of **Immune Expedition: Defenders of the Body**, the sixth Biology Expedition. It covers AQA GCSE Biology 8461, Topic 4.3 Infection and response.

### Added

**Environments and route**
- 13 procedural 3D environments:
  - body and stomach
  - skin
  - airway lining
  - pathogen lab
  - infected tissue
  - virus in a cell
  - phagocyte
  - lymph node
  - antibodies
  - simulated town
  - medicines lab
  - biotechnology lab
  - plant health garden
- 9 checkpoints and 36 stops, with guided and free exploration, a route map and checkpoint selection.
- Three lengths (Express, Core, Full), 10 topic missions (`?mission=`), and four pathways (KS3, Foundation, Higher, Advanced).

**Simulation and tracker**
- A shared infection model (`src/sim/infection.js`) with seven scenarios, plus models for the immune response, the population, resistance selection and clinical trials.
- An infection tracker following a bacterial or a viral infection through seven stages, labelled *simulated*, with a graph and a text alternative.

**Teaching content**
- 60 hotspots with KS3, Foundation and Higher explanations, vocabulary, misconceptions and quick checks.
- 6 field tasks and 9 checkpoint challenges.
- 31 exam-practice items, including six 6-mark questions with level descriptors and model answers.
- Five virtual investigations.

**Tools**
- Disease casebook (the seven specified diseases).
- Pregnancy-test model (HT).
- Specimen inspector, size ladder and scale indicator.
- Field journal with print, PDF and HTML export.
- Nine badges and a certificate.

**Accessibility**
- Keyboard navigation, reduced motion, high contrast, large text and dyslexia mode.
- Read-aloud, syllables and word parts.
- Translation-ready strings.

**Tests**
- `tests/run.mjs`: 1663 checks.
- `tests/browser/smoke.mjs`: all stops and tools.
- `tests/browser/functional.mjs`: 44 checks.
- `tests/browser/docshots.mjs`: documentation screenshots.

**Documentation**
- README, CHANGELOG and 12 documents in `docs/`, three of them generated from the content by `scripts/gen-docs.mjs`.

### Framework changes (from the Respiration expedition)

- The world keeps only the four most recently entered environments and frees the GPU resources of older ones.
- The controls panel ignores absent (null) controls.
- The storage namespace is `immuneExpedition.*`.
