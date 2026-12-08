# QA summary: version 1.0.0

| Area | Status | Evidence |
|---|---|---|
| Scientific accuracy | Checked | Model behaviour asserted in `tests/run.mjs` (e.g. antibiotics have no effect on viruses; secondary response faster and larger). Language rules and simplifications in [SCIENTIFIC_DESIGN](SCIENTIFIC_DESIGN.md) |
| Curriculum alignment | Complete for 4.3 | All 13 spec points taught and assessed; classification audit in [CURRICULUM_AUDIT](CURRICULUM_AUDIT.md); generated [CURRICULUM_MATRIX](CURRICULUM_MATRIX.md) |
| Assessment | Balanced | 188 marks across challenges, exam, field tasks and investigations: AO1 40 %, AO2 39 %, AO3 21 %. Six 6-mark questions with level descriptors and model answers ([ASSESSMENT_COVERAGE](ASSESSMENT_COVERAGE.md)) |
| Misconceptions | 31 registered | Each linked to at least two activities ([MISCONCEPTIONS](MISCONCEPTIONS.md)) |
| Structure | As specified | 9 checkpoints, 36 stops, 13 environments, 60 hotspots, 6 field tasks, 5 investigations, 10 missions, 3 lengths, 4 pathways, 9 badges, certificate |
| Functionality | Passing | 44 functional browser checks; smoke test of all 36 stops and all tools with no console errors ([TESTING](TESTING.md)) |
| Visual quality | Accepted | All environments reviewed with screenshots; 13 issues found and fixed ([VISUAL_ACCEPTANCE](VISUAL_ACCEPTANCE.md)) |
| Accessibility | Implemented and partly tested | Keyboard, reduced motion, high contrast, large text, dyslexia mode, read-aloud, syllables, word parts, text alternatives. Settings persistence and small screens tested automatically; screen readers not tested |
| Performance | Measured (software WebGL) | Draw calls and triangles per stop; GPU memory now bounded ([PERFORMANCE](PERFORMANCE.md)) |
| Deployment | Ready | Relative paths, committed bundle, GitHub Pages instructions, release ZIP ([DEPLOYMENT](DEPLOYMENT.md)) |
| Privacy | No data leaves the device | localStorage only (`immuneExpedition.*`); no cookies, analytics or external requests |

## Open risks

1. Not yet tried on real school hardware (integrated GPUs), Safari or iPad.
2. Not tested with screen readers.
3. No photographs or micrographs: all visuals are procedural. Image downloads were blocked in the build environment.
4. Not yet trialled with pupils or reviewed by a second biology teacher.

These are listed in full in [LIMITATIONS](LIMITATIONS.md).
