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

function createEncounterClock(random = Math.random) {
  function delay({ min, max }) {
    return 1000 * (min + random() * (max - min));
  }

  let special = delay(SPECIAL_INTERVAL);
  let event = delay(EVENT_INTERVAL);
  let last = null;

  function pause() {
    last = null;
  }

  // Advance once per scene, never per duck. No catch-up bursts after a
  // delayed frame. Pausing discards the timestamp but preserves both waits.
  function tick(now, specialsEnabled, eventsEnabled) {
    const elapsed = last === null ? 0 : Math.max(0, now - last);
    last = now;
    if (eventsEnabled) event -= elapsed;
    if (specialsEnabled) special -= elapsed;
    if (eventsEnabled && event <= 0) {
      event = delay(EVENT_INTERVAL);
      if (specialsEnabled && special <= 0) special = delay(SPECIAL_INTERVAL);
      return "event";
    }
    if (specialsEnabled && special <= 0) {
      special = delay(SPECIAL_INTERVAL);
      return "special";
    }
    return null;
  }
  return { pause, tick };
}
