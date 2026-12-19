// node tools/check-controls.cjs 8177
// Exercise visible controls only. Never activate the external support link.
"use strict";
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({ viewport: {width:1366, height:768}, locale: "de-DE" });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.goto("http://127.0.0.1:" + Number(process.argv[2] || 8177) + "/", {waitUntil:"networkidle"});
    const link = page.locator(".support-link"), pal = page.locator("#sceneSettings .light-palette");
    const level = page.locator("#sceneSettings #glowLevel");
    const chosen = page.locator("#customLight");
    const blink = page.locator("#motionSettings #blinkToggle");
    const moves = () => link.evaluate(e => e.getAnimations({subtree:true})
      .map(a => a.animationName).filter(Boolean).sort());
    const greeting = ["hello-lid", "hello-wave", "hello-wink"];
    const box = await link.boundingBox();
    assert.deepEqual(await moves(), []);
    await link.hover();
    assert.deepEqual(await moves(), greeting);
    assert.deepEqual(await link.boundingBox(), box);
    await page.mouse.move(1,1);
    await page.locator('.page-links nav a').last().focus();
    await page.keyboard.press("Tab");
    assert.equal(await link.evaluate(el => el.matches(":focus-visible")), true);
    assert.deepEqual(await moves(), greeting);

    await page.locator("#panelToggle").click();
    assert.equal(await level.inputValue(), "0");
    const swatches = pal.locator('input[type="radio"]');
    assert.equal(await swatches.count(), 6);
    await swatches.first().click();
    assert.equal(await level.inputValue(), "1");
    for (const swatch of await swatches.all()) {
      await swatch.click();
      assert.equal(await swatch.isChecked(), true);
      assert.equal(await chosen.inputValue(), await swatch.inputValue());
    }
    await chosen.fill("#082f54");
    assert.equal(await pal.locator(".custom-light.selected").count(), 1);
    assert.equal(await pal.locator(":checked").count(), 0);
    await page.locator(".theme-switch").click();
    assert.equal(await chosen.inputValue(), "#082f54");
    assert.notEqual(await level.inputValue(), "0");
    await page.locator('[type="reset"][form="duckControls"]').click();
    assert.equal(await chosen.inputValue(), "#e8c93c");
    assert.equal(await swatches.first().isChecked(), true);

    for (const width of [320,390,768,1366]) {
      await page.setViewportSize({width, height:width === 320 ? 568 : 768});
      for (const lang of ["fr","es","en","de"]) {
        await page.selectOption("#languagePicker",lang);
        assert.equal(await page.locator("html").getAttribute("lang"),lang);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        assert.equal(await pal.evaluate(p => p.scrollWidth <= p.clientWidth + 1),true,lang+" "+width);
        assert.equal(await pal.locator("input").evaluateAll(inputs =>
          inputs.every(input => !!input.getAttribute("aria-label"))),true);
        assert.equal(await level.getAttribute("aria-valuetext"), await page.locator("#lightStrength").innerText());
      }
    }
    await page.locator('[aria-controls="motionSettings"]').click();
    assert.equal(await blink.isChecked(), true);
    await page.emulateMedia({ reducedMotion:"reduce" });
    await page.waitForFunction(() => !document.getElementById("blinkToggle").checked);
    await page.locator("#closePanel").click();
    await link.hover();
    assert.deepEqual(await moves(), []);
    assert.deepEqual(errors, []);
    console.log("Sechs Farben, eigene Farbe, Lichtstärke, vier Sprachen, Winken und reduzierte Bewegung geprüft.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
