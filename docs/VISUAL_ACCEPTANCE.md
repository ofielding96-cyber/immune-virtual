# Visual acceptance

Every environment was rendered in Chromium, inspected by eye, and corrected where it failed. The screenshots are in [`screenshots/`](screenshots/), taken at 1366 × 800 (2× pixel density, scaled to 1600 px wide) by `tests/browser/docshots.mjs`, with High quality and software WebGL (SwiftShader).

## Acceptance criteria

1. The subject of each stop fills the view and is not hidden by the panels.
2. Labels can be read.
3. Every structure named in the stop's text can be seen.
4. Colours follow the conventions in [SCIENTIFIC_DESIGN](SCIENTIFIC_DESIGN.md).
5. Anything illustrative or enlarged is labelled in the scene, the scale notes or the controls.
6. Nothing contradicts the science, for example blue blood, or a virus drawn larger than a bacterium without a label saying so.

## Results by environment

| Screenshot | Stop | Checks | Corrections made during development |
|---|---|---|---|
| 01 | Body overview | Glass figure: nose, trachea and bronchi, stomach, skin; sneezing figure with droplets; specks labelled “hugely enlarged” | — |
| 02 | Stomach acid | Cut-away stomach, acid pool, acid particles; bacteria turn grey when killed | Rim was too thick and the pool spilled outside the shell: replaced with a thin elliptical rim and a clipped pool |
| 03 | A cut in the skin | Dead outer layer, living layers, cut, bacteria entering, capillary | Status read “false”: replaced with a description |
| 04 | Airway lining | Cilia, mucus moving towards the throat, trapped particles | — |
| 05–07 | Pathogen lab | Four domes, each card states its magnification; the bacterium's structures; enveloped, rod and icosahedral viruses with a note that a bacterium would be about 4 m at this scale | Labels invisible (label size was misread as world units); flagellum overflowed its dome: rescaled and rotated |
| 08 | Toxins | Colony of 256 at generation 8; orange toxins; damaged, darker cells; capillary | Collagen fibres were too thick and in front of the cells; toxins were too faint: fibres moved behind, toxins enlarged and made to glow |
| 09 | Virus replication | Cell membrane, viral RNA copies, assembled protein coats | — |
| 10 | Phagocyte | Cut-away neutrophil, lobed nucleus, granules (lysosomes), bacterium in a vesicle | — |
| 11–12 | Antibodies | Y-shaped antibodies bind only matching antigen shapes; agglutination; antitoxins on toxins | — |
| 13 | Memory cells | Gold-rimmed memory cells, fast second response, graph panel labelled SIMULATED | Scene hung: a cloned material lost its rim uniform, so a new material was made; camera moved closer, fewer fibres |
| 14 | Simulated town | White, blue, red and green people; legend; results board | — |
| 15–17 | Medicines lab | Antibiotic tanks (bacteria burst, viruses unaffected, painkiller has no effect); resistance plate; trial flow chart | — |
| 18–20 | Biotechnology lab | Mouse → lymphocyte → tumour cell → hybridoma → clone → vial; test strip with T and C lines; drug-carrying antibodies on a cancer cell | Lymphocyte receptors were huge (built at absolute size): rebuilt and scaled; test lines were hidden under the antibody models: lines widened, camera raised |
| 21–23 | Garden | TMV mosaic, black spot, aphids, nitrate and magnesium deficiency; bark, mint, foxglove, thorns, hairy leaves, mimosa | Leaves were edge-on and tiny: bigger leaves laid flatter, cameras raised, aphids made larger |
| 24 | Tracker detail | Bars, stage stepper, graph with text alternative, SIMULATED label | Label “Phagocyte activity” was cut off: renamed “Phagocytes” |
| 25 | Hotspot card | Tiered explanation, vocabulary, misconception, quick check | — |
| 26–31 | Tools | Casebook, investigations, pregnancy test (positive), journal diagrams, route map | Controls panel showed “nullnull” in the medicines lab: null entries filtered |

## Accessibility views

Checked in `tests/browser/functional.mjs`, screenshots `f09_accessibility` and `f10_mobile`:

- High contrast, large text, dyslexia mode and reduced motion all apply together and persist after a reload.
- On a 390 px wide screen nothing overflows horizontally.

## Not verified

- No check was done on a real GPU, an iPad or an interactive whiteboard. All renders used software WebGL; see [LIMITATIONS](LIMITATIONS.md).
- Colour-blind simulation was not run. The tracker and graphs use shape and dash patterns as well as colour, and the antigens differ in shape.
