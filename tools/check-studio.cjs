// Start the preview server first. Requires Chrome, playwright and sharp.
// node tools/check-studio.cjs 8177 checks local editing and a dry-run import.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { readFile, writeFile, unlink } = require("node:fs/promises");
const { join } = require("node:path");
const { tmpdir } = require("node:os");
const { randomUUID } = require("node:crypto");
const sharp = require("sharp");
const { addDuck } = require("./ducks.cjs");
const source = require("./duck-source.js");
const root = join(__dirname, "..", "images/ducks/non_glowing_version");
const origin = "http://127.0.0.1:" + Number(process.argv[2] || 8173);

async function verifyImport(download) {
  const path = join(tmpdir(), "blinks-" + randomUUID() + ".cozyduck");
  const buffer = await readFile(await download.path());
  await writeFile(path, buffer, { flag: "wx" });
  try {
    const { entry, files } = await addDuck(path, { write: false });
    assert.equal(download.suggestedFilename(), entry.id + ".cozyduck");
    const pack = JSON.parse(buffer.toString("utf8"));
    assert.equal(pack.format, source.format);
    assert.deepEqual(pack.entry, entry);
    const sizes = [];
    for (const { data } of files) {
      const { width, height, hasAlpha } = await sharp(data).metadata();
      assert.equal(width, height);
      assert(hasAlpha);
      sizes.push(width);
    }
    assert.deepEqual(sizes, [source.size, ...source.tiers]);
    return { entry, buffer };
  } finally { await unlink(path); }
}

async function main() {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, reducedMotion: "reduce" });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
    page.on("request", r => {
      if (r.method() !== "GET" || (!r.url().startsWith(origin + "/") && !r.url().startsWith("blob:"))) errors.push(r.url());
    });
    const field = id => page.locator("#" + id);
    const ready = () => page.waitForFunction(() => !document.getElementById("save").disabled);
    const save = async () => {
      const [download] = await Promise.all([page.waitForEvent("download"), field("save").click()]);
      return verifyImport(download);
    };
    await page.goto(origin + "/tools/studio.html", { waitUntil: "networkidle" });
    await ready();
    assert(await field("blink").isChecked());
    assert.match(await field("pause").getAttribute("aria-label"), /fortsetzen/);
    // Sample the left and right halves separately to catch a wink that
    // accidentally repaints both eyes. No clock-dependent screenshots.
    const signature = () => field("art").evaluate(c => {
      const pixels = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      const sum = [0, 0];
      for (let i = 0; i < pixels.length; i += 28) sum[i / 4 % c.width < c.width / 2 ? 0 : 1] += pixels[i];
      return sum;
    });
    const initial = await signature();
    await page.locator('[name=sky][value=day]').check();
    assert.notDeepEqual(await signature(), initial);
    await page.locator('[name=tint][aria-label=Flieder]').check();
    assert.notDeepEqual(await signature(), initial);
    await field("scale").click();
    assert((await field("art").boundingBox()).width < 120);
    await field("name").fill("Neues Motiv");
    assert.equal(await field("en").inputValue(), "");

    await field("file").setInputFiles(join(root, "duck.png"));
    await ready();
    assert(await field("blink").isChecked());
    await field("name").fill("Ente");
    await field("save").click();
    assert(await field("problem").isVisible());
    await field("name").fill("Blaubeerente");
    await page.locator("#more summary").click();
    assert.equal(await field("duckId").inputValue(), "blaubeerente");
    await field("duckId").fill("classic");
    await field("save").click();
    assert(await field("problem").isVisible());
    await field("suggest").click();
    await field("en").fill("Blueberry duck");
    await page.locator('[name=rarity][value=epic]').check();
    await field("interval").press("ArrowRight");

    const eye = page.locator(".eye").first();
    await field("edit").click();
    await eye.press("ArrowRight");
    await page.keyboard.press("Escape");
    await field("edit").click();
    await eye.press("Shift+ArrowLeft");
    const box = await eye.boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + 3);
    await page.mouse.up();
    const open = await signature();
    await field("test").click();
    await page.waitForTimeout(360);
    const closed = await signature();
    await page.waitForFunction(() => !document.getElementById("markers").classList.contains("testing"));
    assert.notDeepEqual(open, closed);
    assert.deepEqual(await signature(), open);
    await field("apply").click();
    const { entry, buffer } = await save();
    assert.equal(entry.rarity, "epic");
    assert.equal(entry.names.fr, "Blueberry duck");
    assert.equal(entry.blinkSeconds, 5.5);
    assert(!Object.hasOwn(entry, "blinkStyle"));
    assert.equal(entry.eyes[0][0], +(309 / 950).toFixed(5));
    assert(entry.eyes[0][1] > 356 / 950);
    await field("file").setInputFiles({ name: "test.cozyduck", buffer, mimeType: "application/octet-stream" });
    await ready();
    await page.locator('[name=glow][value="0"]').check();
    const savedAgain = await save();
    assert.deepEqual(savedAgain.entry, entry);
    assert.equal(JSON.parse(savedAgain.buffer).png, JSON.parse(buffer).png);

    const style = value => page.locator("[name=blinkStyle][value=" + value + "]");
    const sampleAt = async ms => { await page.clock.fastForward(ms); return signature(); };
    const rest = await signature();
    assert(await style("normal").isChecked());
    await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
    await page.clock.pauseAt(new Date("2026-01-01T00:00:05Z"));
    await style("double").check();
    assert.deepEqual(await signature(), rest);
    await field("test").click();
    const shut = await sampleAt(310);
    assert.notEqual(shut[0], rest[0]);
    assert.notEqual(shut[1], rest[1]);
    assert.deepEqual(await sampleAt(650), rest);
    assert.deepEqual(await sampleAt(585), shut);
    assert.deepEqual(await sampleAt(650), rest);
    await style("wink").check();
    await field("test").click();
    assert.deepEqual(await sampleAt(610), [rest[0], shut[1]]);
    assert.deepEqual(await sampleAt(1000), rest);
    await field("test").click();
    assert.deepEqual(await sampleAt(610), [shut[0], rest[1]]);
    // Switching mid-wink, disabling mid-blink or pausing a new animation
    // must all remove the previous patches as well as future callbacks.
    await style("double").check();
    assert.deepEqual(await signature(), rest);
    await field("test").click();
    assert.deepEqual(await sampleAt(310), shut);
    await field("blink").uncheck();
    assert(await field("eyeStyle").isHidden());
    assert.deepEqual(await sampleAt(3000), rest);
    await field("blink").check();
    await field("pause").click();
    await style("wink").check();
    assert.deepEqual(await sampleAt(130), [rest[0], shut[1]]);
    await style("normal").check();
    await style("double").check();
    await field("pause").click();
    assert.deepEqual(await sampleAt(8000), rest);
    await page.clock.resume();
    const doublePack = await save();
    assert.deepEqual(doublePack.entry, { ...entry, blinkStyle: "double" });
    assert.equal(JSON.parse(doublePack.buffer).png, JSON.parse(buffer).png);

    for (const width of [320, 390, 844, 940]) {
      await page.setViewportSize({ width, height: 780 });
      assert(await page.evaluate(() => [...document.querySelectorAll("#eyeStyle label,#test")].every(node =>
        node.scrollWidth <= node.clientWidth + 1)));
      await field("edit").click();
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
        [...document.querySelectorAll(".card")].every(node => node.scrollWidth <= node.clientWidth + 1)));
      await field("cancel").click();
    }
    await field("file").setInputFiles(join(root, "glasses_duck.png"));
    await ready();
    assert(!(await field("blink").isChecked()));
    const still = (await save()).entry;
    assert.equal(still.eyes, undefined);
    assert.equal(still.blinkStyle, undefined);
    for (const action of ["drop", "paste"]) {
      await page.evaluate(async action => {
        const img = await createImageBitmap(await (await fetch("../images/ducks/non_glowing_version/duck.png")).blob());
        const canvas = document.createElement("canvas");
        canvas.width = 1150;
        canvas.height = 1400;
        canvas.getContext("2d").drawImage(img, 130, 400);
        img.close();
        const png = await new Promise(resolve => canvas.toBlob(resolve));
        const transfer = new DataTransfer();
        transfer.items.add(new File([png], action + ".png", { type: "image/png" }));
        document.body.dispatchEvent(action === "drop"
          ? new DragEvent(action, { bubbles: true, dataTransfer: transfer })
          : new ClipboardEvent(action, { bubbles: true, clipboardData: transfer }));
      }, action);
      await ready();
      assert.match(await field("fileInfo").textContent(), new RegExp(action + ".*automatisch eingepasst"));
      assert(await field("blink").isChecked());
    }

    const opaque = await sharp({ create: { width: 40, height: 40, channels: 3, background: "yellow" } }).png().toBuffer();
    const animated = Buffer.concat([opaque.subarray(0, 33), Buffer.from("000000086163544c", "hex"), opaque.subarray(33)]);
    for (const [name, buffer, message] of [
      ["broken.png", Buffer.from("Not PNG"), /transparentes PNG/],
      ["flat.png", opaque, /transparentem Hintergrund/],
      ["animated.png", animated, /ohne Animation/],
      ["invalid.cozyduck", Buffer.from("{}"), /Entenpaket/],
    ]) {
      await field("file").setInputFiles({ name, mimeType: "application/octet-stream", buffer });
      await field("fileError").waitFor();
      assert.match(await field("fileError").textContent(), message);
      assert(await field("save").isDisabled());
      await field("keep").click();
      await ready();
    }
    await field("sample").click();
    await ready();
    assert(await field("blink").isChecked());
    assert.deepEqual(errors, []);
    console.log("Lokale Vorschau, drei Augenanimationen, Wechsel, mobile Bedienung, Export und Import-Vorschau geprüft.");
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
