// Run with node tools/check-catalog.cjs after editing the catalogue or artwork.
const { readFileSync, statSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");

const root = join(__dirname, "..");
const source = readFileSync(join(root, "catalog.js"), "utf8");
const math = Object.create(Math);
const { catalog, weights, chance, pick } = runInNewContext(source + `
  ({ catalog: DUCK_CATALOG, weights: RARITY_WEIGHTS, chance: SPECIAL_DUCK_CHANCE, pick: pickSpecialFamily })
`, { Math: math }, { filename: "catalog.js" });

const ids = new Set();
const families = new Set();
const errors = [];

function checkKey(value, label, seen, index) {
  if (typeof value !== "string" || !/^[a-z0-9_-]+$/.test(value)) {
    errors.push(`Eintrag ${index + 1} hat eine ungültige ${label} (${value}).`);
    return false;
  }
  if (seen.has(value)) errors.push(`${label} „${value}“ ist doppelt vergeben.`);
  seen.add(value);
  return true;
}

function checkArt(path) {
  for (const file of [path + ".png", "web/" + path + ".webp"]) {
    const stat = statSync(join(root, "images", "ducks", file), { throwIfNoEntry: false });
    if (!stat?.isFile() || !stat.size) errors.push(`Bild fehlt oder ist leer – images/ducks/${file}`);
  }
}

if (!(Number.isFinite(chance) && chance > 0 && chance < 1)) errors.push("Ungültige Sonderenten-Chance.");
for (const [rarity, weight] of Object.entries(weights)) {
  if (["common", "event"].includes(rarity) || !Number.isFinite(weight) || weight <= 0) {
    errors.push(`Ungültiges Gewicht für „${rarity}“.`);
  }
}

for (const [index, { id, family, rarity, names }] of catalog.entries()) {
  checkKey(id, "ID", ids, index);
  if (!checkKey(family, "Bildfamilie", families, index)) continue;
  for (const lang of ["de", "en", "fr", "es"]) {
    if (typeof names?.[lang] !== "string" || !names[lang].trim()) errors.push(`${id} – Name für ${lang} fehlt.`);
  }
  const validRarity = family === "duck" ? rarity === "common" : rarity === "event" || Object.hasOwn(weights, rarity);
  if (!validRarity) {
    errors.push(`${id} – ungültige Seltenheit „${rarity}“.`);
  }
  checkArt("non_glowing_version/" + family);
  if (rarity !== "event") {
    checkArt("halfglowing_version/" + family + "_halfglow");
    checkArt("glowing_vesion/" + family + "_glow");
  }
}

if (!families.has("duck")) errors.push("Die normale Ente fehlt.");
if (!catalog.some(entry => entry.rarity === "event")) errors.push("Keine Zahlenente für das Event.");

// Probe the actual picker just inside both edges of each weighted interval.
const specials = catalog.filter(entry => Object.hasOwn(weights, entry.rarity));
const total = specials.reduce((sum, entry) => sum + weights[entry.rarity], 0);
if (!Number.isFinite(total) || total <= 0) errors.push("Keine gültige Auswahl für Sonderenten.");
if (!errors.length) {
  if (pick([]) !== "duck") errors.push("Ohne Sonderenten muss die normale Ente erscheinen.");
  for (const entry of specials) {
    math.random = () => .999;
    if (pick([entry]) !== entry.family) errors.push(`${entry.id} – Einzelauswahl wird ignoriert.`);
  }
  let start = 0;
  for (const { id, family, rarity } of specials) {
    for (const fraction of [.001, .999]) {
      math.random = () => (start + fraction * weights[rarity]) / total;
      if (pick() !== family) {
        errors.push(`${id} – Auswahl stimmt nicht mit dem Gewicht überein.`);
        break;
      }
    }
    start += weights[rarity];
  }
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else {
  console.log(`Katalog geprüft – ${ids.size} Enten mit Namen, Seltenheiten und Bildern.`);
}
