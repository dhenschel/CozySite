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
// First roll for a special spawn, then distribute those spawns by rarity.
// Event ducks are only available during the vision event.
const SPECIAL_DUCK_CHANCE = 1 / 100;
const RARITY_WEIGHTS = { uncommon: 4, rare: 2, epic: 1 };
const SPECIAL_DUCKS = DUCK_CATALOG.filter(isSpecialEntry);

function isSpecialEntry(entry) {
  return Object.hasOwn(RARITY_WEIGHTS, entry.rarity);
}

function pickSpecialFamily(entries = SPECIAL_DUCKS) {
  const total = entries.reduce((sum, entry) => sum + RARITY_WEIGHTS[entry.rarity], 0);
  let roll = Math.random() * total;
  for (const entry of entries) {
    roll -= RARITY_WEIGHTS[entry.rarity];
    if (roll < 0) return entry.family;
  }
  return "duck";
}
