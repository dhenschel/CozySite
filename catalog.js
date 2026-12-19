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
  // New ducks from tools/ducks.cjs are inserted above this line.
];

const DUCK_BY_FAMILY = new Map(DUCK_CATALOG.map(entry => [entry.family, entry]));
// Active seconds, independent of how many ducks cross the screen.
const SPECIAL_INTERVAL = { min: 30, max: 150 };
const EVENT_INTERVAL = { min: 600, max: 1800 };
const RARITY_SHARES = { uncommon: .60, rare: .30, epic: .10 };
const SPECIAL_DUCKS = DUCK_CATALOG.filter(isSpecialEntry);
const RARITY_GROUPS = Object.entries(RARITY_SHARES).map(([rarity, share]) => ({
  rarity, share, entries: SPECIAL_DUCKS.filter(entry => entry.rarity === rarity),
}));

function isSpecialEntry(entry) {
  return Object.hasOwn(RARITY_SHARES, entry.rarity);
}

function specialProbability(entry) {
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
