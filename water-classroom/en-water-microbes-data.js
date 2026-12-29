// Structured inquiry activities, interactive simulations, and the 8-organism
// optical-microscope field guide for Parts 1–4 of the Water Quality experiment.

export const WATER_TERMS = {
  bioindicator: [
    "Bioindicator",
    "A method that uses biological communities with different sensitivities to water environments, who remains, who disappears, who abnormally explodes, to infer the recent real condition of a water body, like a 24-hour continuous monitoring video inside the water."
  ],
  eutrophication: [
    "Eutrophication",
    "A phenomenon in which excessive nutrients such as nitrogen and phosphorus in a water body, often from fertilizers, domestic sewage, or decaying organic matter, cause certain algae to multiply wildly and eventually exhaust dissolved oxygen at night or during decomposition."
  ],
  do: [
    "Dissolved oxygen (DO)",
    "Oxygen molecules dissolved in water, usually measured in mg/L. Rotifers, Vorticella, fish, and shrimp all rely on it to breathe. Decaying organic sewage or nighttime respiration of algal blooms greatly consumes dissolved oxygen."
  ],
  mixotrophy: [
    "Mixotrophy (both ways)",
    "A skill like Euglena has, preparing both ways: with sunlight it uses chloroplasts to make food by photosynthesis; without light but with plenty of dissolved organic matter in the water, it can absorb ready-made organic food and survive."
  ],
  self_purification: [
    "Biological self-purification",
    "Filter-feeding or engulfing free bacteria and organic debris by Vorticella, Paramecium and others in the water, combined with oxygen production by algae and decomposition by microbes, gradually restores water with mild organic pollution to clear."
  ],
  bloom: [
    "Algal Bloom",
    "In freshwater, cyanobacteria or green algae explode in numbers under high temperature, still water and high nitrogen and phosphorus, making the surface look like a green paint film; some cyanobacteria also release algal toxins."
  ],
  prokaryote: [
    "Prokaryotes vs Eukaryotes",
    "Cyanobacteria are prokaryotes (blue-green bacteria), with very small cells and no formed nucleus or chloroplasts; while Spirogyra, green algae, diatoms, Euglena, Paramecium, Vorticella and rotifers are all eukaryotes, and you can see chloroplasts or organelles inside their cells."
  ]
};

// Part 1: Two water samples & interactive sensory inspection modes
export const SAMPLE_INSPECTIONS = {
  eye: {
    id: 'eye',
    label: "Look at transparency with naked eye",
    sampleA: "Colorless and transparent, you can directly see the scale line on the back of the beaker, with no obvious suspended mud or sand.",
    sampleB: "Light yellowish-brown and slightly turbid, the view is a bit hazy through the water layer, with occasional fine suspended particles.",
    prompt: "Looking only at transparency, sample A seems more pleasing—but do all dangerous dissolved substances have color?"
  },
  swirl: {
    id: 'swirl',
    label: "Gently shake to see suspended matter",
    sampleA: "The surface quickly settles, the bottom of the cup is clean, no mud or sand, and no swimming dots or green threads are seen.",
    sampleB: "A small amount of brown fine debris and slightly green floccules rise from the bottom, after standing some slowly sink, some still float in the water.",
    prompt: "The slightly green particles floating in sample B, do you think they are more likely mud and poison, or living microscopic organisms?"
  },
  close: {
    id: 'close',
    label: "Read the smell record",
    sampleA: "The record mentions a faint disinfectant smell, and there is no obvious water plant debris on the surface.",
    sampleB: "No pungent odor, only a faint smell of pond water plants and soil, and a few tiny bubbles are faintly visible on the cup wall near the water surface.",
    prompt: "The tiny bubbles on the cup wall of sample B and the pond plant and soil smell, what new clues do they give you?"
  }
};

export const PART1_DETECTIVE_CLUES = [
  {
    id: 'clue-chemical',
    badge: "Reversal clue card ①",
    frontTitle: "In a cup of transparent clear water, what invisible assassin might be hiding?",
    frontPrompt: "First think about what things in life dissolve in water completely colorless but make small fish unable to live? Open the card to check your ideas.",
    backTitle: "Colorless dissolved substances invisible to the eye → need chemical testing",
    backText: "Excess colorless fertilizers (ammonia nitrogen, nitrate, phosphate), acid-base waste liquid (abnormal pH), heavy metal ions, even anoxic dead water, can all look clear to the bottom by eye! These invisible indicators must be caught by chemical test strips or sensors."
  },
  {
    id: 'clue-biological',
    badge: "Reversal clue card ②",
    frontTitle: "Not a single small bug or alga in the water, does that count as good water in the ecological sense?",
    frontPrompt: "Compare a landscape pond just poured with excess disinfectant vs a natural stream with small shrimp and floating algae—open to see the ecologist's view.",
    backTitle: "Dead silence ≠ healthy ecology → need biological testing",
    backText: "A natural healthy water body is originally a lively micro community! If the water is so clear that not a blade of grass grows, it may instead be strong acid-base, residual chlorine or toxins that killed all residents; while slightly green pond water may be home to oxygen-producing diatoms, green algae and rotifers."
  }
];

export const DIMENSION_PUZZLE_ITEMS = [
  {id: 'turbidity', text: "Transparency, water color and suspended mud and sand", answer: 'physical', hint: "Use eyes to see turbidity and color, no chemical reaction occurs, and no living organisms are involved."},
  {id: 'temp_flow', text: "Water temperature and flow speed", answer: 'physical', hint: "Temperature and flow speed describe the physical state of the water body."},
  {id: 'ph_do', text: "pH acidity and alkalinity and dissolved oxygen (DO) concentration", answer: 'chemical', hint: "Acid-base ions and the content of dissolved oxygen molecules in water are chemical composition indicators of the water body."},
  {id: 'np_salts', text: "Nitrogen and phosphorus nutrient salt content in water", answer: 'chemical', hint: "Dissolved salts such as nitrate and phosphate need chemical color development or instrument measurement."},
  {id: 'community', text: "What kinds of algae and protozoa are under the microscope", answer: 'biological', hint: "Observing what living microscopic residents live in the water is exactly the core evidence of the biological dimension!"},
  {id: 'sensitive_loss', text: "Whether aquatic organisms sensitive to hypoxia have disappeared", answer: 'biological', hint: "Inferring water quality from differences in organisms' environmental tolerance is a bioindicator judgment."}
];

// Part 2: Fun narrative deck + interactive pond sandbox regimes
export const BIOINDICATOR_STORY_SLIDES = [
  {
    id: 'photo-vs-video',
    tag: "Detective analogy 1/3",
    headline: "Chemical test strips are like a snapshot, organisms are like security footage",
    body: "If someone discharged sewage into the river last night, it would already be diluted by the current today. If you test with a chemical strip at noon, it may show all normal. But the microscopic residents that soak in the water every day do not lie. Sensitive residents have already moved away or died, and pollution-tolerant residents have already clustered and multiplied!",
    visual: 'camera-vs-video'
  },
  {
    id: 'three-tenants',
    tag: "Underwater apartment 2/3",
    headline: "In the same underwater apartment live three types of tenants with different tempers",
    body: "1 Picky tenants, such as some rotifers and sensitive diatoms, are the first to disappear when dissolved oxygen drops or a little toxin appears. 2 Sanitation tenants, such as Vorticella and Paramecium, go wherever organic debris and bacteria are abundant to filter feed and party. 3 Runaway bullies, such as Microcystis and other cyanobacteria, go on a crazy screen-filling spree once nitrogen and phosphorus fertilizer exceeds the limit, grabbing all the sunlight and oxygen!",
    visual: 'three-tenants'
  },
  {
    id: 'causal-chain',
    tag: "Core logic chain 3/3",
    headline: "Environmental change to community reshuffle to infer water condition",
    body: "Because different organisms have very different sensitivities to light, dissolved oxygen, organic matter and toxins, by observing who dominates and whether species are balanced, we can infer like solving a case what this water body recently experienced. Remember, you cannot draw a conclusion from a single organism alone!",
    visual: 'causal-chain'
  }
];

export const POND_SANDBOX_REGIMES = {
  toxic: {
    id: 'toxic',
    label: "Scenario A, excess disinfectant or toxic substances discharged",
    waterTone: 'crystal-dead',
    clarityLabel: "Naked eye, extremely clear and transparent",
    speciesCount: "Very low, 0 to 1 species",
    totalDensity: "Almost zero",
    doTrend: "No photosynthetic oxygen production, ecology dead silent",
    organisms: [],
    takeaway: "Look! Although the water is crystal clear and microorganisms are very few, this is not healthy good water at all, but a damaged water body where even life cannot settle. So fewer is not always better!"
  },
  balanced: {
    id: 'balanced',
    label: "Scenario B, moderate aquatic plants and sunlight, natural clean water section",
    waterTone: 'healthy-stream',
    clarityLabel: "Naked eye, fairly clear, bottom stones slightly green",
    speciesCount: "High, 5 to 7 species coexist",
    totalDensity: "Moderate numbers, balanced proportions",
    doTrend: "Dissolved oxygen sufficient, food chain complete",
    organisms: [
      {kind: 'diatom', label: "Diatoms", count: 4},
      {kind: 'green', label: "Green algae or Spirogyra", count: 3},
      {kind: 'rotifer', label: "Rotifers", count: 2},
      {kind: 'vorticella', label: "Vorticella", count: 2},
      {kind: 'paramecium', label: "Paramecium", count: 1}
    ],
    takeaway: "Healthy water often is not a place with no organisms at all, but one where producers such as diatoms and green algae and consumers such as rotifers and ciliates are rich in species and none grows out of control!"
  },
  eutrophic: {
    id: 'eutrophic',
    label: "Scenario C, nitrogen and phosphorus sewage overload, eutrophic still water",
    waterTone: 'bloom-green',
    clarityLabel: "Naked eye, dark green and turbid, floating film on the surface",
    speciesCount: "Low, only 1 to 2 pollution-tolerant species dominating the screen",
    totalDensity: "Extremely high, explosive proliferation",
    doTrend: "Falsely high in the day, sharply drops into oxygen deficiency at night!",
    organisms: [
      {kind: 'cyano', label: "Cyanobacteria clumps", count: 14},
      {kind: 'euglena', label: "Euglena", count: 5},
      {kind: 'paramecium', label: "Paramecium", count: 4}
    ],
    takeaway: "The lens is densely packed with organisms, and the total number is extremely high, but it is a single cyanobacterium or pollution-tolerant species crazily crowding out other residents. So more is definitely not always better!"
  }
};

export const PART2_CHECKS = [
  {
    id: 'p2-q1',
    stem: "The first group sees under the microscope that a drop of water is packed with hundreds or thousands of identical blue-green particle clumps, with almost no other organisms visible. How should they interpret this?",
    options: [
      {id: 'a', text: "With so many organisms, this water must be nutrient-rich and the ecology must be very healthy"},
      {id: 'b', text: "An abnormal outbreak of a single species, more is not necessarily good, and we need to watch out for nitrogen and phosphorus eutrophication or even cyanobacteria bloom risk"},
      {id: 'c', text: "As long as it can photosynthesize it is a good organism, and the more there are the safer the oxygen in the water must be"}
    ],
    correct: 'b',
    hint: "Recall scenario C in the sandbox just now. When the whole underwater apartment is filled by the same runaway bully and all other species disappear, what happens at night with respiration and decomposition?",
    explain: "Exactly! Ecological health depends on community diversity and balance. An abnormal surge of a single alga or pollution-tolerant microbe is precisely an alarm of water imbalance such as eutrophication."
  },
  {
    id: 'p2-q2',
    stem: "The second group looked under the microscope for three minutes and saw no organisms at all. Before writing this cup of water has no organisms, what is the most scientific next step to think about?",
    options: [
      {id: 'a', text: "Immediately conclude this cup of water is 100 percent pure good water with no pollution at all"},
      {id: 'b', text: "Immediately conclude this cup of water must have toxic chemicals that killed all organisms"},
      {id: 'c', text: "Few can mean many things. First check whether you only sucked up surface clear water, whether the aperture is too bright or the focal plane is not adjusted, then judge together with the sampling environment and physical and chemical clues"}
    ],
    correct: 'c',
    hint: "Think about making your own slide and adjusting the microscope: does not seeing them mean they are truly not in the water? Even if they are truly scarce, can you judge from this alone whether it is extremely clean or toxic?",
    explain: "Very rigorous! In real experiments, the most common reason for not seeing them is that sampling avoided bottom-attached matter or focus and light were not adjusted well; even if organisms are truly scarce, it must be explained together with the on-site environment and other indicators."
  }
];

// Part 3: The 8 common pond microorganisms — Photo + SVG annotation overlay + Features + Water Quality Inspiration + Biological Mechanism ("Why")
export const MICROBES_GUIDE = [
  {
    id: 'paramecium',
    name: "Paramecium",
    latin: 'Paramecium',
    category: "Single-celled protozoa (ciliates)",
    photo: './media/microbes/paramecium.webp',
    photoAlt: "Sole-shaped Paramecium under a light microscope",
    motionBadge: "⚡ Fast rotating and darting swimming",
    shortCue: "Sole shape · cilia all over · fast rotating swimming",
    observeChips: ["Inverted sole-shaped outline", "Translucent gray-brown, no chloroplasts", "Spins and darts at high speed in a water drop"],
    annotations: [
      {x: 36, y: 24, tx: 16, ty: 14, label: "Sole-shaped front end (blunt and round)"},
      {x: 42, y: 58, tx: 68, ty: 52, label: "Dense fine cilia all over (paddling propellers)"},
      {x: 35, y: 67, tx: 18, ty: 84, label: "Oral groove and food vacuoles (engulf bacteria)"}
    ],
    waterInspiration: "Scattered appearance is normal in natural water; if they appear in a water drop in high-density clusters, it usually suggests that this spot has relatively rich organic debris and saprophytic bacteria multiplying in large numbers (high organic load, in a moderately polluted or organic self-purification stage).",
    whyMechanism: "Paramecium has no chloroplasts and cannot make nutrients by sunlight itself! Its main food is bacteria and tiny organic residues in water. Wherever rotting leaves and domestic organic matter cultivate a rich bacterial buffet, Paramecium gathers in large numbers to feed; at the same time, by engulfing bacteria in large amounts, it also helps reduce water turbidity.",
    boundaryTip: "Catching a few Paramecia on the roots of aquatic plants in humus-rich natural water is very normal; only high-density outbreaks point to a high organic load. When observing, because they swim extremely fast, it is recommended to draw in a little cotton fiber to slow them down or dim the aperture to see the cilia."
  },
  {
    id: 'euglena',
    name: "Euglena",
    latin: 'Euglena',
    category: "Single-celled flagellated organism (mixotrophic)",
    photo: './media/microbes/euglena.webp',
    photoAlt: "Green spindle-shaped Euglena with a red eyespot at the front under a light microscope",
    motionBadge: "🧭 Flagellum pulls it to swim + body stretches and changes shape",
    shortCue: "Green spindle shape · red eyespot at front · can swim and change shape",
    observeChips: ["Bright green spindle or fusiform body", "A prominent small red dot at the front end", "Can swim and also stretch like doing gymnastics"],
    annotations: [
      {x: 54, y: 12, tx: 76, ty: 14, label: "Red eyespot (light-sensing navigator)"},
      {x: 50, y: 40, tx: 20, ty: 38, label: "Bright green chloroplasts + paramylon granules"},
      {x: 42, y: 78, tx: 70, ty: 82, label: "Flexible pellicle (can stretch in euglenoid movement)"}
    ],
    waterInspiration: "A small amount is very common; if in still-water areas it multiplies in large numbers, even making a green or brown film appear on the water surface, it strongly suggests that the water has high dissolved organic matter and nitrogen and phosphorus nutrients (a signal of organic enrichment or eutrophication).",
    whyMechanism: "Euglena is a rare dual-mode survival expert in the microscopic world, using mixotrophy! When there is sunlight, it uses its red eyespot to chase light and performs photosynthesis with chloroplasts like a plant; when light is lacking or the water is rich in dissolved organic matter, it can directly absorb ready-made dissolved organic nutrients through its pellicle and live like an animal! So in still water with high organic nutrients, it thrives.",
    boundaryTip: "When you see a green moving little spindle, focus on magnifying the front end to find that red eyespot. This is the strong evidence that distinguishes Euglena from non-swimming spindle-shaped green algae or diatoms!"
  },
  {
    id: 'diatom',
    name: "Diatoms",
    latin: 'Bacillariophyta',
    category: "Single-celled or colonial eukaryotic algae",
    photo: './media/microbes/diatom.webp',
    photoAlt: "A diatom community with regular geometric symmetrical shapes under the microscope",
    motionBadge: "🛶 Still or slowly gliding in a straight line along the bottom",
    shortCue: "Regular geometric shape · yellow-brown · glassy symmetrical shell",
    observeChips: ["Symmetrical geometric shapes like boats, long rulers, or disks", "Golden yellow-brown or yellow-green", "Does not jump around randomly, occasionally glides slowly in a straight line"],
    annotations: [
      {x: 34, y: 38, tx: 18, ty: 18, label: "Boat-shaped or spindle-shaped symmetrical silica shell"},
      {x: 68, y: 26, tx: 78, ty: 16, label: "Disk-shaped centric diatom"},
      {x: 44, y: 74, tx: 72, ty: 84, label: "Band-shaped colonial diatoms such as Fragilaria"}
    ],
    waterInspiration: "If multiple geometric forms of diatoms are observed coexisting in moderate numbers, it often suggests that the water has normal light and minerals and relatively sufficient dissolved oxygen, a very high-quality primary producer signal in aquatic ecosystems!",
    whyMechanism: "Diatoms build delicate, symmetrical transparent glass houses, their silica cell walls, for themselves, and in addition to chlorophyll they are rich in fucoxanthin, so they appear golden brown rather than pure green. They photosynthesize oxygen efficiently and do not contain algal toxins, making them the healthiest natural food for rotifers and small fish and shrimp; moreover, different diatom species are very picky about dissolved oxygen, pH, and phosphorus concentration, and professional water quality monitoring often scores using diatom lists!",
    boundaryTip: "The yellow-brown slippery film (biofilm) on rock surfaces often hides many diatoms! Note: the empty transparent 'glass shells' of dead diatoms also remain in the sediment, so when observing, check whether there is still yellow-brown pigment inside the shell."
  },
  {
    id: 'green-algae',
    name: "Green algae",
    latin: "Chlorophyta (e.g., Scenedesmus/Chlorella)",
    category: "Single-celled or small fixed-colony eukaryotic algae",
    photo: './media/microbes/green-algae.webp',
    photoAlt: "Scenedesmus (green algae) with four cells arranged side by side under a 400x microscope",
    motionBadge: "☀️ Floating with water (most lack flagella and do not swim)",
    shortCue: "Bright green small spheres or four-cell rows · do not swim actively",
    observeChips: ["Emerald/bright green cells with clear pigment", "Single round sphere, or 2/4/8 cells neatly arranged in a small row", "Floating quietly, won't swim around like ciliates"],
    annotations: [
      {x: 53, y: 42, tx: 76, ty: 22, label: "Scenedesmus coenobium made of 4 cells side by side"},
      {x: 35, y: 63, tx: 18, ty: 82, label: "Clear and plump chloroplasts (eukaryotic feature)"}
    ],
    waterInspiration: "[Moderate green algae] indicates good water transparency and normal photosynthetic oxygen production, the ecological base of a healthy water body; but if green algae [density is extremely high, turning the whole cup of water into thick green soup], it suggests [excess nitrogen and phosphorus nutrients (eutrophication trend)].",
    whyMechanism: "Green algae have chlorophyll a and b just like land green plants (so they are the purest green), essentially micro plants in water, and their growth is directly controlled by [sunlight + nitrogen and phosphorus nutrients]. With moderate nutrients, they are hardworking 'oxygen machines'; but when nitrogen and phosphorus exceed standards and they grow wildly, at night without sunlight, the full pool of green algae respire and compete for oxygen, which may instead cause oxygen deprivation for fish and shrimp!",
    boundaryTip: "Students most easily confuse 'a string/clump of green algae' with 'cyanobacteria': remember that individual green algal cells are larger, have clear boundaries, and you can see formed chloroplasts (such as fence-like, cup-shaped, or star-shaped)!"
  },
  {
    id: 'spirogyra',
    name: "Spirogyra",
    latin: 'Spirogyra',
    category: "Multicellular filamentous green algae",
    photo: './media/microbes/spirogyra.webp',
    photoAlt: "Clearly spiraling ribbon-like chloroplasts inside Spirogyra cells under the microscope",
    motionBadge: "🌿 Filaments lying still or swaying gently with slow flow",
    shortCue: "Long bamboo-joint filaments · spiral ribbon chloroplasts",
    observeChips: ["Transparent cylindrical long filaments segment by segment", "Cells contain chloroplasts spiraling like green springs/ribbons", "On the ribbon you can also see bright small dots (pyrenoids)"],
    annotations: [
      {x: 52, y: 50, tx: 26, ty: 18, label: "Iconic spiral ribbon chloroplasts"},
      {x: 68, y: 40, tx: 76, ty: 16, label: "Pyrenoids (small granules for synthesizing and storing starch)"},
      {x: 34, y: 66, tx: 66, ty: 84, label: "Cylindrical transparent cell wall"}
    ],
    waterInspiration: "Common in [slow-flowing, sunny, shallow shores or rock surfaces without strong chemical toxins but with some nutrients]; if large clumps float on the water surface forming thick moss mats, it indicates nutrient accumulation in still water and poor water flow.",
    whyMechanism: "The long multicellular filaments of Spirogyra have no roots or stems for attachment, and rapid currents break the filaments, so they prefer slow-flowing shallow shoals; their spiral chloroplasts are sensitive to heavy metals and strong industrial toxins (after poisoning, they break and disintegrate into fragments). When sunlight is sufficient, they photosynthesize vigorously, and the small oxygen bubbles they release get trapped among the slippery algal filaments, lifting the whole clump of Spirogyra to the water surface!",
    boundaryTip: "How to distinguish Spirogyra from filamentous cyanobacteria in one second when both are green fine filaments? Just look under high magnification for that stunning 'green rotating spring ribbon (spiral chloroplast)', then it is 100% Spirogyra!"
  },
  {
    id: 'vorticella',
    name: "Vorticella",
    latin: 'Vorticella',
    category: "Sessile ciliated protozoan",
    photo: './media/microbes/vorticella.webp',
    photoAlt: "Inverted bell-shaped stalked Vorticella colony attached to algal filaments",
    motionBadge: "🌀 Oral cilia create a whirlpool + startled stalk contracts instantly like a spring",
    shortCue: "Hanging small copper bell · with a long slender contractile stalk",
    observeChips: ["The body looks like little inverted bells/copper bells", "A long slender transparent stalk connects at the rear, anchoring on algal filaments or debris", "Gently tap the table, and the slender stalk instantly contracts into a spiral like a spring!"],
    annotations: [
      {x: 33, y: 43, tx: 16, ty: 20, label: "Inverted bell-shaped body (oral cilia fan water flow)"},
      {x: 39, y: 58, tx: 22, ty: 82, label: "Slender stalk that can contract instantly like a spring"},
      {x: 58, y: 44, tx: 78, ty: 24, label: "Attachment substrate (water plants or filamentous algae surface)"}
    ],
    waterInspiration: "The 'self-purification star indicator' in water quality and wastewater treatment! Seeing active, extended Vorticella with constantly beating cilia inspires us: the water body [has some organic matter and free bacteria, yet maintains relatively good dissolved oxygen, and is in a healthy 'biological self-purification' state]!",
    whyMechanism: "Vorticella anchors itself on water plants or zoogloea with its slender stalk, and a ring of cilia on the oral edge keeps beating to create a micro whirlpool, like a vacuum cleaner specializing in sweeping free bacteria in the water into its mouth to eat—so it can help muddy water become clear! At the same time, it is [very picky about oxygen deprivation and toxins]: once the water body becomes putrid, smelly, and oxygen-deprived, Vorticella will contract its stalk and stop, or even break its stalk and escape.",
    boundaryTip: "To find Vorticella, don't just suck from open water! Be sure to sample the surface of aquatic plants, algal filaments or the edges of decaying leaf debris, let it settle for a few seconds until it relaxes and straightens its thin stalk, and you'll see a stunning spring-loaded contraction!"
  },
  {
    id: 'rotifer',
    name: "Rotifers",
    latin: 'Rotifera',
    category: "Multicellular microscopic planktonic or benthic animals",
    photo: './media/microbes/rotifer.webp',
    photoAlt: "Translucent multicellular rotifers under a light microscope",
    motionBadge: "⚙️ Two spinning wheel-like rings of cilia on the head plus a chewing organ pulsing inside the body",
    shortCue: "Fairly large and translucent, wheel-like discs on the head, a chewing organ in the belly",
    observeChips: ["Noticeably bigger than Paramecium, it is a small multicellular animal", "The body is translucent, and you can see the chewing organ in its belly opening and closing like a tiny heart", "Two rings of cilia on the head beat like spinning wheels, and the tail has small forks that can grip surfaces"],
    annotations: [
      {x: 34, y: 50, tx: 18, ty: 24, label: "Wheel-like cilia on the head sweep in microalgae and propel swimming"},
      {x: 47, y: 50, tx: 50, ty: 18, label: "The chewing organ inside the transparent trunk grinds food nonstop"},
      {x: 66, y: 48, tx: 78, ty: 78, label: "Forked toes at the tail can grip and crawl like an inchworm"}
    ],
    waterInspiration: "Observing actively swimming or feeding rotifers usually tells us this water body has sufficient dissolved oxygen, no acute chemical toxic pollution, and a complete healthy second tier of the microscopic food chain!",
    whyMechanism: "Rotifers are no longer single-celled organisms but multicellular animals with about a thousand cells, a complete digestive tract, muscles and a nervous system! They act as tiny herders eating microalgae and organic debris in the underwater food chain, and they are nutritious food for small fish fry. Multicellular animals have higher oxygen demands and struggle to survive in black, foul, oxygen-poor water or water with excessive heavy metals or pesticides.",
    boundaryTip: "Seeing a small organ in the center of a rotifer's belly going click-click nonstop, many students mistake it for a heart, but it is actually the pharyngeal chewing organ or mastax that grinds diatoms and green algae!"
  },
  {
    id: 'cyanobacteria',
    name: "Cyanobacteria",
    latin: "Cyanobacteria (such as Microcystis or Oscillatoria)",
    category: "Prokaryotic photosynthetic organisms (cyanobacteria)",
    photo: './media/microbes/cyanobacteria.webp',
    photoAlt: "Tiny cell clusters of cyanobacteria (Microcystis aeruginosa) wrapped in transparent gel under a microscope",
    motionBadge: "🫧 Uses gas vacuoles to adjust buoyancy and float in clusters",
    shortCue: "Blue-green fine granular clumps or thin filaments, no formed chloroplasts",
    observeChips: ["Blue-green, dark teal or gray-green", "Densely packed extremely tiny granules squeezed inside a transparent jelly-like sheath, or very thin unsegmented long filaments", "Individual cells are extremely small, and you cannot see the beautiful chloroplasts found in Spirogyra"],
    annotations: [
      {x: 48, y: 46, tx: 22, ty: 18, label: "Tiny prokaryotic cell colonies with no formed chloroplasts or nuclei"},
      {x: 64, y: 66, tx: 74, ty: 82, label: "Outer transparent gelatinous sheath that clumps into irregular masses"}
    ],
    waterInspiration: "A very small amount scattered here and there is a natural background level, but once large clumps fill the microscope view or a green paint-like surface film appears on site, be on high alert! This strongly indicates severe nitrogen and phosphorus eutrophication plus stagnant, warm water, with a high risk of ecological degradation.",
    whyMechanism: "Although cyanobacteria are called algae, they are actually ancient prokaryotic organisms or cyanobacteria! Many cyanobacteria have gas vacuoles that act like life jackets, letting them float up and monopolize the sunniest surface layer, blocking underwater plants and other beneficial algae. In warm, phosphorus-rich, stagnant water they multiply astonishingly fast. Even more dangerous, some Microcystis species release cyanotoxins, and when a bloom dies off en masse, decomposition rapidly drains dissolved oxygen from the water and can cause a fish kill!",
    boundaryTip: "Sampling safety note. If outdoors you encounter a thick, smelly bloom that looks like blue-green paint spilled on the water, do not touch the water with bare hands. Use a long-handled sampler and wash your hands thoroughly after the experiment."
  }
];

export const PART3_QUIZ = [
  {
    id: 'p3-q1',
    stem: "You see a green long filament in a water sample from a stone surface under the bridge. Without checking a book, which feature under the microscope instantly tells you whether it is Spirogyra or a filamentous cyanobacterium?",
    options: [
      {id: 'a', text: "Look for a clear spiral chloroplast coiling inside the cell like a green spring ribbon. If present, it is eukaryotic Spirogyra. Cyanobacteria, as prokaryotes, have no chloroplasts."},
      {id: 'b', text: "Any green long filament counts as a cyanobacterial bloom"},
      {id: 'c', text: "Check whether it lives in water, since Spirogyra only grows on land"}
    ],
    correct: 'a',
    explain: "Spot on! First look at internal structure. Spirogyra is a eukaryotic green alga with a highly recognizable spiral ribbon-shaped chloroplast. Cyanobacteria are prokaryotes with pigments evenly dispersed in extremely tiny cytoplasm and no chloroplasts."
  },
  {
    id: 'p3-q2',
    stem: "You find a few 'hanging little bells' at the edge of aquatic plant debris, with a thin stalk attached to the tail. Tap the stage gently, and the stalk instantly contracts into a ball like a spring! Seeing them actively waving, what does this suggest about the water body?",
    options: [
      {id: 'a', text: "This is Vorticella; it means the water has no bacteria at all, as pure as distilled water."},
      {id: 'b', text: "This is Vorticella; it lives by filter-feeding free bacteria but fears severe hypoxia. This indicates the water has bacterial food and dissolved oxygen is still okay, and active 'biological self-purification' is occurring."},
      {id: 'c', text: "This is a rotifer; it means the water body is severely black and stinky and toxic."}
    ],
    correct: 'b',
    explain: "Very clear thinking! By combining the organism's 'food source (filter-feeding bacteria)' with its 'temperament (fears severe hypoxia and toxicity)', you can understand why Vorticella is a star bioindicator of activated sludge and natural water self-purification."
  },
  {
    id: 'p3-q3',
    stem: "A translucent organism much larger than Paramecium crawls under the microscope, with two small wheels spinning on its head and a small organ in its belly that clicks and grinds continuously. Who is it? What ecological signal does its appearance convey?",
    options: [
      {id: 'a', text: "Euglena; it means dissolved organic matter is extremely high."},
      {id: 'b', text: "Refraction at the edge of an air bubble; not an organism."},
      {id: 'c', text: "A multicellular animal 'rotifer' (with a chewing organ in its belly for grinding microalgae); it has high oxygen consumption and eats microalgae debris, indicating sufficient dissolved oxygen, no acute toxicity, and a relatively complete microscopic food chain."}
    ],
    correct: 'c',
    explain: "Spot on! Rotifers are multicellular microscopic animals. Water bodies that support their active feeding often have both primary producers (diatoms, green algae) as food and enough dissolved oxygen and a safe living environment."
  }
];
