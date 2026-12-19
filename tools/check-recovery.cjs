// Check the real page in a temporary Chrome profile. All failures below
// are injected locally, without changing user data or network settings.
// node tools/check-recovery.cjs 8177 [--cpu]
"use strict";
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const port = Number(process.argv[2] || 8177);
const software = process.argv.includes("--cpu");
const url = "http://127.0.0.1:" + port + "/?glow=browser";

async function fallback(browser) {
  // Keep the first request at 256 even for the largest random foreground
  // duck (76 × 1.75). Only the explicit upgrade below should request 512.
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.75 });
  const errors = [], originals = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("request", r => {
    if (r.url().includes("/non_glowing_version/") && r.url().includes(".png")) originals.push(r.url());
  });
  // An old browser, a missing generated WebP, or an interrupted upgrade.
  await page.route(/\/images\/ducks\/web\/\d+\/duck\.webp/, r => r.abort());
  await page.addInitScript(() => {
    window.createImageBitmap = async () => { throw Error("ImageBitmap unavailable"); };
  });
  await page.goto(url, {waitUntil:"networkidle"});
  const result = await page.evaluate(async () => {
    setRainPaused(true);
    const base = NON_GLOWING_ASSET_SET.base;
    const small = NON_GLOWING_ASSET_SET.byKey.bread_duck;
    await artStore.ensure(base, 256);
    await artStore.ensure(small, 128);
    const original = base.image;
    await artStore.ensure(base, 512);
    const d = duckPool[0];
    const pose = getDuckVisualState(d, performance.now());
    return {
      png: original instanceof HTMLCanvasElement,
      width: original?.width,
      retained: base.image === original,
      failedSize: base.failedSize,
      fallback: small.image instanceof HTMLImageElement && small.image.naturalWidth,
      hit: isDuckPointHit(d, pose.left + pose.size/2, pose.top + pose.displayHeight/2),
      active: artStore.stats().active,
    };
  });
  assert.equal(originals.length, 1, "An unsuccessful upgrade must not re-download the PNG");
  assert.deepEqual(result, { png:true, width:256, retained:true, failedSize:512, fallback:128, hit:true, active:0 });
  assert.deepEqual(errors, []);
  console.log("PNG fallback, failed high-resolution upgrade and unavailable ImageBitmap checked.");
  await page.close();
}

async function switchRenderer(browser) {
  const page = await browser.newPage({ viewport:{width:1366,height:768} });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.setDefaultTimeout(7500);
  await page.goto(url, {waitUntil:"networkidle"});
  await page.evaluate(() => {
    setRainPaused(true);
    state.count = 300;
    selectLight("#15c1ab");
    renderDucks(true);
  });
  await page.waitForFunction(() => !resizeRainSurface && !duckRenderLoopFrame && !artStore.stats().active);
  const mode = await page.evaluate(() => {
    if (!rainRenderer) return "2D";
    const gl = duckBatch.getContext("webgl2");
    const extension = gl.getExtension("WEBGL_lose_context");
    if (!extension) return "no extension";
    extension.loseContext();
    return "lost";
  });
  if (mode === "lost") await page.waitForFunction(() => !rainRenderer && duckBatch.hidden && !duckRenderLoopFrame);
  if (mode !== "no extension") {
    const after = await page.evaluate(() => ({
      color: duckPool[0].asset.image.color, count: duckPool.length, paused: isRainPaused(),
      ink: duckContext.getImageData(0,0,duckRain.width,duckRain.height).data.some(value => value > 0),
    }));
    assert.deepEqual(after, { color:"#15c1ab", count:300, paused:true, ink:true });
  }
  await page.evaluate(() => {
    state.count = 15;
    renderDucks(true);
    setRainPaused(false);
  });
  await page.waitForFunction(() => !isRainPaused() && duckBatch.hidden && duckBatch.width === 1 && duckRain.width > 1);
  assert.deepEqual(errors, []);
  console.log(mode === "lost" ? "Lost WebGL context recovered in 2D with light, pause and flock intact."
    : "Renderer switching tested without injected context loss (" + mode + ").");
  await page.close();
}

(async () => {
  const browser = await chromium.launch({channel:"chrome", args:software ? ["--disable-gpu"] : []});
  try {
    await fallback(browser);
    await switchRenderer(browser);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
