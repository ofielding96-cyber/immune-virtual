# Scientific design

Priorities, in order:

1. Scientific accuracy.
2. Curriculum alignment.
3. Immersion.
4. Usability and performance.
5. Visual realism.

Where they conflict, accuracy wins, and anything simplified is labelled in the scene. The scale panel's notes, the controls panel's “About this model” sections, and the “simulated” labels all say what is simplified.

## 1. What each environment shows

| Environment | Scale | What is accurate | What is simplified or enlarged |
|---|---|---|---|
| Body | whole body | the positions of the skin, nose, trachea and bronchi, and stomach as barriers | microorganisms drawn as glowing specks, hugely enlarged; stomach close-up shows acid particles as symbols |
| Skin | 1 unit = 1 µm | dead, flattened outer layer; a cut exposes living tissue and capillaries; bacteria about 1–2 µm | fewer layers; no hair follicles |
| Airway lining | 1 unit = 1 µm | cilia about 6 µm long; mucus moves up towards the throat; smoke slows the cilia | cell numbers reduced |
| Pathogen lab | each specimen magnified differently | bacterium about 2 µm (cell wall, membrane, cytoplasm, ribosomes, plasmids, flagellum, no nucleus); viruses 20–300 nm (protein coat and genetic material, not cells); fungal hyphae and spores; *Plasmodium* inside red blood cells; mosquito as vector | each pedestal shows its magnification (×150 000, ×2 000 000, ×5000 and ×40 000) and the relative-size comparison is stated on screen |
| Infected tissue | 1 unit = 1 µm | bacteria double by binary fission; toxins damage nearby cells; capillary with red blood cells | speeded up: one doubling every few seconds stands for about 20 minutes; colony capped at 256 drawn |
| Virus infects a cell | 1 unit = 10 nm | the virus enters a cell, its genetic material is copied, new viruses are assembled and leave, damaging the cell | far fewer copies than in a real cell; receptor binding and budding are Beyond GCSE detail |
| Phagocyte | 1 unit = 1 µm | a neutrophil about 12 µm with a lobed nucleus; it recognises, engulfs and encloses the bacterium in a vesicle, then digests it with enzymes from lysosomes; non-specific | speeded up; a cut-away shows the inside |
| Lymph node | illustrative | only lymphocytes whose antibodies fit the antigen respond; they divide; antibodies are released; memory cells remain; a vaccine contains dead or inactive pathogens | a few dozen cells stand for millions; antibodies drawn as enlarged symbols |
| Antibodies | molecular, illustrative | an antibody is a Y-shaped protein about 12 nm across; binding sites fit one antigen shape; antibodies clump pathogens (agglutination) and neutralise toxins (antitoxins) | complementary shapes are drawn as matching geometric shapes; structure details are Beyond GCSE |
| Simulated town | human scale | a large vaccinated proportion slows spread and protects unvaccinated people | an agent model, not epidemiological data |
| Medicines lab | human scale | antibiotics kill bacteria, not viruses; painkillers treat symptoms only; resistance by natural selection; digitalis, aspirin and penicillin; trial stages; double-blind | all results simulated |
| Biotechnology lab | illustrative | mouse lymphocyte + tumour cell → hybridoma → clone → identical antibodies; the pregnancy test (mobile labelled antibodies, fixed test-line and control-line antibodies); cancer targeting | cells about 10 000× enlarged; HT and Biology only |
| Garden | human scale | TMV mosaic, black spot, aphids, nitrate and magnesium deficiency; physical, chemical and mechanical defences | aphids and symptoms slightly enlarged |

**Colour conventions**

- Bacteria are green.
- Viruses are teal.
- Toxins are orange.
- Antibodies are blue.
- Antigens use a distinct shape and colour for each type.
- Phagocytes are lilac.
- Memory cells have a gold rim.

Deoxygenated blood is never drawn blue.

## 2. The shared infection model (`src/sim/infection.js`)

The tracker, the scene graphs, the exam figures and the investigations all use one model, so the numbers agree everywhere. It is a deterministic set of ordinary differential equations, integrated with a 0.01-day step. Values are **relative (0–100)**, not counts.

**Bacteria**
- Bacteria grow logistically and are removed by phagocytes, which saturate at high numbers, and by antibodies.
- A course of antibiotic kills susceptible bacteria only.
- Toxins are produced in proportion to the number of bacteria. Antitoxins neutralise them.

**Viruses**
- Viruses infect host cells. Infected cells release new viruses and die.
- Antibodies neutralise free viruses, and lymphocytes remove infected cells.
- **There is deliberately no antibiotic term.** `tests/run.mjs` checks that the viral run with an antibiotic is identical, value for value, to the run without one.

**Immune response**
- Phagocyte activity rises within hours. It is non-specific.
- Lymphocytes multiply while their antigen is present and make antibodies.
- Memory cells form. If memory is present before exposure (vaccination or an earlier infection), the response is faster and larger.

**Vaccine dose**
- The vaccine is antigen that cannot reproduce. It causes no damage and leaves memory.

**Parameters**
- The parameters were found by a constrained search (`scripts/tune-model.mjs`).
- The targets were the *shapes* described in GCSE and introductory immunology texts:
  - The pathogen peaks after a few days.
  - Antibodies are first detectable after about a week and peak at 10–15 days.
  - The secondary response starts within 1–3 days and is at least twice as high.
  - Vaccinated people clear the infection within days, without symptoms.
- They are not measured values.

**Key outputs (checked by `tests/run.mjs`)**

| Scenario | Pathogen peak (day) | Antibodies first detected | Antibody peak | Cleared | Symptoms |
|---|---|---|---|---|---|
| First bacterial infection | 86 (4.8) | day 7 | day 15 | day 13 | yes |
| After vaccination (matching antigen) | 11 (1.5) | already present | day 7 | day 3.3 | no |
| Vaccinated, different antigen | same as first infection | day 7 | day 15 | day 13 | yes |
| Antibiotic from day 3 | 73 (3) | – | – | day 5.3 | mild |
| Some resistant bacteria + antibiotic | 73 (3) | day 9 | day 17 | day 14.8 | yes; survivors 100 % resistant |
| Viral infection (with or without antibiotic) | 54 (3) | day 7.3 | day 12.3 | day 9.3 | yes |

**Primary and secondary response (`primarySecondary`)**
- Primary response: lag 8 days, peak about 20 (relative units) on day 13.
- Secondary response to the same antigen: lag 0.5 days, peak about 59, 6.5 days after exposure.
- A *different* antigen gives a primary-type response again.

## 3. Population model (`outbreak`)

- An agent model with *n* people.
- Each infectious person has a set number of contacts per day.
- Each contact has a fixed chance of passing the infection on.
- The infectious period is 5 days.
- The vaccine is 90 % effective.
- Results are averaged over repeat runs with fixed seeds, so they are reproducible.
- The proportion infected falls steeply as coverage rises (5 trials each):

| Coverage | 0 % | 30 % | 50 % | 70 % | 80 % | 90 % |
|---|---|---|---|---|---|---|
| Infected | 92 % | 61 % | 38 % | 8 % | 3 % | 2 % |

- Unvaccinated people are also protected at high coverage. This is herd protection, which the app phrases as the specification does: “a large proportion of the population is immune”.
- **No single threshold is claimed.** Real thresholds depend on the disease.

## 4. Resistance model (`resistanceSelection`)

- Each generation, the antibiotic kills most susceptible bacteria and very few resistant ones.
- The survivors reproduce up to a cap.
- Random mutation produces rare new resistant bacteria.
- Resistance carries a small fitness cost, so without the antibiotic it stays rare.
- With the antibiotic, the percentage resistant over six generations is: 1.0 → 4.6 → 18.6 → 52.0 → 83.7 → 96.1 → 99.1 %.
- The wording always says that bacteria do **not** “get used to” or “become immune to” the antibiotic. Mutation happens first, by chance, and selection follows.

## 5. Clinical-trial model (`clinicalTrial`)

- Recovery has three parts: a baseline, a placebo effect, and the drug's real effect.
- Without a placebo group, the placebo effect is counted as part of the drug's effect.
- Without blinding, an expectation bias inflates the difference.
- Without randomisation, healthier, younger patients cluster in the drug group.

| Design | Drug − comparison (percentage points) |
|---|---|
| Fair (randomised, double blind, placebo) | 21 |
| No placebo | 25 |
| Not blinded | 30 |
| Not randomised | 36 |

The true built-in drug effect is 20 points, so only the fair design gets close.

## 6. Language rules applied throughout

These rules were checked by reading all the content. Where a term has a test, it is noted.

- **Antibodies:** produced by white blood cells (lymphocytes). They are “specific to one antigen”. They are proteins, not cells.
- **Antibiotics:** they kill bacteria. Pathogens never “become immune to antibiotics”; resistant strains are *selected*.
- **Vaccines:** contain dead or inactive forms of a pathogen. They do not contain antibiotics or antibodies.
- **Viruses:** described as “not cells”. They “live and reproduce inside cells”.
- **Toxins:** “damage tissues and make us feel ill”.
- **Simulated values:** always labelled *simulated*.
