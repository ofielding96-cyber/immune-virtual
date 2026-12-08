# Testing

Three automated suites. All results below come from runs on the release build. Every check listed here was actually run.

| Suite | Command | Checks | Result |
|---|---|---|---|
| Content, curriculum and models | `npm test` (`tests/run.mjs`) | 1663 | all pass |
| Browser smoke (all stops and tools) | `node tests/browser/smoke.mjs [outDir]` | 36 stops, 7 tools, 3 revisits, console and page errors | all pass, 0 errors |
| Browser functional (clicks and keys) | `node tests/browser/functional.mjs [outDir]` | 44 | all pass |

The browser suites need Chromium and Playwright. They serve the repository on a random local port and use software WebGL, which is pre-installed in the development container. Add `SHOTS=0` to the smoke test to skip screenshots and only collect the performance table.

## 1. `tests/run.mjs`: no browser needed

**Structure**
- 9 checkpoints and 36 stops; every stop is in exactly one checkpoint.
- Valid level, pathway and subject for every stop.
- Scale-map, tracker-stage and cinematic references all exist.

**Environments**
- Every environment is registered.
- Every stop's viewpoint is defined in its environment.
- Every hotspot's anchor exists in its environment, checked statically from the builder source.
- Every field-task pick target has a pickable mesh.

**Hotspots**
- 45–60 hotspots with unique ids, text, a curriculum classification and a quick check with exactly one correct option.
- Every vocabulary term a hotspot uses is defined.

**Questions**
- Unique ids and an AO on every item.
- Multiple choice has exactly one correct option.
- Matching answers appear in the choices.
- Ordering questions have items.
- Calculations have numeric answers.
- Written answers have indicative points.
- 6-mark items have four level descriptors and a model answer.
- Every challenge and exam item has curriculum metadata.
- Each checkpoint has a challenge.
- At least five 6-mark questions.
- Exam AO shares fall within set bounds.

**Curriculum**
- Each of the 13 spec points (4.3.1.1–4.3.3.2) is taught by a hotspot and assessed by a question.
- All seven named diseases and the key ideas are present: digitalis, aspirin, penicillin, placebo, double blind, hybridoma, aphid, nitrate, magnesium, “large proportion of the population” and antitoxin.

**Vocabulary and misconceptions**
- At least 80 terms.
- Syllable and word-part entries match vocabulary terms.
- At least 10 misconceptions, each linked to at least two activities, with every link resolving.

**Expeditions**
- 10 missions and 3 lengths.
- Every referenced stop, hotspot, field task, investigation, exam section and exam question exists.

**Infection model**
- A first infection causes symptoms and clears within 30 days.
- Vaccination gives far fewer pathogens and no symptoms.
- A vaccine with a different antigen does not protect.
- An antibiotic clears bacteria sooner.
- The survivors of the resistant scenario are mostly resistant.
- **An antibiotic has no effect on the viral run (values identical).**
- Antibodies peak after pathogens.
- Phagocytes respond before antibodies.
- A vaccine dose causes no damage and leaves memory.
- All values are finite and in range.

**Other models**
- The secondary response is higher, sooner and quicker to start.
- A different antigen gives a primary-type response.
- The attack rate falls as vaccination coverage rises.
- Unvaccinated people are protected at high coverage.
- An antibiotic selects for resistance; without it, resistance stays rare.
- The drug beats the placebo, and omitting the placebo overestimates the effect.

**Files**
- Only relative paths in `index.html`.
- The bundle exists.
- No leftovers from the Respiration expedition.
- Uses the `immuneExpedition` storage namespace.
- All 14 documents exist.

## 2. `tests/browser/smoke.mjs`

- Loads the built app, then travels to each of the 36 stops in turn and waits for arrival.
- Saves a screenshot of each stop and records draw calls, triangles, geometry and texture counts, and the median frame time.
- Revisits three environments that were released from the cache, and checks that they rebuild and that the cache stays bounded at five or fewer.
- Opens the casebook, the pregnancy test and all five investigations.
- Fails on any console error or uncaught page error.

## 3. `tests/browser/functional.mjs`

1. **First visit:** intro briefing; Escape closes it; starts at the body; N goes to the next stop; M opens the map; no errors.
2. **Hotspots:** a `?stop=` link works; markers are buttons; opening one with the keyboard records a discovery.
3. **Missions and pathways:** `?mission=vaccination&pathway=foundation` selects both and starts at a vaccination stop.
4. **Challenge:** drop-down answers are selected, *Check answers* is pressed and the answer is recorded.
5. **Investigations:** both resistance runs are recorded; a coverage run is added to the table; the controls panel has no stray text.
6. **Tools:**
   - The pregnancy test gives a positive result with hCG and a negative one without.
   - Running both completes the field-task flag.
   - The casebook filter shows one fungal disease.
7. **Tracker:** labelled simulated; switches to viral; its graph has a text alternative.
8. **Journal:** J opens it; the Diagrams tab works; the HTML report downloads with the right title.
9. **Accessibility:**
   - High contrast, large text, dyslexia mode and reduced motion persist after a reload.
   - localStorage keys all start with `immuneExpedition`.
10. **Small screen:** no horizontal overflow at 390 px wide.
11. **Specimen inspector:** opens a 3D viewer; relative-size mode flags tiny specimens; the size ladder lists the immune specimens.
12. **No WebGL:** `getContext` is stubbed to return nothing, and the WebGL help message appears.

## Bugs found by testing and fixed

- The medicines-lab controls showed “nullnull” (null children were appended as text).
- The skin controls status read “false” (a geometry test was used as a count).
- The tracker label “Phagocyte activity” was cut off.
- The tracker's “Multiplying” stage said “no symptoms yet” while the model showed rising symptoms. The text now says symptoms are mild.
- The specimen inspector's “too small to see” threshold missed a virus at exactly 1 % of a phagocyte's size.
- GPU memory grew without limit across environments; it is now bounded.

## Not tested

- Real GPUs, Safari, Firefox, iPad and touch, interactive whiteboards.
- Screen readers (NVDA, JAWS, VoiceOver).
- Classroom use with pupils.

See [LIMITATIONS](LIMITATIONS.md).
