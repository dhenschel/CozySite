// With the preview server running: node tools/check-album.cjs 8175
// Isolated Chrome contexts, no persistent changes to a visitor's collection.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const url = "http://127.0.0.1:" + Number(process.argv[2] || 8173) + "/";
const errors = [];

async function isolatedPage(browser, options = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: "de-DE", ...options });
  page.setDefaultTimeout(7500);
  page.on("pageerror", e => errors.push(e.message));
  page.on("response", r => {
    if (r.status() >= 400) errors.push(r.status() + " " + r.url());
  });
  return page;
}

async function motion(browser) {
  const page = await isolatedPage(browser);
  await page.goto(url, { waitUntil: "networkidle" });
  await page.evaluate(() => {
    setRainPaused(true);
    duckAlbum.collect("duck", 100, 160);
    duckAlbum.collect("duck", 120, 190);
    duckAlbum.collect("bread_duck", 100, 320);
  });
  await page.waitForSelector("#discovery img.ready");
  assert.equal(await page.textContent(".discovery-name"), "Ente");
  await page.waitForFunction(() => document.querySelector(".discovery-name").textContent === t("bread_duck"));
  await page.selectOption("#languagePicker", "es");
  assert.equal(await page.textContent(".discovery-name"), "Pato con pan");
  assert.equal(await page.textContent("#discovery .rarity-label"), "Poco común");
  await page.selectOption("#languagePicker", "de");
  await page.click("#albumToggle");
  assert(await page.isHidden("#discovery"));
  const total = await page.evaluate(() => DUCK_CATALOG.filter(entry => entry.collection !== "christmas").length);
  assert.equal(await page.textContent("#albumCount"), "2 / " + total);
  assert.doesNotMatch(await page.textContent("#albumNote"), /×/);
  assert.equal(await page.evaluate(() => localStorage.getItem("cozysite.ducks.classic")), "1");
  assert.equal(await page.locator("#albumGrid .found").count(), 2);

  await page.click("#albumGrid button[data-index='1']");
  await page.click("#albumVisibility");
  assert(await page.isVisible("#albumShowAll"));
  await page.click("#albumShowAll");
  assert(await page.isHidden("#albumShowAll"));

  // Moving focus from a real card into the next page must not leave the
  // keyboard on the inert, outgoing page. Interrupt two turns in progress.
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowRight");
  await page.waitForSelector(".turn-layer", { state: "detached" });
  assert(await page.evaluate(() => document.activeElement.matches('#albumGrid [aria-pressed="true"]')));
  assert.equal(await page.locator("#albumGrid button").count(), Math.min(6, total - 6));
  await page.keyboard.press("Home");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForFunction(() => reducedMotion.matches);
  await page.keyboard.press("End");
  assert.equal(await page.locator(".turn-layer").count(), 0);
  assert.equal(await page.evaluate(() => album.getAnimations({ subtree: true }).length), 0);
  await page.keyboard.press("Escape");
  await page.waitForSelector("#album", { state: "hidden" });
  assert(await page.locator("#albumToggle").evaluate(el => el === document.activeElement));
  assert(await page.evaluate(() => isRainPaused()));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.click("#albumToggle");
  await page.click("#albumClose");
  await page.waitForSelector("#album", { state: "hidden" });
  assert(await page.evaluate(() => !isRainPaused()));
  await page.evaluate(() => {
    const read = Storage.prototype.getItem;
    const write = Storage.prototype.setItem;
    for (const method of ["getItem", "setItem"]) {
      Storage.prototype[method] = function(key, ...args) {
        if (key.startsWith("cozysite.ducks.")) throw new DOMException("Test", "SecurityError");
        return (method === "getItem" ? read : write).call(this, key, ...args);
      };
    }
    duckAlbum.collect("glasses_duck", 100, 160);
  });
  await page.click("#albumToggle");
  assert(await page.isVisible("#albumStorageWarning"));
  assert.equal(await page.textContent("#albumCount"), "3 / " + total);
  await page.close();
  console.log("New finds, filters, keyboard, reduced motion and focus passed.");
}

async function chapters(browser) {
  const page = await isolatedPage(browser);
  await page.addInitScript(() => localStorage.setItem("cozysite.ducks.classic", "1"));
  await page.goto(url, { waitUntil: "networkidle" });
  const entries = await page.evaluate(() => CHRISTMAS_DUCKS);
  const ice = entries.find(entry => entry.family === "xmas_ice_duck");
  assert(ice);
  // Large collections use global page numbers instead of chapter-local labels.
  const [classicPages, winterPages, photoPages] = await page.evaluate(() =>
    [DUCK_CATALOG.length - CHRISTMAS_DUCKS.length, CHRISTMAS_DUCKS.length, SUPER_EVENT_TYPES.length]
      .map(count => Math.ceil(count / 6)));
  const pages = classicPages + winterPages + photoPages;
  async function checkFirstPage(chapter, offset, count) {
    if (pages <= 6) {
      assert.equal(await page.textContent("#albumPage"), chapter + " · 1 / " + count);
      return;
    }
    const field = page.locator("#albumPage input");
    assert.equal(await field.inputValue(), String(offset + 1));
    assert.equal(await field.getAttribute("max"), String(pages));
    assert.equal(await field.getAttribute("aria-label"), "Seite");
    assert.equal((await page.textContent("#albumPage")).replace(/\s+/g, " "), "Seite / " + pages);
  }
  const images = [];
  page.on("request", request => {
    if (entries.some(entry => request.url().includes("/" + entry.family + "."))) images.push(request.url());
  });
  await page.click("#albumToggle");
  await page.waitForSelector("#albumPicture.ready");
  assert.deepEqual(images, [], "Opening the classic section fetched seasonal artwork");
  assert.equal(await page.textContent("#albumChristmas .album-score"), "0 / " + entries.length);
  assert.equal(await page.getAttribute("#albumGrid", "aria-labelledby"), "albumClassic");
  await checkFirstPage("Enten", 0, classicPages);
  await page.waitForFunction(() => album.getAnimations().length === 0);
  const turn = await page.evaluate(() => {
    const position = () => document.querySelector(".rings").getBoundingClientRect().toJSON();
    const before = position();
    albumChristmas.click();
    const layer = document.querySelector(".turn-layer");
    return {
      stationary: JSON.stringify(before) === JSON.stringify(position()),
      faces: layer.querySelectorAll(".turn-face").length,
      front: !!layer.querySelector(".turn-face:not(.back) .album-list:not(.winter-chapter) .chapter-bar"),
      back: !!layer.querySelector(".turn-face.back .winter-chapter .specimen"),
      inert: layer.inert && !layer.querySelector("[id]"),
    };
  });
  assert.deepEqual(turn, { stationary: true, faces: 2, front: true, back: true, inert: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForSelector(".turn-layer", { state: "detached" });
  assert.equal(await page.locator("#albumGrid button").count(), Math.min(6, entries.length));
  assert.equal(await page.textContent("#albumNote"), "Nur beim Weihnachtsevent.");
  assert.equal(await page.getAttribute("#albumGrid", "aria-labelledby"), "albumChristmas");
  await checkFirstPage("Weihnachten", classicPages, winterPages);
  const iceIndex = await page.evaluate(id => DUCK_CATALOG.findIndex(entry => entry.id === id), ice.id);
  const iceCard = page.locator('#albumGrid button[data-index="' + iceIndex + '"]');
  await iceCard.click();
  await page.waitForSelector("#albumPicture.ready");
  for (const img of [iceCard.locator("img"), page.locator("#albumPicture")]) {
    assert.match(await img.getAttribute("src"), /ice-silhouette\.svg/);
    assert(await img.evaluate(async image => {
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 100;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(image, 0, 0, 100, 100);
      return ctx.getImageData(14, 23, 72, 54).data.every((v, i) => v === (i % 4 === 3 ? 255 : 0));
    }), "The ice must be solid black before discovery");
  }
  assert(!images.some(url => url.includes(ice.family)));
  assert(await page.isHidden("#albumVisibility"));
  await page.waitForTimeout(140);
  const reverse = await page.evaluate(() => {
    albumClassic.click();
    const layer = document.querySelector(".turn-layer.vertical");
    const sheet = layer.querySelector(".turn-face:not(.back)");
    const oldTab = layer.querySelector(':scope > .album-list .index-toggle');
    const { x, y, width, height } = oldTab.getBoundingClientRect();
    // Test the landing position synchronously, before the turn layer is
    // removed. Temporarily enable hit testing on the noninteractive copy.
    layer.inert = false;
    layer.style.pointerEvents = "auto";
    sheet.hidden = false;
    const covered = sheet.contains(document.elementFromPoint(x + width / 2, y + height / 2));
    sheet.hidden = true;
    layer.style.pointerEvents = "";
    layer.inert = true;
    return { portrait: !!layer.querySelector(".turn-face.back .specimen"), covered };
  });
  assert.deepEqual(reverse, { portrait: true, covered: true }, "The turning page must cover the old active tab");
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForSelector(".turn-layer", { state: "detached" });
  assert.equal(await page.getAttribute("#albumClassic", "aria-pressed"), "true");
  await page.keyboard.press("Escape");
  await page.waitForSelector("#album", { state: "hidden" });
  await page.evaluate(family => duckAlbum.collect(family, 80, 120), ice.family);
  await page.waitForSelector("#discovery .christmas-label");
  assert.equal(await page.textContent("#discovery .christmas-label"), "Weihnachten");
  await page.click("#albumToggle");
  assert.equal(await page.getAttribute("#albumChristmas", "aria-pressed"), "true");
  assert.equal(await page.textContent("#albumCount"), "1 / " + entries.length);
  assert.equal(await page.textContent("#albumName"), ice.names.de);
  assert.match(await page.getAttribute("#albumPicture", "src"), /xmas_ice_duck\./);
  assert.equal(await page.textContent("#albumRarity"), "Sehr selten");
  assert.equal(await page.textContent("#albumNote"), "");
  assert.equal(await page.locator("#albumGrid .found").count(), 1);
  await page.close();
  console.log("Both paper faces, orientation changes, chapter counters and Christmas discovery passed.");
}

async function turningCorner(browser) {
  for (const stacked of [false, true]) {
    const page = await isolatedPage(browser, stacked ? { viewport: { width: 390, height: 844 } } : {});
    await page.addInitScript(() => localStorage.setItem("cozysite.ducks.classic", "1"));
    await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
    await page.clock.pauseAt(new Date("2026-01-01T00:00:30Z"));
    await page.goto(url, { waitUntil: "networkidle" });
    await page.clock.runFor(64);
    await page.evaluate(async () => {
      albumToggle.click();
      await Promise.all(album.getAnimations().map(animation => animation.finished));
    });
    const button = page.locator("#albumClose");
    const rest = await button.boundingBox();
    for (const forward of [true, false]) {
      await page.keyboard.press(forward ? "ArrowRight" : "ArrowLeft");
      // On phones the upper corner travels on the back of the sheet.
      await page.clock.runFor(stacked === forward ? 400 : 220);
      const box = await button.boundingBox();
      assert(stacked ? box.y > rest.y + 40 : box.x < rest.x - 40, JSON.stringify({ stacked, forward, rest, box }));
      assert(await button.evaluate(el => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return document.activeElement === el && getComputedStyle(el).opacity > .8 &&
          el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
      }), "The moving close button lost focus or its click target");
      if (!forward) {
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        assert(await page.isHidden(".turn-layer"));
        await page.clock.resume();
        await page.waitForSelector("#album", { state: "hidden" });
      } else {
        await page.clock.runFor(660);
        assert.deepEqual(await button.boundingBox(), rest);
      }
    }
    await page.close();
  }
  console.log("The close control follows both orientations and stays clickable during a turn.");
}

async function rearDuck(browser) {
  const page = await isolatedPage(browser, { reducedMotion: "reduce" });
  await page.addInitScript(() => localStorage.setItem("cozysite.ducks.classic", "7"));
  await page.goto(url, { waitUntil: "networkidle" });
  // Place a real special visitor in the paused rain. Neither the flight
  // itself nor a long-press preview should be needed to find this motif.
  const { x, y, blink, probability } = await page.evaluate(async () => {
    const entry = DUCK_BY_FAMILY.get("back_duck");
    const duck = createCanvasDuck();
    configureFreshDuckSpawn(duck, null, 0, entry.family);
    await artStore.ensure(duck.asset, 256);
    const x = innerWidth / 2, y = innerHeight / 2;
    setDuckPath(duck, x - duck.size / 2, y - duck.size / 2, innerHeight, 12);
    duck.driftStart = 0;
    restartDuckAnimation(duck);
    visitors.push(duck);
    requestDuckFrame();
    await new Promise(requestAnimationFrame);
    return { x, y, blink: !!(entry.eyes || DUCK_EYES[entry.family]), probability: specialProbability(entry) };
  });
  assert.equal(blink, false);
  await page.mouse.click(x, y);
  await page.click("#albumToggle");
  await page.waitForSelector('#albumPicture.ready:not(.silhouette)[src*="/back_duck.webp"]');
  assert.equal(await page.textContent("#albumName"), "Ente von hinten");
  assert.equal(await page.textContent("#albumRarity"), "Ungewöhnlich");
  const odds = (await page.textContent("#albumNote")).match(/(\d+)\s+von\s+(\d+)/);
  assert(odds && Math.abs(odds[1] / odds[2] - probability) < 1e-12, "Wrong special draw odds");
  assert.deepEqual(await page.evaluate(() => ["classic", "ruecken"].map(
    id => localStorage.getItem("cozysite.ducks." + id))), ["7", "1"]);
  await page.close();
}

async function layouts(browser) {
  const page = await isolatedPage(browser, { reducedMotion: "reduce" });
  await page.goto(url, { waitUntil: "networkidle" });
  await page.evaluate(() => {
    for (const entry of DUCK_CATALOG) localStorage.setItem("cozysite.ducks." + entry.id, "1");
  });
  await page.reload({ waitUntil: "networkidle" });
  for (const [width, height] of [[1280, 720], [390, 844], [320, 568], [740, 414], [568, 320]]) {
    await page.setViewportSize({ width, height });
    for (const code of ["de", "en", "es", "fr"]) {
      const shifts = await page.evaluate(code => {
        setLanguage(code);
        const byId = id => document.getElementById(id);
        specialDucksToggle.checked = false;
        byId("albumToggle").click();
        const positions = [], horizontal = [];
        const record = () => {
          const box = byId("albumNext").getBoundingClientRect();
          positions.push(box.top);
          horizontal.push(box.left);
        };
        record();
        byId("albumShowAll").click();
        record();
        for (const card of byId("albumGrid").children) {
          card.click();
          record();
          if (!byId("albumVisibility").hidden) {
            byId("albumVisibility").click();
            record();
            byId("albumShowAll").click();
            record();
          }
        }
        byId("albumNext").click();
        record();
        byId("albumChristmas").click();
        for (const card of byId("albumGrid").children) {
          card.click();
          record();
        }
        byId("albumEvents").click();
        for (let page = 0; page < 2; page++) {
          if (page) byId("albumNext").click();
          for (const card of byId("albumGrid").children) {
            card.click();
            record();
          }
        }
        byId("albumClassic").click();
        const overflowing = album.scrollWidth > album.clientWidth || album.scrollHeight > album.clientHeight;
        byId("albumClose").click();
        const shift = coords => Math.max(...coords) - Math.min(...coords);
        return { delta: Math.max(shift(positions), shift(horizontal)), overflowing };
      }, code);
      assert(!shifts.overflowing && shifts.delta < 1, [code, width, height, JSON.stringify(shifts)].join(" "));
    }
  }
  await page.close();
  console.log("Stable book layout in four languages, portrait and landscape passed.");
}

async function largeAlbum(browser) {
  const page = await isolatedPage(browser, { viewport: { width: 320, height: 568 }, reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const read = Storage.prototype.getItem;
    window.albumReads = 0;
    localStorage.setItem("cozysite.ducks.classic", "1");
    Storage.prototype.getItem = function(key) {
      if (key.startsWith("cozysite.ducks.")) window.albumReads++;
      return read.call(this, key);
    };
  });
  // Only test catalogue and DOM scale. All fake entries share the same
  // source pixels, served through unique URLs in this page alone.
  await page.route("**/album.js*", async route => {
    const response = await route.fetch();
    const prefix = 'while (DUCK_CATALOG.length < 1000 + CHRISTMAS_DUCKS.length) { const i = DUCK_CATALOG.length; DUCK_CATALOG.push({ id:"probe"+i, family:"album_probe_"+i, rarity:"common" }); }\n';
    await route.fulfill({ response, body: prefix + await response.text() });
  });
  const image = readFileSync(join(__dirname, "..", "images", "ducks", "web", "128", "duck.webp"));
  const assets = new Set();
  await page.route("**/images/ducks/web/*/album_probe_*.webp*", route => {
    assets.add(route.request().url());
    return route.fulfill({ contentType: "image/webp", body: image });
  });
  await page.goto(url, { waitUntil: "networkidle" });
  await page.click("#albumToggle");
  assert.equal(await page.textContent("#albumCount"), "1 / 1000");
  assert.equal(assets.size, 0);
  assert.equal(await page.locator("#albumGrid button").count(), 6);
  await page.click("#albumIndexToggle");
  await page.fill("#albumSearch", "#998");
  assert.equal(await page.locator("#albumResults button").count(), 1);
  assert.equal(assets.size, 0, "Opening the index fetched hidden artwork");
  await page.click("#albumIndexToggle");
  await page.fill("#albumPage input", "167");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelectorAll("#albumGrid img.ready").length === 4);
  assert.equal(await page.locator("#albumGrid button").count(), 4);
  assert(assets.size <= 5 && assets.size >= 4);
  assert(await page.evaluate(() => album.scrollWidth <= album.clientWidth));
  // A burst of previous-page requests should only decode the first and
  // final page, at most six cards and one portrait apiece.
  await page.waitForSelector("#albumPicture.ready");
  await page.waitForTimeout(150);
  assets.clear();
  await page.evaluate(() => {
    for (let i = 0; i < 24; i++) document.getElementById("albumPrev").click();
  });
  await page.waitForFunction(() => document.querySelector("#albumGrid button").dataset.index === String(852 + CHRISTMAS_DUCKS.length) &&
    document.querySelectorAll("#albumGrid img.ready").length === 6 && document.querySelector("#albumPicture.ready"));
  assert(assets.size <= 14, assets.size + " requests after rapid paging");
  console.log("24 rapid page changes used", assets.size, "different image URLs.");
  await page.click("#albumClose");
  await page.evaluate(() => { window.albumReads = 0; });
  await page.click("#albumToggle");
  assert.equal(await page.evaluate(() => window.albumReads), 0);
  await page.close();
  console.log("1,000 classic entries plus Christmas stayed on the requested page and reused discoveries.");
}

async function personalAlbum(browser) {
  const page = await isolatedPage(browser, { viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  await page.goto(url, { waitUntil: "networkidle" });
  assert(await page.isHidden("#albumToggle"));
  await page.evaluate(() => {
    localStorage.setItem("cozysite.ducks.bread", "27");
    duckAlbum.collect("duck", 160, 160);
    duckAlbum.collect("bread_duck", 160, 160);
  });
  assert.equal(await page.textContent(".discovery-caption strong"), "Sammelbuch freigeschaltet!");
  await page.click("#albumToggle");
  assert.equal(await page.evaluate(() => localStorage.getItem("cozysite.ducks.bread")), "27");
  await page.click("#albumIndexToggle");
  await page.fill("#albumSearch", "Brille");
  assert.equal(await page.locator("#albumResults button").count(), 0, "Hidden name was searchable");
  await page.fill("#albumSearch", "#003");
  await page.click("#albumResults button");
  assert(await page.isHidden("#albumDefault"));
  await page.click("#albumIndexToggle");
  await page.fill("#albumSearch", "brot");
  await page.press("#albumSearch", "Enter");
  await page.click("#albumDefault");
  assert.equal(await page.evaluate(() => getRainDefault().id), "bread");
  assert(await page.isHidden("#albumVisibility"));
  await page.click("#albumAdd");
  await page.setInputFiles("#personalFile", { name: "broken.png", mimeType: "image/png", buffer: Buffer.from("abc") });
  await page.waitForSelector("#personalDialog .motif-error");
  assert(await page.isDisabled("#savePersonal"));
  await page.setInputFiles("#personalFile", join(__dirname, "..", "images", "ducks", "non_glowing_version", "duck.png"));
  await page.waitForSelector("#choosePersonal img");
  await page.fill("#personalName", "Mondente <3");
  await page.click("#savePersonal");
  await page.waitForSelector('#albumPicture.ready[src^="blob:"]');
  assert.equal(await page.textContent("#albumName"), "Mondente <3");
  assert.equal(await page.getAttribute("#albumVisibility", "aria-checked"), "false");
  await page.click("#albumVisibility");
  assert.equal(await page.getAttribute("#albumVisibility", "aria-checked"), "true");
  await page.click("#albumDefault");
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForFunction(() => getRainDefault().personal && duckPool.every(d =>
    d.familyKey === getRainDefault().family && d.asset.image));
  await page.click("#albumToggle");
  assert.equal(await page.textContent("#albumName"), "Mondente <3");
  assert(await page.isDisabled("#albumDefault"));
  await page.click("#albumRemove");
  await page.click("#deleteDialog .motif-cancel");
  await page.click("#albumRemove");
  await page.click("#deletePersonal");
  await page.waitForSelector("#deleteDialog", { state: "hidden" });
  assert(await page.evaluate(async () => !(await personalDucks.list()).length &&
    getRainDefault().id === "classic" && !localStorage.getItem("cozysite.rainDefault") &&
    !localStorage.getItem("cozysite.companionDucks")?.includes("personal-") &&
    localStorage.getItem("cozysite.ducks.bread") === "27"));
  await page.close();
  console.log("Album unlock, search, PNG preview, default, reload and deletion passed.");
}

async function main() {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    await turningCorner(browser);
    await personalAlbum(browser);
    await motion(browser);
    await chapters(browser);
    await rearDuck(browser);
    await layouts(browser);
    await largeAlbum(browser);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
