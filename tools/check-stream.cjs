// Load separate, uniquely encoded WebPs through the real catalogue and rain.
// Local Playwright routing replaces only synthetic entries and their images.
// node tools/check-stream.cjs 8177 [300|1000] [--cpu] [--motion]
// Add --sheets for 4×4 WebP sheets, --delay for 60ms before each
// response, --missing to simulate one unavailable sheet, or --repeat
// to grow and shrink the same page four times without reloading it.
"use strict";
const { chromium } = require("playwright");
const { readFile } = require("node:fs/promises");
const { join } = require("node:path");
const assert = require("node:assert/strict");
const sharp = require("sharp");
const port = Number(process.argv[2] || 8177);
const count = Number(process.argv[3] || 300);
assert([300, 1000].includes(count));
const root = join(__dirname, "..");
const software = process.argv.includes("--cpu");
const missing = process.argv.includes("--missing");
const pack = missing || process.argv.includes("--sheets");
const delayMs = process.argv.includes("--delay") ? 60 : 0;
const wait = () => delayMs ? new Promise(resolve => setTimeout(resolve,delayMs)) : null;
const family = i => "loadtest" + i + "_duck";

async function bodies() {
  const { data, info } = await sharp(join(root, "images/ducks/web/96/duck.webp"))
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const result = [];
  const sheets = new Map(), index = [], tiles = [];
  for (let i = 0; i < count; i++) {
    // Coloured pixel patches make the compressed files distinct. No catalogue artwork is changed.
    for (let bit = 0; bit < 10; bit++) {
      const value = (i >> bit) & 1;
      for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) {
        const pos = ((60 + 6 * (bit > 4) + y) * 96 + 34 + 6 * (bit % 5) + x) * 4;
        data[pos] = value ? 255 : 65;
        data[pos + 1] = 155;
        data[pos + 2] = value ? 25 : 250;
      }
    }
    result.push(await sharp(data, {raw: info}).webp({quality: 88, alphaQuality: 100, effort: 2}).toBuffer());
    if (pack) {
      tiles.push({input:Buffer.from(data), raw:info, left:i % 4 * 96, top:(i % 16 >> 2) * 96});
      if (tiles.length < 16) continue;
      const key = sheets.size.toString(16).padStart(16, "0");
      sheets.set(key, await sharp({create:{width:384,height:384,channels:4,background:"#0000"}})
        .composite(tiles).webp({quality:88,alphaQuality:100,effort:2}).toBuffer());
      index.push({key, families:Array.from({length:16}, (_, n) => family(i - 15 + n))});
      tiles.length = 0;
    }
  }
  assert.equal(new Set(result.map(file => file.toString("base64"))).size, count);
  return {files:result,sheets,index};
}

async function run(browser, {files,sheets,index}) {
  const page = await browser.newPage({viewport: {width: 1366, height: 768}});
  const errors = [], reads = [];
  let bytes = 0;
  page.on("pageerror", e => errors.push(e.message));
  const catalog = await readFile(join(root, "catalog.js"), "utf8");
  const entries = Array.from({length: count}, (_, i) => ({
    family: family(i), id: "loadtest" + i, rarity: "rare",
    names: {de: "Ente", en: "Duck", es: "Pato", fr: "Canard"},
  }));
  const marker = "  // New ducks from tools/ducks.cjs";
  assert(catalog.includes(marker));
  const sheetIndex = /const DUCK_SHEETS\s*=/.test(catalog) ?
    "DUCK_SHEETS.splice(0, DUCK_SHEETS.length, ..." + JSON.stringify(index) + ");" :
    "const DUCK_SHEETS = " + JSON.stringify(index) + ";";
  await page.route("**/catalog.js?*", route => route.fulfill({ contentType: "text/javascript",
    body: catalog.replace(marker, () => entries.map(e => JSON.stringify(e) + ",").join("\n") + "\n" + marker)
      + "\n" + sheetIndex }));
  await page.route("**/images/ducks/web/sheets/*", async route => {
    const key = route.request().url().split("/").pop().split(".")[0];
    reads.push("sheet/" + key);
    await wait();
    if (!sheets.has(key) || (missing && key === index[0].key)) return route.fulfill({status:404});
    const body = sheets.get(key);
    bytes += body.length;
    await route.fulfill({contentType:"image/webp",body});
  });
  await page.route("**/images/ducks/web/*/loadtest*_duck.webp?*", async route => {
    const [, tier, n] = /\/(\d+)\/loadtest(\d+)_duck/.exec(route.request().url());
    reads.push(tier + "/" + n);
    bytes += files[n].length;
    await wait();
    await route.fulfill({contentType: "image/webp", body: files[n]});
  });
  await page.goto("http://127.0.0.1:" + port + "/?glow=browser", {waitUntil: "networkidle"});
  assert.equal(reads.length, 0, "Opening the page fetched the entire catalogue");
  const measure = round => page.evaluate(async ({ count, measureMotion, round }) => {
    let seed = 41 + round;
    Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    // A browser can satisfy an Image from an earlier round before the
    // request reaches Playwright. Count reloads by the application separately.
    const sources = [];
    const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
    Object.defineProperty(HTMLImageElement.prototype, "src", {
      ...src, set(url) {
        const path = new URL(url, location.href).pathname;
        const file = /\/web\/(\d+)\/loadtest(\d+)_duck\.webp$/.exec(path);
        const sheet = /\/web\/sheets\/(\w+)\.webp$/.exec(path);
        if (file) sources.push(file[1] + "/" + file[2]);
        if (sheet) sources.push("sheet/" + sheet[1]);
        src.set.call(this, url);
      },
    });
    const tick = () => new Promise(requestAnimationFrame);
    const start = performance.now();
    state.count = 1000;
    setRainPaused(true);
    renderDucks(true);
    for (const [i, duck] of duckPool.entries()) {
      const family = "loadtest" + i % count + "_duck";
      // These are copies of the ordinary duck. Use its eye placement too,
      // otherwise the rare-only test would silently skip all lid draws.
      DUCK_BY_FAMILY.get(family).eyes = DUCK_EYES.duck;
      // These catalogue visitors keep their own motif across recolours.
      // Ordinary rain always resolves to the visitor's chosen default.
      duck.spawnMode = "special";
      applyDuckAssetVariant(duck, family, duck.logicalSize, duck.spawnMode);
      setDuckPath(duck, Math.random() * innerWidth - duck.size / 2,
        Math.random() * innerHeight - duck.size / 2, innerHeight, 100);
      restartDuckAnimation(duck, start);
      duck.driftStart = 0;
    }
    const gl = rainRenderer && duckBatch.getContext("webgl2");
    const original = gl?.texSubImage3D;
    let uploads = 0, maxUploads = 0;
    if (gl) {
      gl.texSubImage3D = function (...args) { uploads++; return original.apply(this, args); };
    }
    const frames = [];
    let last = start, active = 0, first = null;
    const missing = () => duckPool.some(d => !d.asset.image);
    do {
      const now = await tick();
      if (first === null && duckPool.some(d => d.asset.image)) first = Math.round(now - start);
      active = Math.max(active, artStore.stats().active);
      maxUploads = Math.max(maxUploads, uploads);
      uploads = 0;
      frames.push(now - last);
      last = now;
      if (now - start > 45000) throw Error("Loading did not finish: " + JSON.stringify(artStore.stats()));
    } while (missing() || artStore.stats().active);
    const elapsed = Math.round(performance.now() - start);
    const memory = artStore.stats();
    await tick();
    const before = new Set(duckPool.map(d => d.asset.image.body));
    const profile = { cacheMs: 0, requests: 0, frameMs: 0 };
    const getSprite = getDuckSprite, paint = drawDuckRainFrame;
    getDuckSprite = (...args) => {
      const start = performance.now();
      const res = getSprite(...args);
      profile.requests++;
      profile.cacheMs += performance.now() - start;
      return res;
    };
    drawDuckRainFrame = now => {
      const start = performance.now();
      paint(now);
      profile.frameMs += performance.now() - start;
    };
    uploads = 0;
    const begin = performance.now();
    selectLight(round % 2 ? "#32c6ef" : "#ff925c");
    await tick();
    await tick();
    const tint = Math.round(performance.now() - begin);
    getDuckSprite = getSprite;
    drawDuckRainFrame = paint;
    profile.cacheMs = Math.round(profile.cacheMs);
    profile.frameMs = Math.round(profile.frameMs);
    const recolourUploads = uploads;
    const same = duckPool.every(d => before.has(d.asset.image.body));
    const max = Math.round(Math.max(...frames));
    const p95 = Math.round(frames.sort((a,b) => a-b)[Math.ceil(frames.length * .95)-1]);
    // Verify every motif, not just the number of decoded sources. This
    // also catches accidentally displaying a whole sheet in a DOM image.
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 96;
    const ctx = canvas.getContext("2d", {willReadFrequently:true});
    for (let i = 0; i < count; i++) {
      const body = duckPool[i].asset.body;
      if (body.url.includes("/sheets/") || body.image.width !== 96) throw Error("Invalid tile");
      ctx.clearRect(0,0,96,96);
      ctx.drawImage(body.image,0,0);
      const {data} = ctx.getImageData(34,60,30,12);
      for (let bit = 0; bit < 10; bit++) {
        const x = (bit % 5) * 6 + 2, y = 6 * (bit > 4) + 2;
        const pos = (x + 30 * y) * 4;
        if ((data[pos] > data[pos + 2]) !== !!(i & (1 << bit))) throw Error("Wrong motif " + i + " bit " + bit);
      }
    }
    let motion;
    if (measureMotion) {
      // Retain every motif on respawn in this test only. Use production
      // speeds, rotations, sky, depth, blink intervals and resolution.
      const spawn = configureFreshDuckSpawn;
      configureFreshDuckSpawn = (duck, ...args) => {
        const family = duck.familyKey;
        spawn(duck, ...args);
        duck.spawnMode = "special";
        applyDuckAssetVariant(duck, family, duck.logicalSize, duck.spawnMode);
      };
      for (const duck of duckPool) {
        const left = duck.startLeft, top = duck.startTop;
        configureFreshDuckSpawn(duck);
        duck.startLeft = left;
        duck.startTop = top;
        restartDuckAnimation(duck);
      }
      setRainPaused(false);
      await new Promise(resolve => setTimeout(resolve, 5600));
      const draw = drawLid;
      let lids = 0;
      drawLid = (...args) => { lids++; draw(...args); };
      const intervals = [];
      const start = await tick();
      let previous = start;
      while (previous - start < 4000) {
        const now = await tick();
        intervals.push(now - previous);
        previous = now;
      }
      drawLid = draw;
      motion = {
        lids, motifs: new Set(duckPool.map(d => d.familyKey)).size, blinking: blinkToggle.checked,
        callsPerSecond: +(intervals.length * 1000 / (previous - start)).toFixed(1),
        p95: +intervals.sort((a,b) => a-b)[Math.ceil(.95 * intervals.length)-1].toFixed(1),
        ratio: duckDevicePixelRatio, rotations: rotations.size, count: duckPool.length,
        copiesMiB: +(duckSpriteBytes / 1048576).toFixed(1), rotationMiB: +(rotationBytes / 1048576).toFixed(1),
      };
      setRainPaused(true);
      configureFreshDuckSpawn = spawn;
    }
    // No old images, glow wrappers or texture mappings after leaving the preview.
    if (gl) gl.texSubImage3D = original;
    specialDucksOnlyMode = false;
    state.count = 15;
    renderDucks(true);
    await tick();
    await artStore.ensure(NON_GLOWING_ASSET_SET.base);
    // The test leaves the page paused, with no artificial clock advance.
    // Old sprite buffers and bodies should be released after this redraw.
    await tick();
    const released = Array.from(before).every(image => !(image instanceof ImageBitmap) || image.width === 0);
    Object.defineProperty(HTMLImageElement.prototype, "src", src);
    return { sources, renderer: gl ? "WebGL" : "2D", motion, visible: before.size, active, first, elapsed, p95, max,
      maxUploads, tint, profile, recolourUploads, same, sourceMiB: +(memory.bytes / 1048576).toFixed(2),
      remaining: artStore.stats().loaded, released, cachedSprites: duckSprites.size, angles: rotations.size };
  }, {count, measureMotion: process.argv.includes("--motion"), round});
  const rounds = process.argv.includes("--repeat") ? 4 : 1;
  for (let round = 0; round < rounds; round++) {
    reads.length = bytes = 0;
    const { sources, ...result } = await measure(round);
    const paths = new Set(sources);
    console.log(JSON.stringify({ round: round + 1, ...result, sources: sources.length,
      requests: reads.length, unique: new Set(reads).size, delayMs, bytes,
      sheets:sheets.size, fallback:missing,
      fileBytes: files.reduce((total, file) => total + file.length, 0) }));
    assert.deepEqual(errors, []);
    assert.equal(result.visible, count);
    if (result.motion) {
      assert.equal(result.motion.motifs, count);
      assert(result.motion.blinking && result.motion.lids > 0, "Motion test must draw the configured eyes");
    }
    assert(result.active <= 4);
    assert(result.same);
    assert.equal(result.recolourUploads, 0);
    assert.equal(result.remaining, 1);
    assert(result.released);
    assert(result.cachedSprites < 100);
    assert.equal(result.angles, 0);
    assert.equal(sources.length, count - sheets.size * 15 + (missing ? 16 : 0));
    assert.equal(sources.filter(r => r.startsWith("sheet/")).length,sheets.size);
    assert(sources.every(r => /^(96|sheet)\//.test(r)));
    assert.equal(paths.size, sources.length);
    if (round === 0) assert.equal(reads.length, sources.length);
    assert(reads.every(r => paths.has(r)));
    assert.equal(new Set(reads).size, reads.length);
  }
  await page.close();
}

(async () => {
  const files = await bodies();
  const browser = await chromium.launch({channel: "chrome", args: software ? ["--disable-gpu"] : []});
  try { await run(browser, files); } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
