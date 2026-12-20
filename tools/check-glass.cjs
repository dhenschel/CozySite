// node tools/check-glass.cjs 8178
// The rain, collection and interrupted downloads live in a temporary Chrome profile.
"use strict";
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const home = "http://127.0.0.1:" + Number(process.argv[2] || 8178) + "/";
const glassModule = home + "glass-event.js?v=1";

function scene() {
  return {
    settings: { ...state }, night: nightModeToggle.checked, size: duckPool.length,
    finds: Object.fromEntries(Object.entries(localStorage).filter(([key]) => key.startsWith("cozysite.ducks."))),
  };
}

function finished() {
  return !hasActiveSuperEvent() && !eventPreviewActive && !document.querySelector("#glassEvent");
}

async function play(page) {
  const loaded = [];
  page.on("request", r => { if (new URL(r.url()).pathname === "/glass-event.js") loaded.push(r.url()); });
  await page.goto(home, { waitUntil: "networkidle" });
  await page.waitForFunction(() => duckPool.length === state.count && duckPool.length > 0);
  await page.evaluate(() => localStorage.setItem("cozysite.ducks.classic", "7"));
  const before = await page.evaluate(scene);
  assert.deepEqual(loaded, []);

  // Select the ordinary event path, then let the real frame clock run to completion.
  const start = Date.now();
  assert(await page.evaluate(() => {
    const random = Math.random;
    Math.random = () => (SUPER_EVENT_TYPES.indexOf("glass") + .5) / SUPER_EVENT_TYPES.length;
    try { return startSuperEvent(); }
    finally { Math.random = random; }
  }));
  const layer = page.locator("canvas#glassEvent");
  await layer.waitFor();
  assert.deepEqual(loaded, [glassModule]);
  assert(await page.evaluate(() => skyEvent?.type === "glass" && !eventPreviewActive &&
    !isRainPaused() && !startSuperEvent()));
  assert.equal(await layer.evaluate(el => getComputedStyle(el).pointerEvents), "none");
  const positions = await page.evaluate(() => duckPool.map(d => d.visual.top));
  await page.waitForFunction(() => {
    const sample = document.createElement("canvas");
    sample.width = sample.height = 48;
    const ctx = sample.getContext("2d");
    ctx.drawImage(document.querySelector("#glassEvent"), 0, 0, 48, 48);
    return ctx.getImageData(0, 0, 48, 48).data.some((v, i) => i % 4 === 3 && v > 0);
  }, null, { polling: 120 });
  await page.waitForFunction(ys => duckPool.some((d, i) => d.visual.top !== ys[i]), positions);

  await page.click("#pauseToggle");
  await page.waitForFunction(() => isRainPaused() && !duckRenderLoopFrame);
  assert(await layer.evaluate(async el => {
    const frame = el.toDataURL();
    await new Promise(resolve => setTimeout(resolve, 400));
    return el.isConnected && frame === el.toDataURL();
  }), "The glass animation moved during pause");
  await page.click("#pauseToggle");
  const width = await layer.evaluate(el => el.clientWidth);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(previous => {
    const box = document.querySelector("#glassEvent")?.getBoundingClientRect();
    return box && box.width !== previous && box.left >= -1 && box.top >= -1 &&
      box.right <= innerWidth + 1 && box.bottom <= innerHeight + 1;
  }, width);
  await page.waitForFunction(finished, null, { timeout: 15000 });
  assert(Date.now() - start > 6000, "Glass event ended prematurely");
  assert.deepEqual(await page.evaluate(scene), before);

  await page.locator("#panelToggle").click({ clickCount: 8 });
  await page.getByRole("button", { name: "An der Scheibe", exact: true }).click();
  await layer.waitFor();
  assert(await page.evaluate(() => eventPreviewActive && skyEvent?.type === "glass"));
  await page.keyboard.press("Escape");
  assert(await page.evaluate(finished));
  assert.deepEqual(await page.evaluate(scene), before);

  assert(await page.evaluate(() => startSuperEvent(true, "glass")));
  await layer.waitFor();
  await page.click("#panelToggle");
  await page.click("#superEventsToggleRow");
  assert(await page.evaluate(finished));
  await page.click("#superEventsToggleRow");
  await page.click("#closePanel");

  assert(await page.evaluate(() => startSuperEvent(true, "glass")));
  await layer.waitFor();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForFunction(() => isRainPaused() && reducedMotion.matches);
  assert(await page.evaluate(finished));
  assert.deepEqual(await page.evaluate(scene), before);
  assert.equal(loaded.length, 1);
}

async function interrupted(page) {
  await page.route(glassModule, route => route.abort(), { times: 1 });
  await page.goto(home, { waitUntil: "networkidle" });
  await page.waitForFunction(() => duckPool.length === state.count && duckPool.length > 0);
  const before = await page.evaluate(scene);
  const failed = page.waitForEvent("requestfailed", r => r.url() === glassModule);
  assert(await page.evaluate(() => startSuperEvent(true, "glass")));
  await failed;
  await page.waitForFunction(finished);
  assert.deepEqual(await page.evaluate(scene), before);

  // A new document gets a fresh module cache. Hold its import until after Escape.
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForFunction(() => duckPool.length === state.count && duckPool.length > 0);
  let release;
  const hold = new Promise(resolve => { release = resolve; });
  await page.route(glassModule, async route => { await hold; await route.continue(); });
  const pending = page.waitForRequest(glassModule);
  assert(await page.evaluate(() => startSuperEvent(true, "glass")));
  await pending;
  assert(await page.evaluate(() => hasActiveSuperEvent() && !startSuperEvent()));
  await page.keyboard.press("Escape");
  assert(await page.evaluate(finished));
  release();
  await page.evaluate(async url => {
    await import(url);
    await new Promise(requestAnimationFrame);
  }, glassModule);
  assert(await page.evaluate(finished), "A cancelled import started a stale event");
  assert.deepEqual(await page.evaluate(scene), before);
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const check of [play, interrupted]) {
      const page = await browser.newPage({ locale: "de-DE", reducedMotion: "no-preference" });
      page.setDefaultTimeout(7500);
      const errors = [];
      page.on("pageerror", e => errors.push(e.message));
      await check(page);
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log("An der Scheibe, Vorschau, Pause, Größenwechsel, Abbruch und Ladefehler geprüft.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
