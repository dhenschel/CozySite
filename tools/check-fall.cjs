// node tools/check-fall.cjs 8178
// All storage, input and failed downloads are confined to temporary Chrome contexts.
"use strict";
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const home = "http://127.0.0.1:" + Number(process.argv[2] || 8178) + "/";
const preview = home + "?event=fall";
const front = "/images/ducks/web/512/duck.webp";
const fallback = "/images/ducks/non_glowing_version/duck.png";
const rear = "/images/ducks/web/back_version/duck_back_wings_up.webp";
const resources = ["/fall-event.js", "/fall-wings.js", "/fall-landscape.js", front, rear];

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

async function intro(page, before) {
  await page.waitForSelector("dialog#fallEvent[open] canvas.fall-view");
  assert(await page.evaluate(paused => hasActiveSuperEvent() && isRainPaused() === paused &&
    document.querySelector("#fallEvent").matches(":modal") &&
    !root.matches(".fall-active, .super-event-active"), before.paused));
}

async function afterClick(page) {
  await page.waitForFunction(() => root.matches(".fall-active.super-event-active") && isRainPaused(),
    null, { timeout: 5000 });
}

async function play(page, interrupt) {
  const before = await page.evaluate(scene);
  const start = Date.now();
  await page.click("#fallPreview");
  await intro(page, before);
  assert(await page.isDisabled("#fallPreview"));
  if (!interrupt) {
    // Sample the pointer approach while the original scene is still moving.
    // A thumbnail avoids a full-size readback and tolerates a cursor or a
    // fallback duck anywhere on the overlay.
    const sample = await page.evaluate(async () => {
      const positions = duckPool.map(duck => duck.visual.top);
      const start = performance.now();
      while (performance.now() - start < 550) await new Promise(requestAnimationFrame);
      const canvas = document.createElement("canvas");
      canvas.width = 16;
      canvas.height = 9;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(document.querySelector(".fall-view"), 0, 0, 16, 9);
      const pixels = ctx.getImageData(0, 0, 16, 9).data;
      let clear = 0;
      for (let i = 3; i < pixels.length; i += 4) if (pixels[i] === 0) clear++;
      return { clear, moving: duckPool.some((duck, i) => duck.visual.top !== positions[i]) };
    });
    assert(sample.clear >= 100, "Pointer approach dimmed the rain");
    assert(sample.moving, "Rain froze before the simulated click");
  }
  // Escape can cancel the approach. Also exercise a complete flight and
  // cancellation after the simulated click, including a pre-paused scene.
  if (!interrupt || before.paused) await afterClick(page);
  if (!interrupt) {
    // Measure the opaque hold itself, independently of the two fades and
    // the time spent loading. Sample a single pixel in the foreground.
    await page.waitForSelector("#fallEvent .fall-world:visible");
    // Selector retries can miss the first few hundred milliseconds of the hold.
    await page.waitForFunction(() => document.querySelector("#fallEvent .fall-world")?.hidden,
      null, { polling: "raf", timeout: 15000 });
    const hold = await page.evaluate(async () => {
      const ctx = document.querySelector(".fall-view").getContext("2d");
      const start = performance.now();
      while (performance.now() - start < 1600) {
        const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
        if (a < 255 || Math.max(r, g, b) > 20) break;
        await new Promise(resolve => setTimeout(resolve, 40));
      }
      return performance.now() - start;
    });
    assert(hold > 780 && hold < 1300, "Expected a one-second blackout, measured " + hold + " ms");
  }
  if (interrupt) await interrupt();
  await restored(page, before, interrupt ? 5000 : 20000);
  if (!interrupt) assert(Date.now() - start > 10000, "Flight ended prematurely");
}

async function check(browser) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 },
    hasTouch: true, reducedMotion: "no-preference" });
  const errors = [], inputs = new Set();
  let frontLoads = 0;
  page.on("pageerror", e => errors.push(e.message));
  page.on("request", r => {
    const path = new URL(r.url()).pathname;
    if (path === front) frontLoads++;
    if (path.startsWith("/fall-") || path.includes("/duck_back") || path === front || path === fallback) inputs.add(path);
  });
  await page.goto(home, { waitUntil: "networkidle" });
  assert(!await page.isVisible("#fallPreview"));
  await page.evaluate(() => localStorage.setItem("cozysite.ducks.classic", "7"));
  await page.goto(preview, { waitUntil: "networkidle" });
  assert.deepEqual([...inputs], [], "Flight assets were fetched before the event");
  await play(page);
  assert.deepEqual(inputs, new Set(resources), "Unexpected flight assets");
  await play(page, () => page.keyboard.press("Escape"));
  assert.equal(frontLoads, 1, "The next flight should reuse the rain's large duck");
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

async function localMenu(browser) {
  const page = await browser.newPage({ reducedMotion: "reduce", hasTouch: true, viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(7500);
  const menu = page.getByRole("dialog", { name: "Lokale Vorschau" });
  const toggle = page.locator("#panelToggle"), title = page.locator("#panelTitle");
  await page.goto(home, { waitUntil: "networkidle" });
  // The tap opening settings must not count towards the heading gesture.
  await toggle.tap();
  for (let i = 0; i < 7; i++) await title.tap();
  assert.equal(await menu.count(), 0);
  await title.tap();
  await menu.waitFor();
  await page.keyboard.press("Escape");
  await menu.waitFor({ state: "detached" });

  // Holding a key is a single press, even when the OS auto-repeats it.
  await toggle.focus();
  for (let i = 0; i < 8; i++) await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  assert.equal(await toggle.getAttribute("aria-expanded"), "true");
  assert.equal(await menu.count(), 0);
  for (let i = 0; i < 8; i++) await title.locator("button").press("Space");
  await menu.waitFor();
  assert.deepEqual(await menu.locator("select option").evaluateAll(opts => opts.map(o => o.value)),
    await page.evaluate(() => [...SPECIAL_DUCKS, ...CHRISTMAS_DUCKS].map(d => d.family)));
  await menu.locator("select").selectOption("back_duck");
  await menu.getByText("Ente zeigen").tap();
  await page.waitForFunction(() => visitors[0]?.visual.size && visitors[0].asset.image);
  const { left, top, size, displayHeight } = await page.evaluate(() => visitors[0].visual);
  await page.touchscreen.tap(left + size / 2, top + displayHeight / 2);
  assert(await page.evaluate(() => isRainPaused() && foregroundDucks.has(visitors[0]) &&
    visitors[0].familyKey === "back_duck" && !localStorage.getItem("cozysite.ducks.ruecken")));
  await page.click("#pauseToggle");
  for (let i = 0; i < 7; i++) await toggle.tap();
  assert.equal(await menu.count(), 0);
  await toggle.tap();
  await menu.getByText("Du bist toll").click();
  await page.waitForFunction(() => eventPreviewActive && superSignDuck?.preview);

  // Serve this checkout under a non-loopback origin, entirely inside the test.
  await page.route("https://cozy.invalid/**", async route => {
    const path = new URL(route.request().url()).pathname;
    await route.fulfill({ response: await page.request.get(home + path.slice(1)) });
  });
  await page.goto("https://cozy.invalid/?event=fall&glow=file", { waitUntil: "networkidle" });
  await toggle.click({ clickCount: 8 });
  await toggle.click();
  await title.click({ clickCount: 8 });
  assert.equal(await title.locator("button").count(), 0);
  assert(await page.evaluate(() => !fallPreview && !glowTrial && !startSuperEvent(true, "fall") &&
    !performance.getEntriesByType("resource").some(r => r.name.includes("preview-menu.js"))));
  assert.equal(await menu.count(), 0);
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
  await intro(page, before);
  assert(await page.evaluate(() => !eventPreviewActive && !startSuperEvent()));
  await afterClick(page);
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
  // The close-up shares its loader with the rain. A failed upgrade falls
  // back to the existing small image, so also simulate a cold-start failure.
  const closeUp = url => url.pathname === front || url.pathname === fallback ||
    url.pathname === "/images/ducks/web/256/duck.webp";
  const failed = [];
  await page.route(closeUp, route => {
    failed.push(new URL(route.request().url()).pathname);
    return route.abort();
  });
  await page.goto(preview, { waitUntil: "networkidle" });
  const before = await page.evaluate(scene);
  failed.length = 0;
  await page.click("#fallPreview");
  await restored(page, before);
  // The running rain may also retry its 256px copy after a failed upgrade.
  assert.equal(failed.filter(path => path === front).length, 1);
  assert(failed.includes(fallback));
  assert.equal(await page.textContent("#fallPreview"), await page.evaluate(() => t("retry")));
  await page.unroute(closeUp);
  // A missing rear image uses a local raised-wing silhouette.
  await page.route(url => url.pathname === rear, route => route.abort());
  await play(page, async () => {
    await page.waitForSelector("#fallEvent .fall-world:visible");
    await page.keyboard.press("Escape");
  });
  assert.deepEqual(errors, []);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    await localMenu(browser);
    await check(browser);
    await natural(browser);
    await retry(browser);
    console.log("Flight lazy loading, transparent moving intro, pause on click, completion, Escape, touch, tab switch, 1000 ducks, resize and retry passed.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
