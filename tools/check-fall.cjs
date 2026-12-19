// node tools/check-fall.cjs 8178
// All storage, input and failed downloads are confined to temporary Chrome contexts.
"use strict";
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const home = "http://127.0.0.1:" + Number(process.argv[2] || 8178) + "/";
const preview = home + "?event=fall";
const resources = [
  "/fall-event.js", "/fall-wings.js", "/fall-landscape.js", "/images/ducks/web/back_version/duck_back.webp",
];

function scene() {
  return {
    paused: isRainPaused(), eventPreviewActive, active: hasActiveSuperEvent(),
    ui: ["ui-hidden", "super-event-ui-hidden", "panel-collapsed", "paused", "fall-active"].map(c => root.classList.contains(c)),
    night: nightModeToggle.checked, size: duckPool.length, settings: { ...state },
    finds: Object.fromEntries(Object.entries(localStorage).filter(([key]) => key.startsWith("cozysite.ducks."))),
  };
}

async function restored(page, before, timeout = 5000) {
  await page.waitForFunction(() => !hasActiveSuperEvent() && !document.querySelector("#fallEvent[open]") &&
    document.querySelector("#fallPreview:enabled"), null, { timeout });
  assert(await page.isVisible("#fallPreview"));
  assert.deepEqual(await page.evaluate(scene), before);
}

async function play(page, interrupt) {
  const before = await page.evaluate(scene);
  const start = Date.now();
  await page.click("#fallPreview");
  await page.waitForSelector("dialog#fallEvent[open] canvas.fall-view");
  assert(await page.evaluate(() => isRainPaused() && hasActiveSuperEvent() &&
    document.querySelector("#fallEvent").matches(":modal") && document.querySelector("#fallPreview").disabled));
  if (interrupt) await interrupt();
  await restored(page, before, interrupt ? 5000 : 20000);
  if (!interrupt) assert(Date.now() - start > 5000, "Flight ended prematurely");
}

async function check(browser) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 },
    hasTouch: true, reducedMotion: "no-preference" });
  const errors = [], inputs = new Set();
  page.on("pageerror", e => errors.push(e.message));
  page.on("request", r => {
    const path = new URL(r.url()).pathname;
    if (path.startsWith("/fall-") || path.includes("/duck_back.")) inputs.add(path);
  });
  await page.goto(home, { waitUntil: "networkidle" });
  assert(!await page.isVisible("#fallPreview"));
  await page.evaluate(() => localStorage.setItem("cozysite.ducks.classic", "7"));
  await page.goto(preview, { waitUntil: "networkidle" });
  assert.deepEqual([...inputs], [], "Flight assets were fetched before the event");
  await play(page);
  for (const resource of resources) assert(inputs.has(resource), "Missing " + resource);
  await play(page, () => page.keyboard.press("Escape"));
  await page.click("#panelToggle");
  assert(!await page.isVisible("#fallPreview"));
  await page.click("#closePanel");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.click(".theme-switch");
  await page.click("#pauseToggle");
  assert(await page.evaluate(() => isRainPaused() && nightModeToggle.checked));
  await play(page, () => page.touchscreen.tap(195, 422));
  await page.click("#pauseToggle");
  await play(page, () => page.evaluate(() => {
    // Headless Chromium can keep both tabs visible. Exercise the real
    // visibility handlers without depending on the host's window manager.
    for (const hidden of [true, false]) {
      Object.defineProperty(document, "hidden", { configurable: true, value: hidden });
      Object.defineProperty(document, "visibilityState", { configurable: true, value: hidden ? "hidden" : "visible" });
      document.dispatchEvent(new Event("visibilitychange"));
    }
    delete document.hidden;
    delete document.visibilityState;
  }));
  assert.deepEqual(errors, []);
  await page.close();
}

async function natural(browser) {
  const page = await browser.newPage({ reducedMotion: "no-preference" });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto(home, { waitUntil: "networkidle" });
  await page.click("#panelToggle");
  await page.fill("#countNumber", "1000");
  await page.press("#countNumber", "Tab");
  await page.click("#closePanel");
  await page.waitForFunction(() => duckPool.length === 1000);
  const before = await page.evaluate(scene);
  // Select the ordinary event path without advancing the visitor's timers.
  assert(await page.evaluate(() => {
    const random = Math.random;
    Math.random = () => (SUPER_EVENT_TYPES.indexOf("fall") + .5) / SUPER_EVENT_TYPES.length;
    try { return startSuperEvent(); }
    finally { Math.random = random; }
  }));
  await page.waitForSelector("#fallEvent[open]");
  assert(await page.evaluate(() => !eventPreviewActive && isRainPaused() && !startSuperEvent()));
  // Stay above the mobile breakpoint, where the normal limit drops to 400.
  await page.setViewportSize({ width: 1024, height: 580 });
  await page.waitForFunction(() => document.querySelector(".fall-view")?.width === 1024);
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !hasActiveSuperEvent());
  assert.deepEqual(await page.evaluate(scene), before);
  assert.deepEqual(errors, []);
  await page.close();
}

async function retry(browser) {
  const page = await browser.newPage({ reducedMotion: "no-preference" });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  const back = /\/duck_back\.(webp|png)(\?|$)/;
  await page.route(back, route => route.abort());
  await page.goto(preview, { waitUntil: "networkidle" });
  const before = await page.evaluate(scene);
  await Promise.all([page.waitForRequest(back), page.click("#fallPreview")]);
  await restored(page, before);
  assert.equal(await page.textContent("#fallPreview"), await page.evaluate(() => t("retry")));
  await page.unroute(back);
  await play(page, () => page.keyboard.press("Escape"));
  assert.deepEqual(errors, []);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    await check(browser);
    await natural(browser);
    await retry(browser);
    console.log("Flight lazy loading, completion, pause, Escape, touch, tab switch, 1000 ducks, resize and retry passed.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
