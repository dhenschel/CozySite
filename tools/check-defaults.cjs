// node tools/check-defaults.cjs 8186
// The rain, album, art store and encounter clocks run together in a fresh profile.
"use strict";
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const port = Number(process.argv[2] || 8186);

async function checkDefaults(page) {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T00:00:30Z"));
  await page.goto("http://127.0.0.1:" + port + "/", { waitUntil: "networkidle" });
  await page.clock.runFor(64);
  const toggle = page.locator("#albumToggle");
  assert(await toggle.isHidden());
  const locked = await page.evaluate(() => {
    const key = "cozysite.encounters.v1";
    const saved = localStorage.getItem(key);
    advanceEncounters(1000, false);
    advanceEncounters(2500000, false);
    duckAlbum.collect("bread_duck", 100, 100);
    specialDucksOnlyMode = true;
    const preview = createDuckMotionProfile(90);
    specialDucksOnlyMode = false;
    return !!saved && saved === localStorage.getItem(key) && !hasActiveSuperEvent() && !visitors.length &&
      !duckAlbum.isUnlocked() && !duckAlbum.hasCollected("bread") && !setRainDefault(DUCK_BY_FAMILY.get("bread_duck")) &&
      duckPool.every(d => d.familyKey === "duck") && preview.preview && preview.familyKey !== "duck";
  });
  assert(locked, "A fresh page must hold both clocks and require the original duck first");

  const result = await page.evaluate(async () => {
    const original = DUCK_BY_FAMILY.get("duck");
    const regular = pickSpecialEntry(() => 0);
    const ice = DUCK_BY_FAMILY.get("xmas_ice_duck");
    const number = DUCK_BY_FAMILY.get("30_duck");
    const all = family => duckPool.every(d => d.familyKey === family);
    duckAlbum.collect("duck", 150, 200);
    if (!duckAlbum.isUnlocked() || getRainDefault() !== original || setRainDefault(ice)) return "unlock";
    for (const entry of [regular, ice, number]) duckAlbum.collect(entry.family, 150, 200);
    for (const entry of [number, ice, regular]) {
      if (!setRainDefault(entry) || !all(entry.family) || canBeSpecial(entry) ||
          createDuckMotionProfile(90).familyKey !== entry.family) return "default " + entry.id;
      const duck = duckPool[0];
      await artStore.ensure(duck.asset, 256);
      nightModeToggle.click();
      const lit = duck.asset;
      nightModeToggle.click();
      if (!lit.image || lit.body !== duck.asset || duck.asset.family !== entry.family) return "glow " + entry.id;
    }
    if (!canBeSpecial(original) || !isDuckHidden(original) || !isDuckHidden(ice)) return "companion opt-in";
    setDuckHidden(original, false);
    if (!visibleSpecialDucks.includes(original)) return "original as companion";
    setDuckHidden(original, true);
    setDuckHidden(ice, false);

    // Let the real clock expire. Drawing an already chosen default skips
    // that visit. The optional companion still gets its own flight.
    const random = Math.random;
    const now = performance.now();
    const interval = (SPECIAL_INTERVAL.max + 1) * 1000;
    try {
      Math.random = () => 0;
      advanceEncounters(now, false);
      advanceEncounters(now + interval, false);
      if (visitors.length !== 1 || visitors[0].familyKey !== ice.family) return "skipped official draw";
      setRainDefault(number);
      advanceEncounters(now + 2 * interval, false);
      if (visitors.length !== 3 || visitors[1].familyKey !== regular.family ||
          visitors[2].familyKey !== ice.family) return "unchanged official draw";
    } finally { Math.random = random; }

    // A real Christmas visitor keeps its outfit even when the same
    // drawing is disabled for ordinary visits.
    addVisitor(ice.family, false, performance.now());
    specialDucksToggle.click();
    if (!all(number.family) || visitors[0].familyKey !== number.family ||
        visitors.at(-1).familyKey !== ice.family) return "global switch";
    showAllDucks();
    if (visitors[0].familyKey !== ice.family || !areSpecialDucksEnabled()) return "restore";
    return "ok";
  });
  assert.equal(result, "ok");
  assert(await toggle.isVisible());
  await page.reload({ waitUntil: "networkidle" });
  await page.clock.runFor(64);
  assert(await page.evaluate(() => {
    const ice = DUCK_BY_FAMILY.get("xmas_ice_duck");
    return duckAlbum.isUnlocked() && getRainDefault().family === "30_duck" &&
      duckPool.every(d => d.familyKey === "30_duck") && !isDuckHidden(ice) &&
      setRainDefault(DUCK_BY_FAMILY.get("duck")) && duckPool.every(d => d.familyKey === "duck");
  }), "The default and companion preferences must survive a reload");
  assert.deepEqual(errors, []);
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    await checkDefaults(await browser.newPage({ reducedMotion: "no-preference" }));
    console.log("First discovery, clock gate, defaults, glow, companions, events and persistence passed.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
