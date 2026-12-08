// Curriculum classification for AQA GCSE Biology 8461, Topic 4.3 Infection and response.
// This file is the single source for what is compulsory GCSE content, what is Higher Tier only, what is Biology only
// (Separate Biology, not Combined Science), what is supporting context and what is enrichment, and for the separate KS3 flag.
// Completion, scores, badges and the coverage matrix all read from it. See docs/CURRICULUM_MATRIX.md and
// docs/CURRICULUM_AUDIT.md for the audit that produced it (AQA 8461 specification, subject content 4.3, checked 2026-12-07).
//
// Classes (Biology Expeditions framework):
//   core    – GCSE Core: examinable for Foundation AND Higher Tier
//   ht      – GCSE Higher Tier only
//   support – Supporting scientific context: helps understanding, or is examined in another AQA section; not required here
//   beyond  – Beyond GCSE enrichment: never counted towards GCSE completion or scores
// bio (Biology only) is a SEPARATE flag: 4.3.2 Monoclonal antibodies (also HT only), 4.3.3 Plant disease, and the link to
// 4.1.1.6 (bacterial growth calculations). Biology-only items count on every GCSE pathway, because this expedition is for
// AQA GCSE Biology (Separate Science); they are labelled so Combined Science students can see them.
// KS3 suitability (ks3) is also a separate flag: an introductory route through pathogens, barriers, white blood cells,
// vaccines and medicines (KS3 programme of study: health, microorganisms and drugs). It never changes the GCSE class.
//
// Key audit decisions: 4.3.1.1–4.3.1.9 are all GCSE Core (no Biology-only or HT-only statements). TMV (4.3.1.2) and rose
// black spot (4.3.1.4) are therefore Core, not Biology only. In 4.3.3.1, the lists of how plant diseases are DETECTED and
// IDENTIFIED are HT only; nitrate and magnesium deficiency are Biology only for both tiers. 4.3.2 is HT only and Biology only.
// The words lymphocyte, memory cell, plasma cell and herd immunity are not in the specification → support. Antibody structure
// (heavy/light chains), agglutination, inflammation, receptor binding and budding → beyond. Vaccination schedules and side
// effects are explicitly not required.

export const CLS = {
  core: { label: 'GCSE Core', short: 'Core', desc: 'Examinable for Foundation and Higher Tier.' },
  ht: { label: 'GCSE Higher Tier only', short: 'Higher Tier', desc: 'Examinable for Higher Tier only.' },
  support: { label: 'Supporting scientific context', short: 'Context', desc: 'Helps you understand the GCSE content, or is examined in another topic. Not required here.' },
  beyond: { label: 'Beyond GCSE', short: 'Beyond GCSE', desc: 'Enrichment. Never needed for GCSE marks.' }
};
export const BIO_LABEL = { label: 'Biology only', short: 'Biology only', desc: 'Separate (Triple) Biology only: not in Combined Science.' };

/** Curriculum pathways. Independent of expedition LENGTH (Express / Core / Full) and of topic missions. */
export const PATHWAYS = {
  ks3: { id: 'ks3', name: 'KS3', counts: [], ks3: true, desc: 'Key Stage 3 introduction: what pathogens are and how they spread, the body’s barriers, white blood cells, vaccines, and antibiotics versus painkillers. Cards start with a simpler explanation. Higher Tier, Biology-only and Beyond GCSE items are shown but never needed.' },
  foundation: { id: 'foundation', name: 'GCSE Foundation', counts: ['core'], desc: 'Everything examined at Foundation Tier: pathogens and the diseases they cause, the body’s defences, vaccination, antibiotics and painkillers, drug discovery and testing, and (Biology only) plant deficiencies and defences. Higher Tier-only items (monoclonal antibodies, and how plant diseases are detected and identified) are shown but optional.' },
  higher: { id: 'higher', name: 'GCSE Higher', counts: ['core', 'ht'], desc: 'Everything at Foundation Tier plus the Higher Tier content: monoclonal antibodies (production, uses, evaluation) and the detection and identification of plant diseases.' },
  advanced: { id: 'advanced', name: 'Advanced Exploration', counts: ['core', 'ht'], enrichment: true, desc: 'The GCSE Higher content, plus a tracker for Beyond GCSE enrichment (antibody structure, receptor binding, how viruses leave cells, inflammation, agglutination and more). Enrichment never changes your GCSE percentage or scores.' }
};
export const PATHWAY_IDS = ['ks3', 'foundation', 'higher', 'advanced'];
export const pathwayOf = (d) => PATHWAYS[d && d.pathway] || PATHWAYS.higher;

// ------------------------------------------------------------------------------------------------ hotspots
// spec: main specification reference. obj: the learning objectives on the card, each [class, text]. ks3: KS3-suitable.
// bio: Biology only. A hotspot counts towards GCSE completion if ANY of its objectives is in the pathway's counted classes;
// on the KS3 pathway it counts if it is flagged ks3.
const S = (spec, obj, ks3 = false, bio = false) => ({ spec, obj, ks3, bio });
export const HOTSPOT_CLASS = {
  // 1. defences
  h_pathogens: S('4.3.1.1', [['core', 'Pathogens are microorganisms that cause infectious disease: viruses, bacteria, protists and fungi; they may infect plants or animals']], true),
  h_spread: S('4.3.1.1 WS 1.4', [['core', 'Pathogens can be spread by direct contact, by water or by air'], ['core', 'The spread of diseases can be reduced or prevented (hygiene, destroying vectors, isolation, vaccination)']], true),
  h_nonspecific: S('4.3.1.6', [['core', 'Non-specific defence systems of the human body against pathogens: skin, nose, trachea and bronchi, stomach'], ['beyond', 'Lysozyme in tears and saliva']], true),
  h_skin_barrier: S('4.3.1.6', [['core', 'The skin is a barrier to pathogens'], ['support', 'Dead cells are shed; skin secretions; harmless skin microorganisms'], ['beyond', 'Names of the layers of the epidermis']], true),
  h_wound: S('4.3.1.6', [['core', 'Pathogens can enter when the skin barrier is broken'], ['support', 'Platelets help blood to clot, sealing wounds (4.2.2.3)'], ['beyond', 'Fibrin mesh']], true),
  h_nose: S('4.3.1.6', [['core', 'The nose traps particles that may contain pathogens'], ['beyond', 'Goblet cells']], true),
  h_cilia: S('4.3.1.6', [['core', 'The trachea and bronchi secrete mucus to trap pathogens; they are lined with cilia which move the mucus up to the throat'], ['support', 'Smoking damages cilia (4.2.2.6)']], true),
  h_acid: S('4.3.1.6', [['core', 'The stomach produces acid, which kills pathogens'], ['support', 'Hydrochloric acid; pH (4.2.2.1)']], true),
  // 2. pathogen lab
  h_four_types: S('4.3.1.1', [['core', 'Pathogens may be viruses, bacteria, protists or fungi'], ['support', 'Relative sizes of pathogens; units µm and nm (4.1.1.5)']], true),
  h_bacteria: S('4.3.1.1', [['core', 'Bacteria reproduce rapidly inside the body'], ['support', 'Prokaryotic cell structure (4.1.1.1); binary fission (4.1.1.6, Biology only)']], true),
  h_toxins: S('4.3.1.1', [['core', 'Bacteria may produce poisons (toxins) that damage tissues and make us feel ill']], true),
  h_bact_diseases: S('4.3.1.3', [['core', 'Salmonella food poisoning: symptoms, spread, poultry vaccination'], ['core', 'Gonorrhoea: symptoms, spread, treatment (penicillin and resistant strains), prevention with condoms']]),
  h_virus: S('4.3.1.1', [['core', 'Viruses live and reproduce inside cells, causing cell damage'], ['beyond', 'Capsid, envelope and DNA/RNA genomes']], true),
  h_viral_diseases: S('4.3.1.2', [['core', 'Measles: symptoms, spread by droplets, vaccination of young children'], ['core', 'HIV: initial flu-like illness, antiretroviral drugs, attacks immune cells, AIDS, spread by sexual contact or body fluids']]),
  h_fungi: S('4.3.1.4', [['core', 'Fungi are pathogens; fungal diseases are spread by spores in water or wind'], ['support', 'Hyphae; fungicides'], ['beyond', 'Athlete’s foot']], true),
  h_protist: S('4.3.1.5', [['core', 'Protists are pathogens; the malarial protist'], ['support', 'Protists are eukaryotic single cells; Plasmodium in red blood cells']], true),
  h_malaria: S('4.3.1.5', [['core', 'Malaria: life cycle includes mosquitoes; recurrent fever; prevention by stopping mosquitoes breeding and using mosquito nets']], true),
  // 3. infection
  h_in_multiply: S('4.3.1.1 MS 1a', [['core', 'Bacteria reproduce rapidly inside the body'], ['core', 'Calculate numbers of bacteria after a number of divisions (4.1.1.6, Biology only)'], ['support', 'Incubation period']], true, true),
  h_in_toxin: S('4.3.1.1', [['core', 'Toxins damage tissues and make us feel ill'], ['beyond', 'Inflammation']], true),
  h_vi_attach: S('4.3.1.1', [['core', 'Viruses live and reproduce inside cells'], ['beyond', 'Receptor binding and entry']]),
  h_vi_replicate: S('4.3.1.1 4.3.1.8', [['core', 'Viruses reproduce inside cells'], ['core', 'It is difficult to develop drugs that kill viruses without also damaging the body’s tissues'], ['beyond', 'Use of host ribosomes; replication cycle']]),
  h_vi_release: S('4.3.1.1', [['core', 'Viral reproduction causes cell damage'], ['beyond', 'Budding versus lysis']], true),
  // 4. phagocytosis
  h_ph_wbc: S('4.3.1.6', [['core', 'If a pathogen enters the body, the immune system tries to destroy it; white blood cells help to defend against pathogens'], ['support', 'White blood cells leave capillaries; multilobed nucleus'], ['beyond', 'Neutrophils; chemotaxis']], true),
  h_ph_engulf: S('4.3.1.6', [['core', 'Phagocytosis: white blood cells engulf pathogens']], true),
  h_ph_digest: S('4.3.1.6', [['core', 'Phagocytosis: the pathogen is digested'], ['support', 'Digestive enzymes in granules; phagocytosis is non-specific'], ['beyond', 'Lysosomes; reactive oxygen species']], true),
  // 5. antibodies
  h_ab_lymph: S('4.3.1.6', [['core', 'White blood cells produce antibodies'], ['support', 'Lymphocytes; clonal selection; plasma cells']], true),
  h_ab_antigen: S('4.3.1.6 4.3.2.1', [['core', 'Pathogens carry antigens; antibodies bind to specific antigens']], true),
  h_ab_antibody: S('4.3.1.6', [['core', 'Antibodies are specific to one antigen'], ['beyond', 'Heavy and light chains; disulfide bonds; variable regions']], true),
  h_ab_mismatch: S('4.3.1.6', [['core', 'Antibodies are specific: they do not bind to non-matching antigens']], true),
  h_ab_agglut: S('4.3.1.6', [['support', 'Antibodies help phagocytes destroy pathogens'], ['beyond', 'Agglutination']]),
  h_ab_antitoxin: S('4.3.1.6', [['core', 'White blood cells produce antitoxins']], true),
  // 6. vaccination
  h_va_vaccine: S('4.3.1.7', [['core', 'Vaccination involves introducing small quantities of dead or inactive forms of a pathogen to stimulate white blood cells to produce antibodies'], ['beyond', 'Types of vaccine (subunit, mRNA)']], true),
  h_va_memory: S('4.3.1.7', [['core', 'If the same pathogen re-enters the body, the white blood cells respond quickly to produce the correct antibodies'], ['support', 'Memory cells']], true),
  h_va_secondary: S('4.3.1.7 WS 3.5', [['core', 'The rapid production of the correct antibodies prevents infection'], ['support', 'Primary and secondary response graphs']], true),
  h_va_herd: S('4.3.1.7', [['core', 'If a large proportion of the population is immune, the spread of the pathogen is very much reduced'], ['support', 'Herd immunity; no single threshold for all diseases']], true),
  h_va_global: S('4.3.1.7 WS 1.4', [['core', 'Evaluate the global use of vaccination in the prevention of disease'], ['support', 'Eradication of smallpox']]),
  // 7. medicines
  h_md_lab: S('4.3.1.8', [['core', 'Antibiotics cure bacterial disease; painkillers treat symptoms']], true),
  h_md_antibiotic: S('4.3.1.8', [['core', 'Antibiotics, such as penicillin, help to cure bacterial disease by killing infective bacteria inside the body'], ['core', 'Specific bacteria should be treated by specific antibiotics'], ['beyond', 'Mechanism of penicillin (cell wall synthesis)']], true),
  h_md_virus: S('4.3.1.8', [['core', 'Antibiotics cannot kill viral pathogens'], ['support', 'Antiviral drugs']], true),
  h_md_painkiller: S('4.3.1.8', [['core', 'Painkillers and other medicines treat the symptoms of disease but do not kill pathogens']], true),
  h_md_resist: S('4.3.1.8 4.6.3.8', [['core', 'The emergence of strains resistant to antibiotics is of great concern'], ['core', 'Resistant bacteria evolve by natural selection (4.6.3.8)'], ['beyond', 'Plasmid transfer of resistance genes']], true),
  h_md_reduce: S('4.6.3.8', [['support', 'Reducing the rate of development of antibiotic-resistant strains (examined in 4.6.3.8)']], true),
  h_md_foxglove: S('4.3.1.9', [['core', 'Traditionally drugs were extracted from plants: the heart drug digitalis originates from foxgloves']], true),
  h_md_willow: S('4.3.1.9', [['core', 'The painkiller aspirin originates from willow']], true),
  h_md_penicillin: S('4.3.1.9', [['core', 'Penicillin was discovered by Alexander Fleming from the Penicillium mould'], ['support', 'Testing antibiotics on agar plates (4.1.1.7, Biology only)']], true),
  h_md_trials: S('4.3.1.9', [['core', 'New drugs are tested for toxicity, efficacy and dose; preclinical testing; clinical trials on healthy volunteers and patients'], ['core', 'Results are published only after peer review']]),
  h_md_blind: S('4.3.1.9', [['core', 'Double-blind trials and placebos']]),
  // 8. monoclonal antibodies (HT only, Biology only)
  h_mb_hybridoma: S('4.3.2.1', [['ht', 'Monoclonal antibodies are produced from a single clone of cells; mouse lymphocytes combined with a tumour cell to make a hybridoma; cloned; antibodies collected and purified'], ['beyond', 'Humanised antibodies']], false, true),
  h_mb_preg: S('4.3.2.2', [['ht', 'Uses: diagnosis such as pregnancy tests'], ['ht', 'Uses: measuring hormone levels and detecting pathogens in laboratories; locating molecules in research'], ['support', 'How the test strip works']], false, true),
  h_mb_cancer: S('4.3.2.2', [['ht', 'Uses: treating some diseases – for cancer, the antibody can be bound to a radioactive substance, a toxic drug or a chemical which stops cells growing and dividing']], false, true),
  h_mb_limits: S('4.3.2.2 WS 1.3', [['ht', 'Monoclonal antibodies create more side effects than expected; evaluate their advantages and disadvantages']], false, true),
  // 9. plants (Biology only, except TMV and black spot, which are in 4.3.1.2 and 4.3.1.4)
  h_pt_diagnose: S('4.3.3.1', [['ht', 'Plant diseases can be detected by stunted growth, spots on leaves, areas of decay, growths, malformed stems or leaves, discolouration and the presence of pests'], ['ht', 'Identification by gardening manual or website, laboratory, or testing kits containing monoclonal antibodies']], false, true),
  h_pt_tmv: S('4.3.1.2', [['core', 'Tobacco mosaic virus: mosaic pattern of discolouration; reduced growth due to lack of photosynthesis']], true),
  h_pt_blackspot: S('4.3.1.4', [['core', 'Rose black spot: a fungal disease; spots on leaves, which turn yellow and drop; spread by water or wind; treated with fungicides and by removing affected leaves']], true),
  h_pt_aphids: S('4.3.3.1', [['core', 'Plants can be damaged by insects such as aphids'], ['support', 'Aphids feed on phloem sap and act as vectors; biological control (4.7.5)']], false, true),
  h_pt_nitrate: S('4.3.3.1', [['core', 'Nitrate deficiency causes stunted growth, as nitrate ions are needed for protein synthesis']], false, true),
  h_pt_magnesium: S('4.3.3.1', [['core', 'Magnesium deficiency causes chlorosis, as magnesium ions are needed to make chlorophyll']], false, true),
  h_pt_physical: S('4.3.3.2', [['core', 'Physical defences: cellulose cell walls, tough waxy cuticle, layers of dead cells (bark)']], true, true),
  h_pt_chemical: S('4.3.3.2', [['core', 'Chemical defences: antibacterial chemicals; poisons to deter herbivores']], true, true),
  h_pt_mechanical: S('4.3.3.2', [['core', 'Mechanical adaptations: thorns and hairs, leaves which droop or curl when touched, mimicry']], true, true)
};
export const hotspotClasses = (id) => new Set((HOTSPOT_CLASS[id]?.obj || []).map(o => o[0]));
export const hotspotKs3 = (id) => !!HOTSPOT_CLASS[id]?.ks3;
export const hotspotBio = (id) => !!HOTSPOT_CLASS[id]?.bio;
/** true if the hotspot carries knowledge the pathway counts (any objective; KS3: the ks3 flag) */
export const hotspotRequired = (id, pw) => pw.ks3 ? hotspotKs3(id) : [...hotspotClasses(id)].some(c => pw.counts.includes(c));
/** true if the hotspot carries only enrichment / context (on the GCSE pathways) */
export const hotspotOptional = (id, pw) => pw && pw.ks3 ? !hotspotKs3(id) : ![...hotspotClasses(id)].some(c => c === 'core' || c === 'ht');
/** highest-priority class on the card (for its badge) */
export const hotspotMainClass = (id) => { const c = hotspotClasses(id); return c.has('core') ? 'core' : c.has('ht') ? 'ht' : c.has('support') ? 'support' : 'beyond'; };

// ------------------------------------------------------------------------------------------------ questions
// spec reference for every assessment item; tier 'H' = Higher Tier only; bio = Biology only; cls 'beyond' never counts;
// ks3 = on the KS3 pathway.
const Q = (spec, extra = {}) => ({ spec, tier: 'FH', cls: 'core', bio: false, ks3: false, ...extra });
const K = (spec, extra = {}) => Q(spec, { ks3: true, ...extra });
const H = (spec, extra = {}) => Q(spec, { tier: 'H', ...extra });
const B = { bio: true };
const SUP = { cls: 'support' };
export const QUESTION_META = {
  // checkpoint challenges
  de_q1: K('4.3.1.6'), de_q2: K('4.3.1.6'), de_q3: Q('4.3.1.6 4.2.2.6'),
  la_q1: K('4.3.1.2–4.3.1.5'), la_q2: Q('4.3.1.2 4.3.1.5'), la_q3: Q('4.1.1.5 MS 1b', SUP), la_q4: K('4.3.1.1 WS 1.4'),
  in_q1: Q('4.3.1.1'), in_q2: Q('4.1.1.6 MS 1a', B), in_q3: K('4.3.1.1'),
  ph_q1: K('4.3.1.6'), ph_q2: Q('4.3.1.6'),
  an_q1: K('4.3.1.6'), an_q2: Q('4.3.1.6'), an_q3: Q('4.3.1.6'),
  va_q1: K('4.3.1.7'), va_q2: Q('4.3.1.7 MS 4a, 1c'), va_q3: Q('4.3.1.7 WS 3.5'),
  md_q1: K('4.3.1.9'), md_q2: Q('4.3.1.8 4.6.3.8'), md_q3: K('4.3.1.8'), md_q4: Q('4.3.1.9'),
  mb_q1: H('4.3.2.1', B), mb_q2: H('4.3.2.2', B), mb_q3: H('4.3.2.2 WS 1.3', B),
  pt_q1: Q('4.3.1.2 4.3.1.4 4.3.3.1', B), pt_q2: K('4.3.3.2', B), pt_q3: Q('4.3.3.1', B),
  // exam practice
  xa1: K('4.3.1.1'), xa2: K('4.3.1.1'), xa3: K('4.3.1.6'), xa4: Q('4.3.1.5'), xa5: K('4.3.1.8'), xa6: K('4.3.1.7'), xa7: Q('4.3.1.9'), xa8: Q('4.3.3.1', B), xa9: H('4.3.2.1', B),
  xb1: Q('4.3.1.7 MS 1c'), xb2: Q('4.3.1.6 MS 4a'), xb3: Q('4.3.1.9 MS 1c'), xb4: Q('4.6.3.8 MS 1a'), xb5: Q('4.1.1.6 MS 1a', B), xb6: Q('4.3.1.6'),
  xc1: Q('4.3.1.1 4.3.1.6'), xc2: K('4.3.1.8'), xc3: Q('4.3.1.7'),
  x6_defence: Q('4.3.1.6'), x6_vaccine: Q('4.3.1.7'), x6_resist: Q('4.3.1.8 4.6.3.8'), x6_trials: Q('4.3.1.9'), x6_mab: H('4.3.2.1 4.3.2.2', B), x6_plant: Q('4.3.1.2 4.3.3.1 4.3.3.2', B),
  xe1: Q('4.3.1.9 WS 3.5'), xe2: Q('4.3.1.9 WS 2.2'), xe3: Q('4.3.1.7 WS 3.5'), xe4: Q('4.3.1.7 WS 3.5'), xe5: Q('4.3.1.7 WS 1.4'), xe6: Q('4.6.3.8 WS 3.5'), xe7: H('4.3.2.2 WS 1.3', B)
};
// investigation items take their investigation's spec
const INV_SPEC = {
  inv1: K('4.3.1.1 WS 2.2'), inv2: Q('4.3.1.7 WS 3.5, MS 4a'), inv3: Q('4.3.1.7 WS 1.4, 3.5'), inv4: Q('4.3.1.8 4.6.3.8 WS 3.5'), inv5: Q('4.3.1.9 WS 2.2, 3.5')
};
const INV_OVERRIDE = {};

/** classification of an assessment item; questions without an entry (e.g. hotspot quick checks) take their hotspot's class */
export function qMeta(q) {
  const id = q.id || '';
  if (QUESTION_META[id]) return QUESTION_META[id];
  if (INV_OVERRIDE[id]) return INV_OVERRIDE[id];
  const inv = id.match(/^(inv\d)_/); if (inv && INV_SPEC[inv[1]]) return INV_SPEC[inv[1]];
  if (id.endsWith('_q')) {
    const base = id.slice(0, -2), hs = HOTSPOT_CLASS[base];
    if (hs) { const c = hotspotMainClass(base); return { spec: hs.spec, tier: c === 'ht' ? 'H' : 'FH', cls: c === 'ht' ? 'core' : c, bio: hs.bio, ks3: hs.ks3 }; }
    if (base.startsWith('ft_')) return FIELD_TASK_META[base] || Q('4.3.1.6');
  }
  return Q('4.3.1.6');
}
const FIELD_TASK_META = { ft_barriers: K('4.3.1.6'), ft_pathogens: K('4.3.1.1'), ft_phago: K('4.3.1.6'), ft_match: K('4.3.1.6'), ft_preg: H('4.3.2.2', B), ft_plant: Q('4.3.3.1', B) };
/** does this question count towards completion and scores on this pathway? */
export const questionCounts = (q, pw) => {
  const m = qMeta(q);
  if (pw && pw.ks3) return !!m.ks3 && m.tier !== 'H' && m.cls !== 'beyond';
  if (m.cls === 'beyond') return false; if (m.tier === 'H' && !pw.counts.includes('ht')) return false; return true;
};

// ------------------------------------------------------------------------------------------------ vocabulary
// Every term in the vocabulary list is classified. Default: core.
export const VOCAB_CLASS = {
  microorganism: 'core', 'communicable disease': 'core', vector: 'core', droplet: 'support', hygiene: 'core', isolation: 'core', barrier: 'support', 'immune system': 'core',
  epidermis: 'support', dermis: 'support', wound: 'support', clot: 'support', platelets: 'support', 'tissue fluid': 'support', 'hydrochloric acid': 'support', pH: 'support',
  micrometre: 'support', nanometre: 'support', prokaryote: 'support', 'binary fission': 'support', plasmid: 'support', 'protein coat': 'support', 'genetic material': 'support', 'host cell': 'support',
  hyphae: 'support', spores: 'core', 'antiretroviral drug': 'core', 'incubation period': 'support', 'cell damage': 'core', receptor: 'beyond', replication: 'support', phagocyte: 'support', engulf: 'core',
  vesicle: 'support', enzyme: 'support', digest: 'core', 'non-specific': 'core', 'non-specific defence': 'core', lymphocyte: 'support', 'plasma cell': 'beyond', protein: 'support', complementary: 'support',
  'binding site': 'support', clump: 'support', neutralise: 'core', immunity: 'core', 'memory cell': 'support', 'primary response': 'support', 'secondary response': 'support', 'herd immunity': 'support',
  population: 'support', eradicate: 'support', evaluate: 'support', medicine: 'support', drug: 'core', 'antiviral drug': 'support', mutation: 'core', 'natural selection': 'core', MRSA: 'core', course: 'support',
  'monoclonal antibody': 'ht', hybridoma: 'ht', clone: 'ht', 'tumour cell': 'ht', hCG: 'ht', 'pregnancy test': 'ht', cancer: 'ht', 'side effect': 'ht',
  'plant disease': 'ht', discolouration: 'ht', 'stunted growth': 'core', 'mosaic pattern': 'core', chlorophyll: 'support', fungicide: 'core', aphid: 'core', pest: 'core', phloem: 'support',
  'nitrate ion': 'core', 'protein synthesis': 'core', deficiency: 'core', 'magnesium ion': 'core', chlorosis: 'core', cellulose: 'core', 'cell wall': 'core', cuticle: 'core', bark: 'core',
  'antibacterial chemical': 'core', poison: 'core', herbivore: 'core', thorn: 'core', mimicry: 'core', mould: 'support', 'food poisoning': 'core', 'sexually transmitted disease': 'core', mosquito: 'core'
};
export const vocabClass = (term) => VOCAB_CLASS[term] ?? VOCAB_CLASS[term.toLowerCase()] ?? 'core';
const VOCAB_BIO = ['monoclonal antibody', 'hybridoma', 'clone', 'tumour cell', 'hCG', 'pregnancy test', 'cancer', 'side effect', 'plant disease', 'discolouration', 'stunted growth', 'aphid', 'pest',
  'nitrate ion', 'protein synthesis', 'deficiency', 'magnesium ion', 'chlorosis', 'cellulose', 'cell wall', 'cuticle', 'bark', 'antibacterial chemical', 'poison', 'herbivore', 'thorn', 'mimicry', 'phloem'];
/** Biology-only vocabulary (4.3.2 and 4.3.3) */
export const vocabBio = (term) => VOCAB_BIO.includes(term);

/** terms that must never be classified core/ht (not in the specification) */
export const NOT_REQUIRED = ['lymphocyte', 'memory cell', 'plasma cell', 'herd immunity', 'receptor', 'phagocyte'];
