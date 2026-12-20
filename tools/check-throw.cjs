// node tools/check-throw.cjs 8186
// Drive real mouse and touch input against the same duck under a virtual clock.
"use strict";
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const port = Number(process.argv[2] || 8186);

async function checkThrows(page) {
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T00:00:30Z"));
  await page.goto("http://127.0.0.1:" + port + "/", { waitUntil: "networkidle" });
  const tick = ms => page.clock.runFor(ms);
  await tick(64);
  await page.evaluate(async () => {
    setUiHidden(true);
    cloudToggle.checked = false;
    Object.assign(state, { count: 1, size: 64, sizeVariance: 0, drift: 0, driftVariance: 0 });
    renderDucks(true);
    const duck = duckPool[0];
    await artStore.ensure(duck.asset, 256);
    setDuckPath(duck, (innerWidth - duck.size) / 2, (innerHeight - duck.displayHeight) / 2, innerHeight, 14);
    restartDuckAnimation(duck);
  });
  await tick(32);
  const pose = () => page.evaluate(() => {
    const d = duckPool[0];
    const p = getDuckVisualState(d, performance.now());
    return {
      x: p.left + p.size / 2, y: p.top + p.displayHeight / 2,
      held: d.isDragged, thrown: !!d.throwMotion, front: foregroundDucks.has(d),
      finds: Number(localStorage.getItem("cozysite.ducks.classic")),
    };
  });
  const pause = paused => page.evaluate(p => setRainPaused(p), paused);
  const grab = async () => {
    const { x, y } = await pose();
    await page.mouse.move(x, y);
    await page.mouse.down();
    assert((await pose()).held, "Missed the visible duck");
  };
  const move = async y => {
    await tick(24);
    await page.mouse.move(195, y);
  };
  // Touchscreen.tap cannot move or cancel a captured pointer.
  const session = await page.context().newCDPSession(page);
  const touch = (type, y) => session.send("Input.dispatchTouchEvent", {
    type, touchPoints: y === undefined ? [] : [{ x: 195, y, id: 1 }],
  });
  await touch("touchStart", (await pose()).y);
  assert((await pose()).held);
  await tick(24);
  await touch("touchMove", 300);
  await touch("touchCancel");
  const cancelled = await pose();
  assert(!cancelled.held && !cancelled.thrown && !cancelled.finds, "Cancelled gesture counted as a release");

  await grab();
  await page.mouse.up();
  const tap = await pose();
  assert(tap.front && !tap.thrown && tap.finds === 1, "A tap must collect and keep the duck in front");
  await grab();
  await move(200);
  await tick(300);
  await page.mouse.up();
  const held = await pose();
  assert(!held.thrown && Math.abs(held.y - 200) < 2);
  await tick(120);
  const fall = (await pose()).y - held.y;
  assert(fall > 0 && fall < 15, "A stationary release should keep the normal fall speed");

  await pause(true);
  await grab();
  await move(320);
  await move(440);
  await page.mouse.up();
  assert(!(await pose()).thrown, "A paused gesture must not queue a throw");
  await pause(false);
  await grab();
  for (const y of [315, 190, 65]) await move(y);
  await page.mouse.up();
  assert((await pose()).thrown, "Quick upward release produced no throw");
  await tick(48);
  await pause(true);
  const frozen = await pose();
  await page.clock.fastForward(1400);
  assert.deepEqual(await pose(), frozen, "The throw moved during pause");
  await pause(false);
  let low = frozen.y, back = frozen;
  for (let i = 0; i < 50 && (low >= -90 || back.y < 0); i++) {
    await tick(48);
    back = await pose();
    low = Math.min(low, back.y);
    assert(back.front && back.finds === 1, "Recycled the duck above the screen");
  }
  assert(low < -90 && back.y >= 0, "An upward throw should disappear above the screen and fall back");
  // Follow the same duck past the release point at y=65. It should already
  // be floating at the speed measured after the stationary release.
  const entry = back;
  await tick(720);
  const before = await pose();
  await tick(720);
  back = await pose();
  assert(before.y < 65 && back.y > 65 && back.front && !back.thrown);
  assert(Math.abs(before.y - entry.y - 6 * fall) < 1);
  assert(Math.abs(back.y - before.y - 6 * fall) < 1);

  await touch("touchStart", back.y);
  assert((await pose()).held, "Could not catch the returning duck");
  for (const dy of [100, 200]) {
    await tick(24);
    await touch("touchMove", back.y + dy);
  }
  await touch("touchEnd");
  const released = await pose();
  assert(released.thrown && released.finds === 1, "Catching must not collect twice");
  await tick(64);
  assert((await pose()).y > released.y + 45, "Downward throw too slow");
  await tick(1400);
  const next = await pose();
  assert(!next.front && !next.thrown && next.y < 180, "Throw persisted into the next fall");

  // Visitors use a separate lifetime and must not leave a ghost in front.
  await page.evaluate(async () => {
    addVisitor("bread_duck", true, performance.now());
    const d = visitors[0];
    await artStore.ensure(d.asset, 256);
    setDuckPath(d, 150 - d.size / 2, 410 - d.displayHeight / 2, innerHeight, 14);
    restartDuckAnimation(d);
  });
  await tick(32);
  await page.mouse.move(150, 410);
  await page.mouse.down();
  assert(await page.evaluate(() => visitors[0].isDragged));
  await tick(32);
  await page.mouse.move(258, 410);
  await page.mouse.up();
  assert(await page.evaluate(() => visitors[0].throwMotion?.sideways));
  await tick(400);
  assert(await page.evaluate(() => !visitors.length && !foregroundDucks.size &&
    !localStorage.getItem("cozysite.ducks.bread")), "Sideways visitor leaked into the next fall");
  assert.deepEqual(errors, []);
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    await checkThrows(await browser.newPage({
      viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: "no-preference",
    }));
    console.log("Tap, hold, cancellation, pause, throw, catch and recycling checked.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
