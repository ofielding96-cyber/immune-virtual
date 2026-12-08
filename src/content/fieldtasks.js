// Field tasks: short activities done IN the 3D scene (or in a tool opened from it), checked by ui/fieldtasks.js,
// each followed by a question.
// kind 'pick': click (or choose from the accessible list) each target in the scene. targets: [{ id: pick id prefix, alt, label }]
// kind 'control': change the scene's controls until check(env, st) is true.
// kind 'tool': use a tool – checked by a flag the tool sets (tool: the app tool to open).
const o = (t, ok, fb) => ({ t, ok: !!ok, fb });

export const FIELD_TASKS = [
  { id: 'ft_barriers', stops: ['b_body', 'st_acid'], kind: 'pick', title: 'Find the four barriers', ao: 'AO1',
    how: 'Click each of the body’s non-specific defences named in the AQA specification: the skin, the nose, the trachea (and bronchi) and the stomach. Use the list if you prefer.',
    targets: [{ id: 'skin', label: 'Skin' }, { id: 'nose', label: 'Nose' }, { id: 'trachea', alt: ['bronchi'], label: 'Trachea and bronchi' }, { id: 'stomach', label: 'Stomach' }],
    distract: ['Heart', 'Liver'],
    q: { id: 'ft_barriers_q', type: 'match', ao: 'AO1', marks: 2, prompt: 'Match each barrier to the way it defends the body.',
      pairs: [{ left: 'Stomach', answer: 'Acid kills pathogens' }, { left: 'Trachea', answer: 'Mucus traps pathogens; cilia move it away' }],
      choices: ['Acid kills pathogens', 'Mucus traps pathogens; cilia move it away', 'Makes antibodies', 'Engulfs pathogens'] } },
  { id: 'ft_pathogens', stops: ['pl_lab'], kind: 'pick', title: 'Identify the specimens', ao: 'AO1',
    how: 'Click one specimen of each type of pathogen: a bacterium, a virus, a fungus and a protist. Read the scale bar on each pedestal as you go.',
    targets: [{ id: 'bacterium', label: 'A bacterium' }, { id: 'virus', label: 'A virus' }, { id: 'fungus', alt: ['fungal'], label: 'A fungus' }, { id: 'protist', alt: ['plasmodium'], label: 'A protist' }],
    distract: ['A red blood cell', 'A white blood cell'],
    q: { id: 'ft_pathogens_q', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'Which pathogen on the pedestals is NOT a cell?',
      options: [o('The virus', 1, 'Correct: it is genetic material in a protein coat.'), o('The bacterium', 0, 'Bacteria are single cells.'), o('The protist', 0, 'Protists are single cells with a nucleus.'), o('The fungus', 0, 'Fungi are made of cells.')] } },
  { id: 'ft_phago', stops: ['ph_engulf', 'ph_digest'], kind: 'control', title: 'Look inside the phagocyte', ao: 'AO1',
    how: 'In Controls, turn on the cutaway and drag the stage slider into the digestion stage (past 85 %), so you can see the bacterium being broken down inside the vesicle.',
    check: (env) => !!env.params.cut && env.params.stage >= 0.85,
    q: { id: 'ft_phago_q', type: 'order', ao: 'AO1', marks: 2, prompt: 'Put what you saw in order.',
      items: ['The bacterium binds to the phagocyte', 'The membrane flows round it', 'It is enclosed in a vesicle', 'Granules release enzymes that digest it'] } },
  { id: 'ft_match', stops: ['ab_bind'], kind: 'control', title: 'Only the right fit', ao: 'AO2',
    how: 'In Controls, switch OFF the anti-B antibodies and keep the anti-A antibodies on. Watch until at least six anti-A antibodies have bound to bacterium A. Do any bind to bacterium B?',
    check: (env) => env.params.antiA && !env.params.antiB && (env.boundCount ? env.boundCount('A') >= 6 : false),
    q: { id: 'ft_match_q', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'Why did no anti-A antibody bind to bacterium B?',
      options: [o('Their binding sites are not complementary to bacterium B’s antigens', 1, 'Correct: antibodies are specific.'), o('Bacterium B was dead', 0, 'No.'), o('Anti-A antibodies cannot move', 0, 'They drift at random.'), o('There were not enough antibodies', 0, 'Shape, not number, is the reason.')] } },
  { id: 'ft_preg', stops: ['mb_preg'], kind: 'tool', tool: 'pregtest', flag: 'pregBoth', toolLabel: 'Open the pregnancy test model', title: 'Run a pregnancy test', ao: 'AO2',
    how: 'Higher Tier. Open the pregnancy test model and run it twice: once with urine containing hCG and once without. Watch where the labelled antibodies go each time.',
    q: { id: 'ft_preg_q', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'Why does a coloured line appear at the TEST line only when hCG is present?',
      options: [o('Fixed antibodies at the test line bind hCG, which is already carrying labelled antibodies', 1, 'Correct.'), o('hCG is coloured', 0, 'The colour comes from the label on the mobile antibodies.'), o('The urine reacts with the strip', 0, 'It is antibody binding.'), o('The control line moves', 0, 'No.')] } },
  { id: 'ft_plant', stops: ['pt_disease', 'pt_deficiency'], kind: 'pick', title: 'Diagnose the plants', ao: 'AO2',
    how: 'Biology only. Find a plant with each problem: tobacco mosaic virus, rose black spot, magnesium deficiency and aphids. Use the list if you prefer.',
    targets: [{ id: 'tomato plant with tobacco mosaic virus', alt: ['tobacco mosaic'], label: 'Tobacco mosaic virus' }, { id: 'rose with black spot', alt: ['black spot'], label: 'Rose black spot' },
      { id: 'plant with magnesium deficiency', alt: ['magnesium'], label: 'Magnesium deficiency' }, { id: 'aphids', alt: ['aphid'], label: 'Aphids' }],
    distract: ['Healthy rose', 'Healthy tomato plant'],
    q: { id: 'ft_plant_q', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'Which of the four problems could be treated with a fungicide?',
      options: [o('Rose black spot', 1, 'Correct: it is a fungus.'), o('Tobacco mosaic virus', 0, 'It is a virus.'), o('Magnesium deficiency', 0, 'Add magnesium (fertiliser).'), o('Aphids', 0, 'Insects: use insecticide or ladybirds.')] } }
];
