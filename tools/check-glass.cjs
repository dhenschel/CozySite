// node tools/check-glass.cjs 8178
// The rain, collection and interrupted downloads live in a temporary Chrome profile.
"use strict";
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const home = "http://127.0.0.1:" + Number(process.argv[2] || 8178) + "/";
const glassModule = home + "glass-event.js?v=4";

function scene() {
  return {
    settings: { ...state }, night: nightModeToggle.checked, size: duckPool.length,
    finds: Object.fromEntries(Object.entries(localStorage).filter(([key]) => key.startsWith("cozysite.ducks."))),
  };
}

function finished() {
  return !hasActiveSuperEvent() && !eventPreviewActive && !document.querySelector("#glassEvent");
}

// Drive a separate instance with a fixed clock and centered flight. Only the
// duck has dark outlines; the translucent marks can outlive it on the canvas.
async function sampleSlide(url) {
  const { startGlass } = await import(url);
  const sample = document.createElement("canvas");
  const size = sample.width = sample.height = 192;
  const ctx = sample.getContext("2d", { willReadFrequently: true });
  const frames = [];
  const random = Math.random;
  let event;
  try {
    Math.random = () => .5;
    event = startGlass();
    const canvas = document.querySelector("#glassEvent");
    for (let ms = 0; ms <= 12000 && event.update(ms, false, false); ms += 50) {
      // Sample every 250 ms from impact, then every step around the exit.
      if (ms < 2950 || (ms < 6200 && (ms - 2950) % 250)) continue;
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(canvas, 0, 0, size, size);
      const pixels = ctx.getImageData(0, 0, size, size).data;
      let left = size, right = -1, top = size, ink = 0, alpha = 0, edge = 0, pink = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2], a = pixels[i + 3];
        alpha += a;
        if (i >= pixels.length - 4 * size && a > 12) edge++;
        if (a < 32) continue;
        const x = (i / 4) % size;
        if (Math.max(r, g, b) < 70) {
          left = Math.min(left, x);
          right = Math.max(right, x);
          top = Math.min(top, Math.floor(i / 4 / size));
          ink = Math.max(ink, a);
        }
        // The original face has no pink tongue or cheek patches.
        if (r > 225 && g < 185 && b > 105) pink++;
      }
      const opacity = Number(canvas.style.opacity || 1);
      const width = ink ? (right - left + 1) / size * canvas.clientWidth / innerWidth : 0;
      frames.push({ ms, width, top: top / size, ink, opacity, pink, edge, alpha: alpha * opacity });
    }
    return frames;
  } finally {
    Math.random = random;
    event?.destroy();
  }
}

async function checkSlide(page, width, height, minWidth) {
  await page.setViewportSize({ width, height });
  const frames = await page.evaluate(sampleSlide, glassModule);
  assert(frames[0]?.width >= minWidth, `${width}px: duck too small at impact (${frames[0]?.width})`);
  const blush = frames.find(f => f.pink >= 5);
  assert(!blush, `${width}px: unexpected pink facial features at ${blush?.ms} ms`);
  const exit = frames.findIndex(f => !f.ink);
  const duck = frames.slice(0, exit);
  assert(exit > 0 && duck.some(f => f.top > .9 && f.ink >= 250),
    `${width}px: duck disappeared before reaching the bottom edge`);
  const faded = duck.find(f => f.opacity < 1 || (f.ink < 250 && f.top <= .98));
  assert(!faded, `${width}px: duck faded during the slide at ${faded?.ms} ms`);
  const marks = frames.slice(exit);
  assert(marks.every(f => !f.ink) && marks[0].alpha > 0 && marks[0].opacity > .95,
    `${width}px: expected visible streaks alone after the duck left`);
  assert(marks[0].edge > 5, `${width}px: streaks stopped before reaching the bottom`);
  assert(marks.some(f => f.alpha > 0 && f.alpha < marks[0].alpha * .25),
    `${width}px: streaks did not fade after the slide`);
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
    Math.random = () => 0.525;
    try { return startSuperEvent(); }
    finally { Math.random = random; }
  }));
  const layer = page.locator("canvas#glassEvent");
  await layer.waitFor();
  assert.deepEqual(loaded, [glassModule]);
  assert.equal(await layer.evaluate(el => el.previousElementSibling.id), "weatherParticles");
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

  await checkSlide(page, 1280, 720, .52);
  await checkSlide(page, 390, 844, .84);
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
    console.log("Aufprall, Rutschen, Schlieren, Vorschau, Pause, Größenwechsel, Abbruch und Ladefehler geprüft.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
