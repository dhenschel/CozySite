// Isolated browser storage. Never read or modify the user's actual album.
// node tools/check-personal.cjs 8177
"use strict";
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const origin = "http://127.0.0.1:" + Number(process.argv[2] || 8177);

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("request", r => {
      if (r.method() !== "GET" || (!r.url().startsWith(origin + "/") && !r.url().startsWith("blob:")) ||
          /personal_[0-9a-f]{32}/.test(r.url())) errors.push(r.url());
    });
    await page.goto(origin, { waitUntil: "networkidle" });
    const result = await page.evaluate(async () => {
      const canvas = document.createElement("canvas");
      canvas.width = 160;
      canvas.height = 120;
      const png = () => new Promise(resolve => canvas.toBlob(resolve));
      const blank = await png();
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "rgba(60, 120, 200, .4)";
      ctx.fillRect(10, 36, 100, 50);
      const file = new File([await png()], "Blue_duck.png", { type: "image/png" });
      const head = await file.arrayBuffer();
      new DataView(head).setUint32(16, 4097);
      const animated = new Blob([file.slice(0, 33), new Uint8Array(4), "acTL", new Uint8Array(4), file.slice(33)]);
      const failures = [];
      for (const invalid of [new File(["<svg/>"], "fake.png"), blank, animated, new Blob([head]),
        new Blob([new Uint8Array(12 * 1024 * 1024 + 1)])]) {
        try { await personalDucks.add(invalid); }
        catch (error) { failures.push(error.code); }
      }

      // Simulate failure after writing the entry but before all tiers.
      const original = IDBObjectStore.prototype.add;
      let writes = 0;
      IDBObjectStore.prototype.add = function (...args) {
        if (++writes === 3) throw new DOMException("Test", "QuotaExceededError");
        return original.apply(this, args);
      };
      try { await personalDucks.add(file); }
      catch (error) { failures.push(error.code); }
      finally { IDBObjectStore.prototype.add = original; }
      const empty = await personalDucks.list();
      const first = await personalDucks.add(file);
      ctx.fillStyle = "#fea";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const bitmap = window.createImageBitmap;
      window.createImageBitmap = undefined;
      let second;
      try { second = await personalDucks.add(await png(), "Blue duck"); }
      finally { window.createImageBitmap = bitmap; }
      return { empty, first, second, failures };
    });
    assert.deepEqual(result.failures, ["format", "empty", "format", "size", "size", "storage"]);
    assert.deepEqual(result.empty, []);
    assert.notEqual(result.first.id, result.second.id);
    assert.equal(result.first.names.de, "Blue duck");
    await page.reload({ waitUntil: "networkidle" });
    const check = await page.evaluate(async entry => {
      const entries = await personalDucks.list();
      const sizes = [];
      const canvas = document.createElement("canvas");
      for (const size of [96, 128, 256, 512]) {
        const image = new Image();
        image.src = await personalDucks.url(entry.family, size);
        await image.decode();
        sizes.push(image.width);
        canvas.width = canvas.height = size;
        canvas.getContext("2d").drawImage(image, 0, 0);
      }
      const alpha = (x, y) => canvas.getContext("2d").getImageData(x, y, 1, 1).data[3];
      const body = { image: canvas, localUrl: true };
      measureDuckShape(body);
      if (!body.hitMask.some(Boolean) || body.coreRadius > 0) throw Error("Translucent artwork must be grabbable");
      await personalDucks.remove(entry.id);
      let removed = false;
      try { await personalDucks.url(entry.family, 256); }
      catch { removed = true; }
      return { entries, sizes, removed, center: alpha(256, 256), side: alpha(64, 256), top: alpha(256, 64) };
    }, result.first);
    assert.deepEqual(check.entries.sort((a, b) => a.id.localeCompare(b.id)),
      [result.first, result.second].sort((a, b) => a.id.localeCompare(b.id)));
    assert.deepEqual(check.sizes, [96, 128, 256, 512]);
    assert(check.removed && check.top === 0 && Math.abs(check.center - 102) < 3 && check.side === check.center);
    await page.reload({ waitUntil: "networkidle" });
    assert.deepEqual(await page.evaluate(() => personalDucks.list()), [result.second]);
    // Simulate an unreadable image after a successful metadata lookup.
    await page.evaluate(id => {
      localStorage.setItem("cozysite.ducks.classic", "1");
      localStorage.setItem("cozysite.rainDefault", id);
    }, result.second.id);
    await page.addInitScript(() => {
      const get = IDBObjectStore.prototype.get;
      IDBObjectStore.prototype.get = function (...args) {
        return get.apply(this, this.name === "images" ? ["missing"] : args);
      };
    });
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForFunction(() => !document.getElementById("personalStorageWarning").hidden &&
      getRainDefault().id === "classic" && duckPool.every(d => d.familyKey === "duck" && d.asset.image),
      null, {timeout: 7500});
    assert.deepEqual(errors, []);
    console.log("Private PNG storage, validation, transaction rollback, transparency, scaling and deletion passed.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
