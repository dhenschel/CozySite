"use strict";

// The exporter supplies the same makeScene(), testVariant(), settings and
// renderer as flock.html. Add the normal site's default night sky effects.
let canvas = element("scene"), used2D = false;
const source = element("duck");
const atlas = element("clouds");
const versionedUrl = path => {
  if (path === "images/clouds.webp") return atlas.src;
  if (path === "images/wind.webp") return element("wind").src;
  throw Error("Textur fehlt in der Testdatei.");
};
const cirrus = createCirrusField(element("wisps"));
const wind = createWindField(element("gusts"));
function requestDuckFrame() {} // The benchmark owns the only frame loop.

const stages = [[30, 7], [400, 60], [1000, 300]];
const warmUp = 1000, duration = 5000;
const number = n => n.toLocaleString("de-DE");
const decimal = n => n.toFixed(1).replace(".", ",");
const progress = element("progress");
const rows = stages.map(([count, motifs]) => {
  const row = element("results").insertRow();
  const title = document.createElement("th");
  title.scope = "row";
  title.textContent = number(count);
  row.appendChild(title);
  row.insertCell().textContent = motifs;
  return { fps: row.insertCell(), p95: row.insertCell() };
});

let active, report;
function nextFrame(run) {
  return new Promise((resolve, reject) => {
    run.interrupt = reject;
    run.id = requestAnimationFrame(now => {
      run.interrupt = null;
      resolve(now);
    });
  });
}

function release(run) {
  if (run.scene) run.scene.dispose();
  run.scene = null;
  // Return backing stores promptly, especially on older mobile Safari.
  for (const { image } of run.art) if (image) (image.body || image).width = 0;
  run.art = [];
}

async function prepare(run, i) {
  const [count, motifs] = stages[i];
  const glow = createRainGlow();
  // makeScene holds these asset objects. Filling each in turn lets the 2D
  // path discard the 128 px source as soon as its glowing sprite is ready.
  run.art = Array.from({ length: motifs }, () => ({}));
  run.scene = makeScene(canvas, count, run.art, "browser", run.use2D);
  used2D = run.use2D = !run.scene.renderer;
  const engine = run.use2D ? "Canvas 2D" : "GPU · WebGL 2";
  let slice = performance.now();
  for (let j = 0; j < motifs; j++) {
    const index = (count - j - 1) % motifs;
    const asset = run.art[index];
    asset.image = testVariant(source, index, "browser", glow).image;
    const body = asset.image.body;
    run.scene.prepare(asset);
    if (run.use2D) body.width = 0;
    if (performance.now() - slice > 5) {
      element("state").textContent = engine + " · " + (j + 1) + " / " + motifs + " Motive";
      await nextFrame(run);
      slice = performance.now();
    }
  }
  return engine;
}

async function measure(run, i, engine) {
  const times = [];
  element("state").textContent = engine + " · Aufwärmen";
  const start = await nextFrame(run);
  let now = start, previous = start, sample = null, update = 0, slow = 0;
  for (;;) {
    const elapsed = now - start;
    const dt = now - previous;
    // Keep a blocked device stoppable. Never pass an aborted stage off as
    // a full measurement, or move on to a heavier stage after a long stall.
    slow = dt > 180 ? slow + 1 : 0;
    if (slow >= 3 || dt > 900) return null;
    if (sample !== null && dt > 0) times.push(dt);
    if (elapsed >= warmUp && sample === null) sample = now;
    if (sample !== null && now - sample >= duration) break;
    if (now >= update) {
      progress.value = i + Math.min(1, elapsed / (warmUp + duration));
      if (sample !== null) {
        const remaining = Math.ceil((sample + duration - now) / 1000);
        const status = engine + " · Noch " + remaining + " Sek.";
        if (element("state").textContent !== status) element("state").textContent = status;
      }
      update = now + 250;
    }
    wind.update(now, run.width, run.height, false, true, 100);
    run.scene.frame(elapsed, true, true);
    previous = now;
    now = await nextFrame(run);
  }
  // These are animation callbacks, not GPU readbacks or guaranteed screen
  // presentations. No synchronous readPixels() in the measurement loop.
  times.sort((a, b) => a - b);
  return {
    engine, fps: 1000 * times.length / (now - sample),
    p95: times[Math.ceil(times.length * .95) - 1],
  };
}

function finish(run, message = "") {
  if (active !== run) return;
  active = null;
  cancelAnimationFrame(run.id);
  if (run.interrupt) run.interrupt();
  release(run);
  wind.configure("off", 0, "cotton");
  cirrus(0, 0, true);
  element("weather").hidden = true;
  canvas.hidden = true;
  canvas.width = canvas.height = 1;
  element("live").hidden = true;
  element("home").hidden = false;
  element("action").textContent = "Erneut testen";
  const hasData = !!run.results.length;
  const engines = [...new Set(run.results.map(r => r.engine))].join(" / ");
  const system = engines + " · " + run.width + " × " + run.height + " Pixel";
  element("system").textContent = system;
  element("system").hidden = !hasData;
  element("notice").textContent = message;
  element("notice").hidden = !message;
  element("title").textContent = hasData ? "Dein Ergebnis" : "Entenregen im Test";
  element("description").textContent = hasData
    ? "Die Bildrate schätzen wir anhand der Animationsaufrufe im Browser. Die Motive sind simuliert."
    : intro;
  element("hint").textContent = hasData
    ? "Bei 95 % der Bilder war der Abstand zum vorigen Bild höchstens so lang wie der P95-Wert. Kürzer ist besser."
    : "Lass den Test im Vordergrund und halte das Handy in derselben Ausrichtung.";
  element("copy").hidden = !hasData;
  element("copyText").textContent = "Kopieren";
  const lines = [
    "CozySite · Entenregen im Test", system,
    "Simulierte Motive mit Leuchten, Blinzeln, Wind, Wolken, Schleiern und Sternen",
    "Je 1 s Aufwärmen und 5 s Messung der Animationsaufrufe",
  ];
  rows.forEach((row, i) => {
    const result = run.results[i];
    row.fps.textContent = row.p95.textContent = "";
    if (!result) return;
    row.fps.textContent = decimal(result.fps);
    row.p95.textContent = decimal(result.p95) + " ms";
    lines.push(number(stages[i][0]) + " Enten · " + stages[i][1] + " Motive · " + result.engine +
      " · " + row.fps.textContent + " Bilder/s · P95 " + row.p95.textContent);
  });
  if (message) lines.push(message);
  report = lines.join("\n");
  element("title").focus({ preventScroll: true });
}

async function begin() {
  if (active || document.hidden) return;
  const run = active = {
    use2D: element("force").checked, results: [], art: [],
    width: innerWidth, height: innerHeight,
  };
  // A canvas previously bound to a 2D context cannot later become WebGL.
  if (used2D && !run.use2D) {
    const fresh = canvas.cloneNode();
    canvas.replaceWith(fresh);
    canvas = fresh;
    used2D = false;
  }
  canvas.width = run.width;
  canvas.height = run.height;
  canvas.hidden = false;
  element("home").hidden = true;
  element("manual").hidden = true;
  element("manual").value = "";
  element("live").hidden = false;
  element("stop").focus({ preventScroll: true });
  report = "";
  try {
    element("weather").hidden = false;
    wind.configure("soft", 2, "cotton");
    cirrus(55, 20, false);
    for (let i = 0; i < stages.length; i++) {
      element("stage").textContent = (i + 1) + " / " + stages.length + " · " + number(stages[i][0]) + " Enten";
      element("state").textContent = "Motive vorbereiten …";
      progress.value = i;
      await nextFrame(run);
      let result;
      try {
        result = await measure(run, i, await prepare(run, i));
      } catch (error) {
        if (active !== run || run.use2D) throw error;
        // A lost WebGL context invalidates this entire sample. Retake only
        // the failed stage in Canvas 2D, retaining earlier, labelled results.
        release(run);
        run.use2D = true;
        await nextFrame(run);
        result = await measure(run, i, await prepare(run, i));
      }
      if (!result) return finish(run, "Der Test hat wegen starker Verzögerungen angehalten.");
      run.results.push(result);
      release(run);
      if (result.fps < 9 && i < stages.length - 1) {
        return finish(run, "Der Test hat angehalten, um das Gerät zu entlasten.");
      }
    }
    finish(run);
  } catch {
    finish(run, "Der Browser konnte die Szene nicht zeichnen. Bitte versuche es mit Canvas 2D.");
  }
}

const intro = element("description").textContent;
element("start").addEventListener("click", begin);
function stop() { if (active) finish(active, "Test gestoppt. Nur vollständige Stufen zählen."); }
element("stop").addEventListener("click", stop);
window.addEventListener("keydown", event => { if (event.key === "Escape") stop(); });
window.addEventListener("pagehide", stop);
document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
window.addEventListener("resize", () => {
  if (active && (innerWidth !== active.width || innerHeight !== active.height)) {
    finish(active, "Bildgröße geändert. Bitte starte den Test erneut.");
  }
});
element("copy").addEventListener("click", async () => {
  const text = report;
  try {
    await navigator.clipboard.writeText(text);
    if (text === report) element("copyText").textContent = "Kopiert";
  } catch {
    if (text !== report) return;
    const field = element("manual");
    field.value = text;
    field.hidden = false;
    field.focus();
    field.select();
  }
});

Promise.all([source.decode(), atlas.decode(), element("wind").decode()]).then(() => {
  element("start").disabled = false;
}).catch(() => {
  element("notice").hidden = false;
  element("notice").textContent = "Dieser Browser kann die Testbilder nicht laden.";
});
