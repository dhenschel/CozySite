// Compare the actual rain layer with and without skipping hidden ducks.
// node tools/check-coverage.cjs 8177 [--cpu] [--phone]
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const port = Number(process.argv[2] || 8177);
const phone = process.argv.includes("--phone"), software = process.argv.includes("--cpu");
const viewport = phone ? {width: 390, height: 844} : {width: 1366, height: 768};

async function run(browser) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: phone ? 2 : 1 });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto("http://127.0.0.1:" + port + "/?glow=browser", {waitUntil: "networkidle"});
  await page.evaluate(async () => {
    let seed = 41;
    Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    await Promise.all(Object.values(getActiveDuckAssetSet().byKey).map(a => artStore.ensure(a, 512)));
    state.count = getManualCountMax();
    specialDucksOnlyMode = true;
    selectLight("#ff72ad");
    blinkToggle.checked = false;
    renderDucks(true);
    while (rainRenderer && !rainRenderer.ready()) await new Promise(requestAnimationFrame);
  });
  for (const [size, strength] of [[160, 2], [320, 0], [420, 2]]) {
    const result = await page.evaluate(({size, strength}) => {
      setRainPaused(false);
      state.size = size;
      glowLevelInput.value = String(strength);
      renderDucks(true);
      setRainPaused(true);
      cancelAnimationFrame(duckRenderLoopFrame);
      const time = performance.now();
      const gl = rainRenderer && duckBatch.getContext("webgl2");
      // Exercise the slow-device threshold at the same backing resolution.
      qualityLimit = duckDevicePixelRatio;
      const originalCheck = markHiddenDucks, draw = drawDuckToCanvas;
      let first, draws;
      drawDuckToCanvas = (...args) => { draws++; draw(...args); };
      function render(enabled, capture = false) {
        draws = first = 0;
        markHiddenDucks = enabled ? t => (first = originalCheck(t)) : () => {
          for (const duck of duckPool) {
            duck.occluded = false;
            duck.clipWidth = 0;
          }
          return 0;
        };
        drawDuckRainFrame(time);
        const canvas = rainRenderer ? duckBatch : duckRain;
        const w = capture ? canvas.width : 1, h = capture ? canvas.height : 1;
        if (!gl) return duckContext.getImageData(0, 0, w, h).data;
        const data = new Uint8Array(4 * w * h);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
        return data;
      }
      // Settle texture priority before comparing the same frozen positions.
      render(false);
      render(false);
      const before = render(false, true), total = draws;
      const after = render(true, true), remaining = draws;
      let diff = 0, peak = 0;
      for (let i = 0; i < before.length; i++) {
        const d = Math.abs(before[i] - after[i]);
        if (d) diff++;
        peak = Math.max(peak, d);
      }
      const times = [[], []];
      for (let i = 0; i < 10; i++) {
        for (const enabled of i % 2 ? [1, 0] : [0, 1]) {
          const start = performance.now();
          render(enabled);
          times[enabled].push(performance.now() - start);
        }
      }
      render(true);
      markHiddenDucks = originalCheck;
      drawDuckToCanvas = draw;
      const median = list => +list.sort((a,b) => a-b)[5].toFixed(2);
      return { size, strength, ratio: duckDevicePixelRatio, renderer: gl ? "WebGL" : "2D",
        total, remaining, first, diff, peak, allMs: median(times[0]), visibleMs: median(times[1]),
        glError: gl ? gl.getError() : 0 };
    }, {size, strength});
    console.log(JSON.stringify(result));
    assert.equal(result.glError, 0);
    assert.equal(result.diff, 0, "Culling changed painted pixels");
    if (size === 420) assert(result.remaining < result.total / 2);
    if (software) assert.equal(result.renderer, "2D");
  }
  assert.deepEqual(errors, []);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome", args: software ? ["--disable-gpu"] : [] });
  try { await run(browser); } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
