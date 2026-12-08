// Original assessment items for AQA GCSE Biology 8461, Topic 4.3 Infection and response.
// ao: AO1 knowledge, AO2 application, AO3 analysis/evaluation (judged by what the pupil actually does). cmd = command word.
// Tier (Higher Tier only), Biology-only status, KS3 suitability and the classification of every item live in
// src/content/curriculum.js (QUESTION_META).
// Objective items (mcq, order, match, calc) are marked automatically; calc accepts equivalent forms and sensible rounding.
// Short and extended answers are SELF-ASSESSED against a mark scheme: the app never marks free text by keyword matching.
// Extended (6-mark) items carry: points (indicative content), levels (level descriptors), model (a model answer),
// misconceptions (common errors that lose marks), chains (weak → strong reasoning), plan (a planning frame) and tip.
// Every number in a data question comes from the shared model (sim/infection.js) via figures.js.
import { outbreakTrials } from '../sim/infection.js';
import { RESPONSE_SVG, responseData, OUTBREAK_TABLE_HTML, outbreakData, RESIST_TABLE_HTML, resistanceData, TRIAL_TABLE_HTML, trialData, GROWTH_TABLE_HTML, INFECTION_SVG, infectionSeries, tableHTML, barChartSVG } from './figures.js';
const o = (t, ok, fb) => ({ t, ok: !!ok, fb });

const RD = responseData(), OB = Object.fromEntries(outbreakData().map(r => [r.coverage, r])), RS = resistanceData(), TR = trialData();
const IS = infectionSeries();
const peakOf = (pts) => pts.reduce((a, p) => p[1] > a[1] ? p : a);
const PB = peakOf(IS.pathogen), PA = peakOf(IS.antibody);
const DRUG = TR.groups[0], PLAC = TR.groups[1];
const RUNS50 = outbreakTrials({ coverage: 0.5 }).runs.map(r => Math.round(r.attackRate * 100));
const NOABX = resistanceData(false);

export const CHALLENGES = {
  cp_defence: [
    { id: 'de_q1', type: 'match', ao: 'AO1', marks: 4, prompt: 'Match each non-specific defence to how it protects the body.',
      pairs: [{ left: 'Skin', answer: 'A barrier that pathogens cannot pass through' }, { left: 'Nose', answer: 'Hairs and mucus trap particles' }, { left: 'Trachea and bronchi', answer: 'Mucus traps pathogens; cilia move it to the throat' }, { left: 'Stomach', answer: 'Acid kills pathogens' }],
      choices: ['A barrier that pathogens cannot pass through', 'Hairs and mucus trap particles', 'Mucus traps pathogens; cilia move it to the throat', 'Acid kills pathogens', 'Makes antibodies against one pathogen'] },
    { id: 'de_q2', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'A gardener cuts their hand on a thorn. Two days later the cut is red, swollen and painful. What is the most likely explanation?',
      options: [o('Bacteria from the skin entered through the cut and multiplied in the tissue', 1, 'Correct: the cut broke the skin barrier.'), o('The thorn injected a virus into the blood cells', 0, 'Possible but much less likely; skin bacteria are the usual cause.'),
        o('The skin stopped making antibodies', 0, 'Skin does not make antibodies.'), o('Stomach acid reached the hand', 0, 'No.')] },
    { id: 'de_q3', type: 'short', ao: 'AO2', marks: 3, cmd: 'Explain', prompt: 'Smoking damages cilia. Explain why smokers are more likely to get lung infections. (3 marks)',
      points: ['Mucus in the trachea and bronchi traps pathogens', 'Damaged cilia cannot move the mucus (and trapped pathogens) up to the throat', 'So pathogens stay in the airways / reach the lungs, where they can cause infection'] }
  ],
  cp_lab: [
    { id: 'la_q1', type: 'match', ao: 'AO1', marks: 4, prompt: 'Match each disease to the type of pathogen that causes it.',
      pairs: [{ left: 'Measles', answer: 'Virus' }, { left: 'Salmonella food poisoning', answer: 'Bacterium' }, { left: 'Malaria', answer: 'Protist' }, { left: 'Rose black spot', answer: 'Fungus' }],
      choices: ['Virus', 'Bacterium', 'Protist', 'Fungus', 'Antibody'] },
    { id: 'la_q2', type: 'match', ao: 'AO1', marks: 3, prompt: 'Match each disease to how it is spread.',
      pairs: [{ left: 'Measles', answer: 'Inhaling droplets from coughs and sneezes' }, { left: 'HIV', answer: 'Sexual contact or exchange of body fluids' }, { left: 'Malaria', answer: 'Mosquitoes (a vector)' }],
      choices: ['Inhaling droplets from coughs and sneezes', 'Sexual contact or exchange of body fluids', 'Mosquitoes (a vector)', 'Eating undercooked food'] },
    { id: 'la_q3', type: 'calc', ao: 'AO2', marks: 2, cmd: 'Calculate', prompt: 'MS 1b. In a photograph taken through an electron microscope, a bacterium is 30 mm long. The magnification is × 15 000. Calculate the real length of the bacterium in micrometres (µm).',
      answer: 2, abs: 0.01, unit: 'µm', solution: ['real size = image size ÷ magnification', '30 mm ÷ 15 000 = 0.002 mm', '0.002 mm × 1000 = 2 µm'], alts: [{ value: 0.002, wrong: true, note: 'That is in millimetres – convert to µm (× 1000).' }] },
    { id: 'la_q4', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'A new disease spreads to people who drink water from one well. Which type of control would work best?',
      options: [o('Provide clean drinking water', 1, 'Correct: it is spread by water.'), o('Use mosquito nets', 0, 'That controls a vector.'), o('Give everyone painkillers', 0, 'Painkillers do not stop spread.'), o('Wear face masks', 0, 'That reduces airborne spread.')] }
  ],
  cp_infect: [
    { id: 'in_q1', type: 'order', ao: 'AO1', marks: 3, prompt: 'Put the stages of a viral infection of a cell in order.',
      items: ['The virus attaches to the membrane of a host cell', 'The virus (or its genetic material) enters the cell', 'The cell is made to copy the viral genetic material and make viral proteins', 'New viruses are assembled inside the cell', 'New viruses leave the cell, damaging it, and infect other cells'] },
    { id: 'in_q2', type: 'calc', ao: 'AO2', marks: 2, cmd: 'Calculate', figure: GROWTH_TABLE_HTML(), prompt: 'Biology only (4.1.1.6). A bacterium divides every 20 minutes. Calculate how many bacteria there will be after 4 hours, starting with one bacterium.',
      answer: 4096, rel: 0.001, unit: 'bacteria', solution: ['4 hours = 240 minutes', '240 ÷ 20 = 12 divisions', '2¹² = 4096 bacteria'] },
    { id: 'in_q3', type: 'short', ao: 'AO1', marks: 2, cmd: 'Compare', prompt: 'Compare how bacteria and viruses make us ill. (2 marks)',
      points: ['Bacteria reproduce rapidly (outside our cells) and may produce toxins that damage tissues', 'Viruses live and reproduce INSIDE our cells, damaging them'] }
  ],
  cp_phago: [
    { id: 'ph_q1', type: 'order', ao: 'AO1', marks: 3, prompt: 'Put the stages of phagocytosis in order.',
      items: ['The phagocyte moves towards the pathogen', 'The phagocyte recognises and binds to the pathogen', 'The cell membrane flows round the pathogen and engulfs it', 'The pathogen is enclosed in a vesicle inside the cell', 'Enzymes digest the pathogen'] },
    { id: 'ph_q2', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'Why is phagocytosis described as a NON-specific defence?',
      options: [o('Phagocytes engulf many different kinds of pathogen', 1, 'Correct.'), o('Phagocytes only engulf one kind of pathogen', 0, 'That would be specific.'), o('Phagocytes make antibodies', 0, 'Lymphocytes make antibodies.'), o('Phagocytosis happens in the stomach', 0, 'No.')] }
  ],
  cp_antibody: [
    { id: 'an_q1', type: 'match', ao: 'AO1', marks: 4, prompt: 'Match each term to its description.',
      pairs: [{ left: 'Antigen', answer: 'A molecule on the surface of a pathogen' }, { left: 'Antibody', answer: 'A protein that binds to one specific antigen' }, { left: 'Antitoxin', answer: 'Binds to a toxin and neutralises it' }, { left: 'Phagocytosis', answer: 'Engulfing and digesting a pathogen' }],
      choices: ['A molecule on the surface of a pathogen', 'A protein that binds to one specific antigen', 'Binds to a toxin and neutralises it', 'Engulfing and digesting a pathogen', 'A medicine that kills bacteria'] },
    { id: 'an_q2', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'Antibodies against the measles virus do not protect against the chickenpox virus. Why?',
      options: [o('Antibodies are specific: their shape only fits the antigens of one pathogen', 1, 'Correct.'), o('Chickenpox is a bacterium', 0, 'It is a virus.'), o('Antibodies only work against bacteria', 0, 'They bind to viruses too.'), o('Chickenpox viruses have no antigens', 0, 'All pathogens have antigens.')] },
    { id: 'an_q3', type: 'short', ao: 'AO2', marks: 3, cmd: 'Explain', prompt: 'Explain how antibodies help white blood cells to destroy bacteria. (3 marks)',
      points: ['Antibodies have a shape complementary to the antigens on the bacteria, so they bind to them (specific)', 'Antibodies clump bacteria together / mark them', 'So phagocytes can recognise and engulf (and digest) them more easily'] }
  ],
  cp_vaccine: [
    { id: 'va_q1', type: 'order', ao: 'AO1', marks: 3, prompt: 'Put the events of vaccination and later infection in order.',
      items: ['Dead or inactive pathogens are injected', 'White blood cells respond to the antigens and produce antibodies', 'Memory cells remain in the body', 'The live pathogen enters the body later', 'White blood cells rapidly produce the correct antibodies, preventing illness'] },
    { id: 'va_q2', type: 'calc', ao: 'AO2', marks: 2, cmd: 'Calculate', figure: RESPONSE_SVG(), prompt: `MS 4a, 1c. Use the graph. The peak after the first exposure is ${RD.primary.value.toFixed(0)} units; the peak after the second exposure is ${RD.secondary.value.toFixed(0)} units. How many times greater is the second peak? Give your answer to 1 decimal place.`,
      answer: +(Math.round(RD.secondary.value) / Math.round(RD.primary.value)).toFixed(1), abs: 0.06, unit: 'times', solution: [`${Math.round(RD.secondary.value)} ÷ ${Math.round(RD.primary.value)} = ${(Math.round(RD.secondary.value) / Math.round(RD.primary.value)).toFixed(2)}`, `≈ ${(Math.round(RD.secondary.value) / Math.round(RD.primary.value)).toFixed(1)} times`] },
    { id: 'va_q3', type: 'short', ao: 'AO3', marks: 3, cmd: 'Use the data', figure: OUTBREAK_TABLE_HTML(), prompt: 'Use the table. Describe how the percentage vaccinated affects the spread of the disease, and explain why. (3 marks)',
      points: [`As the percentage vaccinated rises, the percentage infected falls (from ${OB[0].infected} % with no vaccination to ${OB[90].infected} % at 90 % vaccinated)`, `The fall is not proportional: it is largest between 30 % and 70 % vaccinated (${OB[30].infected} % → ${OB[70].infected} %)`, 'Vaccinated people are immune, so an infected person meets fewer people who can catch the disease; spread is reduced, protecting unvaccinated people too'] }
  ],
  cp_medicine: [
    { id: 'md_q1', type: 'match', ao: 'AO1', marks: 3, prompt: 'Match each drug to the organism it originates from.',
      pairs: [{ left: 'Digitalis', answer: 'Foxglove' }, { left: 'Aspirin', answer: 'Willow' }, { left: 'Penicillin', answer: 'Penicillium mould' }], choices: ['Foxglove', 'Willow', 'Penicillium mould', 'Mint'] },
    { id: 'md_q2', type: 'order', ao: 'AO1', marks: 3, prompt: 'Order the steps by which a population of bacteria becomes resistant to an antibiotic.',
      items: ['A random mutation makes a few bacteria resistant', 'The antibiotic kills the susceptible bacteria', 'The resistant bacteria survive and reproduce', 'Their offspring inherit the resistance', 'Most of the population is now resistant'] },
    { id: 'md_q3', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'Which of these infections would be treated with an antibiotic?',
      options: [o('Gonorrhoea', 1, 'Correct: it is bacterial (though many strains are now resistant to penicillin).'), o('Measles', 0, 'Viral.'), o('HIV', 0, 'Viral: antiretroviral drugs are used.'), o('A cold', 0, 'Viral.')] },
    { id: 'md_q4', type: 'order', ao: 'AO1', marks: 3, prompt: 'Order the stages of testing a new drug.',
      items: ['Preclinical testing on cells and tissues', 'Preclinical testing on live animals', 'Very low doses given to healthy volunteers', 'Trials on patients to find the optimum dose', 'Results checked by peer review before publication'] }
  ],
  cp_mab: [
    { id: 'mb_q1', type: 'order', ao: 'AO1', marks: 3, prompt: 'Higher Tier. Order the steps in making monoclonal antibodies.',
      items: ['A mouse is injected with the antigen', 'Lymphocytes that make the matching antibody are collected', 'A lymphocyte is combined with a tumour cell to make a hybridoma', 'A single hybridoma cell is cloned', 'The antibodies are collected and purified'] },
    { id: 'mb_q2', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'Higher Tier. A pregnancy test shows a line in the control window only. What does this mean?',
      options: [o('The test worked and the woman is not pregnant (no hCG detected)', 1, 'Correct.'), o('The woman is pregnant', 0, 'A pregnant woman would also have a test line.'), o('The test has not worked', 0, 'The control line shows it worked.'), o('There are no monoclonal antibodies on the strip', 0, 'The control line depends on them.')] },
    { id: 'mb_q3', type: 'short', ao: 'AO3', marks: 3, cmd: 'Evaluate', prompt: 'Higher Tier. Evaluate the use of monoclonal antibodies to treat cancer. (3 marks)',
      points: ['Advantage: they bind only to antigens on cancer cells, so they deliver the drug / radioactive substance to cancer cells without harming other cells', 'Disadvantage: they create more side effects than expected, and are expensive / not as widely used as hoped', 'A judgement, e.g. useful for some cancers but not yet a general cure'] }
  ],
  cp_plant: [
    { id: 'pt_q1', type: 'match', ao: 'AO2', marks: 4, prompt: 'A gardener sees these signs. Match each to its most likely cause.',
      pairs: [{ left: 'Mosaic pattern of pale patches on tomato leaves', answer: 'Tobacco mosaic virus' }, { left: 'Black spots; leaves turn yellow and drop early', answer: 'Rose black spot (fungus)' }, { left: 'Stunted growth', answer: 'Nitrate deficiency' }, { left: 'Yellowing between the veins (chlorosis)', answer: 'Magnesium deficiency' }],
      choices: ['Tobacco mosaic virus', 'Rose black spot (fungus)', 'Nitrate deficiency', 'Magnesium deficiency', 'Aphids eating the roots'] },
    { id: 'pt_q2', type: 'match', ao: 'AO1', marks: 3, prompt: 'Match each plant defence to its type.',
      pairs: [{ left: 'Waxy cuticle', answer: 'Physical' }, { left: 'Poisons in foxgloves', answer: 'Chemical' }, { left: 'Thorns', answer: 'Mechanical' }], choices: ['Physical', 'Chemical', 'Mechanical', 'Immune'] },
    { id: 'pt_q3', type: 'short', ao: 'AO2', marks: 2, cmd: 'Explain', prompt: 'Explain why magnesium deficiency reduces the growth of a plant. (2 marks)',
      points: ['Magnesium is needed to make chlorophyll; without it leaves are yellow (chlorosis)', 'So less light is absorbed and less photosynthesis happens, so less glucose for growth'] }
  ]
};

// ------------------------------------------------------------------------------------------------ six-mark questions
const SIX_DEFENCE = {
  id: 'x6_defence', type: 'extended', ao: 'AO1', marks: 6, cmd: 'Describe',
  prompt: 'Describe how the human body defends itself against pathogens. (6 marks)',
  plan: ['Non-specific defences: skin, nose, trachea and bronchi, stomach – what each does', 'White blood cells: phagocytosis', 'White blood cells: antibodies (specific) and antitoxins'],
  points: [
    'Skin is a physical barrier; pathogens cannot get through unbroken skin', 'Nose: hairs and mucus trap particles (pathogens)', 'Trachea and bronchi secrete mucus that traps pathogens; cilia move the mucus up to the throat',
    'Stomach produces acid, which kills pathogens', 'White blood cells: phagocytosis – engulf and digest pathogens', 'White blood cells produce antibodies, which are specific to the antigens of one pathogen',
    'Antibodies bind to pathogens, clumping / marking them for destruction', 'White blood cells produce antitoxins, which neutralise toxins'
  ],
  levels: [
    { level: 3, marks: '5–6', desc: 'A detailed, logically ordered description of BOTH non-specific defences (at least three, each with how it works) AND the three ways white blood cells defend the body.' },
    { level: 2, marks: '3–4', desc: 'Describes several defences with some detail of how they work. May cover only non-specific defences or only white blood cells in detail.' },
    { level: 1, marks: '1–2', desc: 'Lists some defences (e.g. “skin”, “white blood cells”) with little or no description.' },
    { level: 0, marks: '0', desc: 'No relevant content.' }
  ],
  model: 'The skin acts as a barrier, so pathogens cannot enter unless it is broken. The nose contains hairs and mucus that trap particles, including pathogens, from the air. The trachea and bronchi secrete mucus, which traps pathogens, and are lined with cilia that move the mucus up to the throat, where it is swallowed. The stomach produces hydrochloric acid, which kills most pathogens that are swallowed. If pathogens get into the body, white blood cells defend it in three ways. Some white blood cells engulf pathogens and digest them – phagocytosis. Others produce antibodies; each antibody is specific, binding only to the antigens of one type of pathogen, which clumps the pathogens together and helps phagocytes destroy them. White blood cells also produce antitoxins, which neutralise the toxins released by bacteria.',
  misconceptions: ['Saying white blood cells “eat” pathogens without describing engulfing and digesting.', 'Saying antibodies are made against “germs in general” – they are specific.', 'Confusing antibodies with antibiotics.', 'Saying the stomach makes antibodies, or the skin makes acid.', 'Saying cilia move mucus down to the lungs.'],
  chains: [['The stomach kills germs.', 'The stomach produces acid, which kills most pathogens swallowed in food and drink.'], ['White blood cells make antibodies.', 'White blood cells produce antibodies that are specific to the antigens on one pathogen; they bind to the pathogen and help phagocytes destroy it.']],
  tip: 'Two halves: first the barriers (what each does), then the three ways white blood cells work. Name the structure AND the mechanism every time.'
};
const SIX_VACCINE = {
  id: 'x6_vaccine', type: 'extended', ao: 'AO2', marks: 6, cmd: 'Explain', figure: RESPONSE_SVG(),
  prompt: 'The graph shows the antibody response of a person exposed to the same antigen twice. Use the graph and your own knowledge to explain how vaccination can prevent a person becoming ill. (6 marks)',
  plan: ['What a vaccine contains', 'What the body does after the first exposure (with data)', 'What happens on the second exposure (with data) and why the person does not become ill'],
  points: [
    'A vaccine contains small quantities of dead or inactive forms of the pathogen (with its antigens)', 'The antigens stimulate white blood cells (lymphocytes) to produce antibodies specific to them',
    `First exposure: antibodies appear slowly, after about ${RD.primary.lag} days, and reach a low peak (about ${Math.round(RD.primary.value)} units)`, 'Memory cells are produced and remain in the body',
    `Second exposure: antibodies are produced much faster (within a day or so) and reach a much higher peak (about ${Math.round(RD.secondary.value)} units)`, 'The correct antibodies are produced quickly, so the pathogen is destroyed before it can reproduce enough to cause symptoms',
    'This only works if the pathogen has the same antigens as the vaccine'
  ],
  levels: [
    { level: 3, marks: '5–6', desc: 'Clear explanation of what a vaccine contains and how it stimulates antibody production and memory cells, using data from the graph to compare the two responses, and linking the rapid second response to preventing illness.' },
    { level: 2, marks: '3–4', desc: 'Explains some steps of vaccination OR describes the graph with some explanation. The link to preventing illness may be incomplete.' },
    { level: 1, marks: '1–2', desc: 'Simple statements, e.g. “the vaccine makes antibodies” or “the second line is higher”, with little explanation.' },
    { level: 0, marks: '0', desc: 'No relevant content.' }
  ],
  model: `A vaccine contains small quantities of a dead or inactive form of the pathogen. These carry the pathogen’s antigens, so they stimulate the white blood cells to produce antibodies against them, but they cannot cause the disease. The graph shows that after the first exposure, antibodies take about ${RD.primary.lag} days to appear and reach a peak of only about ${Math.round(RD.primary.value)} units. During this response memory cells are produced, which stay in the body. When the same antigen enters the body again at day 28, the white blood cells respond much more quickly: antibodies rise within about a day and reach about ${Math.round(RD.secondary.value)} units – about ${(RD.secondary.value / RD.primary.value).toFixed(0)} times higher. So if the live pathogen infects a vaccinated person, the correct antibodies are made so quickly and in such large amounts that the pathogen is destroyed before it can multiply and cause symptoms. This only protects against pathogens with the same antigens.`,
  misconceptions: ['Saying the vaccine contains antibodies (it contains antigens / dead pathogens).', 'Saying the vaccine kills the pathogen when it enters later.', 'Describing the graph without using numbers.', 'Saying antibodies stay high for life – memory cells give long-term protection.', 'Confusing vaccines with antibiotics.'],
  chains: [['The second response is bigger.', `On the second exposure the antibody concentration rises within a day and reaches about ${Math.round(RD.secondary.value)} units, compared with about ${Math.round(RD.primary.value)} after ${RD.primary.lag} days the first time.`], ['The vaccine stops you getting ill.', 'Memory cells produce the correct antibodies quickly, so the pathogen is destroyed before it can reproduce and cause symptoms.']],
  tip: 'Vaccine → antigens → antibodies + memory cells. Then quote two numbers from the graph for each response. Finish with WHY the fast response prevents illness.'
};
const SIX_RESIST = {
  id: 'x6_resist', type: 'extended', ao: 'AO2', marks: 6, cmd: 'Explain', figure: RESIST_TABLE_HTML(),
  prompt: 'The table shows a simulated population of bacteria treated with an antibiotic. Explain how the population became resistant, and describe what can be done to reduce the development of antibiotic-resistant strains. (6 marks)',
  plan: ['Use the data: what happens to susceptible and resistant numbers', 'Explain using natural selection: mutation → selection → reproduction → inheritance', 'Ways to reduce resistance'],
  points: [
    `Data: resistant bacteria rise from ${RS[0].pct} % to ${RS[RS.length - 1].pct} % in ${RS.length - 1} generations`, 'Resistance is caused by a random mutation (it was already present before the antibiotic was used)',
    'The antibiotic kills susceptible bacteria; resistant bacteria survive', 'Resistant bacteria reproduce rapidly (less competition) and pass on the resistance gene to offspring', 'This is natural selection; the population of resistant bacteria increases',
    'Doctors should not prescribe antibiotics inappropriately, e.g. for viral or non-serious infections', 'Patients should complete the course so all bacteria are killed and none survive to mutate', 'Restrict the use of antibiotics in farming (agriculture)'
  ],
  levels: [
    { level: 3, marks: '5–6', desc: 'Uses the data and gives a full natural-selection explanation (mutation, selection by the antibiotic, survival, reproduction, inheritance) AND describes at least two ways to reduce resistance.' },
    { level: 2, marks: '3–4', desc: 'Partial natural-selection explanation with some ways to reduce resistance, OR a full explanation with no methods.' },
    { level: 1, marks: '1–2', desc: 'Simple statements, e.g. “bacteria get used to the antibiotic” or “finish the course”, with little explanation.' },
    { level: 0, marks: '0', desc: 'No relevant content.' }
  ],
  model: `At the start only ${RS[0].pct} % of the bacteria were resistant; after ${RS.length - 1} generations ${RS[RS.length - 1].pct} % were. Resistance arose from a random mutation in a few bacteria before the antibiotic was used. When the antibiotic is used it kills the susceptible bacteria, but the resistant bacteria survive. With less competition they reproduce rapidly and pass the gene for resistance to their offspring. Over many generations the proportion of resistant bacteria increases – this is natural selection – until the antibiotic no longer works. To reduce the development of resistant strains, doctors should not prescribe antibiotics for viral or non-serious infections, patients should complete the whole course of antibiotics so that all the bacteria are killed, and the use of antibiotics in agriculture should be restricted.`,
  misconceptions: ['Saying bacteria “get used to” or “learn to resist” the antibiotic.', 'Saying the antibiotic CAUSES the mutation.', 'Saying the PATIENT becomes resistant.', 'Saying resistant bacteria are immune to antibiotics (immunity is about antibodies).', 'Giving methods without explaining the evolution.'],
  chains: [['The bacteria become immune.', 'A random mutation makes some bacteria resistant; these survive the antibiotic and reproduce, passing the resistance on.'], ['Finish your antibiotics.', 'Completing the course kills all the bacteria, so none survive to mutate and form a resistant population.']],
  tip: 'Mutation → antibiotic kills the rest → resistant survive → reproduce → inherit → population resistant. Then two or three methods.'
};
const SIX_TRIALS = {
  id: 'x6_trials', type: 'extended', ao: 'AO1', marks: 6, cmd: 'Describe',
  prompt: 'A new drug has been discovered. Describe how it is tested before it can be used to treat patients. (6 marks)',
  plan: ['The three things tested', 'Preclinical testing', 'Clinical trials – volunteers, patients, doses, double-blind, peer review'],
  points: [
    'The drug is tested for toxicity, efficacy and dose', 'Preclinical testing in a laboratory using cells and tissues', 'Preclinical testing on live animals',
    'Clinical trials on healthy volunteers with very low doses first (to check for toxicity / side effects)', 'If safe, further trials on patients to find the optimum dose',
    'Double-blind trials: some patients given a placebo; neither doctors nor patients know who has the drug', 'Patients allocated to groups at random', 'Results published only after peer review'
  ],
  levels: [
    { level: 3, marks: '5–6', desc: 'A clear, correctly ordered description covering preclinical testing (cells/tissues and animals) AND clinical trials (healthy volunteers with low doses, then patients, optimum dose), with double-blind / placebo or peer review.' },
    { level: 2, marks: '3–4', desc: 'Describes preclinical and clinical stages with some detail; the order or the purpose of some stages may be unclear.' },
    { level: 1, marks: '1–2', desc: 'Simple statements, e.g. “it is tested on animals then people”.' },
    { level: 0, marks: '0', desc: 'No relevant content.' }
  ],
  model: 'The drug is tested to check its toxicity, its efficacy and the best dose. First, in preclinical testing, it is tested in the laboratory on cells and tissues, and then on live animals. If it is safe, clinical trials begin. Very low doses are given to healthy volunteers to check that the drug is safe. If it is, further clinical trials are carried out with patients to find the optimum dose. These are often double-blind trials: patients are put into groups at random, and some are given a placebo, which does not contain the drug. Neither the doctors nor the patients know who has received the drug until the trial is complete, so their expectations cannot affect the results. Finally, the results are checked by other scientists (peer review) before they are published.',
  misconceptions: ['Saying the drug is tested on patients first.', 'Saying a placebo is a weaker dose of the drug.', 'Saying double-blind means the patients cannot see.', 'Leaving out WHY low doses are used first.', 'Confusing toxicity (harm) with efficacy (how well it works).'],
  chains: [['It is tested on people.', 'Very low doses are given to healthy volunteers first, to check for toxicity, before trials on patients find the optimum dose.']],
  tip: 'Toxicity, efficacy, dose → cells/tissues → animals → healthy volunteers (low dose) → patients (optimum dose) → double-blind + placebo → peer review.'
};
const SIX_MAB = {
  id: 'x6_mab', type: 'extended', ao: 'AO1', marks: 6, cmd: 'Describe',
  prompt: 'Higher Tier (Biology only). Describe how monoclonal antibodies are produced, and give two ways they are used. (6 marks)',
  plan: ['Mouse and antigen', 'Hybridoma: why combine the two cells', 'Cloning and collecting', 'Two uses, each with how the antibody helps'],
  points: [
    'A mouse is injected with the chosen antigen', 'The mouse’s lymphocytes produce antibodies specific to that antigen; these lymphocytes are collected', 'A lymphocyte is combined with a tumour cell to make a hybridoma cell',
    'The hybridoma can divide (like the tumour cell) and make the antibody (like the lymphocyte)', 'A single hybridoma cell is cloned, producing many identical cells that all make the same antibody', 'The antibodies are collected and purified',
    'Uses: pregnancy tests (bind hCG); measuring hormone levels / detecting pathogens in labs; research (fluorescent dye locates molecules); treating cancer (carry a drug or radioactive substance to cancer cells)'
  ],
  levels: [
    { level: 3, marks: '5–6', desc: 'A clear, ordered description of production including the hybridoma and cloning, with why the cells are combined, AND two uses each explained in terms of specific binding.' },
    { level: 2, marks: '3–4', desc: 'A description of most stages of production with one or two uses, some detail missing.' },
    { level: 1, marks: '1–2', desc: 'Simple statements about production or uses.' },
    { level: 0, marks: '0', desc: 'No relevant content.' }
  ],
  model: 'A mouse is injected with an antigen, which stimulates its lymphocytes to produce antibodies specific to it. These lymphocytes are collected from the mouse. Lymphocytes make antibodies but do not divide in culture, so a lymphocyte is combined with a tumour cell, which divides rapidly. The resulting hybridoma cell can both divide and make the antibody. A single hybridoma cell is cloned to produce many identical cells, which all make the same antibody; the antibodies are collected and purified. They are monoclonal because they come from a single clone of cells and bind to one specific antigen. They are used in pregnancy tests, where they bind to the hormone hCG in urine and produce a coloured line. They are also used to treat some cancers: the antibody is bound to a drug or radioactive substance and binds only to antigens on cancer cells, so it delivers the substance to them without harming other cells.',
  misconceptions: ['Saying the antibodies are made by the tumour cell alone.', 'Leaving out the CLONING step (it is what makes them monoclonal).', 'Saying monoclonal antibodies have no side effects.', 'Giving uses without saying what the antibody binds to.'],
  chains: [['A hybridoma is made.', 'A lymphocyte is combined with a tumour cell to make a hybridoma, which can divide and also make the specific antibody.']],
  tip: 'Mouse → lymphocyte → + tumour cell → hybridoma → clone → collect and purify. Two uses: what it binds to and what that achieves.'
};
const SIX_PLANT = {
  id: 'x6_plant', type: 'extended', ao: 'AO2', marks: 6, cmd: 'Explain',
  prompt: 'Biology only. A grower’s tomato plants have pale, mottled leaves and are growing slowly. Explain how the grower could identify the cause, and how plants defend themselves against pathogens and pests. (6 marks)',
  plan: ['Possible causes of the signs (virus vs deficiency)', 'How to identify it (HT: manual/website, lab, antibody kit)', 'Physical, chemical and mechanical defences'],
  points: [
    'The mottled (mosaic) discolouration could be tobacco mosaic virus; pale leaves could also be a mineral deficiency (magnesium → chlorosis; nitrate → stunted growth)', 'Less chlorophyll / photosynthesis → slow growth',
    'Identify by: comparing with a gardening manual or website; sending a plant to a laboratory; using a testing kit containing monoclonal antibodies (HT)', 'Check for pests such as aphids, which can carry viruses',
    'Physical defences: cellulose cell walls, waxy cuticle, layers of dead cells / bark', 'Chemical defences: antibacterial chemicals, poisons to deter herbivores', 'Mechanical defences: thorns and hairs, leaves that droop or curl when touched, mimicry'
  ],
  levels: [
    { level: 3, marks: '5–6', desc: 'Suggests the likely cause(s) with reasoning, describes how to identify it, AND explains physical, chemical and mechanical defences with examples.' },
    { level: 2, marks: '3–4', desc: 'Suggests a cause or a method of identification, and describes some defences.' },
    { level: 1, marks: '1–2', desc: 'Simple statements, e.g. “it might be a disease”, “plants have thorns”.' },
    { level: 0, marks: '0', desc: 'No relevant content.' }
  ],
  model: 'The mottled, pale pattern on the leaves suggests tobacco mosaic virus, which causes a mosaic discolouration so that less photosynthesis happens and the plant grows slowly. However, pale leaves can also be caused by magnesium deficiency, because magnesium is needed to make chlorophyll, and slow growth by nitrate deficiency, because nitrate is needed to make proteins. The grower could compare the symptoms with a gardening manual or website, take an infected plant to a laboratory to identify the pathogen, or use a testing kit containing monoclonal antibodies that bind to TMV. They should also look for pests such as aphids, which can spread viruses. Plants defend themselves physically with cellulose cell walls, a waxy cuticle and bark; chemically with antibacterial chemicals and poisons that deter herbivores; and mechanically with thorns and hairs, leaves that droop when touched, and mimicry.',
  misconceptions: ['Saying plants have antibodies or white blood cells.', 'Saying TMV can be cured with fungicide or antibiotics.', 'Treating every yellow leaf as a pathogen – deficiencies too.', 'Mixing up physical and mechanical defences.'],
  chains: [['The leaves are yellow so it has a disease.', 'Pale, mottled leaves could be TMV, but a magnesium deficiency also causes yellowing; a monoclonal antibody kit or a lab test would identify the pathogen.']],
  tip: 'Cause (with reason) → identification → three kinds of defence, each with an example.'
};

export const EXAM = [
  { title: 'A. Multiple choice', questions: [
    { id: 'xa1', type: 'mcq', ao: 'AO1', marks: 1, prompt: 'What is a pathogen?', options: [o('A microorganism that causes infectious disease', 1, 'Correct.'), o('Any microorganism', 0, 'Most microorganisms are harmless.'), o('A white blood cell', 0, 'No.'), o('A medicine that kills bacteria', 0, 'That is an antibiotic.')] },
    { id: 'xa2', type: 'mcq', ao: 'AO1', marks: 1, prompt: 'How do viruses cause disease?', options: [o('They live and reproduce inside cells, causing cell damage', 1, 'Correct.'), o('They divide in the tissue fluid and release antibodies', 0, 'No.'), o('They make acid', 0, 'No.'), o('They engulf red blood cells', 0, 'No.')] },
    { id: 'xa3', type: 'mcq', ao: 'AO1', marks: 1, prompt: 'Which part of the body produces acid that kills pathogens?', options: [o('The stomach', 1, 'Correct.'), o('The trachea', 0, 'The trachea produces mucus.'), o('The skin', 0, 'Skin is a barrier.'), o('The nose', 0, 'The nose traps particles.')] },
    { id: 'xa4', type: 'mcq', ao: 'AO1', marks: 1, prompt: 'Which is spread by a vector?', options: [o('Malaria', 1, 'Correct: mosquitoes.'), o('Measles', 0, 'Droplets.'), o('Salmonella', 0, 'Food.'), o('Gonorrhoea', 0, 'Sexual contact.')] },
    { id: 'xa5', type: 'mcq', ao: 'AO1', marks: 1, prompt: 'Which statement about antibiotics is correct?', options: [o('They kill bacteria but not viruses', 1, 'Correct.'), o('They kill viruses but not bacteria', 0, 'The reverse.'), o('They kill all pathogens', 0, 'No.'), o('They only relieve symptoms', 0, 'That is a painkiller.')] },
    { id: 'xa6', type: 'mcq', ao: 'AO1', marks: 1, prompt: 'What does a vaccine contain?', options: [o('Dead or inactive forms of a pathogen', 1, 'Correct.'), o('Antibiotics', 0, 'No.'), o('Antibodies from another person', 0, 'No.'), o('Painkillers', 0, 'No.')] },
    { id: 'xa7', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'In a drug trial, why is a placebo given to some patients?', options: [o('To compare with the drug, so the effect of the drug itself can be measured', 1, 'Correct.'), o('To test a lower dose', 0, 'A placebo contains no drug.'), o('To check for toxicity in animals', 0, 'That is preclinical.'), o('To make the drug work faster', 0, 'No.')] },
    { id: 'xa8', type: 'mcq', ao: 'AO1', marks: 1, prompt: 'Biology only. Which ion is needed by plants to make chlorophyll?', options: [o('Magnesium', 1, 'Correct.'), o('Nitrate', 0, 'Nitrate is for proteins.'), o('Sodium', 0, 'No.'), o('Iron', 0, 'Not required at GCSE.')] },
    { id: 'xa9', type: 'mcq', ao: 'AO1', marks: 1, prompt: 'Higher Tier (Biology only). Which cell is cloned to produce monoclonal antibodies?', options: [o('A hybridoma cell', 1, 'Correct.'), o('A red blood cell', 0, 'No.'), o('A phagocyte', 0, 'No.'), o('A tumour cell on its own', 0, 'It makes no antibody.')] }
  ] },
  { title: 'B. Data and calculations', questions: [
    { id: 'xb1', type: 'calc', ao: 'AO2', marks: 2, cmd: 'Calculate', figure: OUTBREAK_TABLE_HTML(), prompt: 'MS 1c. Use the table. Calculate the percentage DECREASE in the percentage of the town infected when vaccination rises from 0 % to 50 %. Give your answer to the nearest whole number.',
      answer: Math.round((OB[0].infected - OB[50].infected) / OB[0].infected * 100), abs: 1, unit: '%',
      solution: [`Decrease = ${OB[0].infected} − ${OB[50].infected} = ${OB[0].infected - OB[50].infected}`, `${OB[0].infected - OB[50].infected} ÷ ${OB[0].infected} × 100 = ${((OB[0].infected - OB[50].infected) / OB[0].infected * 100).toFixed(1)} ≈ ${Math.round((OB[0].infected - OB[50].infected) / OB[0].infected * 100)} %`] },
    { id: 'xb2', type: 'calc', ao: 'AO2', marks: 1, cmd: 'Identify', figure: INFECTION_SVG(), prompt: 'MS 4a. Use the graph. On which day does the number of bacteria reach its peak?', answer: PB[0], abs: 1, unit: 'days',
      solution: [`Find the highest point of the bacteria line: about day ${PB[0]}.`] },
    { id: 'xb3', type: 'calc', ao: 'AO2', marks: 2, cmd: 'Calculate', figure: TRIAL_TABLE_HTML(), prompt: 'MS 1c. Use the table. Calculate the difference in the percentage of patients who recovered between the Drug X group and the placebo group.',
      answer: DRUG.pct - PLAC.pct, abs: 0.5, unit: 'percentage points', solution: [`${DRUG.pct} − ${PLAC.pct} = ${DRUG.pct - PLAC.pct} percentage points`] },
    { id: 'xb4', type: 'calc', ao: 'AO2', marks: 2, cmd: 'Calculate', figure: RESIST_TABLE_HTML(), prompt: 'MS 1a. Use the table. How many generations did it take for the percentage of resistant bacteria to rise above 50 %?', answer: RS.findIndex(r => r.pct > 50), abs: 0, unit: 'generations',
      solution: RS.map(r => `Generation ${r.gen}: ${r.pct} %`).slice(0, RS.findIndex(r => r.pct > 50) + 1) },
    { id: 'xb5', type: 'calc', ao: 'AO2', marks: 2, cmd: 'Calculate', prompt: 'Biology only (4.1.1.6), MS 1a. A bacterium divides every 30 minutes. How many bacteria are produced from 10 bacteria in 3 hours? Assume none die.', answer: 640, rel: 0.001, unit: 'bacteria',
      solution: ['3 hours = 180 minutes; 180 ÷ 30 = 6 divisions', '10 × 2⁶ = 10 × 64 = 640'] },
    { id: 'xb6', type: 'short', ao: 'AO2', marks: 3, cmd: 'Explain', figure: INFECTION_SVG(), prompt: `Use the graph. Explain why the number of bacteria starts to fall after day ${PB[0]}. (3 marks)`,
      points: [`Antibody levels are rising (peak about day ${PA[0]})`, 'Lymphocytes with matching antibodies have multiplied and produce many antibodies specific to the bacteria’s antigens', 'Antibodies bind to / clump the bacteria; phagocytes engulf and digest them faster than the bacteria can divide'] }
  ] },
  { title: 'C. Sequencing and explaining', questions: [
    { id: 'xc1', type: 'order', ao: 'AO1', marks: 3, prompt: 'Order the events in the body after a bacterium enters a cut.',
      items: ['Bacteria pass through the broken skin', 'Bacteria reproduce rapidly in the tissue fluid', 'Toxins damage tissues; symptoms begin', 'Phagocytes engulf and digest some bacteria', 'Antibodies specific to the bacteria’s antigens are produced', 'The bacteria are destroyed; memory cells remain'] },
    { id: 'xc2', type: 'short', ao: 'AO2', marks: 2, cmd: 'Explain', prompt: 'Explain why a doctor will not give antibiotics to a patient with measles. (2 marks)',
      points: ['Measles is caused by a virus', 'Antibiotics kill bacteria but cannot kill viruses (and using them unnecessarily encourages resistance)'] },
    { id: 'xc3', type: 'short', ao: 'AO2', marks: 3, cmd: 'Explain', prompt: 'Explain why people who have had measles do not usually get it again. (3 marks)',
      points: ['During the first infection, white blood cells produce antibodies specific to the measles antigens', 'Memory cells remain in the body', 'If the virus enters again, the correct antibodies are produced rapidly, so the virus is destroyed before it causes symptoms'] }
  ] },
  { title: 'D. Six-mark questions', questions: [SIX_DEFENCE, SIX_VACCINE, SIX_RESIST, SIX_TRIALS, SIX_MAB, SIX_PLANT] },
  { title: 'E. Evaluating evidence', questions: [
    { id: 'xe1', type: 'short', ao: 'AO3', marks: 2, cmd: 'Evaluate', figure: TRIAL_TABLE_HTML(), prompt: `WS 3.5. A newspaper says: “Drug X cures the condition.” Use the data to evaluate this claim. (2 marks)`,
      points: [`More patients recovered with Drug X (${DRUG.pct} %) than with the placebo (${PLAC.pct} %), so the drug does have an effect`, `But ${100 - DRUG.pct} % did not recover, ${PLAC.pct} % recovered without it, and side effects were more common with the drug (${DRUG.adverse} vs ${PLAC.adverse}) – so “cures” is an overstatement; one trial of ${DRUG.n} patients per group needs repeating`] },
    { id: 'xe2', type: 'short', ao: 'AO3', marks: 2, cmd: 'Suggest', prompt: 'WS 2.2. A company tested a new drug by giving it to 20 volunteers it chose itself and asking them whether they felt better. Suggest two improvements to the trial. (2 marks)',
      points: ['Use a much larger sample, allocated at random to a drug group and a placebo group', 'Make it double-blind, and measure recovery objectively (not just by asking) – and publish after peer review'] },
    { id: 'xe3', type: 'mcq', ao: 'AO3', marks: 1, figure: OUTBREAK_TABLE_HTML(), prompt: 'A student concludes from the table: “Vaccinating 70 % of people will always stop any disease spreading.” Which is the best evaluation?', options: [
      o('The result is from a model of one disease; diseases that spread more easily need a higher percentage vaccinated', 1, 'Correct: there is no single threshold for every disease.'),
      o('The conclusion is correct for all diseases', 0, 'The threshold depends on how easily the disease spreads and how well the vaccine works.'),
      o('Vaccination has no effect in the table', 0, 'The percentage infected falls sharply.'), o('The table proves 100 % must be vaccinated', 0, 'No.')] },
    { id: 'xe4', type: 'short', ao: 'AO3', marks: 2, cmd: 'Evaluate', figure: tableHTML(['Run', '1', '2', '3', '4', '5'], [['Percentage infected', ...RUNS50]], 'Five runs of the outbreak model with 50 % of the town vaccinated'),
      prompt: 'WS 3.5. The outbreak model was run five times with the same settings. Evaluate the repeatability of the results and suggest how they should be reported. (2 marks)',
      points: [`The results vary between runs (from ${Math.min(...RUNS50)} % to ${Math.max(...RUNS50)} %) because who meets whom is random; run ${RUNS50.indexOf(Math.min(...RUNS50)) + 1} is lower than the others`, `Report the mean of the runs (${Math.round(RUNS50.reduce((a, b) => a + b, 0) / RUNS50.length)} %) with the range, and do more runs to make the mean more reliable`] },
    { id: 'xe5', type: 'short', ao: 'AO3', marks: 4, cmd: 'Evaluate', figure: OUTBREAK_TABLE_HTML(), prompt: 'WS 1.4. A government is deciding whether to fund a programme to vaccinate 80 % of children against a disease. Use the table and your own knowledge to evaluate the proposal. (4 marks)',
      points: [`Benefit: with 80 % vaccinated only about ${OB[80].infected} % of the town is infected, compared with ${OB[0].infected} % with no vaccination – fewer illnesses and deaths`, 'Benefit: people who cannot be vaccinated are protected because the pathogen spreads less', 'Drawbacks: cost of the programme, storage and delivery, rare side effects, and some people may refuse', `Judgement: e.g. the benefits outweigh the costs, but the data come from a model of one disease – a more infectious disease may need more than 80 % (the step from 70 % to 80 % only reduces infections from ${OB[70].infected} % to ${OB[80].infected} %)`] },
    { id: 'xe6', type: 'mcq', ao: 'AO3', marks: 1, prompt: `In the resistance model with NO antibiotic, the percentage of resistant bacteria stays at about ${NOABX[0].pct} % (it falls slightly, to ${NOABX[NOABX.length - 1].pct} %). What does this suggest?`, options: [
      o('The antibiotic does not cause resistance; it selects resistant bacteria that already exist', 1, 'Correct.'), o('Resistant bacteria die out without the antibiotic', 0, 'They are still present.'),
      o('The antibiotic causes mutations', 0, 'Without it, resistance stays rare, but it is still there.'), o('Bacteria cannot reproduce without antibiotics', 0, 'No.')] },
    { id: 'xe7', type: 'short', ao: 'AO3', marks: 2, cmd: 'Evaluate', prompt: 'Higher Tier (Biology only). A company says: “Our monoclonal antibody cancer drug is completely safe because it only targets cancer cells.” Evaluate this claim. (2 marks)',
      points: ['It binds only to antigens on cancer cells, so it harms fewer healthy cells than many cancer drugs', 'But monoclonal antibodies create more side effects than expected, so “completely safe” is not justified; clinical trial data are needed'] }
  ] }
];

export const ALL_QUESTIONS = () => [...Object.values(CHALLENGES).flat(), ...EXAM.flatMap(s => s.questions)];
export { barChartSVG, tableHTML };
