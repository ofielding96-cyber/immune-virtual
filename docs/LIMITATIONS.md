# Limitations

## Science and models

- **Simulated data.**
  - Every number in the tracker, the graphs, the town, the resistance plate and the trials comes from simple models (see [SCIENTIFIC_DESIGN](SCIENTIFIC_DESIGN.md)).
  - They show the order and shape of events. They are not measurements and not predictions for any real disease.
  - Values are relative (0–100), not cell counts or concentrations.
- **One infection, one person.** The tracker follows a single typical infection. Real infections vary with the pathogen, the dose and the person.
- **Antibiotic scenario.**
  - In the model, an antibiotic given from day 3 clears the bacteria before many antibodies are made, so the tracker shows little antibody or memory.
  - This is one simplified outcome. Real treated infections usually still produce an immune response.
- **The immune response is simplified.**
  - Helper T cells, antigen presentation, complement, inflammation and fever are not modelled. These are beyond GCSE.
  - “Lymphocytes make antibodies” is used in place of the plasma-cell detail.
- **Population model.**
  - The town has a few hundred people, with random mixing and no age structure.
  - The herd-protection effect is shown qualitatively. No threshold for real diseases is implied.
- **Molecular views are illustrative.** Antibody and antigen shapes are symbolic: matching geometric shapes stand for complementary binding.
- **Speeded-up time.** Division, phagocytosis and viral replication run far faster than in reality. The scene notes say so.

## Visual

- **No photographic images.** All models are procedural; no photographs or micrographs are included.
  - Attempts to download openly licensed microscope images (Wikimedia Commons) for comparison panels were blocked by the build environment's network policy.
  - Schools may add their own images; see [ATTRIBUTION](ATTRIBUTION.md).
- **Tested on software WebGL only.** All screenshots and browser tests used Chromium with software WebGL (SwiftShader). The following were not tested:
  - real GPUs
  - Safari or Firefox
  - iPads and other touch devices
  - interactive whiteboards
- **Performance on school hardware is unmeasured.** Frame times on school laptops with integrated GPUs were not measured. See [PERFORMANCE](PERFORMANCE.md) for the heavier scenes.

## Accessibility

- **Read-aloud** uses the browser's speech synthesis. Voices and availability depend on the device.
- **Screen readers.**
  - The 3D scene itself is not available to screen readers.
  - Every hotspot is also a button with a text label, every graph has a text alternative, and the route map and journal are ordinary HTML.
  - The app has not been tested with a real screen reader (NVDA, JAWS or VoiceOver).
- **Colour-blind simulation** was not run. Shapes and dash patterns are used alongside colour.
- **Translation.** Interface strings are ready for translation (`src/i18n/strings.js`), but only English (en-GB) is provided. Teaching content is in English only.

## Assessment

- **Written answers are self-assessed.** Pupils mark them against indicative points, level descriptors and model answers. There is no automatic marking of free text, by design (no keyword matching).
- **Saved work stays on the device.** Progress is stored in the browser's localStorage. It is lost if site data is cleared and does not move between devices. Export the journal (print, PDF or HTML) to keep work.
- **Not official.** Questions are written in AQA style but are not AQA past-paper questions.

## Technical

- **WebGL is required.** Without it, the app shows instructions instead of the expedition.
- **Downloads from `file://`.** Some browsers block downloads, such as the HTML report, from pages opened as `file://`. Print to PDF still works.
- **Rebuilding scenes.** Revisiting an environment that was released from memory rebuilds it, which takes 1–3 s.
