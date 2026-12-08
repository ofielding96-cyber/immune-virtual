// Expedition route. Every stop is a viewpoint in an environment.
// level: biological scale shown (room / body / organ / tissue / cell / organelle / molecular).
// path: which part of the infection story the stop belongs to – 'bacterial', 'viral' or null (both / neither).
// The persistent infection tracker (sim/infection.js) follows ONE infection through the expedition; TRACKER_STAGE says
// which moment of that infection each stop shows.
export const STOPS = [
  // 1 breaching the defences
  { id: 'b_body', env: 'body', name: 'The body’s first line of defence', level: 'body', subject: 'immune', path: null },
  { id: 'sk_intact', env: 'skin', name: 'Intact skin: a barrier', level: 'tissue', subject: 'immune', path: 'bacterial' },
  { id: 'sk_wound', env: 'skin', name: 'A cut breaks the barrier', level: 'tissue', subject: 'immune', path: 'bacterial' },
  { id: 'ep_cilia', env: 'epithelium', name: 'Mucus and cilia in the airways', level: 'cell', subject: 'immune', path: null },
  { id: 'st_acid', env: 'body', name: 'Stomach acid', level: 'organ', subject: 'immune', path: null },
  // 2 pathogen lab
  { id: 'pl_lab', env: 'pathlab', name: 'The pathogen lab', level: 'room', subject: 'lab', path: null },
  { id: 'pl_bact', env: 'pathlab', name: 'Bacteria', level: 'cell', subject: 'lab', path: 'bacterial' },
  { id: 'pl_virus', env: 'pathlab', name: 'Viruses', level: 'molecular', subject: 'lab', path: 'viral' },
  { id: 'pl_fungus', env: 'pathlab', name: 'Fungi', level: 'cell', subject: 'lab', path: null },
  { id: 'pl_protist', env: 'pathlab', name: 'Protists', level: 'cell', subject: 'lab', path: null },
  // 3 infection
  { id: 'in_tissue', env: 'infection', name: 'Bacteria multiply in the tissue', level: 'tissue', subject: 'immune', path: 'bacterial' },
  { id: 'in_toxin', env: 'infection', name: 'Toxins damage cells', level: 'cell', subject: 'immune', path: 'bacterial' },
  { id: 'vi_attach', env: 'virus', name: 'A virus enters a cell', level: 'cell', subject: 'immune', path: 'viral' },
  { id: 'vi_replicate', env: 'virus', name: 'Viruses replicate inside the cell', level: 'organelle', subject: 'immune', path: 'viral' },
  { id: 'vi_release', env: 'virus', name: 'New viruses leave the cell', level: 'cell', subject: 'immune', path: 'viral' },
  // 4 phagocytosis
  { id: 'ph_approach', env: 'phago', name: 'A phagocyte finds a bacterium', level: 'cell', subject: 'immune', path: 'bacterial' },
  { id: 'ph_engulf', env: 'phago', name: 'Engulfing the pathogen', level: 'cell', subject: 'immune', path: 'bacterial' },
  { id: 'ph_digest', env: 'phago', name: 'Digesting the pathogen', level: 'organelle', subject: 'immune', path: 'bacterial' },
  // 5 antibodies
  { id: 'ab_lymph', env: 'lymph', name: 'Lymphocytes make antibodies', level: 'cell', subject: 'immune', path: null },
  { id: 'ab_bind', env: 'antibody', name: 'Antibodies bind to antigens', level: 'molecular', subject: 'immune', path: null },
  { id: 'ab_antitoxin', env: 'antibody', name: 'Agglutination and antitoxins', level: 'molecular', subject: 'immune', path: 'bacterial' },
  // 6 vaccination
  { id: 'va_vaccine', env: 'lymph', name: 'A vaccine', level: 'cell', subject: 'immune', path: null },
  { id: 'va_memory', env: 'lymph', name: 'Memory cells: the second response', level: 'cell', subject: 'immune', path: null },
  { id: 'va_herd', env: 'population', name: 'Vaccination in a population', level: 'room', subject: 'lab', path: null },
  // 7 medicines
  { id: 'md_lab', env: 'medlab', name: 'The medicines lab', level: 'room', subject: 'lab', path: null },
  { id: 'md_antibiotic', env: 'medlab', name: 'Antibiotics and painkillers', level: 'cell', subject: 'lab', path: null },
  { id: 'md_resistance', env: 'medlab', name: 'Antibiotic resistance', level: 'cell', subject: 'lab', path: 'bacterial' },
  { id: 'md_discovery', env: 'medlab', name: 'Discovering drugs', level: 'room', subject: 'lab', path: null },
  { id: 'md_trials', env: 'medlab', name: 'Testing new drugs', level: 'room', subject: 'lab', path: null },
  // 8 monoclonal antibodies
  { id: 'mb_produce', env: 'mab', name: 'Making monoclonal antibodies', level: 'cell', subject: 'lab', path: null },
  { id: 'mb_preg', env: 'mab', name: 'Pregnancy tests', level: 'room', subject: 'lab', path: null },
  { id: 'mb_cancer', env: 'mab', name: 'Treating cancer', level: 'cell', subject: 'lab', path: null },
  // 9 plants
  { id: 'pt_garden', env: 'plant', name: 'The plant health garden', level: 'room', subject: 'plant', path: null },
  { id: 'pt_disease', env: 'plant', name: 'Plant diseases', level: 'organ', subject: 'plant', path: null },
  { id: 'pt_deficiency', env: 'plant', name: 'Pests and mineral deficiencies', level: 'organ', subject: 'plant', path: null },
  { id: 'pt_defence', env: 'plant', name: 'How plants defend themselves', level: 'organ', subject: 'plant', path: null }
];

export const CHECKPOINTS = [
  { id: 'cp_defence', n: 1, title: 'Breaching the defences', area: 'Skin, airways, stomach', stops: ['b_body', 'sk_intact', 'sk_wound', 'ep_cilia', 'st_acid'], spec: '4.3.1.6',
    brief: 'Pathogens are all around us. Explore the barriers that keep most of them out – the skin, the nose, the airways and the stomach – then watch bacteria get in through a cut.',
    focus: 'Non-specific defences act against ANY pathogen: skin, nose hairs and mucus, cilia, and stomach acid. They try to stop pathogens getting in.' },
  { id: 'cp_lab', n: 2, title: 'The pathogen lab', area: 'Specimen lab', stops: ['pl_lab', 'pl_bact', 'pl_virus', 'pl_fungus', 'pl_protist'], spec: '4.3.1.1–4.3.1.5',
    brief: 'Four kinds of pathogen, four specimens. Compare their sizes and structures, how they cause disease and how they spread – then open the disease casebook.',
    focus: 'Pathogens are bacteria, viruses, protists and fungi. Bacteria may make toxins; viruses live and reproduce inside cells, damaging them.' },
  { id: 'cp_infect', n: 3, title: 'Infection', area: 'Tissue → cell', stops: ['in_tissue', 'in_toxin', 'vi_attach', 'vi_replicate', 'vi_release'], spec: '4.3.1.1',
    brief: 'Follow bacteria multiplying in body tissue and releasing toxins. Then follow a virus into a cell, watch it replicate, and see the new viruses leave.',
    focus: 'Bacteria reproduce rapidly and may produce toxins that damage tissues. Viruses replicate inside cells, damaging them.' },
  { id: 'cp_phago', n: 4, title: 'Phagocytosis', area: 'White blood cell', stops: ['ph_approach', 'ph_engulf', 'ph_digest'], spec: '4.3.1.6',
    brief: 'A phagocyte – a kind of white blood cell – meets a bacterium. Control the sequence and cut the cell open to see the pathogen digested.',
    focus: 'Phagocytosis: the white blood cell engulfs the pathogen and digests it. It works on many kinds of pathogen (it is not specific).' },
  { id: 'cp_antibody', n: 5, title: 'Antibodies', area: 'Lymphocytes → molecules', stops: ['ab_lymph', 'ab_bind', 'ab_antitoxin'], spec: '4.3.1.6',
    brief: 'Lymphocytes make antibodies. Watch antibodies drift until they meet the antigen they fit, see them clump pathogens together and neutralise toxins.',
    focus: 'Antibodies are specific: each fits ONE antigen shape. White blood cells also make antitoxins that neutralise toxins.' },
  { id: 'cp_vaccine', n: 6, title: 'Vaccination', area: 'Lymph node → population', stops: ['va_vaccine', 'va_memory', 'va_herd'], spec: '4.3.1.7',
    brief: 'Run the vaccination simulator: see why the second response is faster and bigger, then vaccinate a population and watch how far an infection spreads.',
    focus: 'A vaccine contains dead or inactive pathogens. Memory cells let the body make the right antibodies quickly if the real pathogen enters.' },
  { id: 'cp_medicine', n: 7, title: 'Medicines', area: 'Medicines lab', stops: ['md_lab', 'md_antibiotic', 'md_resistance', 'md_discovery', 'md_trials'], spec: '4.3.1.8 · 4.3.1.9',
    brief: 'Compare antibiotics with painkillers, watch resistance evolve, trace three drugs back to plants and a mould, and design a fair clinical trial.',
    focus: 'Antibiotics kill bacteria but NOT viruses. Painkillers treat symptoms but do not kill pathogens. New drugs are tested for toxicity, efficacy and dose.' },
  { id: 'cp_mab', n: 8, title: 'Monoclonal antibodies', area: 'Biotech lab', stops: ['mb_produce', 'mb_preg', 'mb_cancer'], spec: '4.3.2 (Biology only · HT only)',
    brief: 'Higher Tier and Biology only. Make a hybridoma, use monoclonal antibodies in a pregnancy test, and target a cancer cell.',
    focus: 'Monoclonal antibodies come from a single clone of cells and bind to one specific antigen. They are made by hybridoma cells.' },
  { id: 'cp_plant', n: 9, title: 'Plant disease and defence', area: 'Garden', stops: ['pt_garden', 'pt_disease', 'pt_deficiency', 'pt_defence'], spec: '4.3.3 (Biology only)',
    brief: 'Biology only. Diagnose diseased plants, spot pests and mineral deficiencies, and explore the physical, chemical and mechanical defences of plants.',
    focus: 'Plant diseases: TMV (virus), black spot (fungus), aphids (insects). Nitrate and magnesium deficiencies. Plants defend themselves physically, chemically and mechanically.' }
];
export const checkpointOf = (stopId) => CHECKPOINTS.find(c => c.stops.includes(stopId));
export const stopIndex = (id) => STOPS.findIndex(s => s.id === id);

/** where each scale step goes for each subject */
export const SCALE_MAP = {
  immune: { body: 'b_body', organ: 'st_acid', tissue: 'sk_wound', cell: 'ph_approach', organelle: 'ph_digest', molecular: 'ab_bind' },
  lab: { room: 'pl_lab', cell: 'pl_bact', molecular: 'pl_virus', body: 'b_body' },
  plant: { room: 'pt_garden', organ: 'pt_disease' }
};

/** which moment of the tracked infection each stop shows (stage ids from sim/infection.js STORY), or null */
export const TRACKER_STAGE = {
  b_body: 'exposure', sk_intact: 'exposure', sk_wound: 'entry', ep_cilia: 'exposure', st_acid: 'exposure',
  pl_lab: null, pl_bact: null, pl_virus: null, pl_fungus: null, pl_protist: null,
  in_tissue: 'multiply', in_toxin: 'symptoms', vi_attach: 'entry', vi_replicate: 'multiply', vi_release: 'symptoms',
  ph_approach: 'phagocytes', ph_engulf: 'phagocytes', ph_digest: 'phagocytes',
  ab_lymph: 'antibodies', ab_bind: 'antibodies', ab_antitoxin: 'antibodies',
  va_vaccine: 'memory', va_memory: 'memory', va_herd: null,
  md_lab: null, md_antibiotic: 'treatment', md_resistance: 'treatment', md_discovery: null, md_trials: null,
  mb_produce: null, mb_preg: null, mb_cancer: null,
  pt_garden: null, pt_disease: null, pt_deficiency: null, pt_defence: null
};

/** the optional opening cinematic */
export const CINEMATIC = [
  { stop: 'b_body', text: 'Every day you meet millions of microorganisms. Almost all of them are harmless.', ms: 5000 },
  { stop: 'sk_intact', text: 'A few are pathogens – microorganisms that cause disease. Your skin keeps most of them out.', ms: 4800 },
  { stop: 'sk_wound', text: 'But a single cut is an open door.', ms: 4200 },
  { stop: 'ph_engulf', text: 'Inside, white blood cells are waiting. Some engulf pathogens and digest them…', ms: 4800 },
  { stop: 'ab_bind', text: '…others make antibodies that fit one pathogen, and one pathogen only.', ms: 4800 },
  { stop: 'b_body', text: 'Your mission: follow an infection, witness the immune response, and discover how medicine fights disease.', ms: 6500 }
];

/** narrative bridges shown during the transition between two environments (from env > to env) */
export const BRIDGES = {
  'body>skin': 'Closer: a block of skin, magnified about a thousand times.',
  'skin>body': 'Back out to the whole body.',
  'skin>epithelium': 'Another barrier: the lining of the airways, where mucus traps pathogens.',
  'epithelium>body': 'From the airways to the stomach, where acid waits for anything swallowed.',
  'body>pathlab': 'Into the pathogen lab: four kinds of pathogen, magnified on their pedestals.',
  'pathlab>infection': 'Back inside the body: bacteria have got through the cut.',
  'infection>virus': 'A different kind of invader. Shrinking to the scale of a single virus.',
  'virus>phago': 'The body fights back. A white blood cell squeezes out of a capillary towards the bacteria.',
  'phago>lymph': 'In a lymph node, lymphocytes are meeting the pathogen’s antigens.',
  'lymph>antibody': 'Down to the scale of single protein molecules: the antibodies.',
  'antibody>lymph': 'Back to the lymphocytes – and to what a vaccine does.',
  'lymph>population': 'From one person to a whole population.',
  'population>medlab': 'When the defences need help: the medicines lab.',
  'medlab>mab': 'Antibodies made to order: the biotechnology lab.',
  'mab>plant': 'Plants get diseases too. Out into the garden.',
  'plant>body': 'From the garden back to the human body.'
};
