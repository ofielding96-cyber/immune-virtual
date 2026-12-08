// Expedition lengths and topic missions, built from the same environments, hotspots and tasks.
// stops/hotspots null = all. "investigations" lists the five virtual investigations (see INV_NAMES in core/progress.js):
// transmission, response (primary/secondary), coverage (vaccination), resistance, trial.
// Lengths and missions are independent of the curriculum PATHWAY (KS3 / Foundation / Higher / Advanced, see curriculum.js).
// Use ?mission=<id> in the URL to start directly in a mission (e.g. ?mission=vaccination).
const ALL_FT = ['ft_barriers', 'ft_pathogens', 'ft_phago', 'ft_match', 'ft_preg', 'ft_plant'];
const ALL_INV = ['transmission', 'response', 'coverage', 'resistance', 'trial'];
const EXAM_CORE = ['A. Multiple choice', 'B. Data and calculations', 'C. Sequencing and explaining'];

export const EXPEDITIONS = {
  express: {
    id: 'express', kind: 'length', name: 'Express', time: '20–25 minutes',
    desc: 'The essential story: barriers, the four pathogens, bacteria and viruses multiplying, phagocytosis, antibodies, vaccination and antibiotics, with two field tasks and a short multiple-choice check.',
    stops: ['b_body', 'sk_wound', 'pl_lab', 'in_tissue', 'vi_replicate', 'ph_engulf', 'ab_bind', 'va_memory', 'md_antibiotic', 'md_resistance'],
    hotspots: ['h_pathogens', 'h_spread', 'h_nonspecific', 'h_wound', 'h_four_types', 'h_in_multiply', 'h_vi_replicate', 'h_ph_engulf', 'h_ab_antigen', 'h_ab_antibody',
      'h_va_memory', 'h_va_secondary', 'h_md_antibiotic', 'h_md_virus', 'h_md_painkiller', 'h_md_resist'],
    fieldTasks: ['ft_barriers', 'ft_pathogens'], challenges: false, investigations: [], exam: ['A. Multiple choice']
  },
  core: {
    id: 'core', kind: 'length', name: 'Core', time: '50–60 minutes',
    desc: 'Every checkpoint and challenge, all six field tasks, the primary/secondary response and antibiotic resistance investigations, and the core exam sections.',
    stops: null, hotspots: null, fieldTasks: ALL_FT, challenges: true, investigations: ['response', 'resistance'], exam: EXAM_CORE
  },
  full: {
    id: 'full', kind: 'length', name: 'Full', time: '100–130 minutes (can be split over lessons)',
    desc: 'Everything: all field tasks, all five investigations, the disease casebook and every exam section, including the six 6-mark questions.',
    stops: null, hotspots: null, fieldTasks: ALL_FT, challenges: true, investigations: ALL_INV, exam: 'all'
  },
  // ---------------- topic missions
  defences: {
    id: 'defences', kind: 'mission', name: 'Mission: The body’s defences', time: '20 minutes', spec: '4.3.1.6',
    desc: 'Skin, nose, airways and stomach, then phagocytes and antibodies. Ends with the defences 6-mark question.',
    stops: ['b_body', 'sk_intact', 'sk_wound', 'ep_cilia', 'st_acid', 'ph_engulf', 'ab_bind'], hotspots: null,
    fieldTasks: ['ft_barriers'], challenges: true, investigations: [], exam: ['D. Six-mark questions'], examOnly: ['x6_defence']
  },
  pathogens: {
    id: 'pathogens', kind: 'mission', name: 'Mission: Meet the pathogens', time: '15–20 minutes', spec: '4.3.1.1',
    desc: 'The pathogen lab: bacteria, viruses, fungi and protists, their sizes, how they cause disease and how they spread.',
    stops: ['pl_lab', 'pl_bact', 'pl_virus', 'pl_fungus', 'pl_protist'], hotspots: null,
    fieldTasks: ['ft_pathogens'], challenges: true, investigations: ['transmission'], exam: ['A. Multiple choice']
  },
  diseases: {
    id: 'diseases', kind: 'mission', name: 'Mission: The disease casebook', time: '20 minutes', spec: '4.3.1.2–4.3.1.5',
    desc: 'Measles, HIV, tobacco mosaic virus, Salmonella, gonorrhoea, rose black spot and malaria: symptoms, spread, treatment and prevention.',
    stops: ['pl_bact', 'pl_virus', 'pl_fungus', 'pl_protist', 'pt_disease'], hotspots: ['h_bact_diseases', 'h_viral_diseases', 'h_fungi', 'h_protist', 'h_malaria', 'h_pt_tmv', 'h_pt_blackspot', 'h_toxins', 'h_virus'],
    fieldTasks: [], challenges: true, investigations: ['transmission'], exam: ['A. Multiple choice']
  },
  immunity: {
    id: 'immunity', kind: 'mission', name: 'Mission: The immune response', time: '25 minutes', spec: '4.3.1.1 · 4.3.1.6',
    desc: 'Follow an infection: bacteria multiply and release toxins, a virus replicates, a phagocyte engulfs and digests, and antibodies bind. Uses the infection tracker throughout.',
    stops: ['sk_wound', 'in_tissue', 'in_toxin', 'vi_attach', 'vi_replicate', 'vi_release', 'ph_approach', 'ph_engulf', 'ph_digest', 'ab_lymph', 'ab_bind', 'ab_antitoxin'], hotspots: null,
    fieldTasks: ['ft_phago', 'ft_match'], challenges: true, investigations: [], exam: ['B. Data and calculations']
  },
  vaccination: {
    id: 'vaccination', kind: 'mission', name: 'Mission: Vaccination', time: '25 minutes', spec: '4.3.1.7',
    desc: 'What a vaccine does, memory cells and the faster second response, and vaccination across a population. Ends with the vaccination 6-mark question.',
    stops: ['ab_lymph', 'va_vaccine', 'va_memory', 'va_herd'], hotspots: null,
    fieldTasks: [], challenges: true, investigations: ['response', 'coverage'], exam: ['D. Six-mark questions'], examOnly: ['x6_vaccine']
  },
  antibiotics: {
    id: 'antibiotics', kind: 'mission', name: 'Mission: Antibiotics and painkillers', time: '15 minutes', spec: '4.3.1.8',
    desc: 'Why antibiotics kill bacteria but not viruses, and why painkillers only treat symptoms.',
    stops: ['md_lab', 'md_antibiotic', 'vi_replicate'], hotspots: null,
    fieldTasks: [], challenges: true, investigations: [], exam: ['A. Multiple choice']
  },
  resistance: {
    id: 'resistance', kind: 'mission', name: 'Mission: Antibiotic resistance', time: '20 minutes', spec: '4.3.1.8 · 4.6.3.8',
    desc: 'Watch natural selection in a population of bacteria and find out how to slow it down. Ends with the resistance 6-mark question.',
    stops: ['md_antibiotic', 'md_resistance'], hotspots: null,
    fieldTasks: [], challenges: true, investigations: ['resistance'], exam: ['D. Six-mark questions'], examOnly: ['x6_resist']
  },
  drugdevelopment: {
    id: 'drugdevelopment', kind: 'mission', name: 'Mission: Discovering and testing drugs', time: '20–25 minutes', spec: '4.3.1.9',
    desc: 'Digitalis, aspirin and penicillin; preclinical testing, clinical trials, placebos and double-blind trials. Ends with the trials 6-mark question.',
    stops: ['md_lab', 'md_discovery', 'md_trials'], hotspots: null,
    fieldTasks: [], challenges: true, investigations: ['trial'], exam: ['D. Six-mark questions', 'E. Evaluating evidence'], examOnly: ['x6_trials', 'xe1', 'xe2']
  },
  monoclonal: {
    id: 'monoclonal', kind: 'mission', name: 'Mission: Monoclonal antibodies (HT, Biology only)', time: '20 minutes', spec: '4.3.2',
    desc: 'Make a hybridoma, run a pregnancy test and target a cancer cell. Higher Tier and Biology only.',
    stops: ['ab_bind', 'mb_produce', 'mb_preg', 'mb_cancer'], hotspots: null,
    fieldTasks: ['ft_preg'], challenges: true, investigations: [], exam: ['D. Six-mark questions'], examOnly: ['x6_mab', 'xe7']
  },
  plants: {
    id: 'plants', kind: 'mission', name: 'Mission: Plant disease and defence (Biology only)', time: '20 minutes', spec: '4.3.3 · 4.3.1.2 · 4.3.1.4',
    desc: 'Diagnose TMV, black spot, aphids and mineral deficiencies, then explore how plants defend themselves.',
    stops: ['pt_garden', 'pt_disease', 'pt_deficiency', 'pt_defence'], hotspots: null,
    fieldTasks: ['ft_plant'], challenges: true, investigations: [], exam: ['D. Six-mark questions'], examOnly: ['x6_plant']
  }
};
export const LENGTHS = ['express', 'core', 'full'];
export const MISSIONS = ['defences', 'pathogens', 'diseases', 'immunity', 'vaccination', 'antibiotics', 'resistance', 'drugdevelopment', 'monoclonal', 'plants'];
export const expeditionOf = (d) => EXPEDITIONS[d && d.expedition] || EXPEDITIONS.core;
