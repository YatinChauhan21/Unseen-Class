/* Original practice items derived from the concepts in UnseenClass's
   Science 1 MCQ PDF and Science 2 MCQ compilation / PYQ reference.
   They are NOT represented as verbatim board questions. */
const source = {
  "science-1": [
    ["Gravitation", [
      ["Two masses stay the same, but their separation doubles. What happens to their gravitational attraction?", "It becomes one fourth", "It doubles", "It becomes half", "It becomes four times", "Newton's law gives F proportional to 1/r². Doubling r reduces F to one fourth."],
      ["An object weighs 90 N on Earth. Approximately what will it weigh on the Moon?", "15 N", "90 N", "540 N", "45 N", "The Moon's gravitational acceleration is about one sixth of Earth's."],
      ["What shape describes the orbit of a planet around the Sun according to Kepler?", "An ellipse", "A straight line", "A square", "A spiral", "Kepler's first law describes elliptical planetary orbits."],
      ["Where on Earth's surface is gravitational acceleration generally greatest?", "At the poles", "At the equator", "At every point equally", "At the tropics only", "The value of g is greater at the poles than at the equator."],
      ["Which quantity remains unchanged when an object moves from Earth to the Moon?", "Mass", "Weight", "Gravitational acceleration", "Gravitational force on it", "Mass measures the amount of matter. Weight depends on local gravitational acceleration."]
    ]],
    ["Periodic Classification of Elements", [
      ["Which feature determines the order of elements in the modern periodic table?", "Atomic number", "Atomic radius", "Atomic mass alone", "Density", "The modern periodic law is based on atomic number."],
      ["How many groups does the modern periodic table contain?", "18", "7", "8", "16", "The table contains 18 vertical groups and 7 horizontal periods."],
      ["What generally happens to atomic size across a period from left to right?", "It decreases", "It increases", "It stays constant", "It doubles at each step", "Increasing nuclear attraction across a period generally decreases atomic radius."],
      ["Sodium and potassium belong to the same group. What do they have in common?", "Similar outer-shell electron arrangement", "Identical atomic numbers", "Identical atomic masses", "The same number of occupied shells", "Elements in the same group have similar valence-electron arrangements."],
      ["Which family includes bromine?", "Halogens", "Noble gases", "Alkali metals", "Alkaline earth metals", "Bromine is a halogen in group 17."]
    ]],
    ["Chemical Reactions and Equations", [
      ["In a chemical equation, what appears before the reaction arrow?", "Reactants", "Products", "Only catalysts", "Only gases", "Reactants are written on the left side of a chemical equation."],
      ["One compound breaks down into two simpler products. Which reaction type is this?", "Decomposition", "Combination", "Neutralisation only", "Double displacement", "In decomposition a single reactant gives two or more products."],
      ["An ion loses an electron during a reaction. Which process has occurred?", "Oxidation", "Reduction", "Condensation", "Crystallisation", "Oxidation involves loss of electrons."],
      ["Two ionic compounds exchange partners to form new compounds. How is this reaction classified?", "Double displacement", "Combination", "Decomposition", "Single displacement", "Both compounds exchange ions in a double displacement reaction."],
      ["What is the concise symbolic representation of a chemical reaction called?", "Chemical equation", "Atomic number", "Structural isomer", "Periodic table", "A chemical equation represents reactants and products with symbols and formulae."]
    ]],
    ["Effects of Electric Current", [
      ["What is the SI unit used to express electric power?", "Watt", "Volt", "Ampere", "Ohm", "Power is measured in watts; it is the rate of energy transfer."],
      ["Why is tungsten used in an incandescent bulb filament?", "It has a very high melting point", "It melts at room temperature", "It is an electrical insulator", "It is a liquid metal", "Tungsten can withstand the high temperature of a glowing filament."],
      ["Which alloy is commonly used as the heating element of an electric heater?", "Nichrome", "Bronze", "Brass", "Solder", "Nichrome has suitable electrical resistance and withstands high temperatures."],
      ["What device automatically breaks a circuit when current exceeds a safe limit?", "MCB", "Voltmeter", "Galvanometer", "Transformer", "A miniature circuit breaker interrupts excessive current."],
      ["Which scientist is associated with electromagnetic induction?", "Michael Faraday", "Kepler", "Mendeleev", "Darwin", "Faraday demonstrated the principle of electromagnetic induction."]
    ]],
    ["Heat", [
      ["At what temperature does liquid water have its maximum density?", "4 °C", "0 °C", "40 °C", "100 °C", "Pure water has minimum volume and maximum density at approximately 4 °C."],
      ["Which apparatus demonstrates the anomalous expansion of water?", "Hope's apparatus", "Electric motor", "Simple microscope", "Wilfley table", "Hope's apparatus demonstrates the unusual behaviour of water near 4 °C."],
      ["Which unit correctly represents specific heat capacity in SI?", "J/(kg·K)", "J/kg", "W/K", "N/m", "Specific heat capacity is energy per unit mass per unit temperature change."],
      ["What happens to water's volume when it cools from 4 °C toward 0 °C?", "It increases", "It decreases", "It remains constant", "It becomes zero", "Water expands when cooled below its temperature of maximum density."],
      ["How much heat is approximately required to raise 1 kg of water by 1 °C?", "4180 J", "418 J", "4.18 J", "41 800 J", "Water has a specific heat capacity of about 4180 J/(kg·K)."]
    ]],
    ["Refraction of Light", [
      ["A pencil partly immersed in water appears bent. Which phenomenon explains this?", "Refraction", "Magnetism", "Diffraction alone", "Evaporation", "Light changes direction as it passes between water and air."],
      ["Which quantity is dimensionless?", "Refractive index", "Wavelength", "Frequency", "Speed", "Refractive index is a ratio and has no physical unit."],
      ["A light ray makes a 30° angle with a flat surface. What is its angle of incidence?", "60°", "30°", "90°", "120°", "Incidence is measured from the normal, which is perpendicular to the surface."],
      ["A prism separates white light into colours. What is this called?", "Dispersion", "Absorption", "Conduction", "Interference only", "Dispersion separates light into its constituent colours."],
      ["Which effect allows the Sun to remain visible briefly after it is geometrically below the horizon?", "Atmospheric refraction", "Magnetic induction", "Sound reflection", "Total absorption", "Refraction through Earth's atmosphere changes the apparent position of the Sun."]
    ]],
    ["Lenses", [
      ["Which type of lens always produces a diminished virtual image of a real object?", "Concave lens", "Convex lens", "Plane mirror", "Glass prism", "A diverging concave lens forms an upright, virtual and diminished image."],
      ["A convex lens has a focal length of +0.25 m. What is its power?", "+4 D", "+0.25 D", "-4 D", "+2 D", "Lens power P = 1/f with focal length in metres."],
      ["Through which point can a ray pass in a thin lens without changing direction?", "Optical centre", "Principal focus", "Centre of curvature", "Focal plane edge", "A ray through the optical centre of a thin lens is undeviated."],
      ["An object is located at twice the focal length of a convex lens. Where does its real image form?", "At twice the focal length on the other side", "At the optical centre", "At the focus only", "At infinity", "For an object at 2F, a convex lens produces a same-size real inverted image at 2F on the opposite side."],
      ["Which lens is used to correct myopia?", "Concave lens", "Convex lens", "Plane glass", "Opaque lens", "A concave lens diverges light before it enters a short-sighted eye."]
    ]],
    ["Metallurgy", [
      ["What is the protective zinc coating on iron called?", "Galvanization", "Distillation", "Crystallisation", "Sublimation", "Galvanization helps protect iron against corrosion."],
      ["Which metals are the main components of bronze?", "Copper and tin", "Copper and zinc", "Iron and carbon", "Aluminium and magnesium", "Bronze is primarily an alloy of copper and tin."],
      ["Which oxide can react with both acids and bases?", "Aluminium oxide", "Carbon dioxide", "Potassium oxide", "Sulphur dioxide", "Aluminium oxide is amphoteric."],
      ["Which of these metals is most reactive: copper, iron, zinc or aluminium?", "Aluminium", "Copper", "Iron", "Zinc", "Aluminium is above zinc, iron and copper in the reactivity series."],
      ["What is a mineral from which a metal can be economically extracted called?", "Ore", "Alloy", "Gangue", "Slag", "An ore is a mineral source suitable for economical metal extraction."]
    ]],
    ["Carbon Compounds", [
      ["How many valence electrons are present in a neutral carbon atom?", "4", "2", "6", "8", "Carbon has four electrons in its outermost shell."],
      ["Which class of hydrocarbons contains a carbon-carbon triple bond?", "Alkynes", "Alkanes", "Alkenes", "Alcohols", "Alkynes contain at least one carbon-carbon triple bond."],
      ["Compounds have the same molecular formula but different structural formulae. What is this phenomenon?", "Structural isomerism", "Electrolysis", "Corrosion", "Neutralisation", "Structural isomers have the same molecular formula with different atom arrangements."],
      ["What is the mass difference between consecutive members of a homologous series?", "14 u", "12 u", "16 u", "18 u", "Consecutive members differ by a CH₂ unit, equal to 14 u."],
      ["Which of these hydrocarbons has a ring structure?", "Benzene", "Ethane", "Propane", "Ethene", "Benzene has six carbon atoms arranged in a ring."]
    ]],
    ["Space Missions", [
      ["Which was the first artificial satellite placed in orbit around Earth?", "Sputnik 1", "Apollo 11", "Chandrayaan-1", "Swayam", "Sputnik 1 was launched by the Soviet Union in 1957."],
      ["What is the approximate escape speed from Earth's surface?", "11.2 km/s", "1.12 km/s", "7.9 m/s", "112 m/s", "Escape speed near Earth's surface is approximately 11.2 km/s, ignoring air resistance."],
      ["Which spacecraft-related technology makes satellite communication possible?", "Artificial satellites", "Natural tides", "Lunar eclipses", "Microscopes", "Artificial satellites relay communication signals."],
      ["Who was the first person to walk on the Moon?", "Neil Armstrong", "Rakesh Sharma", "Yuri Gagarin", "Kalpana Chawla", "Neil Armstrong stepped onto the lunar surface during Apollo 11."],
      ["What is Earth's closest natural celestial neighbour?", "The Moon", "Mars", "Venus", "Jupiter", "The Moon is Earth's natural satellite and closest celestial body."]
    ]]
  ],
  "science-2": [
    ["Heredity and Evolution", [
      ["Which process produces messenger RNA from DNA?", "Transcription", "Translation", "Replication of protein", "Cell division", "Transcription makes an RNA copy of information in DNA."],
      ["Which base occurs in DNA but is normally absent from mRNA?", "Thymine", "Adenine", "Guanine", "Cytosine", "RNA uses uracil in place of thymine."],
      ["Who proposed evolution by natural selection?", "Charles Darwin", "Michael Faraday", "Gregor Mendel", "Willard Libby", "Darwin developed the theory of evolution through natural selection."],
      ["Which method helps estimate the age of ancient organic remains?", "Carbon dating", "Electroplating", "Chromatography", "Mitosis", "Carbon dating estimates age using radioactive carbon in once-living material."],
      ["Similar early developmental stages of organisms provide which type of evolutionary evidence?", "Embryological", "Geographical", "Chemical equation", "Electromagnetic", "Embryological evidence compares the development of embryos."]
    ]],
    ["Life Processes in Living Organisms Part 1", [
      ["Which protein is associated with the organic matrix of bones?", "Ossein", "Haemoglobin", "Melanin", "Insulin", "Ossein is the organic protein component of bone."],
      ["What molecule is commonly called the energy currency of the cell?", "ATP", "DNA", "RNA", "Starch", "ATP provides readily usable energy for cellular processes."],
      ["Which stage occurs first during mitotic nuclear division?", "Prophase", "Anaphase", "Telophase", "Metaphase", "Prophase precedes metaphase, anaphase and telophase."],
      ["Which form of cell division normally produces two genetically similar daughter cells?", "Mitosis", "Meiosis", "Fertilisation", "Transcription", "Mitosis preserves chromosome number in the daughter cells."],
      ["How many pairs of chromosomes are normally present in a human somatic cell?", "23", "46", "22", "92", "A normal human somatic cell has 46 chromosomes arranged in 23 pairs."]
    ]],
    ["Life Processes in Living Organisms Part 2", [
      ["Twins develop when one embryo separates into two. Which term describes these twins?", "Monozygotic", "Dizygotic", "Polyploid", "Haploid", "Monozygotic twins develop from a single fertilised egg."],
      ["Which part of a flower produces pollen?", "Anther", "Stigma", "Ovary", "Sepal", "Pollen grains develop in the anther."],
      ["A cell produced through meiosis has what chromosome number relative to its diploid parent?", "Half", "Double", "Four times", "Unchanged", "Meiosis reduces chromosome number from diploid to haploid."],
      ["Which asexual reproduction process involves an organism splitting into distinct pieces that develop independently?", "Fragmentation", "Pollination", "Fertilisation", "Transcription", "In fragmentation, pieces of the parent can develop into new organisms."],
      ["Which asexual division pattern is found in Paramecium?", "Transverse binary fission", "Longitudinal binary fission", "Budding only", "Spore formation", "Paramecium divides across its body by transverse binary fission."]
    ]],
    ["Environmental Management", [
      ["Which example represents a non-living component of an ecosystem?", "Water", "Grass", "Fungi", "Insects", "Water is an abiotic component of the ecosystem."],
      ["Variation between individuals within the same species is called what type of biodiversity?", "Genetic diversity", "Ecosystem diversity", "Species diversity", "Climatic diversity", "Genetic diversity describes variation within a species."],
      ["Which organisms form the first trophic level of a food chain?", "Producers", "Primary consumers", "Secondary consumers", "Apex consumers", "Producers make their own food and form the first trophic level."],
      ["Which action supports biodiversity conservation?", "Protecting natural habitats", "Destroying forests", "Removing all local species", "Increasing pollution", "Habitat protection preserves species and their ecosystems."],
      ["Which of these is an inorganic abiotic component?", "Oxygen", "Protein", "Carbohydrate", "Fat", "Oxygen is an inorganic component; the other options are organic compounds."]
    ]],
    ["Towards Green Energy", [
      ["Solar photovoltaic cells directly convert sunlight into which form of energy?", "Electrical energy", "Sound energy", "Chemical energy only", "Gravitational energy", "Photovoltaic cells produce electrical energy from light."],
      ["A hydroelectric plant uses moving water to turn what?", "A turbine", "A solar cell", "A battery", "A microscope", "Water turns the turbine, which drives the generator."],
      ["What principle is commonly used by generators in power plants?", "Electromagnetic induction", "Refraction", "Osmosis", "Natural selection", "Generators convert mechanical energy into electrical energy by electromagnetic induction."],
      ["Which plant uses steam produced by nuclear heat to turn its generator?", "Nuclear power plant", "Photovoltaic power plant", "Wind power plant", "Hydroelectric plant", "Steam drives a turbine in a nuclear power plant."],
      ["Which energy source is directly used by a wind turbine?", "Kinetic energy of moving air", "Chemical energy of coal", "Nuclear energy of uranium", "Light absorbed by a solar cell", "Wind turbines use the kinetic energy of moving air."]
    ]],
    ["Animal Classification", [
      ["A bat belongs to which animal class?", "Mammalia", "Aves", "Reptilia", "Amphibia", "Bats are mammals even though they can fly."],
      ["Which phylum includes animals with cellular-level organisation such as sponges?", "Porifera", "Annelida", "Arthropoda", "Mollusca", "Sponges have a cellular level of organisation and belong to Porifera."],
      ["Which animal is well known for improving soil and is considered a farmer's friend?", "Earthworm", "Shark", "Sparrow", "Wall lizard", "Earthworms improve soil structure and help recycle organic matter."],
      ["Which of these animals can regenerate a lost arm?", "Starfish", "Pigeon", "Rabbit", "Frog", "Starfish have the ability to regenerate lost arms."],
      ["Which body feature helps fish move through water with less resistance?", "Streamlined shape", "Feathers", "Jointed legs", "Rigid wings", "A streamlined body reduces resistance during swimming."]
    ]],
    ["Introduction to Microbiology", [
      ["Which microorganism group helps produce yoghurt from milk?", "Lactic acid bacteria", "Viruses", "Protozoa", "Moulds alone", "Lactic acid bacteria ferment milk sugars to produce yoghurt."],
      ["Which microorganism is commonly used in commercial bread-making?", "Yeast", "Amoeba", "Spirogyra", "Plasmodium", "Yeast produces carbon dioxide during fermentation, helping dough rise."],
      ["Which term describes helpful live microorganisms used in certain fermented foods?", "Probiotics", "Antigens", "Minerals", "Pesticides", "Probiotics are live microorganisms that may provide health benefits in appropriate amounts."],
      ["Certain bacteria break down petroleum in contaminated environments. What application does this illustrate?", "Bioremediation", "Electroplating", "Cloning", "Refraction", "Bioremediation uses organisms to help break down pollutants."],
      ["Which substance produced through microbial processing can be used as a sweetener?", "Xylitol", "Cellulose", "Sodium chloride", "Iron", "Xylitol can be obtained using microbial processing."]
    ]],
    ["Cell Biology and Biotechnology", [
      ["Which cells are capable of developing into specialised cell types?", "Stem cells", "Mature red blood cells", "Pollen grains only", "Bacterial spores", "Stem cells can self-renew and differentiate into specialised cells."],
      ["The development of unspecialised cells into specialised ones is called what?", "Differentiation", "Fermentation", "Refraction", "Corrosion", "Differentiation gives cells specialised structures and functions."],
      ["Dolly the sheep is associated with which biotechnology technique?", "Cloning", "Pollination", "Carbon dating", "Electrolysis", "Dolly was produced using a cloning technique."],
      ["Which cellular source can provide stem cells at birth?", "Umbilical cord blood", "Mature hair shaft", "Tooth enamel", "Fingernail plate", "Umbilical cord blood contains stem cells."],
      ["Which technique introduces selected genetic characteristics into a crop?", "Genetic engineering", "Distillation", "Centrifugation alone", "Natural evaporation", "Genetic engineering changes genetic material to introduce selected traits."]
    ]],
    ["Social Health", [
      ["Which activity can help manage everyday stress?", "Enjoying a relaxing hobby", "Avoiding all conversations", "Ignoring feelings indefinitely", "Staying awake all night", "Positive hobbies and relaxation are among constructive ways to manage stress."],
      ["Which group often has a strong social influence during adolescence?", "Peer group", "Unrelated strangers", "Historical rulers", "Weather patterns", "Peers can strongly influence choices and behaviour during adolescence."],
      ["Which practice is a positive response to an upsetting online message?", "Seek help from a trusted adult", "Share private information", "Forward the message to everyone", "Respond with threats", "Seeking support and protecting private information promote cyber safety."],
      ["Which example reflects healthy social relationships?", "Respectful communication", "Bullying", "Spreading rumours", "Excluding others deliberately", "Respectful communication helps maintain supportive social relationships."],
      ["Which activity can support concentration during study?", "Mindful meditation", "Constant notifications", "Repeated interruptions", "Skipping all rest", "Meditation and a calm study environment can support attention."]
    ]],
    ["Disaster Management", [
      ["Which organisation specialises in responding to disasters in India?", "National Disaster Response Force", "Indian Olympic Association", "University Grants Commission", "National Film Archive", "The NDRF is a specialised disaster response force."],
      ["Which of these is a natural disaster?", "Earthquake", "Traffic collision", "Factory fire caused by negligence", "Cyberattack", "Earthquakes are naturally occurring geological hazards."],
      ["Which item belongs in a basic first-aid box?", "Sterile bandage", "Glass ornament", "Notebook decoration", "Loose electrical wire", "A sterile bandage is a standard first-aid supply."],
      ["What is a main objective of disaster management?", "Reduce harm and loss", "Increase damage", "Ignore hazards", "Delay emergency planning", "Disaster management aims to reduce losses and support response and recovery."],
      ["Which action is an example of disaster preparedness?", "Planning emergency communication", "Ignoring emergency information", "Removing emergency supplies", "Blocking evacuation routes", "Preparedness includes planning and organising before a disaster occurs."]
    ]]
  ]
};

export const subjects = Object.entries(source).map(([id, chapters], subjectIndex) => ({
  id,
  name: subjectIndex === 0 ? "Science 1" : "Science 2",
  chapters: chapters.map(([name, rows], ci) => ({
    id: `${id}-ch-${ci + 1}`,
    number: ci + 1,
    name,
    questions: rows.map(([text, correct, ...rest], qi) => {
      const [a, b, c, explanation] = rest;
      const options = [a, b, c];
      const answer = (qi + ci + subjectIndex) % 4;
      options.splice(answer, 0, correct);
      return { id: `${id}-${ci + 1}-${qi + 1}`, text, options, answer, explanation, subject: subjectIndex === 0 ? "Science 1" : "Science 2", chapter: name };
    })
  }))
}));

export const allQuestions = subjects.flatMap(subject => subject.chapters.flatMap(chapter => chapter.questions));

