// Start the preview server first. Requires playwright and Chrome.
// node tools/bench-rain.cjs 8177 [--baseline | --previous | --staged] [--reverse]
// node tools/bench-rain.cjs 8177 --page [--cpu] [--compare-rotations] for the actual rain animation.
// Add --slow for a 4x throttled main thread in a narrow Chrome window.
const { chromium } = require("playwright");
const { execFileSync } = require("node:child_process");
const assert = require("node:assert/strict");
const port = Number(process.argv[2] || 8173);
const url = "http://127.0.0.1:" + port + "/tools/flock.html?manual";

async function measure(page, n, mode, samples) {
  return page.evaluate(async ({ n, mode, samples, staged }) => {
    const source = await sourceImage(mode);
    const glow = mode === "browser" ? createRainGlow() : null;
    const art = Array.from({ length: n }, (_, i) => testVariant(source, i, mode, glow));
    let seed = 41;
    Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const test = makeScene(canvas, 1000, art, mode);
    if (!test.renderer) throw Error("Hardware WebGL 2 unavailable");
    // Wait for the shared sky atlas to decode before measuring.
    await new Promise(resolve => setTimeout(resolve, 120));
    const gl = canvas.getContext("webgl2");
    const pixel = new Uint8Array(4);
    const upload = gl.texSubImage3D;
    const batch = gl.drawArraysInstanced;
    let uploads = 0, calls = 0;
    gl.texSubImage3D = function (...args) { uploads++; upload.apply(this, args); };
    gl.drawArraysInstanced = function (...args) { calls++; batch.apply(this, args); };
    function frame(i, blink) {
      uploads = calls = 0;
      const start = performance.now();
      test.frame(1250 + i * 16.67, blink, true);
      // Include GPU completion. Synchronous readback is only for the test.
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      return performance.now() - start;
    }
    function run(blink) {
      const ms = [];
      let transfers = 0, batches = 0;
      const first = frame(0, blink);
      const initial = uploads;
      for (let i = 1; i <= 3; i++) frame(i, blink);
      for (let i = 4; i < samples + 4; i++) {
        ms.push(frame(i, blink));
        transfers += uploads;
        batches += calls;
      }
      ms.sort((a,b) => a-b);
      return {
        cold: +first.toFixed(2), initial, uploads: transfers/samples, draws: batches/samples,
        median: +ms[Math.floor(samples / 2)].toFixed(2), p95: +ms[Math.ceil(samples * .95)-1].toFixed(2),
      };
    }
    let prep;
    if (staged) {
      const start = performance.now();
      let slice = start, peak = 0, batches = 1;
      for (let i = 0; i < n; i++) {
        test.prepare(art[(999 - i) % n]);
        const dt = performance.now() - slice;
        peak = Math.max(peak, dt);
        if (dt > 5 && i + 1 < n) {
          await new Promise(requestAnimationFrame);
          slice = performance.now();
          batches++;
        }
      }
      prep = { elapsed: +(performance.now() - start).toFixed(2), peak: +peak.toFixed(2), batches, uploads };
    }
    const result = run(false);
    if (prep) result.prep = prep;
    if (mode === "browser") result.blink = run(true);
    gl.texSubImage3D = upload;
    gl.drawArraysInstanced = batch;
    if (gl.getError() || gl.isContextLost()) throw Error("WebGL error");
    test.dispose();
    return result;
  }, { n, mode, samples, staged: process.argv.includes("--staged") });
}

async function measureSite(browser) {
  const compare = process.argv.includes("--compare-rotations");
  const slow = process.argv.includes("--slow");
  const viewports = slow ? [] : [[1366, 768, 1]];
  if (slow && compare) throw Error("--compare-rotations uses desktop layout");
  if (!compare) viewports.push([390, 844, 2]);
  for (const [width, height, dpr] of viewports) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: dpr });
    if (slow) {
      const session = await page.context().newCDPSession(page);
      await session.send("Emulation.setCPUThrottlingRate", {rate: 4});
      console.log("Chrome main-thread throttling x4. This is not a physical phone.");
    }
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    const modes = slow ? ["default", "browser"] :
      compare ? ["browser", "browser", "file", "file"] : ["file", "browser"];
    if (process.argv.includes("--reverse")) modes.reverse();
    for (const [index, mode] of modes.entries()) {
      const disableCache = compare && (index === 0 || index === 3);
      await page.goto(new URL(mode === "default" ? "/" : "/?glow=" + mode, url).href, { waitUntil: "networkidle" });
      if (mode !== "default") await page.evaluate(async disableCache => {
        if (disableCache) drawCachedRotation = () => false;
        await Promise.all(Object.values(getActiveDuckAssetSet().byKey).map(loadDuckAsset));
        let seed = 41;
        Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
        state.count = getManualCountMax();
        specialDucksOnlyMode = true;
        renderDucks(true);
      }, disableCache);
      // Include clouds, stars, wind, controls and normal adaptive resolution.
      await page.waitForTimeout(slow ? 8300 : 5800);
      const sample = await page.evaluate(async () => {
        const tick = () => new Promise(requestAnimationFrame);
        const start = await tick(), times = [];
        let last = start;
        while (last - start < 4000) {
          const now = await tick();
          times.push(now - last);
          last = now;
        }
        times.sort((a, b) => a - b);
        return {
          count: duckPool.length, motifs: new Set(duckPool.map(d => d.asset.image)).size,
          renderer: rainRenderer ? "WebGL" : "2D", ratio: duckDevicePixelRatio,
          cached: rotations.size, rotationMiB: +(rotationBytes / 1048576).toFixed(2),
          callbacksPerSecond: +(times.length * 1000 / (last - start)).toFixed(1),
          p95: +times[Math.ceil(times.length * .95) - 1].toFixed(1),
        };
      });
      console.log(width, height, dpr, mode, disableCache ? "uncached" : "auto", JSON.stringify(sample));
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
}

async function main() {
  const b = await chromium.launch({ channel: "chrome", args: process.argv.includes("--cpu") ? ["--disable-gpu"] : [] });
  try {
    if (process.argv.includes("--page")) return await measureSite(b);
    const page = await b.newPage({ viewport: { width: 1366, height: 768 } });
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    const baseline = process.argv.includes("--baseline");
    const modes = baseline ? ["file"] : ["file", "browser"];
    if (process.argv.includes("--reverse")) modes.reverse();
    if (baseline || process.argv.includes("--previous")) {
      const version = baseline ? "04daf54" : "0dac1ba";
      const old = execFileSync("git", ["show", version + ":rain-renderer.js"], { encoding: "utf8" });
      console.log("Renderer", version);
      await page.route("**/rain-renderer.js*", route => route.fulfill({ contentType: "text/javascript", body: old }));
    }
    await page.goto(url, { waitUntil: "networkidle" });
    console.log(b.version(), await page.evaluate(() => {
      canvas.width = 1366; canvas.height = 768;
      const gl = canvas.getContext("webgl2", { antialias: false, depth: false });
      return gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
    }));
    for (const n of baseline ? [60, 300] : [7, 60, 300, 1000]) {
      for (const mode of modes) {
        const result = await measure(page, n, mode, baseline && n > 80 ? 9 : 61);
        console.log(n, mode, JSON.stringify(result));
        if (!baseline) {
          assert.equal(result.uploads, 0);
          assert.equal(result.draws, 1);
          if (result.blink) assert.equal(result.blink.uploads, 0);
        }
      }
    }
    assert.deepEqual(errors, []);
  } finally { await b.close(); }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
