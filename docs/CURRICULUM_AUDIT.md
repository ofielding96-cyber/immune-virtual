# Curriculum audit

**Specification:** AQA GCSE Biology 8461, subject content 4.3 Infection and response, Separate Science.

**Single source of truth:** `src/content/curriculum.js`. Completion, scores, badges, the pathways and the generated [CURRICULUM_MATRIX](CURRICULUM_MATRIX.md) all read from it.

## Method

1. We listed every statement of 4.3.1.1–4.3.1.9, 4.3.2.1–4.3.2.2 and 4.3.3.1–4.3.3.2. For each one we noted its tier (Foundation and Higher, or Higher only) and whether it is Biology only.
2. Every learning objective in every hotspot was given one class:
   - **core:** examinable at both tiers.
   - **ht:** Higher Tier only.
   - **support:** helpful context, or content examined in another topic.
   - **beyond:** enrichment, never counted.
3. Two flags are kept separate from the class:
   - **bio:** Biology only.
   - **ks3:** suitable for the KS3 route.
4. Every assessment item has an entry in `QUESTION_META` with its spec reference, tier, class and flags. `tests/run.mjs` fails if any item is missing.
5. Every spec point must be taught by at least one hotspot and assessed by at least one question. `tests/run.mjs` checks all 13 points.

## Key decisions

| Topic | Decision | Reason |
|---|---|---|
| 4.3.1.1–4.3.1.9 | All Core | The specification marks none of these as HT only or Biology only. |
| TMV (4.3.1.2), rose black spot (4.3.1.4) | Core, *not* Biology only | They sit in the shared communicable-disease section, even though they are plant diseases. |
| 4.3.2 Monoclonal antibodies | HT **and** Biology only | Marked HT in the Biology specification. Not in Combined Science. |
| 4.3.3.1 detection and identification | Biology only; the lists of signs and identification methods are treated as HT | Follows the specification's tier marking. Nitrate and magnesium deficiency are Biology only at both tiers. |
| 4.3.3.2 plant defences | Biology only, Core | Physical, chemical and mechanical defences, with examples. |
| “Lymphocyte”, “memory cell”, “plasma cell”, “herd immunity” | Support | These words are not in the specification. The ideas they name (white blood cells producing antibodies; a large proportion of the population being immune) are Core, and answers are written in specification language. |
| Antibody structure (heavy and light chains), receptor binding, budding, agglutination, inflammation, humanised antibodies | Beyond | Shown for interest on the Advanced pathway. Never needed for marks. |
| Binary fission and growth calculations | Support (4.1.1.6, Biology only) | Used in calculations because they link to topic 4.1. |
| Natural selection of resistant bacteria | Core, linked to 4.6.3.8 | 4.3.1.8 requires antibiotic resistance; the mechanism is examined in 4.6. |
| Vaccination schedules and side effects of named vaccines | Not included | The specification says these are not required. |
| Required practicals | None in 4.3 | The investigations are labelled “virtual – not an AQA required practical”. The microbiology practical belongs to 4.1.1.6. |

## Pathways

| Pathway | Counts towards completion |
|---|---|
| KS3 | Items flagged `ks3` only (an introductory route; no HT content) |
| Foundation | `core` (including Biology-only core) |
| Higher | `core` + `ht` |
| Advanced | `core` + `ht`, plus a separate tracker for `beyond` enrichment (never added to GCSE scores) |

Biology-only items count on every GCSE pathway, because this expedition is for Separate Biology. They carry a visible “Biology only” label so that Combined Science students can skip them.

## Command words and AO

- Written questions use AQA command words: Describe, Explain, Calculate, Evaluate, Suggest, Compare and Use the graph.
- Each item is tagged AO1, AO2 or AO3.
- Across all assessed items except hotspot checks, the balance is AO1 40 %, AO2 39 % and AO3 21 %. AQA's paper weighting is about 40 / 40 / 20. See [ASSESSMENT_COVERAGE](ASSESSMENT_COVERAGE.md).

## Spot checks against the specification text

These statements were checked against the specification's wording:

- **Measles:** fever, red skin rash; droplets; young children vaccinated.
- **HIV:** flu-like illness at first; attacks immune cells; AIDS when the immune system is badly damaged; spread by sexual contact or exchange of body fluids; antiretroviral drugs.
- **TMV:** mosaic pattern; reduced photosynthesis.
- **Salmonella:** fever, abdominal cramps, vomiting and diarrhoea; caused by bacteria and their toxins; poultry vaccinated in the UK.
- **Gonorrhoea:** discharge, pain on urinating; penicillin until resistant strains; antibiotics and condoms.
- **Rose black spot:** purple or black spots, leaves turn yellow and drop; spread by water or wind; fungicides and removing leaves.
- **Malaria:** protist; mosquito vectors; recurrent fever; nets and stopping breeding.
- **Non-specific defences:** skin, nose, trachea and bronchi, stomach acid.
- **White blood cells:** phagocytosis, antibodies, antitoxins.
- **Vaccination:** dead or inactive pathogen; large proportion of the population immune.
- **Medicines:** antibiotics do not kill viruses; painkillers treat symptoms; digitalis from foxgloves, aspirin from willow, penicillin from *Penicillium*.
- **Drug testing:** toxicity, efficacy and dose; preclinical testing on cells, tissues and live animals; clinical trials with healthy volunteers then patients; double blind and placebo; peer review.
- **Monoclonal antibodies:** hybridoma; uses in pregnancy tests, laboratories, research and cancer; more side effects than expected.
- **Plant disease signs** and the three identification routes.
- **Deficiencies:** nitrate (protein synthesis, stunted growth); magnesium (chlorophyll, chlorosis).
- **Plant defences:** cellulose walls, waxy cuticle, layers of dead cells (bark); antibacterial chemicals, poisons; thorns and hairs, drooping or curling leaves, mimicry.
