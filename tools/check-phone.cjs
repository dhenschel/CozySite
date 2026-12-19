// Requires Playwright + Chrome. Test the exported file, with networking off.
// node tools/check-phone.cjs [file.html] [--2d] [--screenshots]
"use strict";
const assert = require("node:assert/strict");
const { join, resolve, dirname } = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");
const { exportBench } = require("./export-bench.cjs");

async function main() {
  const args = process.argv.slice(2);
  const custom = args.find(arg => !arg.startsWith("--"));
  const file = custom ? resolve(custom) : join(__dirname, "..", "output", "CozySite-Handytest.html");
  if (!custom) exportBench(file);
  const url = pathToFileURL(file).href;
  const forced = args.includes("--2d");
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({
      viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, offline: true,
    });
    const errors = [];
    page.on("pageerror", e => errors.push(e.message.slice(0, 150)));
    page.on("console", m => { if (m.type() === "error") errors.push(m.text().slice(0, 150)); });
    page.on("request", r => {
      if (r.url() !== url && !r.url().startsWith("data:")) errors.push(r.url().slice(0, 150));
    });
    // Never modify the host clipboard, even if the browser grants access.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", { value: {
        async writeText(text) {
          if (window.deny) throw Error();
          window.copied = text;
        },
      } });
    });
    const screenshot = async title => {
      if (!args.includes("--screenshots")) return;
      await page.screenshot({ path: join(dirname(file), "Handytest-" + title + ".png") });
    };
    const checkWidth = async () => assert.equal(await page.evaluate(() =>
      document.documentElement.scrollWidth <= innerWidth), true, "horizontal overflow");
    const start = () => page.locator("#start").click({ timeout: 5000 });
    await page.goto(url);
    await page.waitForFunction(() => !document.getElementById("start").disabled, null, { timeout: 5000 })
      .catch(error => { throw Error(errors.join(" ") || error.message); });
    await checkWidth();
    await screenshot("320");
    await start();
    await page.locator("#stop").click();
    assert.equal(await page.locator("#copy").isVisible(), false);
    await start();
    await page.waitForFunction(() => document.getElementById("progress").value > 0);
    assert.equal(await page.locator("#wisps i:visible").count(), 8);
    assert.equal(await page.locator("#gusts canvas:visible").count(), 2);
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, value: true });
      document.dispatchEvent(new Event("visibilitychange"));
      delete document.hidden;
    });
    assert.equal(await page.locator("#live").isVisible(), false);
    assert.equal(await page.locator("#weather").isVisible(), false);
    assert.equal(await page.evaluate(() => Array.from(document.querySelectorAll("#gusts canvas"))
      .every(c => c.width === 1 && c.height === 1)), true);
    await start();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator("#start").waitFor({ state: "visible" });
    await checkWidth();
    // Validate the cutout without creating a real CPU stall. Discard these
    // timestamps and reload before recording any actual performance values.
    await page.evaluate(() => {
      const frame = window.requestAnimationFrame.bind(window);
      let delay = 0;
      window.requestAnimationFrame = callback => frame(now => callback(now + (delay += 220)));
      document.getElementById("start").click();
    });
    await page.locator("#start").waitFor({ state: "visible", timeout: 5000 });
    assert.match(await page.locator("#notice").innerText(), /Verzögerungen/);
    assert.equal(await page.locator("#copy").isVisible(), false);
    await page.reload();
    await page.waitForFunction(() => !document.getElementById("start").disabled);
    await screenshot("Start");
    if (!forced) {
      await start();
      await page.waitForFunction(() => document.getElementById("progress").value > 0);
      const lost = await page.evaluate(() => {
        const gl = document.getElementById("scene").getContext("webgl2");
        const extension = gl?.getExtension("WEBGL_lose_context");
        if (extension) extension.loseContext();
        return !!extension;
      });
      if (lost) {
        await page.waitForFunction(() => document.getElementById("state").innerText.includes("Canvas 2D"),
          null, { timeout: 5000 });
      }
      await page.locator("#stop").click();
    }
    if (forced) await page.locator("#force").check();
    await start();
    for (let i = 0; i < 3; i++) {
      await page.waitForFunction(i => document.getElementById("progress").value > i + .03 ||
        document.getElementById("live").hidden, i, { timeout: 25000 });
      if (await page.locator("#live").isHidden()) break;
      const state = await page.locator("#state").innerText();
      if (forced) assert.match(state, /Canvas 2D/);
      console.log(await page.locator("#stage").innerText(), state);
      await checkWidth();
      await screenshot("Stufe-" + (i + 1));
    }
    await page.locator("#start").waitFor({ state: "visible", timeout: 15000 });
    await screenshot("Ergebnis");
    assert.deepEqual(errors, []);
    assert.equal(await page.locator("#notice").innerText(), "");
    await page.locator("#copy").click();
    const report = await page.evaluate(() => window.copied);
    console.log(report);
    assert.equal(report.match(/[\d,]+ Bilder\/s · P95 [\d,]+ ms/g)?.length, 3);
    if (forced) assert.doesNotMatch(report, /WebGL/);
    await page.setViewportSize({ width: 320, height: 568 });
    await checkWidth();
    await screenshot("Ergebnis-320");
    await page.evaluate(() => { window.deny = true; });
    await page.locator("#copy").click();
    assert.equal(await page.locator("#manual").inputValue(), report);
    await start();
    await page.locator("#stop").click();
    assert.equal(await page.locator("#manual").isVisible(), false);
    assert.equal(await page.locator("#copy").isVisible(), false);
    assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
