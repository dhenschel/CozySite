// With tools/preview.cjs running: node tools/check-game.cjs 8175
// Inspect private state only in this isolated browser. No production test hooks.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { chromium } = require("playwright");

const source = readFileSync(join(__dirname, "..", "game.js"), "utf8");
const gameScript = source.replace(/\}\)\(\);\s*$/, `
  window.inspectGame = () => ({ sprites, board, covers, makeSprite, width, height, size,
    flock, target, phase, remaining, move, paint, topDuckAt, pointerHit, recentFrames });
})();`);
assert.notEqual(gameScript, source);

function verifyGeometry() {
  const { sprites, makeSprite, covers, size, board, width, height, flock } = inspectGame();
  const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(4000000 / (width * height)));
  if (board.width !== Math.round(width * ratio) || board.height !== Math.round(height * ratio)) {
    throw Error("Backing store does not match the visible board");
  }
  for (const duck of flock) {
    const { minX, minY, travelX, travelY, sprite } = duck;
    const gaps = [minX + size * (sprite.left - .5), minY + size * (sprite.top - .5),
      travelX + size * sprite.width - width, travelY + size * sprite.height - height];
    if (gaps.some(gap => !(Math.abs(gap) < 1e-6))) throw Error("Visible boundary mismatch");
  }
  // Exercise both sides of word boundaries and the exact alpha threshold.
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const context = canvas.getContext("2d");
  const image = context.createImageData(256, 256);
  for (const i of [0, 31, 32, 63, 64, 255, 65535]) image.data[i * 4 + 3] = 64;
  image.data[30 * 4 + 3] = 63;
  context.putImageData(image, 0, 0);
  const offset = n => ((n + .5) / 256 - .5) * size;
  for (const sprite of [...sprites.values(), makeSprite(canvas)]) {
    if (sprite.mask.byteLength !== 8192) throw Error("Expected one bit per pixel");
    const data = sprite.source.getContext("2d").getImageData(0, 0, 256, 256).data;
    const duck = { sprite };
    let l = 256, t = 256, r = 0, b = 0;
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        const opaque = data[(y * 256 + x) * 4 + 3] >= 64;
        if (covers(duck, offset(x), offset(y)) !== opaque) throw Error("Alpha mismatch at " + [x, y]);
        if (!opaque) continue;
        l = Math.min(l, x); t = Math.min(t, y);
        r = Math.max(r, x + 1); b = Math.max(b, y + 1);
      }
    }
    if (sprite.left * 256 !== l || sprite.top * 256 !== t ||
        sprite.width * 256 !== r - l || sprite.height * 256 !== b - t) throw Error("Sprite bounds");
    if (covers(duck, offset(256), offset(0)) || covers(duck, offset(-1), offset(1))) throw Error("Row wrap");
  }
}

function overlap() {
  const { board, flock, target, width, height, size, recentFrames, move, paint, topDuckAt, pointerHit, covers } = inspectGame();
  target.x = 1; target.vx = 1;
  target.y = 0; target.vy = -1;
  move(12);
  if (target.x >= 1 || target.vx >= 0 || target.y <= 0 || target.vy <= 0) throw Error("Reflection");
  flock.splice(flock.indexOf(target), 1);
  flock.unshift(target);
  for (const duck of flock) {
    duck.vx = duck.vy = 0;
    duck.x = (width / 2 - duck.minX) / duck.travelX;
    duck.y = (height / 2 - duck.minY) / duck.travelY;
  }
  recentFrames.length = 0;
  move(0);
  paint();
  const { cx, cy } = target;
  if (topDuckAt(cx, cy) === target || pointerHit(cx, cy, true) !== target) throw Error("Covered target");
  // Only a finger may hit this far beyond the last opaque column.
  const edge = (target.sprite.left + target.sprite.width - .5 - .5 / 256) * size;
  const offset = n => ((n + .5) / 256 - .5) * size;
  let row = 0;
  while (row < 256 && !covers(target, edge, offset(row))) row++;
  const outside = cx + edge + Math.min(size * .12, 12);
  if (pointerHit(outside, cy + offset(row), true) !== target ||
      pointerHit(outside, cy + offset(row), false) === target) throw Error("Touch tolerance");
  target.cx += size;
  if (pointerHit(cx, cy, false) !== target) throw Error("Tap grace period");
  target.cx = cx;
  const rect = board.getBoundingClientRect();
  const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
  for (const [button, isPrimary] of [[2, true], [0, false]]) {
    board.dispatchEvent(new PointerEvent("pointerdown", { clientX: x, clientY: y, button, isPrimary }));
  }
  if (inspectGame().phase !== "playing") throw Error("Non-primary input accepted");
  return { x, y };
}

async function check(page) {
  const failed = [];
  await page.route("**/game.js*", route => route.fulfill({ contentType: "text/javascript", body: gameScript }));
  await page.route(/\/squint_duck\.(webp|png)(\?|$)/, route => {
    if (failed.length === 2) return route.continue();
    failed.push(new URL(route.request().url()).pathname);
    return route.abort();
  });
  await page.goto("http://127.0.0.1:" + Number(process.argv[2] || 8173) + "/", { waitUntil: "networkidle" });
  await page.evaluate(() => {
    setRainPaused(true);
    const load = loadDuckAsset;
    window.loads = [];
    window.delayed = [];
    loadDuckAsset = asset => {
      if (game.open && delayed) return new Promise(resolve => delayed.push(resolve));
      if (game.open) loads.push(asset.family);
      return load(asset);
    };
    const { board } = inspectGame();
    window.resizes = [];
    for (const axis of ["width", "height"]) {
      const { get, set } = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, axis);
      Object.defineProperty(board, axis, { get, set(value) {
        resizes.push([axis, this[axis], value]);
        set.call(this, value);
      } });
    }
  });
  // A slow previous request must not replace the reopened card with a
  // spurious error, or allow the new game to start before its images arrive.
  await page.click("#gameToggle");
  await page.click("#gameClose");
  await page.waitForFunction(() => inspectGame().phase === "closed");
  await page.click("#gameToggle");
  await page.evaluate(() => delayed.splice(0, 6).forEach(resolve => resolve()));
  assert.equal(await page.isDisabled("#gameStart"), true);
  await page.click("#gameClose");
  await page.waitForFunction(() => inspectGame().phase === "closed");
  await page.evaluate(() => { delayed.forEach(resolve => resolve()); window.delayed = null; });
  await page.click("#gameToggle");
  await page.waitForFunction(() => inspectGame().phase === "error");
  assert.equal(failed.length, 2);
  assert.equal(await page.evaluate(() => inspectGame().sprites.size), 5);
  assert.equal(await page.textContent("#gameStart"), "Nochmal");
  await page.click("#gameStart");
  await page.waitForFunction(() => inspectGame().sprites.size === 6);
  assert.deepEqual(await page.evaluate(() => loads.slice(6)), ["squint_duck"]);
  await page.click("#gameStart");
  await page.evaluate(verifyGeometry);
  const initial = await page.evaluate(() => resizes.length);
  const { x, y } = await page.evaluate(overlap);
  await page.touchscreen.tap(x, y);
  assert.equal(await page.textContent("#gameScore"), "100");
  await page.waitForFunction(() => inspectGame().phase === "playing");
  await page.keyboard.press("ArrowRight");
  const before = await page.evaluate(() => inspectGame().remaining);
  await page.keyboard.press("Enter");
  assert(await page.evaluate(() => inspectGame().remaining) <= before - 5000);
  await page.click("#gamePause");
  await page.click("#gameStart");
  assert.equal(await page.evaluate(() => resizes.length), initial);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => inspectGame().width < 400);
  await page.evaluate(verifyGeometry);
  await page.click("#gameExit");
  await page.waitForFunction(() => inspectGame().phase === "closed");
  assert.equal(await page.evaluate(() => {
    // Evict the shared rain images without actually waiting for their timeout.
    for (let i = 0; i < 120; i++) { artStore.begin(); artStore.end(performance.now() + 60000); }
    if (VISION_EVENT_SQUINT_ASSET.image) throw Error("Image was not evicted");
    loads.length = 0;
    gameToggle.click();
    return loads.length;
  }), 0);
  await page.click("#gameStart");
  await page.evaluate(verifyGeometry);
  const click = await page.evaluate(overlap);
  await page.mouse.click(click.x, click.y);
  assert.equal(await page.textContent("#gameScore"), "100");
  await page.click("#gameExit");
  await page.waitForFunction(() => inspectGame().phase === "closed");
  assert.deepEqual(await page.evaluate(() => resizes.filter(([, old, next]) => old === next)), []);
}

async function main() {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 2, locale: "de-DE", hasTouch: true });
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.setDefaultTimeout(7500);
    await check(page);
    assert.deepEqual(errors, []);
    console.log("6 masks (48 KiB), geometry, touch, mouse, keyboard, resize, retry and reuse passed.");
  } finally { await browser.close(); }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
