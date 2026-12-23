// node tools/check-moments.cjs 8178
// Use a disposable Chrome profile so discoveries never affect a real album.
"use strict";
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const home = "http://127.0.0.1:" + Number(process.argv[2] || 8178) + "/";
const spoiler = /Sehtest|Nachtwache|Du bist toll|Sturzflug|Weihnachten|Schneesturm|An der Scheibe|Regen|Gewitter|Windsturm|Leichter Schneefall|images\/events\//i;

function distribution({ reduced, automatic, samples = 1200 }) {
  const counts = {};
  // Midpoints give deterministic coverage without relying on random samples.
  for (let i = 0; i < samples; i++) {
    const type = drawSuperEvent(reduced, (i + .5) / samples, automatic);
    counts[type] = (counts[type] || 0) + 1;
  }
  return counts;
}

function duckCounts() {
  return Object.fromEntries(Object.entries(localStorage).filter(([key]) => key.startsWith("cozysite.ducks.")));
}

async function openMoments(page, found) {
  await page.click("#albumToggle");
  await page.click("#albumIndexToggle");
  await page.click("#albumEvents");
  await checkPhotos(page, 6, found, found);
  await page.click("#albumNext");
  await checkPhotos(page, 4, 0, found);
  assert(await page.isDisabled("#albumNext"));
  await page.click("#albumPrev");
  await page.waitForSelector(".turn-layer", { state: "detached" });
}

async function checkPhotos(page, cards, foundOnPage, found) {
  await page.waitForSelector(".turn-layer", { state: "detached" });
  assert.equal(await page.getAttribute("#albumEvents", "aria-pressed"), "true");
  assert.equal(await page.textContent("#albumEvents .album-score"), found + " / 10");
  assert.equal(await page.locator("#albumGrid button").count(), cards);
  assert.equal(await page.locator("#albumGrid button.found").count(), foundOnPage);
  const locked = page.locator("#albumGrid button:not(.found)");
  for (const card of await locked.all()) {
    // Check accessible names and tooltips as well as visible text.
    const label = await card.evaluate(el => [
      el.innerText, getComputedStyle(el, "::before").content,
      ...[el, ...el.querySelectorAll("*")].flatMap(node =>
        ["title", "aria-label", "alt", "src"].map(name => node.getAttribute(name))),
    ].join(" "));
    assert.match(label, /\?/, "Missing question mark on a locked photo");
    assert.doesNotMatch(label, spoiler);
  }
  await locked.first().click();
  assert.doesNotMatch(await page.textContent("#albumName"), spoiler);
}

async function check(page) {
  const photos = new Set();
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith("/images/events/")) photos.add(path);
  });
  await page.goto(home, { waitUntil: "networkidle" });
  assert.deepEqual(await page.evaluate(distribution, { reduced: false }),
    { vision: 117, guardian: 117, "super-sign": 117, fall: 117, christmas: 72, glass: 180,
      rain: 120, thunder: 120, snow: 120, storm: 120 });
  // With reduced motion the remaining 75.25 points are 301 quarter-points.
  assert.deepEqual(await page.evaluate(distribution, { reduced: true, samples: 1204 }),
    { vision: 156, guardian: 156, "super-sign": 156, christmas: 96,
      rain: 160, thunder: 160, snow: 160, storm: 160 });
  // Fixed weather keeps the original relative chances for the other events.
  assert.deepEqual(await page.evaluate(distribution, { reduced: false, automatic: false }),
    { vision: 195, guardian: 195, "super-sign": 195, fall: 195, christmas: 120, glass: 300 });
  assert.deepEqual(await page.evaluate(distribution, { reduced: true, automatic: false }),
    { vision: 332, guardian: 332, "super-sign": 332, christmas: 204 });
  assert(await page.evaluate(() => DUCK_CATALOG.every(entry =>
    !SUPER_EVENT_TYPES.includes(entry.id) && entry.collection !== "events")));

  await openMoments(page, 0);
  await page.click("#albumClose");
  await page.waitForSelector("#album", { state: "hidden" });
  const counts = await page.evaluate(duckCounts);
  const glass = page.locator("canvas#glassEvent");
  assert(await page.evaluate(() => startSuperEvent(true, "glass")));
  await glass.waitFor();
  // Advance in small steps past the impact that saves a real visit.
  await page.evaluate(() => {
    const start = performance.now();
    for (let t = 0; t <= 3000; t += 75) skyEvent.update(start + t, false, nightModeToggle.checked);
  });
  assert(await page.evaluate(() => eventPreviewActive && skyEvent?.type === "glass"));
  await page.keyboard.press("Escape");
  await glass.waitFor({ state: "detached" });
  assert.equal(await page.evaluate(() => localStorage.getItem("cozysite.events.glass")), null);
  assert.deepEqual([...photos], [], "A locked event loaded a photo");

  // Exercise the real random draw, restoring randomness before the next frame.
  assert(await page.evaluate(() => {
    const random = Math.random;
    Math.random = () => .525;
    try { return startSuperEvent(); }
    finally { Math.random = random; }
  }));
  await glass.waitFor();
  await page.waitForFunction(() => localStorage.getItem("cozysite.events.glass") === "1");
  assert(await page.evaluate(() => !eventPreviewActive && skyEvent?.type === "glass"));
  await page.keyboard.press("Escape");
  await glass.waitFor({ state: "detached" });
  assert.deepEqual(await page.evaluate(duckCounts), counts);

  await page.reload({ waitUntil: "networkidle" });
  await openMoments(page, 1);
  await page.click("#albumGrid button.found");
  await page.waitForFunction(() => {
    const photo = document.getElementById("albumPicture");
    return photo?.src?.includes("/images/events/glass.webp") && photo.naturalWidth > 0;
  });
  assert.equal(await page.textContent("#albumName"), "An der Scheibe");
  await page.click("#photoZoom");
  await page.waitForSelector("#eventPhoto[open]");
  assert.equal(await page.textContent("#photoTitle"), "An der Scheibe");
  await page.keyboard.press("Escape");
  assert(await page.isVisible("#album"));
  assert(await page.isHidden("#eventPhoto"));
  assert.deepEqual([...photos], ["/images/events/glass.webp"]);
  assert.deepEqual(await page.evaluate(duckCounts), counts);
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({
      locale: "de-DE", reducedMotion: "no-preference",
      storageState: { cookies: [], origins: [{ origin: new URL(home).origin,
        localStorage: [{ name: "cozysite.ducks.classic", value: "1" }] }] },
    });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await check(page);
    assert.deepEqual(errors, []);
    console.log("Eventverteilung, Vorschau, verdeckte Fotos und gespeicherter Moment geprüft.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
