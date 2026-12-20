// node tools/benchmark-weather.cjs 8186 [--phone] [--cpu] [--default] [--switch]
//
// Measures rAF intervals (including missed ticks) and synchronous JS/submit
// time separately. A phone viewport does not emulate its GPU or CPU.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const port = Number(process.argv[2] || 8186);
const phone = process.argv.includes("--phone");
const software = process.argv.includes("--cpu");
const viewport = phone ? {width: 390, height: 844} : {width: 1366, height: 768};

async function run(browser) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: phone ? 2 : 1, reducedMotion: "no-preference" });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto("http://127.0.0.1:" + port + "/", {waitUntil: "networkidle"});
  await page.evaluate(full => {
    let seed = 41;
    Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    if (full) state.count = getManualCountMax();
    renderDucks(true);
    superEventsToggle.checked = false;
    window.samples = [];
    const draw = drawDuckRainFrame;
    drawDuckRainFrame = now => {
      const start = performance.now();
      draw(now);
      samples.push([now, performance.now() - start, weather.frame.flash]);
    };
  }, !process.argv.includes("--default"));
  const rows = [];
  const transitions = process.argv.includes("--switch");
  const modes = transitions ? ["thunder", "snow", "thunder", "snow", "storm", "clear"]
    : ["clear", "auto", "rain", "snow", "storm", "thunder", "clear"];
  if (transitions) await page.waitForTimeout(1000);
  for (const mode of modes) {
    await page.evaluate(({ mode, transitions }) => {
      const rays = document.getElementById("lightRaysToggle");
      if (!transitions && rays.checked !== (mode === "auto")) rays.click();
      // Retain the last timestamp so a stall during the click counts too.
      if (transitions && samples.length) samples.splice(0, samples.length - 1);
      else samples.length = 0;
      form.querySelector('[name="weatherMode"][value="' + mode + '"]').click();
    }, { mode, transitions });
    // The usual test deliberately excludes uploads and fading layers.
    // In switch mode keep these frames, including the first discharge.
    if (!transitions) await page.waitForTimeout(mode === "thunder" ? 1600 : 2950);
    rows.push(await page.evaluate(async ({ mode, transitions }) => {
      if (!transitions) samples.length = 0;
      const duration = transitions ? (mode === "thunder" ? 3050 : 1900) : 2300;
      const start = performance.now();
      while (performance.now() - start < duration) await new Promise(requestAnimationFrame);
      const n = samples.length - 1;
      const total = samples[n][0] - samples[0][0];
      const gaps = samples.slice(1).map(([time], i) => time - samples[i][0]);
      const calls = samples.map(row => row[1]);
      function p95(list) {
        return +list.sort((a,b) => a - b)[Math.floor(list.length * .95)].toFixed(2);
      }
      return { mode, ducks: duckPool.length, renderer: rainRenderer ? "WebGL" : "2D",
        ratio: duckDevicePixelRatio, fps: +(1000 * n / total).toFixed(1), gapP95: p95(gaps),
        submitP95: p95(calls), peak: +Math.max(...gaps).toFixed(1), flash: samples.some(row => row[2]) };
    }, { mode, transitions }));
  }
  console.table(rows);
  assert.deepEqual(errors, []);
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome", args: software ? ["--disable-gpu"] : [] });
  try { await run(browser); } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
