// With tools/preview.cjs running: node tools/check-game.cjs 8175
// Inspect private state only in this isolated browser. No production test hooks.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { chromium } = require("playwright");

const source = readFileSync(join(__dirname, "..", "game.js"), "utf8");
const gameScript = source.replace(/\}\)\(\);\s*$/, `
  window.inspectGame = () => ({ sprites, board, covers, makeSprite, width, height, size,
    flock, target, phase, remaining, move, paint, topDuckAt, pointerHit, recentFrames, speed,
    separateNeighbours, resizeBoard, choose, setTime: ms => { remaining = ms; lastTick = performance.now(); },
    round: hits => { score = hits * POINTS; populateBoard(); resizeBoard(); paint(); } });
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
    const gaps = [duck.vx ? minX : minX + size * (sprite.left - .5),
      duck.vy ? minY : minY + size * (sprite.top - .5),
      travelX + (duck.vx ? 0 : size * sprite.width) - width,
      travelY + (duck.vy ? 0 : size * sprite.height) - height];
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

function verifyLanes(unlocked) {
  const { round, speed, width, height } = inspectGame();
  const expectedSpeed = speed * (matchMedia("(prefers-reduced-motion: reduce)").matches ? .28 : 1);
  const step = (delta, span) => delta - Math.round(delta / span) * span;
  let count = 0;
  for (const n of [0, 1, 2, 4, 6, 7, 8, 9, 12, 15, 16, 20, 100]) {
    round(n);
    const { flock, target, move } = inspectGame();
    const keys = new Set(flock.map(d => d.key));
    if (flock.length < count || (n < 10 && flock.length === count)) throw Error("Flock growth");
    if (flock.filter(d => d.key === target.key).length !== 1) throw Error("Ambiguous target");
    if (keys.has("duck") && keys.has("squint_duck")) throw Error("Similar expressions");
    if (keys.has("shaker_duck") && keys.has("spezi_duck")) throw Error("Similar drinks");
    if (n >= 6 && keys.size !== (unlocked ? 4 : 3)) throw Error("Unexpected group size");
    if (!unlocked && (keys.has("spezi_duck") || keys.has("shaker_duck"))) throw Error("Spoiler");
    count = flock.length;
    const diagonals = flock.filter(d => d.vx && d.vy);
    const share = n < 8 ? 0 : Math.min(.5, (n - 6) / 20);
    if (diagonals.length !== Math.round(count * share)) throw Error("Diagonal progression at " + n);
    const slopes = new Set(diagonals.map(d => Math.sign(d.vx * d.vy)));
    if (n >= 8 && slopes.size !== 2) throw Error("Expected both diagonal directions");
    const angles = new Set(diagonals.map(d => Math.round(Math.atan(Math.abs(d.vy / d.vx)) * 180 / Math.PI)));
    if (n >= 12 && ![30, 45, 60].every(a => angles.has(a))) throw Error("Missing inclinations");
    const before = flock.map(d => [d, d.cx, d.cy, d.vx, d.vy]);
    move(80);
    for (const [duck, x, y, vx, vy] of before) {
      const dx = step(duck.cx - x, width), dy = step(duck.cy - y, height);
      if (Math.abs(Math.hypot(dx, dy) - expectedSpeed * .08) > 1e-6 ||
          Math.abs(dx - vx * expectedSpeed * .08) > 1e-6 || Math.abs(dy - vy * expectedSpeed * .08) > 1e-6 ||
          duck.vx !== vx || duck.vy !== vy) throw Error("Lane or speed changed");
    }
  }
  round(0);
}

function verifySeams() {
  const { round, width, height, speed, board, move, paint, topDuckAt, pointerHit, recentFrames } = inspectGame();
  const ctx = board.getContext("2d");
  for (const vertical of [false, true]) {
    round(vertical ? 4 : 0);
    const { target, flock } = inspectGame();
    for (const duck of flock) duck.x = duck.y = .5;
    for (const sign of [-1, 1]) {
      const axis = vertical ? "y" : "x";
      const span = vertical ? height : width;
      target["v" + axis] = sign;
      target[axis] = sign < 0 ? .001 : .999;
      move(50);
      const expected = sign < 0 ? 1.001 - speed * .05 / span : speed * .05 / span - .001;
      if (Math.abs(target[axis] - expected) > 1e-8 || target["v" + axis] !== sign) throw Error("Lost overshoot");
      target[axis] = 0;
      move(0);
      recentFrames.length = 0;
      paint();
      for (const edge of [4, span - 4]) {
        const x = vertical ? target.cx : edge, y = vertical ? edge : target.cy;
        const alpha = ctx.getImageData(x * board.width / width, y * board.height / height, 1, 1).data[3];
        if (!alpha || topDuckAt(x, y) !== target || pointerHit(x, y, true) !== target) throw Error("Missing seam");
      }
      target[axis] = .5;
      move(0);
      // The two GPU readbacks above can take longer than the 100 ms tap
      // window. Give the painted frame a known age for each assertion.
      const previous = recentFrames.at(-1);
      const hit = () => pointerHit(vertical ? target.cx : span - 4, vertical ? span - 4 : target.cy, false);
      previous.time = performance.now() - 25;
      if (hit() !== target) throw Error("No grace period at opposite edge");
      previous.time -= 200;
      if (hit() === target) throw Error("Expired tap accepted at opposite edge");
    }
  }
  // A diagonal can cross two edges in the same frame. All four visible
  // fragments must be clickable and the movement must keep its overshoot.
  round(12);
  const { target, flock, resizeBoard } = inspectGame();
  for (const duck of flock) duck.x = duck.y = .5;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    target.vx = sx * Math.SQRT1_2;
    target.vy = sy * Math.SQRT1_2;
    target.x = target.y = 0;
    resizeBoard();
    paint();
    for (const x of [9, width - 9]) for (const y of [9, height - 9]) {
      const alpha = ctx.getImageData(x * board.width / width, y * board.height / height, 1, 1).data[3];
      if (!alpha || topDuckAt(x, y) !== target || pointerHit(x, y, true) !== target) throw Error("Corner fragment");
    }
    target.x = sx > 0 ? 1 - 1 / width : 1 / width;
    target.y = sy > 0 ? 1 - 1 / height : 1 / height;
    move(80);
    const past = speed * .08 * Math.SQRT1_2 - 1;
    if (Math.abs(target.cx - (sx > 0 ? past : width - past)) > 1e-6 ||
        Math.abs(target.cy - (sy > 0 ? past : height - past)) > 1e-6) throw Error("Corner wrap");
  }
  round(0);
}

function overlap() {
  const { board, flock, target, width, height, size, recentFrames, move, paint, topDuckAt, pointerHit, covers } = inspectGame();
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
  inspectGame().separateNeighbours();
  if (topDuckAt(cx, cy) !== target) throw Error("Permanent cover");
  flock.unshift(flock.pop());
  if (topDuckAt(cx, cy) === target) throw Error("Expected an overlap");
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
  await page.evaluate(() => delayed.splice(0, 4).forEach(resolve => resolve()));
  assert.equal(await page.isDisabled("#gameStart"), true);
  await page.click("#gameClose");
  await page.waitForFunction(() => inspectGame().phase === "closed");
  await page.evaluate(() => { delayed.forEach(resolve => resolve()); window.delayed = null; });
  await page.click("#gameToggle");
  await page.waitForFunction(() => inspectGame().phase === "error");
  assert.equal(failed.length, 2);
  assert.equal(await page.evaluate(() => inspectGame().sprites.size), 3);
  assert.equal(await page.textContent("#gameStart"), "Erneut versuchen");
  await page.click("#gameStart");
  await page.waitForFunction(() => inspectGame().sprites.size === 4);
  assert.deepEqual(await page.evaluate(() => loads.slice(4)), ["squint_duck"]);
  assert.deepEqual(await page.evaluate(() => loads.slice(0, 4).sort()),
    ["bread_duck", "duck", "glasses_duck", "squint_duck"]);
  assert.equal(await page.locator("#gameIntro img").evaluateAll(images =>
    images.some(img => /shaker|spezi|sign_duck|real_duck/.test(img.src))), false);
  await page.click("#gameStart");
  await page.evaluate(verifyGeometry);
  await page.evaluate(verifyLanes, false);
  await page.evaluate(verifySeams);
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
  await page.evaluate(verifyLanes, false);
  await page.evaluate(verifySeams);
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

  await page.evaluate(() => {
    duckAlbum.collect("duck", 100, 100);
    duckAlbum.collect("shaker_duck", 100, 100);
    duckAlbum.collect("spezi_duck", 100, 100);
  });
  await page.click("#gameToggle");
  await page.waitForFunction(() => inspectGame().sprites.size === 6);
  await page.click("#gameStart");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(verifyLanes, true);
  await page.evaluate(() => {
    const { flock, target, paint, move, board, width } = inspectGame();
    target.x = 0;
    target.y = .5;
    move(0);
    paint();
    const before = flock.map(d => [d.cx, d.cy]);
    const rect = board.getBoundingClientRect();
    board.dispatchEvent(new PointerEvent("pointerdown", {
      clientX: rect.left + width - 6, clientY: rect.top + target.cy, isPrimary: true, pointerType: "touch",
    }));
    if (inspectGame().phase !== "found" ||
        flock.some((d, i) => d.cx !== before[i][0] || d.cy !== before[i][1])) throw Error("Wrapped tap must freeze");
    const feedback = document.getElementById("gameFeedback").getBoundingClientRect();
    if (feedback.x < rect.left + width / 2) throw Error("Feedback on wrong side");
  });
  await page.click("#gameExit");
  await page.waitForFunction(() => inspectGame().phase === "closed");
  await page.click("#gameToggle");
  await page.click('[name=duration][value="10"]');
  assert.match(await page.textContent("#gameMessage"), /50/);
  await page.click("#gameStart");
  await page.evaluate(() => {
    const { round, choose, setTime, remaining } = inspectGame();
    if (!(remaining > 8000 && remaining <= 10000)) throw Error("Sprint start");
    for (const hits of [0, 1, 2]) {
      round(hits);
      if (inspectGame().flock.some(d => !!(d.vx || d.vy) !== (hits >= 2))) throw Error("Warm-up");
    }
    setTime(11000);
    choose(inspectGame().target);
    if (Math.abs(inspectGame().remaining - 16000) > 100) throw Error("Sprint time bonus");
  });
  await page.waitForFunction(() => inspectGame().phase === "playing");
  await page.evaluate(() => {
    const { choose, setTime, target } = inspectGame();
    setTime(49000);
    choose(target);
    if (inspectGame().remaining !== 50000) throw Error("Sprint time cap");
  });
  await page.waitForFunction(() => inspectGame().phase === "playing");
  await page.evaluate(() => {
    const { choose, setTime, target, flock } = inspectGame();
    const wrong = flock.find(duck => duck !== target);
    setTime(15000);
    choose(wrong);
    if (Math.abs(inspectGame().remaining - 5000) > 100) throw Error("Sprint penalty");
    choose(wrong);
    if (inspectGame().phase !== "expired") throw Error("Sprint expired");
  });
  await page.waitForFunction(() => inspectGame().phase === "finished");
  assert.equal(await page.textContent("#gameResult"), "Punkte · 400");
  await page.click('[name=duration][value="45"]');
  assert.doesNotMatch(await page.textContent("#gameMessage"), /50/);
  await page.click("#gameClose");
  await page.waitForFunction(() => inspectGame().phase === "closed");
  for (const [mode, first] of [["normal", 7], ["hard", 4]]) {
    await page.click("#gameToggle");
    await page.click('[name=difficulty][value="' + mode + '"]');
    await page.click("#gameStart");
    await page.evaluate(first => {
      for (const n of [first - 1, first]) {
        inspectGame().round(n - 1);
        const diagonal = inspectGame().flock.some(d => d.vx && d.vy);
        if (diagonal !== (n === first)) throw Error("Diagonal start at " + n);
      }
    }, first);
    await page.click("#gameExit");
    await page.waitForFunction(() => inspectGame().phase === "closed");
  }
  for (const [width, height] of [[320,568], [568,320]]) {
    await page.setViewportSize({ width, height });
    for (const lang of ["de", "fr", "es", "en"]) {
      await page.selectOption("#languagePicker", lang);
      await page.click("#gameToggle");
      for (const value of ["10","45"]) {
        await page.click('[name=duration][value="' + value + '"]');
        const info = await page.evaluate(() => ({
          text: document.getElementById("gameMessage").textContent,
          width: game.scrollWidth - game.clientWidth, height: game.scrollHeight - game.clientHeight,
        }));
        assert(info.width <= 1 && info.height <= 1, JSON.stringify({ width, height, lang, value, info }));
        assert.equal(info.text.includes("50"), value === "10");
      }
      await page.click("#gameClose");
      await page.waitForFunction(() => inspectGame().phase === "closed");
    }
  }
}

async function main() {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 2, locale: "de-DE", hasTouch: true, reducedMotion: "no-preference" });
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.setDefaultTimeout(7500);
    await check(page);
    assert.deepEqual(errors, []);
    console.log("Lanes, diagonals, speed, corners, seams, timers, spoilers, touch, mouse, keyboard, resize, masks and retry passed.");
  } finally { await browser.close(); }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
