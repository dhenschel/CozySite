// node tools/check-catalog.cjs prüft Katalog und Zeitsteuerung.
// Mit --times zusätzlich die Wartezeiten für den aktuellen Katalog schätzen.
const assert = require("node:assert/strict");
const { readFileSync, statSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");
const { validate, tiers } = require("./duck-source.js");
const { checkSheets } = require("./pack-ducks.cjs");

const root = join(__dirname, "..");
const source = readFileSync(join(root, "catalog.js"), "utf8");
const { catalog, sheets, specialNames, shares, special, event, pick, specialProbability, meanSeconds, createEncounterClock } =
  runInNewContext(source + `
    ({ catalog: DUCK_CATALOG, shares: RARITY_SHARES, special: SPECIAL_INTERVAL, event: EVENT_INTERVAL,
       sheets: typeof DUCK_SHEETS === "undefined" ? [] : DUCK_SHEETS, specialNames: SPECIAL_DUCKS.map(d => d.family),
       pick: pickSpecialEntry, specialProbability, meanSeconds, createEncounterClock })
  `, {}, { filename: "catalog.js" });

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

function checkArt(family) {
  const files = ["non_glowing_version/" + family + ".png",
    ...tiers.map(size => "web/" + size + "/" + family + ".webp")];
  if (family === "real_duck") files.push("web/glowing_vesion/real_duck_glow.webp");
  for (const file of files) {
    const stat = statSync(join(root, "images", "ducks", file), { throwIfNoEntry: false });
    if (!stat?.isFile() || !stat.size) errors.push(`Bild fehlt oder ist leer – images/ducks/${file}`);
  }
}

for (const [index, { id, family, rarity, names }] of catalog.entries()) {
  checkKey(id, "ID", ids, index);
  if (!checkKey(family, "Bildfamilie", families, index)) continue;
  for (const lang of ["de", "en", "fr", "es"]) {
    if (typeof names?.[lang] !== "string" || !names[lang].trim()) errors.push(`${id} – Name für ${lang} fehlt.`);
  }
  const validRarity = family === "duck" ? rarity === "common" : rarity === "event" || Object.hasOwn(shares, rarity);
  if (!validRarity) {
    errors.push(`${id} – ungültige Seltenheit „${rarity}“.`);
  }
  checkArt(family);
  if (rarity !== "event" && rarity !== "common") {
    try { validate(catalog[index]); }
    catch (error) { errors.push(id + " – " + error.message); }
  }
}
checkArt("squint_duck");
try {
  checkSheets(specialNames, sheets, join(root, "images", "ducks", "web", "sheets"));
} catch (error) {
  errors.push(error.message + " Bitte node tools/ducks.cjs build --sheets-only prüfen.");
}

if (!families.has("duck")) errors.push("Die normale Ente fehlt.");
if (!catalog.some(entry => entry.rarity === "event")) errors.push("Keine Zahlenente für das Event.");

const groups = Object.entries(shares).map(([rarity, share]) => ({
  rarity, share, entries: catalog.filter(entry => !entry.collection && entry.rarity === rarity),
}));
let start = 0;
for (const { rarity, share, entries } of groups) {
  if (["common", "event"].includes(rarity) || !Number.isFinite(share) || share <= 0 || share > 1) {
    errors.push(`Ungültiger Anteil für „${rarity}“.`);
    continue;
  }
  if (!entries.length) errors.push(`Keine Motive für „${rarity}“.`);
  for (const [index, entry] of entries.entries()) {
    const probability = specialProbability(entry);
    if (!Number.isFinite(probability) || Math.abs(probability - share / entries.length) > 1e-12) {
      errors.push(`${entry.id} – falsche Wahrscheinlichkeit pro Motiv.`);
    }
    // Bei beiden Ziehungen die linke und rechte Grenze von innen prüfen.
    for (const groupEdge of [1e-8, 1 - 1e-8]) {
      for (const itemEdge of [1e-8, 1 - 1e-8]) {
        const rolls = [start + groupEdge * share, (index + itemEdge) / entries.length];
        if (pick(() => rolls.shift()) !== entry) errors.push(`${entry.id} – falsche Auswahl am Intervallrand.`);
      }
    }
  }
  start += share;
}
if (Math.abs(start - 1) > 1e-12) errors.push("Die Anteile der Seltenheiten müssen zusammen 100 % ergeben.");
for (const entry of catalog) {
  if ((entry.collection || !Object.hasOwn(shares, entry.rarity)) &&
      (specialProbability(entry) !== 0 || specialNames.includes(entry.family))) {
    errors.push(`${entry.id} darf nicht als Sonderente erscheinen.`);
  }
}

function checkClock() {
  for (const [kind, interval] of [["special", special], ["event", event]]) {
    const { min, max } = interval;
    assert(Number.isFinite(min) && Number.isFinite(max) && min > 0 && max > min, `Ungültige Zeitspanne für ${kind}`);
    assert.equal(meanSeconds(interval), (min + max) / 2);
    for (const roll of [0, .5, 1 - Number.EPSILON]) {
      const { tick, pause } = createEncounterClock(() => roll);
      const wait = (min + roll * (max - min)) * 1000;
      const advance = now => tick(now, kind === "special", kind === "event");
      assert.equal(advance(0), null);
      assert.equal(advance(wait - 1), null);
      assert.equal(advance(wait), kind);
      // Ausschalten und Pausieren erhalten die zweite Hälfte der Wartezeit.
      assert.equal(advance(wait * 1.5), null);
      assert.equal(tick(wait * 10, false, false), null);
      pause();
      assert.equal(advance(wait * 20), null);
      assert.equal(advance(wait * 20.5 - 1), null);
      assert.equal(advance(wait * 20.5 + 1), kind);
    }
  }
  const { tick } = createEncounterClock(() => 0);
  const gap = 10 * Math.max(special.max, event.max) * 1000;
  const specialDue = gap + special.min * 1000;
  const eventDue = specialDue + event.min * 1000;
  assert.equal(tick(0, true, true), null);
  assert.equal(tick(gap, true, true), "event", "Bei Gleichzeitigkeit hat das Event Vorrang.");
  assert.equal(tick(gap, true, true), null, "Nach langer Unterbrechung nichts nachholen.");
  assert.equal(tick(specialDue - 1, true, false), null);
  assert.equal(tick(specialDue, true, false), "special");
  assert.equal(tick(eventDue - 1, false, true), null);
  assert.equal(tick(eventDue, false, true), "event");
}

function checkSavedClock() {
  const key = "cozysite.encounters.v1";
  const firstSpecial = special.min * 1000;
  const firstEvent = event.min * 1000;
  let value = null;
  let reads = 0;
  let writes = 0;
  const storage = {
    getItem(name) { assert.equal(name, key); reads++; return value; },
    setItem(name, text) { assert.equal(name, key); writes++; value = text; },
  };
  const saved = () => JSON.parse(value);
  const initial = createEncounterClock(() => 0, storage);
  assert.deepEqual(saved(), { special: firstSpecial, event: firstEvent });
  initial.tick(0, true, true);
  const before = reads;
  for (let ms = 16; ms < 10000; ms += 16) initial.tick(ms, true, true);
  assert.equal(reads, before, "Keine Speicherzugriffe pro Bild.");
  assert.equal(writes, 1);
  initial.tick(10000, true, true);
  assert.equal(writes, 2, "Regelmäßige Sicherung bei langem Besuch.");
  initial.tick(12345, false, true);
  initial.pause();
  assert.deepEqual(saved(), { special: firstSpecial - 10000, event: firstEvent - 12345 });
  initial.pause();
  assert.equal(writes, 3, "Mehrmaliges Pausieren schreibt nur einmal.");

  // Ein anderer Zeitursprung beim nächsten Besuch darf keine Rolle spielen.
  const next = createEncounterClock(() => .5, storage);
  const start = 86400000;
  const due = start + firstSpecial - 10000;
  assert.equal(next.tick(start, true, false), null);
  assert.equal(next.tick(due - 1, true, false), null);
  assert.equal(next.tick(due, true, false), "special");
  assert.deepEqual(saved(), { special: meanSeconds(special) * 1000, event: firstEvent - 12345 });
  const third = createEncounterClock(() => .5, storage);
  assert.equal(third.tick(0, false, true), null);
  assert.equal(third.tick(firstEvent - 12346, false, true), null);
  assert.equal(third.tick(firstEvent - 12345, false, true), "event");
  assert.deepEqual(saved(), { special: meanSeconds(special) * 1000, event: meanSeconds(event) * 1000 });

  // Ein alter Tab darf einen frischen Termin nicht nochmals auslösen oder überschreiben.
  value = JSON.stringify({ special: 1000, event: 2000 });
  const stale = createEncounterClock(() => 0, storage);
  const active = createEncounterClock(() => .5, storage);
  stale.tick(0, true, true);
  active.tick(0, true, true);
  assert.equal(active.tick(1000, true, true), "special");
  assert.equal(stale.tick(1000, true, true), null);
  stale.tick(1100, true, true);
  assert.equal(active.tick(2000, true, true), "event");
  stale.pause();
  assert.deepEqual(saved(), { special: meanSeconds(special) * 1000 - 1000, event: meanSeconds(event) * 1000 });

  value = "{";
  createEncounterClock(() => 0, storage);
  assert.deepEqual(saved(), { special: firstSpecial, event: firstEvent });
  for (const invalid of [-1, 0, "1000", null, special.max * 1000 + 1]) {
    value = JSON.stringify({ special: invalid, event: 500 });
    createEncounterClock(() => 0, storage);
    assert.deepEqual(saved(), { special: firstSpecial, event: 500 });
  }
  const blocked = () => { throw Error("Speicherung blockiert"); };
  const fallback = createEncounterClock(() => 0, { getItem: blocked, setItem: blocked });
  fallback.tick(0, true, true);
  assert.equal(fallback.tick(firstSpecial, true, true), "special");
}

function showTimes() {
  // Fester Startwert für reproduzierbare Vergleiche bei Änderungen am Katalog.
  let seed = 20261219;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const total = groups.reduce((sum, group) => sum + group.entries.length, 0);
  const runs = 50000;
  const samples = new Map(groups.map(({ entries }) => [entries[0], []]));
  const all = [];
  for (let run = 0; run < runs; run++) {
    const seen = new Set();
    let seconds = 0;
    while (seen.size < total) {
      seconds += special.min + random() * (special.max - special.min);
      const entry = pick(random);
      if (!seen.has(entry)) samples.get(entry)?.push(seconds);
      seen.add(entry);
    }
    all.push(seconds);
  }
  const number = n => n.toLocaleString("de-DE", { maximumFractionDigits: 2 });
  const minutes = seconds => number(seconds / 60) + " min";
  const tiers = { uncommon: "Ungewöhnlich", rare: "Selten", epic: "Sehr selten" };
  console.log(`Sonderente im Mittel alle ${meanSeconds(special)} s, Event alle ${minutes(meanSeconds(event))}.`);
  console.log(`${number(runs)} simulierte Sitzungen ab Start, alle Motive aktiv, ohne Pausen und Eventdauer.`);
  function report(label, times, mean) {
    times.sort((a, b) => a - b);
    const quantile = fraction => minutes(times[Math.ceil(runs * fraction) - 1]);
    console.log(`${label} – Mittel ${minutes(mean)}, Median ${quantile(.5)}, 90 % bis ${quantile(.9)}`);
  }
  for (const { rarity, share, entries } of groups) {
    const chance = specialProbability(entries[0]);
    const label = `${tiers[rarity] ?? rarity} (${number(share * 100)} %) · einzelnes Motiv (${number(chance * 100)} %)`;
    report(label, samples.get(entries[0]), meanSeconds(special) / chance);
  }
  report(`Alle ${total} Sondermotive`, all, all.reduce((a, b) => a + b) / runs);
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else {
  checkClock();
  checkSavedClock();
  console.log(`Katalog und Zeitsteuerung geprüft – ${ids.size} Enten mit Namen, Seltenheiten und Bildern.`);
  if (process.argv.includes("--times")) showTimes();
}
