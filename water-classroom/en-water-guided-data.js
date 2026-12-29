// Data for the Parallel Progressive Guided Version (/water-microscope-guided):
// 1. Adaptive Error-Targeted Dimension Drill Bank (with per-option misconception
//    explanations + multi-item targeted remediation pools).
// 2. Ultra-concise, high-retention 8-organism cards with on-demand collapsible
//    "为什么可以指示水质？" (Deep Mechanism) and "防坑指南" (Pitfall Guide).

export const DIMENSION_LABELS = {
  physical: "Physical aspect",
  chemical: "Chemical aspect",
  biological: "Biological aspect"
};

export const STARTER_DRILLS = [
  {
    id: 'core-phys',
    stem: "Use a Secchi disk to measure how deep the bottom of Swan River can be seen, and record water temperature 21°C and slightly yellow water color. Which detection aspect does this belong to?",
    answer: 'physical',
    correctExplain: "Correct! Transparency, water temperature, and water color all reflect the optical and thermal physical state of the water body itself.",
    wrongExplain: {
      chemical: "Common confusion reminder: Although measuring tools were used, transparency, water temperature, and color do not measure what chemical molecules or ions are dissolved in the water. They belong to the Physical aspect.",
      biological: "Common confusion reminder: Slightly yellow water color may be sediment or algae, but recording only transparency, water temperature, and visual water color still describes Physical appearance. It has not yet identified living organisms themselves."
    }
  },
  {
    id: 'core-chem',
    stem: "Use a portable meter to measure dissolved oxygen (DO) in water at 7.6 mg/L, and ammonia nitrogen and phosphate nutrient concentrations are relatively high. Which detection aspect does this belong to?",
    answer: 'chemical',
    correctExplain: "Very solid! Dissolved oxygen molecules (DO) in water and nitrogen and phosphorus inorganic salt concentrations are both water chemical composition indicators.",
    wrongExplain: {
      biological: "High-frequency error point! Many students see dissolved oxygen and think of fish and insects breathing, so they mistakenly choose Biological. But here it measures how many milligrams of oxygen molecules and nutrients are dissolved in water. Measuring substance concentration belongs to the Chemical aspect.",
      physical: "Common confusion reminder: Oxygen molecules, ammonia nitrogen, and phosphate are completely dissolved in water and do not look turbid to the naked eye. Measuring the content of these dissolved substances belongs to the Chemical aspect."
    }
  },
  {
    id: 'core-bio',
    stem: "Observe a drop of river water under an optical microscope and count the species composition and quantity ratio of diatoms, Vorticella, and Paramecium. Which detection aspect does this belong to?",
    answer: 'biological',
    correctExplain: "Correct! Directly investigating the species and community structure of living microscopic residents in water is the core of the Biological aspect.",
    wrongExplain: {
      physical: "Common confusion reminder: Although you look with your eyes through a microscope, the observation target is not sediment particles but living underwater microscopic life communities, so it belongs to the Biological aspect!",
      chemical: "Common confusion reminder: No chemical color reagent was added here to measure ion concentration. Instead, living algae and protozoa were observed, so it belongs to the Biological aspect."
    }
  }
];

export const REMEDIATION_DRILLS = {
  physical: [
    {
      id: 'rem-phys-1',
      badge: "Physical reinforcement example",
      stem: "Lean close to the water sample and smell an earthy scent. After shaking the bottle, see brown fine sand particles sink to the bottom within 10 seconds. Which aspect does this belong to?",
      answer: 'physical',
      correctExplain: "Yes! Odor and the settling speed of insoluble sediment particles do not involve chemical composition measurement or living organism identification, so they belong to the Physical aspect.",
      wrongExplain: {
        chemical: "Sediment is not dissolved and no chemical reaction occurs. Smelling odor and watching particles settle belong to Physical sensory properties.",
        biological: "What sinks is non-living brown fine sand particles. No living organisms have been observed yet, so it belongs to the Physical aspect."
      }
    },
    {
      id: 'rem-phys-2',
      badge: "Physical reinforcement example",
      stem: "Stand on the Lian Bridge and use a float to measure the surface water velocity of Swan River at 0.2 m/s, and use a turbidity meter to measure the scattering intensity of light by suspended matter in water.",
      answer: 'physical',
      correctExplain: "Solid grasp! Flow velocity (mechanical motion) and turbidity (light scattering) are both typical Physical aspect indicators.",
      wrongExplain: {
        chemical: "A turbidity meter measures the optical intensity of light scattered by suspended particles. It does not measure specific chemical elements or pH, so it belongs to the Physical aspect.",
        biological: "Flow velocity and light scattering describe the physical environment of the water body and do not belong to biological community detection."
      }
    }
  ],
  chemical: [
    {
      id: 'rem-chem-1',
      badge: "Chemical reinforcement example",
      stem: "A color reagent is added to a clear water sample and a colorimetric tube is used. Total phosphorus as phosphate and nitrate are above the standard. Which aspect is this?",
      answer: 'chemical',
      correctExplain: "Fully understood! Colorless dissolved nitrate and phosphate are quantified by a color reaction. This is a standard chemical aspect test.",
      wrongExplain: {
        physical: "The water is clear and colorless. Adding a chemical reagent to produce a color reaction to measure dissolved salt concentration is a chemical aspect, not plain visual water color.",
        biological: "Nitrate and phosphate are the chemical fertilizers that trigger algal blooms. Measuring the fertilizer molecules themselves is a chemical aspect."
      }
    },
    {
      id: 'rem-chem-2',
      badge: "Chemical reinforcement example",
      stem: "Test strips show a landscape pond at pH 8.7, slightly alkaline, and a trace of free residual chlorine, a disinfectant component.",
      answer: 'chemical',
      correctExplain: "Great! Acidity and alkalinity, that is hydrogen ion concentration, and residual chlorine molecules are core chemical aspect indicators.",
      wrongExplain: {
        physical: "pH and residual chlorine molecules are not physical temperature or turbidity but chemical properties of the water solution.",
        biological: "Residual chlorine kills organisms, but measuring residual chlorine molecules and pH itself measures chemical substances, so it is a chemical aspect."
      }
    }
  ],
  biological: [
    {
      id: 'rem-bio-1',
      badge: "Biological reinforcement example",
      stem: "Compare the distribution of attached Spirogyra filaments and naviculoid diatoms between scrapings from damp stone under the connecting bridge and an open water sample in front of the administration building.",
      answer: 'biological',
      correctExplain: "Very accurate! Spirogyra and diatoms are living aquatic algae. Comparing their habitat distribution is a biological aspect.",
      wrongExplain: {
        physical: "Although damp stone under the bridge and open water are mentioned, the core indicator is the distribution of Spirogyra and diatoms. Surveying living organisms is a biological aspect.",
        chemical: "Here the eukaryotic algae themselves are directly observed, not chemical ions in the water, so it is a biological aspect."
      }
    },
    {
      id: 'rem-bio-2',
      badge: "Biological reinforcement example",
      stem: "A water sample is dropped on culture medium and incubated at constant temperature for 24 hours. Count the colonies of E. coli and saprophytic bacteria per milliliter.",
      answer: 'biological',
      correctExplain: "Passed! Individual bacteria are invisible to the naked eye, but they are living prokaryotic microorganisms. Counting bacterial colonies is a biological aspect!",
      wrongExplain: {
        chemical: "One of the most easily confused questions! Many students think lab culture and colony counting is chemistry, but E. coli are living microorganisms. Counting bacteria is a biological aspect!",
        physical: "Culturing bacterial colonies tests the number of microorganisms, which is a biological aspect."
      }
    }
  ]
};

// Part 3: Ultra-concise 8 Pond Microorganisms Cards
// Only crisp bullet points shown up front; deep mechanism & pitfall guide expand ONLY when clicked!
export const CONCISE_MICROBES = [
  {
    id: 'paramecium',
    name: "Paramecium",
    latin: 'Paramecium',
    tagline: "The fast-swimming bacterium-eating mini submarine on a shoe sole",
    photo: './media/microbes/paramecium.webp',
    motionBadge: "⚡ Helical high-speed shuttling",
    habitatTags: ["Slow-flow bank", "Decaying leaf debris zone", "Relatively rich in bacteria"],
    likelyWhere: "Most likely in surface water at the inner bend of slow flow, or at the edge of leaf litter and silt debris",
    annotations: [
      {x: 36, y: 24, tx: 16, ty: 14, label: "Blunt rounded shoe-sole front"},
      {x: 42, y: 58, tx: 68, ty: 52, label: "Cilia beating all around"},
      {x: 35, y: 67, tx: 18, ty: 84, label: "Oral groove and food vacuoles"}
    ],
    features: [
      "Inverted shoe-sole shape, densely covered with fine cilia",
      "Translucent gray-brown, no chloroplasts inside",
      "Spins and shuttles rapidly across the field of view"
    ],
    inspirations: [
      "A few scattered individuals, a normal resident of natural water",
      "High-density clusters, suggesting more organic debris and bacteria in the water"
    ],
    whyDeep: "Paramecium has no chloroplasts and cannot photosynthesize in sunlight. It lives by engulfing saprophytic bacteria and organic debris in the water. Only when decaying leaves or organic waste breed a large bacterial buffet does it multiply in groups. By eating bacteria it also helps the water self-purify.",
    pitfallTip: "It swims extremely fast and often flashes past the lens! When making a slide, add a few very fine absorbent cotton fibers to slow it down, and dim the aperture slightly to see the cilia around its body. Seeing one or two never means the water is dirty!"
  },
  {
    id: 'euglena',
    name: "Euglena",
    latin: 'Euglena',
    tagline: "The two-mode nutrition expert with its own red eyespot",
    photo: './media/microbes/euglena.webp',
    motionBadge: "🧭 Light-chasing swimming and stretchy shape change",
    habitatTags: ["Sunlit shallow water", "Slow or still water", "Nutrient-rich spots"],
    likelyWhere: "Most likely in sunlit, slow-flowing surface water with more dissolved organic nutrients",
    annotations: [
      {x: 54, y: 12, tx: 76, ty: 14, label: "Red light-sensing eyespot at the front"},
      {x: 50, y: 40, tx: 20, ty: 38, label: "Bright green chloroplasts"},
      {x: 42, y: 78, tx: 70, ty: 82, label: "Flexible contractile pellicle"}
    ],
    features: [
      "Bright green spindle shape, pointed at both ends",
      "A striking red eyespot at the front",
      "Swims freely and can stretch and change shape"
    ],
    inspirations: [
      "A few present, a common organism in sunlit still water",
      "Mass outbreak forming a green film, suggesting high dissolved organic matter and nitrogen and phosphorus"
    ],
    whyDeep: "Euglena has a mixed-nutrition trick. In sunlight it uses the red eyespot to chase light and photosynthesizes with chloroplasts. When light is lacking or dissolved organic nutrients are abundant, it can absorb ready-made organic matter through the pellicle and survive. This gives it a strong advantage in still water rich in nutrients.",
    pitfallTip: "Don't rush to call a green little shuttle green algae! First see if it actively swims and contracts, then switch to high power to find the small red dot (eyespot) at the front — if you find the red eyespot, it is locked as Euglena."
  },
  {
    id: 'diatom',
    name: "Diatoms",
    latin: 'Bacillariophyta',
    tagline: "The golden oxygen producer living in a transparent glass house",
    photo: './media/microbes/diatom.webp',
    motionBadge: "🛶 Still or slowly gliding along the bottom",
    habitatTags: ["Wet stone surface", "Light-penetrated flowing water", "Good dissolved oxygen"],
    likelyWhere: "Most easily found at yellow-brown slippery thin layers on underwater stones or step surfaces, and in clear river sections with good light penetration",
    annotations: [
      {x: 34, y: 38, tx: 18, ty: 18, label: "Symmetrical boat-shaped glass silica shell"},
      {x: 68, y: 26, tx: 78, ty: 16, label: "Disc-shaped diatom"},
      {x: 44, y: 74, tx: 72, ty: 84, label: "Ribbon-arranged colonial diatom"}
    ],
    features: [
      "Highly symmetrical geometric shapes (boat, long ruler, disc)",
      "Golden brown or yellow-green",
      "Mostly still, a few glide very slowly in a straight line along the bottom"
    ],
    inspirations: [
      "Multiple geometric diatoms coexist. Good light and dissolved oxygen, relatively healthy water quality",
      "The highest-quality natural oxygen-producing food in the aquatic food chain"
    ],
    whyDeep: "Diatoms build patterned glass cell walls from silica and are rich in golden-brown fucoxanthin. They photosynthesize and produce oxygen without algal toxins. Different diatom species are very picky about dissolved oxygen, pH and phosphorus concentration. When the environment changes, the dominant species immediately shifts, making them a golden indicator for professional water quality monitoring.",
    pitfallTip: "Diatoms are most abundant in the slippery yellow-brown thin layer on stone surfaces! Note that after diatoms die, the transparent empty glass shells do not rot. When observing, check whether there is still yellow-brown pigment inside the shell to tell if it is alive."
  },
  {
    id: 'green-algae',
    name: "Green algae",
    latin: 'Chlorophyta',
    tagline: "Bright green quiet miniature underwater plants",
    photo: './media/microbes/green-algae.webp',
    motionBadge: "☀️ Drifting quietly with the water",
    habitatTags: ["Open sunny area", "Shallow step zone", "Surface light-penetrated water"],
    likelyWhere: "Most easily found at open water surfaces with sufficient light, circulating shallow water areas, or slightly green surface water",
    annotations: [
      {x: 53, y: 42, tx: 76, ty: 22, label: "Scenedesmus colony of 4 cells side by side"},
      {x: 35, y: 63, tx: 18, ty: 82, label: "Clear and full eukaryotic chloroplasts"}
    ],
    features: [
      "Pure bright green with chlorophyll a and b",
      "A single small ball, or 2/4/8 cells neatly side by side (Scenedesmus)",
      "Most drift quietly, will not swim around like animals"
    ],
    inspirations: [
      "Present in moderation. Good light penetration and a healthy base for normal photosynthetic oxygen production",
      "Very high density turning the whole cup of water green. Excess nitrogen and phosphorus nutrients (eutrophication)"
    ],
    whyDeep: "Green algae share the same origin as land plants, and their growth is directly driven by sunlight plus nitrogen and phosphorus nutrients. In moderation they are hardworking oxygen makers. Once fertilizer or sewage causes nitrogen and phosphorus to exceed limits, they grow out of control. At night they collectively respire and consume oxygen, instead threatening fish and shrimp.",
    pitfallTip: "Don't mistake small green algae clumps for cyanobacteria! Individual green algae cells are larger with clear outlines. Under high power you can clearly see the formed chloroplast structures inside the cells."
  },
  {
    id: 'spirogyra',
    name: "Spirogyra",
    latin: 'Spirogyra',
    tagline: "A green rotating spring coiled inside the cell",
    photo: './media/microbes/spirogyra.webp',
    motionBadge: "🌿 Long filaments rest in slow-flow areas",
    habitatTags: ["Sunny shallow shore", "Slow-flow stone crevices", "Cannot withstand rapid flow scouring"],
    likelyWhere: "Most easily found at shallow step edges with sufficient sunlight and slower water flow, or on shore stone surfaces as green slippery long filaments",
    annotations: [
      {x: 52, y: 50, tx: 26, ty: 18, label: "Spiral ribbon-shaped chloroplast"},
      {x: 68, y: 40, tx: 76, ty: 16, label: "Bright round dots called pyrenoids"},
      {x: 34, y: 66, tx: 66, ty: 84, label: "Bamboo-joint-like transparent cell wall"}
    ],
    features: [
      "Transparent cylindrical long filaments joint by joint, slippery to the touch",
      "Inside the cell coils a green spring ribbon-shaped spiral chloroplast",
      "Bright little round dots are embedded in the ribbon, called pyrenoids"
    ],
    inspirations: [
      "Common in shallow shores with plenty of sunlight, slow flow and no strong chemical toxicity",
      "Floating into thick green moss-like mats. Nutrient accumulation in still water and slow water exchange"
    ],
    whyDeep: "Spirogyra has no roots, and rapid flow breaks its long filaments, so it prefers slow-flow shallow water. Its spiral chloroplast is sensitive to heavy metals and strong industrial toxins, and when poisoned it breaks apart. With good sunlight it produces oxygen vigorously, and small bubbles wrapped among the algal filaments lift the whole clump of Spirogyra to float.",
    pitfallTip: "The trick to distinguish Spirogyra from filamentous cyanobacteria in one second. Under high power, if you see that beautiful green rotating spring ribbon, the spiral chloroplast, it is 100% eukaryotic Spirogyra!"
  },
  {
    id: 'vorticella',
    name: "Vorticella",
    latin: 'Vorticella',
    tagline: "A biological self-purification little bell with a spring stalk",
    photo: './media/microbes/vorticella.webp',
    motionBadge: "🌀 Oral rim swirls water, and when startled the spring instantly contracts",
    habitatTags: ["Slow-flow attachment surface", "On aquatic plants or algal filaments", "Under bridges or along shores"],
    likelyWhere: "Most easily found at aquatic plant surfaces in slow-flow areas, attached algal filaments or debris edges, where there is attached substrate and dissolved oxygen is still good",
    annotations: [
      {x: 33, y: 43, tx: 16, ty: 20, label: "Inverted bell-shaped body and oral rim cilia"},
      {x: 39, y: 58, tx: 22, ty: 82, label: "Thin stalk that can instantly contract into a spiral"},
      {x: 58, y: 44, tx: 78, ty: 24, label: "Attached aquatic plant or algal filament substrate"}
    ],
    features: [
      "Shaped like a tiny upside-down bronze bell",
      "A thin transparent stalk at the base anchors it to water plants or debris",
      "When shaken, the thin stalk contracts instantly like a spring"
    ],
    inspirations: [
      "Recognized in water treatment as a star bioindicator of self-purification",
      "Actively extended means bacteria food is present and dissolved oxygen is still good, so it is actively self-purifying"
    ],
    whyDeep: "Vorticella anchors its stalk to plants or flocs and uses oral cilia to create tiny vortices, filtering free bacteria from the water like a micro vacuum cleaner to help clear murky water. But it cannot tolerate severe oxygen depletion or toxins. Once the water turns black and smelly from low oxygen, it stops, breaks its stalk to escape, or dies.",
    pitfallTip: "It is hard to see when sampling only open clear water. Be sure to collect from the surface of water plants, filamentous algae, or the edges of decaying leaf debris. After placing it on the slide, wait a few seconds for it to relax and extend its stalk, then tap the table gently to see a striking instant contraction."
  },
  {
    id: 'rotifer',
    name: "Rotifers",
    latin: 'Rotifera',
    tagline: "A multicellular little grazer with two wheels on its head",
    photo: './media/microbes/rotifer.webp',
    motionBadge: "Rotating wheel cilia and a beating chewing apparatus inside",
    habitatTags: ["Sufficient dissolved oxygen", "Water plants or moss clumps", "Microalgae-rich area"],
    likelyWhere: "Most likely to appear in water plants with sufficient dissolved oxygen, around moss or algae clumps on stones, and in clean water layers rich in microalgae food",
    annotations: [
      {x: 34, y: 50, tx: 18, ty: 24, label: "Rotating wheel cilia on the head"},
      {x: 47, y: 50, tx: 50, ty: 18, label: "Chewing apparatus grinding continuously inside the body"},
      {x: 66, y: 48, tx: 78, ty: 78, label: "Forked grasping toes at the tail"}
    ],
    features: [
      "Much larger than Paramecium, a multicellular microscopic animal",
      "Body semi-transparent, with a chewing apparatus opening and closing inside",
      "Cilia on the head beat like two wheels, and forked tiny toes at the tail can grip surfaces"
    ],
    inspirations: [
      "Active presence suggests relatively sufficient dissolved oxygen and no acute toxins",
      "Indicates a complete and healthy microscopic food chain, with microalgae as food and itself feeding fish and shrimp"
    ],
    whyDeep: "Rotifers are not single-celled organisms. They are multicellular animals with over a thousand cells, a digestive tract, and neuromuscular system. They eat microalgae and organic debris underwater. Their metabolism consumes a lot of oxygen, so they struggle to survive in severely oxygen-depleted, black and smelly water or water with excessive pesticides and heavy metals.",
    pitfallTip: "If you see a small organ in the middle of a rotifer's body clicking and beating nonstop, do not mistake it for a heart. That is its chewing apparatus, a tiny grinding mill used to crush diatoms and green algae."
  },
  {
    id: 'cyanobacteria',
    name: "Cyanobacteria",
    latin: 'Cyanobacteria',
    tagline: "The prokaryotic bloom dominant to watch for in abnormal outbreaks",
    photo: './media/microbes/cyanobacteria.webp',
    motionBadge: "Gas vacuoles float upward and gather into gelatinous clumps",
    habitatTags: ["Hot, stuffy still-water bay", "Nitrogen and phosphorus enriched area", "Poor flow area"],
    likelyWhere: "Most likely to appear in stagnant water corners with high nitrogen and phosphorus nutrients or in blue-green surface films",
    annotations: [
      {x: 48, y: 46, tx: 22, ty: 18, label: "Tiny prokaryotic cells without formed chloroplasts"},
      {x: 64, y: 66, tx: 74, ty: 82, label: "Transparent jelly-like gelatinous sheath"}
    ],
    features: [
      "Blue-green or dark cyan-green, not bright emerald green",
      "Densely packed tiny sand-like cells squeezed in a transparent sheath, or very fine filaments without nodes",
      "Cells extremely small, no formed chloroplast structure visible at all"
    ],
    inspirations: [
      "Very few scattered cells, a natural background phenomenon in water bodies",
      "Large clumps flooding the screen or green paint-like surface film means a severe eutrophication and hot still-water warning"
    ],
    whyDeep: "Cyanobacteria are actually ancient prokaryotes, also called blue-green bacteria. They use gas vacuoles to float up and dominate the surface, blocking sunlight and killing water plants. They thrive in hot, high-phosphorus, still water. Some species, such as Microcystis aeruginosa, release algal toxins. When a bloom rots en masse, it instantly depletes dissolved oxygen in the water and causes fish kills.",
    pitfallTip: "If outdoor sampling encounters a thick, stinking bloom like spilled blue-green paint, do not touch the water sample directly with your hands. Use a sampler to collect water and wash your hands carefully after the experiment."
  }
];
