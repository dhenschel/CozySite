// node tools/check-studio-offline.cjs [path/to/CozySite-Entenwerkstatt.html]
// Requires Playwright and Chrome. No server, working network or sharp needed.
"use strict";
const assert = require("node:assert/strict");
const { readFile, unlink } = require("node:fs/promises");
const { join, resolve } = require("node:path");
const { pathToFileURL } = require("node:url");
const { tmpdir } = require("node:os");
const { randomUUID } = require("node:crypto");
const { chromium } = require("playwright");
const { exportStudio } = require("./export-studio.cjs");
const source = require("./duck-source.js");

async function main() {
  const file = process.argv[2] ? resolve(process.argv[2]) : join(__dirname, "..", "output", "CozySite-Entenwerkstatt.html");
  if (!process.argv[2]) exportStudio(file);
  const url = pathToFileURL(file).href;
  const errors = [];
  const browser = await chromium.launch({ channel: "chrome" });
  const ready = async page => {
    await page.waitForFunction(() => !document.getElementById("save").disabled)
      .catch(error => { throw Error(errors.join("\n") || error.message); });
    assert.deepEqual(errors, []);
  };
  async function open() {
    const page = await browser.newPage({ offline: true, reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });
    page.setDefaultTimeout(7500);
    page.on("pageerror", e => errors.push(e.message.slice(0, 200)));
    page.on("console", m => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
    page.on("request", r => {
      if (r.url() !== url && !/^(?:blob|data):/.test(r.url())) errors.push(r.url().slice(0, 200));
    });
    await page.goto(url);
    await ready(page);
    assert.equal(await page.evaluate(() => navigator.onLine), false);
    assert.deepEqual(await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].filter(font => font.status === "loaded").map(font => font.family).sort();
    }), ["Fredoka", "Nunito"]);
    assert.match(await page.locator("#fileInfo").textContent(), /Beispiel/);
    assert(await page.locator("#blink").isChecked());
    return page;
  }
  async function save(page) {
    const [download] = await Promise.all([page.waitForEvent("download"), page.locator("#save").click()]);
    const buffer = await readFile(await download.path());
    const pack = JSON.parse(buffer);
    assert.equal(pack.format, source.format);
    assert.deepEqual(source.validate(pack.entry), pack.entry);
    assert.equal(download.suggestedFilename(), pack.entry.id + ".cozyduck");
    const png = Buffer.from(pack.png, "base64");
    assert.equal(png.readUInt32BE(0), 0x89504e47);
    assert.equal(png.readUInt32BE(16), source.size);
    assert.equal(png.readUInt32BE(20), source.size);
    return { download, buffer, entry: pack.entry };
  }

  try {
    const page = await open();
    const sample = await save(page);
    assert(!Object.hasOwn(sample.entry, "blinkStyle"));
    assert.equal(sample.entry.blinkSeconds, 8);
    const custom = page.locator("#customColor");
    await custom.click();
    await page.locator(".glow-hex").fill("#8d48be");
    await page.locator(".glow-apply").click();
    assert.equal(await custom.inputValue(), "#8d48be");
    await custom.click();
    await page.locator(".glow-hex").fill("abc");
    await page.waitForFunction(() => document.getElementById("customColor").value === "#aabbcc");
    await page.locator(".glow-cancel").click();
    assert.equal(await custom.inputValue(), "#8d48be");
    await page.locator("#scale").click();
    await page.waitForFunction(() => document.querySelector("#near canvas")?.getContext("2d")
      .getImageData(128, 128, 1, 1).data[3] > 200);
    assert.equal(await page.locator("#art").evaluate(c => c.width), 212);
    assert((await save(page)).buffer.equals(sample.buffer), "The rain comparison must preserve the master and all metadata");
    await page.locator("#scale").click();
    assert.equal(await page.locator(".neighbours canvas").count(), 0);
    await page.locator("#idea summary").click();
    const [original] = await Promise.all([page.waitForEvent("download"), page.locator("#downloadDuck").click()]);
    assert.deepEqual(await readFile(await original.path()),
      await readFile(join(__dirname, "..", "images/ducks/non_glowing_version/duck.png")));
    await page.locator("#ideaInput").fill("ein blaues Halstuch");
    const prompt = await page.locator("#ideaText").inputValue();
    assert(prompt.includes("ein blaues Halstuch") && prompt.includes("transparentem Hintergrund"));
    // Exercise both branches without changing the user's clipboard.
    await page.evaluate(() => Object.defineProperty(navigator, "clipboard",
      { configurable: true, value: { writeText: async text => { window.testCopy = text; } } }) && true);
    await page.locator("#copyIdea").click();
    assert.equal(await page.evaluate(() => window.testCopy), prompt);
    await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw Error("Unavailable"); }; });
    await page.locator("#copyIdea").click();
    assert.deepEqual(await page.locator("#ideaText").evaluate(t => [t.selectionStart, t.selectionEnd]), [0, prompt.length]);
    for (const width of [320,390,800,1440]) {
      await page.setViewportSize({width,height:900});
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    await page.locator("#idea summary").click();
    await page.locator("#file").setInputFiles(join(__dirname, "..", "images/ducks/non_glowing_version/duck.png"));
    await ready(page);
    await page.locator("#name").fill("Ente");
    await page.locator("#save").click();
    assert(await page.locator("#problem").isVisible());
    await page.locator("#name").fill("Tümpelente 42");
    await page.locator("[name=rarity][value=rare]").check();
    await page.locator("#interval").press("ArrowRight");
    await page.locator("[name=blinkStyle][value=wink]").check();
    await page.locator("#edit").click();
    await page.locator(".eye").first().press("Shift+ArrowLeft");
    await page.locator("#apply").click();
    const saved = await save(page);
    assert.equal(saved.entry.id, "tuempelente_42");
    assert.equal(saved.entry.eyes[0][0], +(309 / 950).toFixed(5));
    assert.equal(saved.entry.blinkSeconds, 8.5);
    assert.equal(saved.entry.blinkStyle, "wink");
    assert.equal(saved.entry.rarity, "rare");
    const local = join(tmpdir(), randomUUID() + ".cozyduck");
    await saved.download.saveAs(local);
    try {
      // Start a fresh browser context with only the HTML and the downloaded file.
      await page.close();
      const again = await open();
      await again.locator("#file").setInputFiles(local);
      await ready(again);
      assert(await again.locator("[name=blinkStyle][value=wink]").isChecked());
      await again.locator("[name=sky][value=day]").check();
      assert((await save(again)).buffer.equals(saved.buffer), "The package changed after reopening");
      await again.locator("#sample").click();
      await ready(again);
      assert((await save(again)).buffer.equals(sample.buffer), "Sample did not reset");
      assert.deepEqual(errors, []);
    } finally { await unlink(local); }
    console.log("Offline getestet · Datei geöffnet, PNG bearbeitet, Entenpaket gespeichert und in einer neuen Sitzung unverändert geladen.");
  } finally { await browser.close(); }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
