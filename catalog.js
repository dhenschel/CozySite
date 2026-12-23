// id is a permanent storage key. The art (family), names, order and rarity
// can change independently. Glow levels share one entry.
const DUCK_CATALOG = [
  {
    id: "classic", family: "duck", rarity: "common",
    names: { de: "Ente", en: "Duck", fr: "Canard", es: "Pato" },
  },
  {
    id: "bread", family: "bread_duck", rarity: "uncommon",
    names: { de: "Ente mit Brot", en: "Duck with bread", fr: "Canard avec du pain", es: "Pato con pan" },
  },
  {
    id: "glasses", family: "glasses_duck", rarity: "uncommon",
    names: { de: "Ente mit Brille", en: "Duck with glasses", fr: "Canard à lunettes", es: "Pato con gafas" },
  },
  {
    id: "shaker", family: "shaker_duck", rarity: "rare",
    names: { de: "Ente mit Shaker", en: "Duck with a shaker", fr: "Canard avec un shaker", es: "Pato con coctelera" },
  },
  {
    id: "soda", family: "spezi_duck", rarity: "rare",
    names: { de: "Ente mit Limo", en: "Duck with a soda", fr: "Canard avec un soda", es: "Pato con refresco" },
  },
  {
    id: "sign", family: "sign_duck", rarity: "epic",
    names: { de: "Ente mit Schild", en: "Duck with a sign", fr: "Canard avec une pancarte", es: "Pato con cartel" },
  },
  {
    id: "lamp", family: "real_duck", rarity: "epic",
    names: { de: "Entenlampe", en: "Duck night light", fr: "Veilleuse canard", es: "Lámpara de pato" },
  },
  ...[30, 50, 80].map(number => ({
    id: "speed-" + number, family: number + "_duck", rarity: "event",
    names: { de: "Tempo " + number, en: "Speed " + number, fr: "Vitesse " + number, es: "Velocidad " + number },
  })),
  {
    "id": "ruecken",
    "family": "back_duck",
    "rarity": "uncommon",
    "names": {
      "de": "Ente von hinten",
      "en": "Duck from behind",
      "fr": "Canard de dos",
      "es": "Pato de espaldas"
    }
  },
  {
    "id": "xmas-hat",
    "family": "xmas_hat_duck",
    "rarity": "uncommon",
    "names": {
      "de": "Ente mit Weihnachtsmütze",
      "en": "Santa hat duck",
      "fr": "Canard au bonnet de Noël",
      "es": "Pato con gorro de Papá Noel"
    },
    "collection": "christmas",
    "eyes": [
      [
        0.34737,
        0.47895,
        0.08421
      ],
      [
        0.63105,
        0.47789,
        0.08421
      ]
    ]
  },
  {
    "id": "xmas-candy",
    "family": "xmas_candy_duck",
    "rarity": "uncommon",
    "names": {
      "de": "Ente mit Zuckerstange",
      "en": "Candy cane duck",
      "fr": "Canard au sucre d’orge",
      "es": "Pato con bastón de caramelo"
    },
    "collection": "christmas",
    "eyes": [
      [
        0.33579,
        0.37526,
        0.09158
      ],
      [
        0.66211,
        0.37263,
        0.09053
      ]
    ]
  },
  {
    "id": "xmas-sweater",
    "family": "xmas_sweater_duck",
    "rarity": "uncommon",
    "names": {
      "de": "Ente im Weihnachtspulli",
      "en": "Christmas jumper duck",
      "fr": "Canard au pull de Noël",
      "es": "Pato con jersey navideño"
    },
    "collection": "christmas",
    "eyes": [
      [
        0.32368,
        0.33895,
        0.09895
      ],
      [
        0.66842,
        0.33684,
        0.09684
      ]
    ]
  },
  {
    "id": "xmas-scarf",
    "family": "xmas_scarf_duck",
    "rarity": "rare",
    "names": {
      "de": "Ente im Winterlook",
      "en": "Winter duck",
      "fr": "Canard emmitouflé",
      "es": "Pato abrigado"
    },
    "collection": "christmas",
    "eyes": [
      [
        0.35053,
        0.43316,
        0.08316
      ],
      [
        0.63947,
        0.43105,
        0.08316
      ]
    ]
  },
  {
    "id": "xmas-snowman",
    "family": "xmas_snowman_duck",
    "rarity": "rare",
    "names": {
      "de": "Schneemann-Ente",
      "en": "Snowman duck",
      "fr": "Canard des neiges",
      "es": "Pato de nieve"
    },
    "collection": "christmas",
    "eyes": [
      [
        0.33474,
        0.39368,
        0.09053
      ],
      [
        0.64421,
        0.39368,
        0.09053
      ]
    ]
  },
  {
    "id": "xmas-ice",
    "family": "xmas_ice_duck",
    "rarity": "epic",
    "names": {
      "de": "Ente im Eiswürfel",
      "en": "Ice cube duck",
      "fr": "Canard dans un glaçon",
      "es": "Pato en un cubito de hielo"
    },
    "collection": "christmas"
  },
  {
    "id": "wizard",
    "family": "wizard_duck",
    "rarity": "epic",
    "names": {
      "de": "Zaubererente",
      "en": "Wizard duck",
      "fr": "Canard magicien",
      "es": "Pato mago"
    },
    "eyes": [
      [
        0.32368,
        0.4,
        0.07789
      ],
      [
        0.59526,
        0.39947,
        0.07895
      ]
    ]
  },
  {
    "id": "knight",
    "family": "knight_duck",
    "rarity": "rare",
    "names": {
      "de": "Ritterente",
      "en": "Knight duck",
      "fr": "Canard chevalier",
      "es": "Pato caballero"
    },
    "eyes": [
      [
        0.35053,
        0.41158,
        0.08211
      ],
      [
        0.63789,
        0.41053,
        0.08211
      ]
    ]
  },
  {
    "id": "ninja",
    "family": "ninja_duck",
    "rarity": "rare",
    "names": {
      "de": "Ninja-Ente",
      "en": "Ninja duck",
      "fr": "Canard ninja",
      "es": "Pato ninja"
    },
    "eyes": [
      [
        0.33053,
        0.35842,
        0.09789
      ],
      [
        0.68211,
        0.35474,
        0.09684
      ]
    ]
  },
  {
    "id": "samurai",
    "family": "samurai_duck",
    "rarity": "rare",
    "names": {
      "de": "Samurai-Ente",
      "en": "Samurai duck",
      "fr": "Canard samouraï",
      "es": "Pato samurái"
    },
    "eyes": [
      [
        0.34,
        0.39632,
        0.08947
      ],
      [
        0.65579,
        0.39632,
        0.08947
      ]
    ]
  },
  {
    "id": "cowboy",
    "family": "cowboy_duck",
    "rarity": "uncommon",
    "names": {
      "de": "Cowboy-Ente",
      "en": "Cowboy duck",
      "fr": "Canard cowboy",
      "es": "Pato vaquero"
    }
  },
  {
    "id": "fringe",
    "family": "fringe_duck",
    "rarity": "uncommon",
    "names": {
      "de": "Ente im Fransenhemd",
      "en": "Duck in a fringed shirt",
      "fr": "Canard en chemise à franges",
      "es": "Pato con camisa de flecos"
    },
    "eyes": [
      [
        0.33474,
        0.37474,
        0.09263
      ],
      [
        0.66,
        0.37368,
        0.09263
      ]
    ]
  },
  {
    "id": "astronaut",
    "family": "astronaut_duck",
    "rarity": "rare",
    "names": {
      "de": "Astronautenente",
      "en": "Astronaut duck",
      "fr": "Canard astronaute",
      "es": "Pato astronauta"
    },
    "eyes": [
      [
        0.31579,
        0.35895,
        0.10316
      ],
      [
        0.68211,
        0.35632,
        0.10211
      ]
    ]
  },
  {
    "id": "sombrero",
    "family": "sombrero_duck",
    "rarity": "uncommon",
    "names": {
      "de": "Sombrero-Ente",
      "en": "Duck in a sombrero",
      "fr": "Canard au sombrero",
      "es": "Pato con sombrero"
    },
    "eyes": [
      [
        0.34947,
        0.43263,
        0.07368
      ],
      [
        0.60368,
        0.43263,
        0.07368
      ]
    ]
  },
  {
    "id": "rubber",
    "family": "rubber_duck",
    "rarity": "epic",
    "names": {
      "de": "Gummiente",
      "en": "Rubber duck",
      "fr": "Canard en plastique",
      "es": "Pato de goma"
    }
  },
  {
    "id": "beach-ball",
    "family": "beach_ball_duck",
    "rarity": "uncommon",
    "names": {
      "de": "Wasserballente",
      "en": "Beach ball duck",
      "fr": "Canard au ballon de plage",
      "es": "Pato con pelota de playa"
    },
    "eyes": [
      [
        0.31,
        0.34895,
        0.09789
      ],
      [
        0.66105,
        0.34632,
        0.09684
      ]
    ]
  },
  {
    "id": "pool-party",
    "family": "pool_party_duck",
    "rarity": "uncommon",
    "names": {
      "de": "Poolparty-Ente",
      "en": "Pool party duck",
      "fr": "Canard en fête à la piscine",
      "es": "Pato de fiesta en la piscina"
    }
  },
  {
    "id": "diver",
    "family": "diver_duck",
    "rarity": "uncommon",
    "names": {
      "de": "Taucherente",
      "en": "Diver duck",
      "fr": "Canard plongeur",
      "es": "Pato buceador"
    }
  },
  {
    "id": "knife",
    "family": "knife_duck",
    "rarity": "rare",
    "names": {
      "de": "Ente mit Messer",
      "en": "Duck with a knife",
      "fr": "Canard au couteau",
      "es": "Pato con cuchillo"
    },
    "eyes": [
      [
        0.29316,
        0.40105,
        0.08842
      ],
      [
        0.60842,
        0.4,
        0.08842
      ]
    ]
  },
  {
    "id": "emo",
    "family": "emo_duck",
    "rarity": "uncommon",
    "names": {
      "de": "Emo-Ente",
      "en": "Emo duck",
      "fr": "Canard émo",
      "es": "Pato emo"
    }
  },
  {
    "id": "punk",
    "family": "punk_duck",
    "rarity": "rare",
    "names": {
      "de": "Punk-Ente",
      "en": "Punk duck",
      "fr": "Canard punk",
      "es": "Pato punk"
    },
    "eyes": [
      [
        0.31895,
        0.40105,
        0.09474
      ],
      [
        0.66632,
        0.39789,
        0.09474
      ]
    ]
  },
  {
    "id": "pixel",
    "family": "pixel_duck",
    "rarity": "epic",
    "names": {
      "de": "Pixelente",
      "en": "Pixel duck",
      "fr": "Canard pixelisé",
      "es": "Pato pixelado"
    }
  },
  {
    "id": "donut",
    "family": "donut_duck",
    "rarity": "uncommon",
    "names": {
      "de": "Donutente",
      "en": "Donut duck",
      "fr": "Canard aux donuts",
      "es": "Pato con dónuts"
    }
  },
  {
    "id": "slime",
    "family": "slime_duck",
    "rarity": "epic",
    "names": {
      "de": "Schleimente",
      "en": "Slime duck",
      "fr": "Canard gluant",
      "es": "Pato viscoso"
    }
  },
  {
    "id": "suit",
    "family": "suit_duck",
    "rarity": "uncommon",
    "names": {
      "de": "Ente im Anzug",
      "en": "Duck in a suit",
      "fr": "Canard en costume",
      "es": "Pato con traje"
    },
    "eyes": [
      [
        0.28789,
        0.34895,
        0.10211
      ],
      [
        0.65263,
        0.34632,
        0.10105
      ]
    ]
  },
  {
    "id": "bride",
    "family": "bride_duck",
    "rarity": "rare",
    "names": {
      "de": "Brautente",
      "en": "Bridal duck",
      "fr": "Canard en robe de mariée",
      "es": "Pata de novia"
    },
    "eyes": [
      [
        0.33579,
        0.37474,
        0.09053
      ],
      [
        0.66263,
        0.37211,
        0.09158
      ]
    ]
  },
  // New ducks from tools/ducks.cjs are inserted above this line.
];

const DUCK_BY_FAMILY = new Map(DUCK_CATALOG.map(entry => [entry.family, entry]));
// Active seconds, independent of how many ducks cross the screen.
const SPECIAL_INTERVAL = { min: 30, max: 150 };
const EVENT_INTERVAL = { min: 600, max: 1800 };
const RARITY_SHARES = { uncommon: .60, rare: .30, epic: .10 };
const SPECIAL_DUCKS = DUCK_CATALOG.filter(isSpecialEntry);
const CHRISTMAS_DUCKS = DUCK_CATALOG.filter(entry => entry.collection === "christmas");
const RARITY_GROUPS = Object.entries(RARITY_SHARES).map(([rarity, share]) => ({
  rarity, share, entries: SPECIAL_DUCKS.filter(entry => entry.rarity === rarity),
}));

function isSpecialEntry(entry) {
  return !entry.collection && Object.hasOwn(RARITY_SHARES, entry.rarity);
}

function specialProbability(entry) {
  if (!isSpecialEntry(entry)) return 0;
  const group = RARITY_GROUPS.find(group => group.rarity === entry.rarity);
  return group ? group.share / group.entries.length : 0;
}

// Draw from the complete catalogue. Hiding a motif skips its visit without
// transferring its probability to any of the remaining motifs.
function pickSpecialEntry(random = Math.random) {
  let roll = random();
  for (const { share, entries } of RARITY_GROUPS) {
    if (roll < share) return entries[Math.floor(random() * entries.length)];
    roll -= share;
  }
}

function meanSeconds(interval) {
  return (interval.min + interval.max) / 2;
}

function encounterStorage() {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

function createEncounterClock(random = Math.random, storage = encounterStorage()) {
  const key = "cozysite.encounters.v1";
  const checkpointMs = 10000;

  function delay({ min, max }) {
    return 1000 * (min + random() * (max - min));
  }

  function validWait(ms, interval) {
    return Number.isFinite(ms) && ms > 0 && ms <= interval.max * 1000;
  }

  function read() {
    if (!storage) return {};
    try {
      const data = JSON.parse(storage.getItem(key));
      return {
        special: validWait(data?.special, SPECIAL_INTERVAL) ? data.special : undefined,
        event: validWait(data?.event, EVENT_INTERVAL) ? data.event : undefined,
      };
    } catch {
      return {};
    }
  }

  // Only persist remaining active milliseconds. Never compare wall clocks
  // between visits or count time spent in a suspended page.
  let saved = read();
  let special = saved.special ?? delay(SPECIAL_INTERVAL);
  let event = saved.event ?? delay(EVENT_INTERVAL);
  let last = null;
  let pending = 0;

  // A second tab may have advanced either clock or already claimed a visit.
  // Adopt its changes before drawing or writing, even on a late pagehide.
  function refresh() {
    const latest = read();
    if (latest.special !== undefined && latest.special !== saved.special) special = latest.special;
    if (latest.event !== undefined && latest.event !== saved.event) event = latest.event;
    saved = latest;
  }

  function save() {
    pending = 0;
    if (!storage || (special === saved.special && event === saved.event)) return;
    saved = { special, event };
    try {
      storage.setItem(key, JSON.stringify(saved));
    } catch {
      storage = null;
    }
  }

  save();

  function pause() {
    if (pending > 0) {
      refresh();
      save();
    }
    last = null;
  }

  // Advance once per scene, never per duck. No catch-up bursts after a
  // delayed frame. Pausing discards the timestamp but preserves both waits.
  function tick(now, specialsEnabled, eventsEnabled) {
    if (last === null) refresh();
    const elapsed = last === null ? 0 : Math.max(0, now - last);
    last = now;
    if (!elapsed || (!specialsEnabled && !eventsEnabled)) return null;
    pending += elapsed;
    if (eventsEnabled) event -= elapsed;
    if (specialsEnabled) special -= elapsed;
    if (pending < checkpointMs && special > 0 && event > 0) return null;

    refresh();
    let due = null;
    if (eventsEnabled && event <= 0) {
      event = delay(EVENT_INTERVAL);
      if (specialsEnabled && special <= 0) special = delay(SPECIAL_INTERVAL);
      due = "event";
    } else if (specialsEnabled && special <= 0) {
      special = delay(SPECIAL_INTERVAL);
      due = "special";
    }
    save();
    return due;
  }
  return { pause, tick };
}

// Generated from SPECIAL_DUCKS by tools/ducks.cjs build.
const DUCK_SHEETS = [
  { key: "13080a6e0c4fdb6a", families: ["bread_duck","glasses_duck","shaker_duck","spezi_duck","sign_duck","real_duck","back_duck","wizard_duck","knight_duck","ninja_duck","samurai_duck","cowboy_duck","fringe_duck","astronaut_duck","sombrero_duck","rubber_duck"] },
];
