// Complete Thematic Procedural Soundtrack for "ASCENSION OF GODS"
// 21 Unique Compositions: 1 Pantheon Sanctuary Theme + 10 Distinct Biome Themes (Explore/Combat adaptive)
// + 10 Epic Biome-Matched Boss Battle Themes (with dynamic Phase II / Phase III escalation & Dual-Boss variance).

export function midiToFreq(midi) {
  if (!midi || midi <= 0) return 0;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Helper for readable 16-step drum pattern strings ('x' = hit, 'X' = accent, '.' = rest)
function parsePattern(str) {
  return Array.from(str.replace(/\s+/g, '')).map((ch) => (ch === 'X' ? 1.3 : ch === 'x' ? 1.0 : 0));
}

// ==================== SANCTUARY / PANTHEON HALL THEME ====================
export const SANCTUARY_TRACK = {
  id: 'sanctuary',
  biomeId: 'sanctuary',
  mode: 'sanctuary',
  title: 'Himno del Gran Salón',
  bpm: 104,
  swing: 0.02,
  delayMix: 0.34,
  instruments: {
    lead: 'lyre',
    arp: 'celesta',
    bass: 'warmSub',
    pad: 'strings',
    drums: 'olympic',
  },
  // D Dorian / Major noble heroic theme (32 eighth-note steps)
  melody: [
    74, 0, 76, 77, 81, 0, 79, 77,
    76, 0, 74, 72, 74, 0, 69, 0,
    74, 0, 77, 81, 86, 0, 84, 81,
    79, 0, 77, 76, 74, 0, 0, 0,
  ],
  counter: [
    62, 69, 74, 69, 65, 69, 74, 69,
    64, 67, 72, 67, 62, 69, 74, 69,
    62, 69, 74, 69, 67, 71, 74, 71,
    69, 72, 76, 72, 62, 69, 74, 0,
  ],
  bass: [
    50, 0, 0, 50, 53, 0, 0, 53,
    48, 0, 0, 48, 50, 0, 45, 0,
    50, 0, 0, 50, 55, 0, 0, 55,
    45, 0, 48, 0, 50, 0, 0, 0,
  ],
  chords: [
    [50, 57, 62, 65],
    [48, 55, 60, 64],
    [50, 57, 62, 67],
    [45, 52, 57, 62],
  ],
  drums: {
    kick:   parsePattern('x... .... .... ....'),
    snare:  parsePattern('.... .... .... ....'),
    hat:    parsePattern('.... .... .... ....'),
    accent: parsePattern('.... ..x. .... ..x.'),
  },
};

// ==================== 10 BIOME EXPLORATION / COMBAT TRACKS ====================
// In 'explore' mode (safe/cleared rooms): warm atmospheric melody + chords + gentle pulse.
// In 'combat' mode (locked rooms): full thematic percussion + counter-arpeggio + driving bass seamlessly enter!
export const BIOME_TRACKS = {
  // 1) OLIMPO SOLAR — Radiant Greco-Mythic Lydian/Dorian Lyre & Flute
  olympus: {
    id: 'olympus_biome',
    biomeId: 'olympus',
    mode: 'combat',
    title: 'Lira del Olimpo Solar',
    bpm: 124,
    swing: 0.02,
    delayMix: 0.28,
    instruments: {
      lead: 'lyre',
      arp: 'flute',
      bass: 'warmSub',
      pad: 'strings',
      drums: 'olympic',
    },
    // D Dorian bright sunlit heroic melody
    melody: [
      74, 0, 77, 79, 81, 0, 79, 77,
      79, 81, 86, 0, 84, 81, 79, 0,
      77, 0, 79, 81, 84, 0, 81, 79,
      77, 76, 74, 0, 72, 74, 76, 0,
    ],
    counter: [
      62, 69, 74, 69, 65, 69, 74, 69,
      67, 71, 74, 71, 69, 72, 76, 72,
      65, 69, 72, 69, 60, 67, 72, 67,
      62, 69, 74, 69, 64, 69, 76, 69,
    ],
    bass: [
      50, 0, 50, 57, 53, 0, 53, 57,
      55, 0, 55, 50, 57, 0, 55, 52,
      53, 0, 53, 57, 48, 0, 48, 55,
      50, 0, 50, 57, 48, 50, 52, 0,
    ],
    chords: [
      [50, 57, 62, 65],
      [55, 59, 62, 67],
      [53, 57, 60, 65],
      [50, 57, 62, 64],
    ],
    drums: {
      kick:   parsePattern('X... ..x. x... ..x.'),
      snare:  parsePattern('.... x... .... x...'),
      hat:    parsePattern('x.x. x.x. x.x. x.xx'),
      accent: parsePattern('..x. .... ..x. .x..'),
    },
  },

  // 2) CUMBRES GLACIARES DE BÓREAS — Crystalline Arctic Celesta & Shimmering Bells (E Minor)
  boreas_peaks: {
    id: 'boreas_biome',
    biomeId: 'boreas_peaks',
    mode: 'combat',
    title: 'Cristales de Bóreas',
    bpm: 114,
    swing: 0.0,
    delayMix: 0.42,
    instruments: {
      lead: 'celesta',
      arp: 'iceBell',
      bass: 'glacierBass',
      pad: 'icePad',
      drums: 'glacier',
    },
    // E Aeolian crystalline descending icicle motif
    melody: [
      83, 0, 79, 76, 83, 0, 86, 83,
      81, 0, 79, 76, 74, 0, 76, 0,
      88, 0, 86, 83, 81, 0, 79, 76,
      79, 0, 78, 76, 71, 0, 76, 0,
    ],
    counter: [
      76, 79, 83, 79, 76, 79, 83, 79,
      74, 78, 81, 78, 71, 74, 78, 74,
      72, 76, 79, 76, 71, 76, 79, 76,
      69, 72, 76, 72, 71, 74, 78, 74,
    ],
    bass: [
      52, 0, 0, 52, 52, 0, 59, 0,
      50, 0, 0, 50, 47, 0, 50, 0,
      48, 0, 0, 48, 47, 0, 52, 0,
      45, 0, 47, 0, 52, 0, 0, 0,
    ],
    chords: [
      [52, 59, 64, 67],
      [50, 57, 62, 66],
      [48, 55, 60, 64],
      [47, 54, 59, 62],
    ],
    drums: {
      kick:   parsePattern('X... .... x..x ....'),
      snare:  parsePattern('.... x... .... x..x'),
      hat:    parsePattern('x.xx x.x. x.xx x.x.'),
      accent: parsePattern('.... ..x. .... ....'),
    },
  },

  // 3) DUNAS Y PIRÁMIDES DE ANUBIS — Egyptian Hijaz / Phrygian Dominant Oud & Darbuka
  anubis_dunes: {
    id: 'anubis_biome',
    biomeId: 'anubis_dunes',
    mode: 'combat',
    title: 'Arenas del Faraón',
    bpm: 120,
    swing: 0.05,
    delayMix: 0.30,
    instruments: {
      lead: 'oud',
      arp: 'lyre',
      bass: 'droneBass',
      pad: 'desertDrone',
      drums: 'darbuka',
    },
    // D Hijaz (D Eb F# G A Bb C D) — instant unmistakable Pharaoh desert flavor!
    melody: [
      74, 75, 78, 79, 81, 0, 79, 78,
      75, 74, 78, 75, 74, 0, 69, 0,
      81, 82, 81, 79, 78, 75, 78, 79,
      78, 75, 74, 72, 74, 0, 75, 74,
    ],
    counter: [
      62, 69, 66, 69, 62, 69, 67, 69,
      63, 66, 69, 66, 62, 69, 66, 62,
      67, 70, 74, 70, 66, 69, 74, 69,
      63, 66, 70, 66, 62, 69, 66, 62,
    ],
    bass: [
      50, 0, 50, 57, 50, 0, 51, 50,
      51, 0, 51, 50, 50, 0, 45, 50,
      55, 0, 55, 50, 54, 0, 51, 50,
      51, 0, 48, 51, 50, 0, 57, 50,
    ],
    chords: [
      [50, 54, 57, 62],
      [51, 55, 58, 63],
      [55, 58, 62, 67],
      [50, 54, 57, 63],
    ],
    drums: {
      kick:   parsePattern('X..x ..X. x... X...'),
      snare:  parsePattern('..x. x... ..x. ..x.'),
      hat:    parsePattern('x.xx x.xx x.xx x.xx'),
      accent: parsePattern('.x.. .x.x .x.. .x.x'),
    },
  },

  // 4) BOSQUE DE ESPORAS ÉLFICAS — Enchanted F Lydian Flute & Fairy Kalimba
  sporewood: {
    id: 'sporewood_biome',
    biomeId: 'sporewood',
    mode: 'combat',
    title: 'Sendero de Esporas Élficas',
    bpm: 118,
    swing: 0.04,
    delayMix: 0.36,
    instruments: {
      lead: 'flute',
      arp: 'kalimba',
      bass: 'woodBass',
      pad: 'fairyPad',
      drums: 'forest',
    },
    // F Lydian (F G A B C D E) whimsical elven dance
    melody: [
      77, 0, 81, 83, 84, 0, 81, 79,
      77, 79, 81, 0, 83, 0, 84, 0,
      89, 0, 88, 84, 83, 0, 81, 79,
      81, 83, 81, 77, 79, 0, 77, 0,
    ],
    counter: [
      65, 72, 77, 72, 69, 72, 77, 72,
      67, 71, 74, 71, 69, 72, 76, 72,
      65, 72, 77, 72, 67, 71, 76, 71,
      69, 72, 77, 72, 67, 72, 74, 72,
    ],
    bass: [
      53, 0, 57, 0, 60, 0, 57, 0,
      55, 0, 59, 0, 57, 0, 55, 0,
      53, 0, 57, 60, 55, 0, 59, 0,
      57, 0, 53, 55, 53, 0, 60, 0,
    ],
    chords: [
      [53, 57, 60, 64],
      [55, 59, 62, 67],
      [53, 57, 60, 65],
      [57, 60, 64, 67],
    ],
    drums: {
      kick:   parsePattern('X... ..x. x..x ....'),
      snare:  parsePattern('.... x... .... x...'),
      hat:    parsePattern('x.x. x.xx x.x. x.xx'),
      accent: parsePattern('..x. .x.. ..x. .x..'),
    },
  },

  // 5) NECRÓPOLIS DE LAS ALMAS — Gothic A Harmonic Minor Pipe Organ & Spectral Chimes
  soul_necropolis: {
    id: 'necropolis_biome',
    biomeId: 'soul_necropolis',
    mode: 'combat',
    title: 'Cripta de las Almas',
    bpm: 110,
    swing: 0.0,
    delayMix: 0.40,
    instruments: {
      lead: 'organ',
      arp: 'celesta',
      bass: 'pipePedal',
      pad: 'gothicChoir',
      drums: 'gothic',
    },
    // A Harmonic Minor (A B C D E F G#) haunted baroque crypt melody
    melody: [
      69, 0, 72, 76, 77, 0, 76, 72,
      71, 0, 74, 77, 76, 0, 68, 0,
      69, 72, 76, 81, 80, 0, 76, 74,
      72, 71, 69, 68, 69, 0, 0, 0,
    ],
    counter: [
      57, 64, 69, 64, 60, 64, 69, 64,
      59, 62, 68, 62, 56, 62, 68, 64,
      57, 64, 69, 72, 56, 64, 68, 71,
      53, 57, 60, 64, 56, 59, 64, 68,
    ],
    bass: [
      45, 0, 45, 0, 48, 0, 45, 0,
      47, 0, 44, 0, 40, 0, 44, 0,
      45, 0, 45, 48, 44, 0, 40, 0,
      41, 0, 44, 0, 45, 0, 40, 0,
    ],
    chords: [
      [45, 52, 57, 60],
      [44, 50, 56, 59],
      [45, 52, 57, 60],
      [41, 48, 53, 56],
    ],
    drums: {
      kick:   parsePattern('X... .... x... x...'),
      snare:  parsePattern('.... x... .... x...'),
      hat:    parsePattern('x... x.x. x... x.x.'),
      accent: parsePattern('.... .... ..x. ....'),
    },
  },

  // 6) ABISMO DE ATLÁNTIDA — Liquid Resonant Underwater Harp & Abyssal Sonar (G Dorian)
  atlantis_depths: {
    id: 'atlantis_biome',
    biomeId: 'atlantis_depths',
    mode: 'combat',
    title: 'Palacio de Atlántida',
    bpm: 110,
    swing: 0.03,
    delayMix: 0.46,
    instruments: {
      lead: 'aquaHarp',
      arp: 'celesta',
      bass: 'abyssSub',
      pad: 'oceanPad',
      drums: 'abyss',
    },
    // G Dorian liquid cascading underwater melody
    melody: [
      79, 0, 82, 86, 84, 0, 82, 79,
      76, 0, 79, 82, 81, 0, 79, 0,
      86, 0, 84, 82, 79, 0, 76, 74,
      76, 79, 81, 0, 79, 0, 0, 0,
    ],
    counter: [
      67, 74, 79, 82, 79, 74, 67, 74,
      64, 71, 76, 79, 76, 71, 64, 71,
      65, 72, 77, 81, 77, 72, 65, 72,
      67, 70, 74, 79, 74, 70, 67, 0,
    ],
    bass: [
      43, 0, 0, 50, 43, 0, 46, 0,
      48, 0, 0, 52, 48, 0, 45, 0,
      46, 0, 0, 50, 45, 0, 43, 0,
      48, 0, 50, 0, 43, 0, 0, 0,
    ],
    chords: [
      [43, 50, 55, 58],
      [48, 55, 60, 64],
      [46, 53, 58, 62],
      [43, 50, 55, 58],
    ],
    drums: {
      kick:   parsePattern('X... ..x. .... x...'),
      snare:  parsePattern('.... .... x... ....'),
      hat:    parsePattern('..x. ..x. ..x. ..x.'),
      accent: parsePattern('.... x... .... ..x.'),
    },
  },

  // 7) FORJA DE OBSIDIANA ABISAL — Heavy E Phrygian Anvil Percussion & Volcanic Brass
  obsidian_forge: {
    id: 'forge_biome',
    biomeId: 'obsidian_forge',
    mode: 'combat',
    title: 'Fragua de Obsidiana',
    bpm: 128,
    swing: 0.0,
    delayMix: 0.18,
    instruments: {
      lead: 'anvilBrass',
      arp: 'forgeSynth',
      bass: 'industrialSaw',
      pad: 'forgeDrone',
      drums: 'anvil',
    },
    // E Phrygian heavy pounding blacksmith riff
    melody: [
      64, 0, 64, 65, 64, 0, 67, 65,
      64, 0, 62, 64, 65, 64, 62, 0,
      64, 0, 67, 71, 69, 0, 67, 65,
      64, 65, 67, 65, 64, 0, 59, 0,
    ],
    counter: [
      52, 52, 59, 52, 53, 53, 60, 53,
      52, 52, 59, 52, 50, 50, 57, 50,
      52, 52, 59, 64, 55, 55, 62, 55,
      53, 53, 60, 53, 52, 52, 59, 52,
    ],
    bass: [
      40, 40, 0, 40, 41, 41, 0, 41,
      40, 40, 0, 40, 38, 38, 0, 40,
      40, 40, 0, 43, 45, 45, 0, 43,
      41, 41, 0, 41, 40, 40, 38, 40,
    ],
    chords: [
      [40, 47, 52, 55],
      [41, 48, 53, 57],
      [43, 50, 55, 59],
      [40, 47, 52, 53],
    ],
    drums: {
      kick:   parsePattern('X..x ..X. X..x ....'),
      snare:  parsePattern('.... X... .... X...'),
      hat:    parsePattern('x.x. x.x. x.x. x.xx'),
      accent: parsePattern('.... X... .... X...'), // Metallic anvil clang!
    },
  },

  // 8) NEXO CIBERNÉTICO — Driving F# Minor Synthwave / Cyberpunk Acid Pulse
  cyber_nexus: {
    id: 'cyber_biome',
    biomeId: 'cyber_nexus',
    mode: 'combat',
    title: 'Circuito del Nexo Neón',
    bpm: 132,
    swing: 0.0,
    delayMix: 0.24,
    instruments: {
      lead: 'cyberLead',
      arp: 'cyberArp',
      bass: 'acidBass',
      pad: 'neonPad',
      drums: 'synthwave',
    },
    // F# Minor crisp retro-futuristic synthwave anthem
    melody: [
      78, 0, 81, 0, 85, 83, 81, 0,
      78, 0, 76, 78, 81, 0, 76, 0,
      85, 0, 88, 0, 85, 83, 81, 78,
      76, 0, 78, 81, 78, 0, 0, 0,
    ],
    counter: [
      66, 69, 73, 78, 73, 69, 66, 69,
      62, 66, 69, 74, 69, 66, 62, 66,
      64, 68, 71, 76, 71, 68, 64, 68,
      61, 64, 68, 73, 68, 64, 61, 64,
    ],
    bass: [
      42, 54, 42, 54, 42, 54, 42, 54,
      38, 50, 38, 50, 38, 50, 38, 50,
      40, 52, 40, 52, 40, 52, 40, 52,
      37, 49, 37, 49, 40, 52, 42, 54,
    ],
    chords: [
      [54, 57, 61, 66],
      [50, 54, 57, 62],
      [52, 56, 59, 64],
      [49, 52, 56, 61],
    ],
    drums: {
      kick:   parsePattern('X... x... X... x...'),
      snare:  parsePattern('.... X... .... X...'),
      hat:    parsePattern('x.xx x.xx x.xx x.xx'),
      accent: parsePattern('..x. ..x. ..x. ..x.'),
    },
  },

  // 9) SANTUARIO DE LA LUNA CARMESÍ (JAPÓN MÍTICO) — Authentic D In-Sen / Hirajoshi Koto, Shakuhachi & Taiko
  crimson_shrine: {
    id: 'japan_biome',
    biomeId: 'crimson_shrine',
    mode: 'combat',
    title: 'Luna de Sakura',
    bpm: 118,
    swing: 0.03,
    delayMix: 0.34,
    instruments: {
      lead: 'koto',
      arp: 'shakuhachi',
      bass: 'taikoBass',
      pad: 'shrinePad',
      drums: 'taiko',
    },
    // D In-Sen / Hirajoshi (D Eb G A C D) — iconic serene-yet-intense mythic Japan!
    melody: [
      74, 0, 75, 79, 81, 0, 79, 75,
      74, 0, 72, 69, 74, 0, 0, 0,
      81, 0, 84, 86, 84, 0, 81, 79,
      75, 74, 72, 74, 69, 0, 74, 0,
    ],
    counter: [
      62, 69, 74, 69, 63, 67, 74, 67,
      62, 67, 72, 67, 62, 69, 74, 69,
      67, 74, 79, 74, 69, 74, 81, 74,
      63, 67, 74, 67, 62, 69, 74, 62,
    ],
    bass: [
      50, 0, 0, 50, 51, 0, 50, 0,
      48, 0, 0, 45, 50, 0, 50, 0,
      55, 0, 0, 55, 57, 0, 55, 0,
      51, 0, 48, 0, 50, 0, 45, 0,
    ],
    chords: [
      [50, 57, 62, 67],
      [51, 55, 62, 67],
      [55, 62, 67, 69],
      [50, 57, 62, 63],
    ],
    drums: {
      kick:   parsePattern('X..x ..X. x... X..x'),
      snare:  parsePattern('..x. x... ..x. .x..'),
      hat:    parsePattern('x... x.x. x... x.x.'),
      accent: parsePattern('.... ..x. .... ..x.'),
    },
  },

  // 10) EL CRISOL FRACTURADO (TIER 4 SECRETO) — Prismatic Alchemical Polyrhythmic Clockwork Synth (C Lydian Dom)
  unstable_crucible: {
    id: 'crucible_biome',
    biomeId: 'unstable_crucible',
    mode: 'combat',
    title: 'Relojería del Crisol',
    bpm: 134,
    swing: 0.0,
    delayMix: 0.34,
    instruments: {
      lead: 'prismSynth',
      arp: 'celesta',
      bass: 'alchemicalPulse',
      pad: 'prismChoir',
      drums: 'crucible',
    },
    // C Lydian Dominant / Arcane chromatic tension (C D E F# G A Bb)
    melody: [
      72, 76, 78, 79, 82, 0, 79, 78,
      76, 74, 72, 78, 79, 0, 84, 0,
      86, 84, 82, 79, 78, 76, 79, 82,
      84, 0, 82, 79, 78, 76, 72, 0,
    ],
    counter: [
      60, 66, 67, 72, 67, 66, 60, 67,
      62, 66, 69, 74, 69, 66, 62, 69,
      64, 67, 70, 76, 70, 67, 64, 70,
      66, 69, 72, 78, 72, 69, 67, 64,
    ],
    bass: [
      48, 0, 48, 54, 48, 0, 55, 54,
      50, 0, 50, 54, 55, 0, 46, 0,
      48, 0, 52, 54, 55, 0, 58, 55,
      54, 0, 50, 55, 48, 0, 55, 48,
    ],
    chords: [
      [48, 55, 60, 66],
      [50, 57, 62, 66],
      [46, 53, 58, 64],
      [48, 55, 60, 67],
    ],
    drums: {
      kick:   parsePattern('X..x .x.. X..x .x..'),
      snare:  parsePattern('.... X..x .... X...'),
      hat:    parsePattern('xxxx x.xx xxxx x.xx'),
      accent: parsePattern('..x. ..x. ..x. ..x.'),
    },
  },

  // 11) ISLAS DE LA FLOR CELESTIAL (TIER 4 SECRETO) — Luminous Floating-Garden F Lydian Harp, Celesta & Flute
  celestial_bloom: {
    id: 'celestial_bloom_biome',
    biomeId: 'celestial_bloom',
    mode: 'combat',
    title: 'Jardín de Pétalos Eternos',
    bpm: 124,
    swing: 0.04,
    delayMix: 0.36,
    instruments: {
      lead: 'lyre',
      arp: 'celesta',
      bass: 'glacierBass',
      pad: 'strings',
      drums: 'taiko',
    },
    // F Lydian floating-sky melody (F G A B C D E F) — magical, lush & uplifting!
    melody: [
      77, 0, 81, 83, 84, 0, 81, 79,
      77, 0, 76, 79, 81, 0, 0, 0,
      84, 0, 88, 86, 84, 83, 81, 79,
      81, 0, 79, 76, 77, 0, 81, 0,
    ],
    counter: [
      65, 69, 72, 76, 72, 69, 65, 69,
      67, 71, 74, 79, 74, 71, 67, 71,
      69, 72, 76, 81, 76, 72, 69, 72,
      64, 67, 72, 76, 72, 67, 65, 69,
    ],
    bass: [
      53, 0, 53, 60, 53, 0, 57, 0,
      55, 0, 55, 62, 55, 0, 59, 0,
      57, 0, 57, 64, 57, 0, 60, 0,
      52, 0, 55, 0, 53, 0, 60, 53,
    ],
    chords: [
      [53, 57, 60, 64],
      [55, 59, 62, 67],
      [57, 60, 64, 69],
      [53, 57, 60, 65],
    ],
    drums: {
      kick:   parsePattern('X..x ..x. X... .x..'),
      snare:  parsePattern('.... x... .... x..x'),
      hat:    parsePattern('x.x. x.xx x.x. x.xx'),
      accent: parsePattern('..x. ..x. ..x. ..x.'),
    },
  },
};

// ==================== 10 EPIC BIOME-MATCHED BOSS BATTLE TRACKS ====================
// Each Boss track is a distinct high-intensity epic composition crafted specifically for its biome's identity!
export const BOSS_TRACKS = {
  // 1) HELIOS-REX (Olimpo Solar) — Heroic Olympic War Brass & Galloping Timpani (D Minor Epic)
  olympus: {
    id: 'olympus_boss',
    biomeId: 'olympus',
    mode: 'boss',
    title: 'Coloso del Sol — Batalla Olímpica',
    bpm: 150,
    swing: 0.0,
    delayMix: 0.24,
    instruments: {
      lead: 'epicBrass',
      arp: 'lyre',
      bass: 'gallopBass',
      pad: 'strings',
      drums: 'olympicBoss',
    },
    melody: [
      74, 0, 74, 77, 81, 0, 79, 77,
      76, 77, 79, 81, 86, 0, 81, 0,
      82, 0, 81, 79, 77, 0, 76, 74,
      76, 79, 81, 85, 86, 0, 81, 74,
    ],
    counter: [
      62, 65, 69, 74, 69, 65, 62, 69,
      60, 64, 67, 72, 67, 64, 60, 67,
      58, 62, 65, 70, 65, 62, 58, 65,
      57, 61, 64, 69, 73, 69, 64, 61,
    ],
    bass: [
      50, 50, 50, 57, 50, 50, 53, 50,
      48, 48, 48, 55, 48, 48, 52, 48,
      46, 46, 46, 53, 46, 46, 50, 46,
      45, 45, 45, 52, 45, 49, 52, 45,
    ],
    chords: [
      [50, 57, 62, 65],
      [48, 55, 60, 64],
      [46, 53, 58, 62],
      [45, 52, 57, 61],
    ],
    drums: {
      kick:   parsePattern('X.xx X.x. X.xx X.x.'),
      snare:  parsePattern('.... X... .... X..x'),
      hat:    parsePattern('xxxx xxxx xxxx xxxx'),
      accent: parsePattern('X... ..x. X... ..X.'),
    },
  },

  // 2) BÓREAS-KRON (Cumbres Glaciares) — Relentless Arctic Blizzard Bells & Frozen Horns (E Harmonic Minor)
  boreas_peaks: {
    id: 'boreas_boss',
    biomeId: 'boreas_peaks',
    mode: 'boss',
    title: 'Furia del Titán Glacial',
    bpm: 146,
    swing: 0.0,
    delayMix: 0.34,
    instruments: {
      lead: 'iceBrass',
      arp: 'iceBell',
      bass: 'glacierBass',
      pad: 'icePad',
      drums: 'glacierBoss',
    },
    melody: [
      76, 79, 83, 0, 84, 83, 79, 78,
      76, 79, 83, 88, 87, 0, 83, 0,
      88, 86, 84, 83, 81, 79, 78, 76,
      78, 81, 83, 87, 88, 0, 83, 76,
    ],
    counter: [
      76, 79, 83, 88, 83, 79, 76, 79,
      72, 76, 79, 84, 79, 76, 72, 76,
      69, 72, 76, 81, 76, 72, 69, 72,
      71, 75, 78, 83, 78, 75, 71, 75,
    ],
    bass: [
      52, 52, 59, 52, 52, 52, 55, 52,
      48, 48, 55, 48, 48, 48, 52, 48,
      45, 45, 52, 45, 45, 45, 48, 45,
      47, 47, 54, 47, 47, 51, 54, 47,
    ],
    chords: [
      [52, 59, 64, 67],
      [48, 55, 60, 64],
      [45, 52, 57, 60],
      [47, 54, 59, 63],
    ],
    drums: {
      kick:   parsePattern('X..x X.x. X..x X.xx'),
      snare:  parsePattern('.... X... .... X...'),
      hat:    parsePattern('xxxx xxxx xxxx xxxx'),
      accent: parsePattern('..x. ..x. ..x. ..X.'),
    },
  },

  // 3) ANUBIS-KHEP (Dunas de Anubis) — Pharaoh's Wrath Hijaz War Horns & Double Darbuka
  anubis_dunes: {
    id: 'anubis_boss',
    biomeId: 'anubis_dunes',
    mode: 'boss',
    title: 'Juicio de Anubis — Batalla Faraónica',
    bpm: 154,
    swing: 0.03,
    delayMix: 0.24,
    instruments: {
      lead: 'pharaohBrass',
      arp: 'oud',
      bass: 'gallopBass',
      pad: 'desertDrone',
      drums: 'darbukaBoss',
    },
    melody: [
      74, 75, 78, 81, 82, 81, 78, 75,
      74, 78, 81, 86, 87, 86, 81, 0,
      86, 82, 81, 79, 78, 75, 78, 81,
      79, 78, 75, 74, 75, 78, 74, 0,
    ],
    counter: [
      62, 63, 66, 69, 74, 69, 66, 63,
      62, 66, 69, 74, 75, 74, 69, 66,
      67, 70, 74, 75, 74, 70, 67, 66,
      63, 66, 69, 74, 69, 66, 63, 62,
    ],
    bass: [
      50, 50, 51, 50, 50, 50, 57, 50,
      50, 50, 51, 54, 50, 50, 57, 50,
      55, 55, 58, 55, 54, 54, 51, 50,
      51, 51, 54, 51, 50, 50, 57, 50,
    ],
    chords: [
      [50, 54, 57, 62],
      [51, 55, 58, 63],
      [55, 58, 62, 67],
      [50, 54, 57, 63],
    ],
    drums: {
      kick:   parsePattern('X.xX ..X. X.xX ..X.'),
      snare:  parsePattern('..x. X.x. ..x. X.xx'),
      hat:    parsePattern('xxxx xxxx xxxx xxxx'),
      accent: parsePattern('.x.x .x.x .x.x .x.X'),
    },
  },

  // 4) MYCELIA (Bosque Élfico) — Frenzied Thorn-Vine Strings & Tribal War Drums (F Minor / Dorian)
  sporewood: {
    id: 'sporewood_boss',
    biomeId: 'sporewood',
    mode: 'boss',
    title: 'Danza Venenosa de Mycelia',
    bpm: 148,
    swing: 0.02,
    delayMix: 0.28,
    instruments: {
      lead: 'warFlute',
      arp: 'kalimba',
      bass: 'gallopBass',
      pad: 'fairyPad',
      drums: 'forestBoss',
    },
    melody: [
      77, 80, 84, 0, 82, 80, 79, 77,
      79, 80, 82, 84, 89, 0, 84, 0,
      87, 84, 82, 80, 79, 80, 82, 84,
      82, 80, 79, 76, 77, 0, 84, 77,
    ],
    counter: [
      65, 68, 72, 77, 72, 68, 65, 72,
      63, 67, 70, 75, 70, 67, 63, 70,
      61, 65, 68, 73, 68, 65, 61, 68,
      60, 64, 67, 72, 76, 72, 67, 64,
    ],
    bass: [
      53, 53, 60, 53, 53, 53, 56, 53,
      51, 51, 58, 51, 51, 51, 55, 51,
      49, 49, 56, 49, 49, 49, 53, 49,
      48, 48, 55, 48, 48, 52, 55, 48,
    ],
    chords: [
      [53, 56, 60, 65],
      [51, 55, 58, 63],
      [49, 53, 56, 61],
      [48, 52, 55, 60],
    ],
    drums: {
      kick:   parsePattern('X..x X..x X..x X.x.'),
      snare:  parsePattern('..x. X..x ..x. X...'),
      hat:    parsePattern('xxxx xxxx xxxx xxxx'),
      accent: parsePattern('x.x. .x.x x.x. .x.X'),
    },
  },

  // 5) THANATOS-REX (Necrópolis) — Castlevania-style Virtuosic Gothic Pipe Organ Battle (C Harmonic Minor)
  soul_necropolis: {
    id: 'necropolis_boss',
    biomeId: 'soul_necropolis',
    mode: 'boss',
    title: 'Réquiem de Thanatos-Rex',
    bpm: 156,
    swing: 0.0,
    delayMix: 0.32,
    instruments: {
      lead: 'gothicOrganLead',
      arp: 'organ',
      bass: 'pipePedal',
      pad: 'gothicChoir',
      drums: 'gothicBoss',
    },
    melody: [
      72, 75, 79, 84, 83, 79, 75, 74,
      72, 75, 79, 80, 79, 75, 74, 71,
      72, 74, 75, 79, 80, 79, 77, 75,
      74, 77, 79, 83, 84, 0, 79, 72,
    ],
    counter: [
      60, 63, 67, 72, 67, 63, 60, 67,
      56, 60, 63, 68, 63, 60, 56, 63,
      53, 56, 60, 65, 60, 56, 53, 60,
      55, 59, 62, 67, 71, 67, 62, 59,
    ],
    bass: [
      48, 48, 55, 48, 48, 48, 51, 48,
      44, 44, 51, 44, 44, 44, 48, 44,
      41, 41, 48, 41, 41, 41, 44, 41,
      43, 43, 50, 43, 43, 47, 50, 43,
    ],
    chords: [
      [48, 51, 55, 60],
      [44, 48, 51, 56],
      [41, 44, 48, 53],
      [43, 47, 50, 55],
    ],
    drums: {
      kick:   parsePattern('X.xX X.x. X.xX X.xx'),
      snare:  parsePattern('.... X... .... X...'),
      hat:    parsePattern('xxxx xxxx xxxx xxxx'),
      accent: parsePattern('X... .... X... ....'),
    },
  },

  // 6) THALASSOS-KRAKEN (Atlántida) — Leviathan Abyssal Brass & Maelstrom Surge (G Minor Epic)
  atlantis_depths: {
    id: 'atlantis_boss',
    biomeId: 'atlantis_depths',
    mode: 'boss',
    title: 'Maelstrom del Kraken',
    bpm: 144,
    swing: 0.02,
    delayMix: 0.36,
    instruments: {
      lead: 'leviathanBrass',
      arp: 'aquaHarp',
      bass: 'abyssSub',
      pad: 'oceanPad',
      drums: 'abyssBoss',
    },
    melody: [
      67, 0, 70, 74, 75, 0, 74, 70,
      72, 74, 75, 79, 78, 0, 74, 0,
      79, 0, 77, 75, 74, 0, 72, 70,
      72, 75, 74, 78, 79, 0, 74, 67,
    ],
    counter: [
      67, 70, 74, 79, 82, 79, 74, 70,
      63, 67, 70, 75, 79, 75, 70, 67,
      60, 63, 67, 72, 75, 72, 67, 63,
      62, 66, 69, 74, 78, 74, 69, 66,
    ],
    bass: [
      43, 43, 50, 43, 43, 43, 46, 43,
      39, 39, 46, 39, 39, 39, 43, 39,
      48, 48, 55, 48, 48, 48, 51, 48,
      50, 50, 57, 50, 50, 54, 57, 50,
    ],
    chords: [
      [43, 50, 55, 58],
      [39, 46, 51, 55],
      [48, 51, 55, 60],
      [50, 54, 57, 62],
    ],
    drums: {
      kick:   parsePattern('X..x X.x. X..x X.x.'),
      snare:  parsePattern('.... X... .... X..x'),
      hat:    parsePattern('x.xx x.xx x.xx x.xx'),
      accent: parsePattern('X... ..x. X... ..x.'),
    },
  },

  // 7) IGNIS-VORTEX (Forja Abisal) — Doom-Industrial Volcanic Metal & Double-Anvil Slam (E Phrygian)
  obsidian_forge: {
    id: 'forge_boss',
    biomeId: 'obsidian_forge',
    mode: 'boss',
    title: 'Ira de Ignis-Vortex — Metal Abisal',
    bpm: 160,
    swing: 0.0,
    delayMix: 0.16,
    instruments: {
      lead: 'forgeMetal',
      arp: 'anvilBrass',
      bass: 'industrialSaw',
      pad: 'forgeDrone',
      drums: 'anvilBoss',
    },
    melody: [
      64, 64, 65, 64, 67, 65, 64, 62,
      64, 64, 71, 70, 69, 67, 65, 64,
      76, 0, 77, 76, 79, 77, 76, 74,
      76, 77, 79, 83, 81, 79, 77, 76,
    ],
    counter: [
      52, 59, 64, 59, 53, 60, 65, 60,
      52, 59, 64, 59, 55, 62, 67, 62,
      52, 59, 64, 67, 53, 60, 65, 69,
      55, 62, 67, 71, 53, 60, 65, 59,
    ],
    bass: [
      40, 40, 41, 40, 40, 40, 43, 41,
      40, 40, 40, 40, 38, 40, 41, 40,
      40, 40, 41, 40, 43, 43, 45, 43,
      41, 41, 43, 41, 40, 40, 38, 40,
    ],
    chords: [
      [40, 47, 52, 55],
      [41, 48, 53, 57],
      [43, 50, 55, 59],
      [40, 47, 52, 53],
    ],
    drums: {
      kick:   parsePattern('XXXX x.xX XXXX x.xX'),
      snare:  parsePattern('.... X... .... X...'),
      hat:    parsePattern('xxxx xxxx xxxx xxxx'),
      accent: parsePattern('.... X... ..X. X...'), // Pounding forge anvil!
    },
  },

  // 8) OMEGA-PRIME (Nexo Cibernético) — High-Octane Cyberpunk Darksynth Overdrive (F# Minor / Locrian)
  cyber_nexus: {
    id: 'cyber_boss',
    biomeId: 'cyber_nexus',
    mode: 'boss',
    title: 'Sobrecarga Omega-Prime',
    bpm: 164,
    swing: 0.0,
    delayMix: 0.22,
    instruments: {
      lead: 'darkSynthLead',
      arp: 'cyberArp',
      bass: 'acidBass',
      pad: 'neonPad',
      drums: 'synthwaveBoss',
    },
    melody: [
      78, 78, 81, 78, 85, 84, 81, 78,
      78, 81, 85, 88, 90, 88, 85, 81,
      85, 84, 81, 78, 76, 78, 81, 85,
      84, 81, 78, 77, 78, 0, 85, 78,
    ],
    counter: [
      66, 73, 78, 81, 78, 73, 66, 73,
      62, 69, 74, 78, 74, 69, 62, 69,
      64, 71, 76, 80, 76, 71, 64, 71,
      61, 68, 73, 77, 73, 68, 61, 68,
    ],
    bass: [
      42, 42, 54, 42, 42, 54, 45, 42,
      38, 38, 50, 38, 38, 50, 42, 38,
      40, 40, 52, 40, 40, 52, 44, 40,
      37, 37, 49, 37, 40, 42, 49, 42,
    ],
    chords: [
      [54, 57, 61, 66],
      [50, 54, 57, 62],
      [52, 56, 59, 64],
      [49, 53, 56, 61],
    ],
    drums: {
      kick:   parsePattern('X.x. X.x. X.x. X.xx'),
      snare:  parsePattern('.... X... .... X...'),
      hat:    parsePattern('xxxx xxxx xxxx xxxx'),
      accent: parsePattern('..x. ..x. ..x. ..X.'),
    },
  },

  // 9) KOMAINU-JADE / RYŪJIN-KAZE (Santuario Carmesí) — Thunderous Imperial Taiko & War Koto (D Hirajoshi)
  crimson_shrine: {
    id: 'japan_boss',
    biomeId: 'crimson_shrine',
    mode: 'boss',
    title: 'Tambores Imperiales del Santuario',
    bpm: 156,
    swing: 0.02,
    delayMix: 0.26,
    instruments: {
      lead: 'taikoFlute',
      arp: 'koto',
      bass: 'taikoBass',
      pad: 'shrinePad',
      drums: 'taikoBoss',
    },
    melody: [
      74, 75, 79, 81, 86, 0, 84, 81,
      79, 75, 74, 75, 79, 81, 79, 0,
      86, 87, 86, 84, 81, 79, 81, 84,
      81, 79, 75, 74, 72, 74, 81, 74,
    ],
    counter: [
      62, 69, 74, 75, 74, 69, 62, 69,
      63, 67, 74, 79, 74, 67, 63, 67,
      67, 74, 79, 81, 79, 74, 67, 74,
      69, 74, 81, 84, 81, 74, 69, 62,
    ],
    bass: [
      50, 50, 57, 50, 51, 51, 50, 50,
      48, 48, 55, 48, 50, 50, 57, 50,
      55, 55, 62, 55, 57, 57, 55, 50,
      51, 51, 55, 51, 50, 50, 57, 50,
    ],
    chords: [
      [50, 57, 62, 67],
      [51, 55, 62, 67],
      [55, 62, 67, 69],
      [50, 57, 62, 63],
    ],
    drums: {
      kick:   parsePattern('X.xX ..X. X.xX .xX.'),
      snare:  parsePattern('..x. X..x ..x. X...'),
      hat:    parsePattern('x.xx x.xx x.xx x.xx'),
      accent: parsePattern('X..x .x.X X..x .x.X'), // Thunderous Taiko rim & body accents!
    },
  },

  // 10) PRISMA-ALCHEMOS & MINIBOSSES (Crisol Tier 4) — Final Alchemical Cataclysm Symphonic-Synth Climax
  unstable_crucible: {
    id: 'crucible_boss',
    biomeId: 'unstable_crucible',
    mode: 'boss',
    title: 'Cataclismo del Crisol — Batalla Final',
    bpm: 164,
    swing: 0.0,
    delayMix: 0.28,
    instruments: {
      lead: 'prismBossLead',
      arp: 'prismSynth',
      bass: 'alchemicalPulse',
      pad: 'prismChoir',
      drums: 'crucibleBoss',
    },
    melody: [
      72, 75, 78, 79, 84, 0, 83, 79,
      80, 79, 78, 75, 79, 83, 84, 0,
      87, 86, 84, 83, 79, 80, 84, 86,
      87, 84, 83, 79, 78, 79, 84, 72,
    ],
    counter: [
      60, 66, 67, 72, 75, 72, 67, 66,
      56, 60, 63, 68, 72, 68, 63, 60,
      53, 56, 60, 65, 68, 65, 60, 56,
      55, 59, 62, 67, 71, 67, 62, 59,
    ],
    bass: [
      48, 48, 54, 48, 48, 55, 51, 48,
      44, 44, 51, 44, 44, 48, 51, 44,
      41, 41, 48, 41, 41, 44, 48, 41,
      43, 43, 50, 43, 47, 50, 55, 43,
    ],
    chords: [
      [48, 51, 55, 60],
      [44, 48, 51, 56],
      [41, 44, 48, 53],
      [43, 47, 50, 55],
    ],
    drums: {
      kick:   parsePattern('X.xX X.x. X.xX X.xx'),
      snare:  parsePattern('.... X..x .... X..x'),
      hat:    parsePattern('xxxx xxxx xxxx xxxx'),
      accent: parsePattern('X.x. ..X. X.x. ..X.'),
    },
  },

  // 11) CABALLERO DE LA FLOR MARCHITA & MINIBOSSES (Islas de la Flor Celestial Tier 4) — Tragic Gothic Rose Battle Symphony (D Harmonic Minor)
  celestial_bloom: {
    id: 'celestial_bloom_boss',
    biomeId: 'celestial_bloom',
    mode: 'boss',
    title: 'Caballero de la Flor Marchita — Duelo de Espinas',
    bpm: 158,
    swing: 0.0,
    delayMix: 0.28,
    instruments: {
      lead: 'epicBrass',
      arp: 'celesta',
      bass: 'gallopBass',
      pad: 'strings',
      drums: 'olympicBoss',
    },
    melody: [
      74, 77, 81, 0, 82, 81, 77, 76,
      74, 73, 74, 77, 81, 0, 86, 0,
      88, 86, 85, 86, 82, 81, 77, 76,
      74, 77, 81, 85, 86, 0, 81, 74,
    ],
    counter: [
      62, 65, 69, 74, 77, 74, 69, 65,
      58, 62, 65, 70, 74, 70, 65, 62,
      55, 58, 62, 67, 70, 67, 62, 58,
      57, 61, 64, 69, 73, 69, 64, 61,
    ],
    bass: [
      50, 50, 57, 50, 50, 53, 50, 49,
      46, 46, 53, 46, 46, 50, 46, 45,
      43, 43, 50, 43, 43, 46, 43, 45,
      45, 45, 52, 45, 49, 52, 57, 45,
    ],
    chords: [
      [50, 53, 57, 62],
      [46, 50, 53, 58],
      [43, 46, 50, 55],
      [45, 49, 52, 57],
    ],
    drums: {
      kick:   parsePattern('X.xx X.x. X.xx X.xx'),
      snare:  parsePattern('.... X..x .... X..x'),
      hat:    parsePattern('xxxx xxxx xxxx xxxx'),
      accent: parsePattern('X... ..X. X.x. ..X.'),
    },
  },
};

/**
 * Resolves the active musical track definition for the given mode, biomeId, and optional bossId.
 * Supports distinct variance for dual-boss biomes (e.g., Ryūjin-Kaze vs Komainu-Jade)
 * and Tier 4 Minibosses vs Final Bosses!
 */
export function resolveMusicTrack(mode = 'sanctuary', biomeId = 'olympus', bossId = null) {
  if (mode === 'sanctuary') {
    return { ...SANCTUARY_TRACK, transpose: 0 };
  }

  if (mode === 'boss') {
    const base = BOSS_TRACKS[biomeId] || BOSS_TRACKS.olympus;
    let bpmOffset = 0;
    let transpose = 0;

    // Dual-boss Crimson Shrine variance: Ryūjin-Kaze (Imperial Dragon) soars higher & faster than Komainu-Jade!
    if (biomeId === 'crimson_shrine' && bossId === 'boss_imperial_dragon') {
      bpmOffset = 6;
      transpose = 2;
    }
    // Tier 4 Crucible: Minibosses (4-1 / 4-2) build tension before Prisma-Alchemos (4-3) hits full climax!
    if (biomeId === 'unstable_crucible') {
      if (bossId === 'miniboss_ignis_glacies') {
        bpmOffset = -10;
        transpose = -2;
      } else if (bossId === 'miniboss_veno_volt') {
        bpmOffset = -5;
        transpose = 1;
      }
    }
    // Tier 4 Celestial Bloom: Minibosses build up toward Caballero de la Flor Marchita (4-3)!
    if (biomeId === 'celestial_bloom') {
      if (bossId === 'miniboss_petal_colossus') {
        bpmOffset = -10;
        transpose = -2;
      } else if (bossId === 'miniboss_mycelium_titan') {
        bpmOffset = -5;
        transpose = 1;
      }
    }

    return {
      ...base,
      bpm: base.bpm + bpmOffset,
      transpose,
    };
  }

  // 'explore' or 'combat' -> biome's signature theme (adaptive layers handled by SoundEngine!)
  const base = BIOME_TRACKS[biomeId] || BIOME_TRACKS.olympus;
  return {
    ...base,
    mode,
    transpose: 0,
  };
}
