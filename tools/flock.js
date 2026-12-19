"use strict";
// Local stress scene only. Separate artwork per variant, identical motion
// for every setting, no catalogue access, discoveries or encounter timers.
const DESKTOP_LAYOUT_BREAKPOINT = 921;
const versionedUrl = path => "../" + path;
const randomBetween = (a, b) => a + Math.random() * (b - a);
const element = id => document.getElementById(id);
const form = document.querySelector("form");
const settings = {
  starCount: 60, starSize: 6, starSizeVariance: 75, skyStyle: "cotton",
  cloudCount: 16, cloudSpeed: 20, cloudSize: 300, cloudSizeVariance: 85, cloudShapeVariance: 100,
};
const night = [54, 80, 135];
let canvas = element("scene"), scene, pending = 0, running = false, preparing = false;
let prev = 0, elapsed = 0, sample = 0;
const times = [];

function surface(side) {
  const img = document.createElement("canvas");
  img.width = img.height = side;
  return img.getContext("2d", { willReadFrequently: true });
}

async function sourceImage(mode) {
  const image = new Image();
  image.src = "../images/ducks/web/" + (mode === "file" ?
    "glowing_vesion/duck_glow.webp" : "non_glowing_version/duck.webp");
  await image.decode();
  return image;
}

function testVariant(source, index, mode, glow) {
  // A 128px body with an optional 166px glow border. This simulates
  // separate decoded assets, not hundreds of downloads or full-size PNGs.
  const ctx = surface(mode === "file" ? 166 : 128);
  const side = ctx.canvas.width;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, side, side);
  ctx.translate(side / 2, side / 2 + 11);
  ctx.fillStyle = "hsl(" + index * 137.508 % 360 + " 75% 59%)";
  ctx.strokeStyle = "#203753";
  ctx.lineWidth = 1.65;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-15, -12, -15, 12, 0, 0);
  ctx.bezierCurveTo(15, -12, 15, 12, 0, 0);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 3, 0, 2 * Math.PI);
  ctx.fill();
  ctx.stroke();
  return { image: mode === "browser" ? glow(ctx.canvas, 2) : ctx.canvas };
}

function eyelid() {
  const ctx = surface(64);
  ctx.fillStyle = "#fefbf6";
  ctx.beginPath();
  ctx.arc(32, 32, 31, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#171310";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(13, 30);
  ctx.quadraticCurveTo(32, 43, 51, 30);
  ctx.stroke();
  return { image: ctx.canvas };
}

function makeScene(target, count, art, mode, force2D = false) {
  let failed = false;
  const renderer = !force2D && createRainRenderer(target, () => { failed = true; });
  let ctx;
  if (!renderer) {
    // A canvas that rejected the WebGL renderer may still own its context.
    if (!target.getContext("2d")) {
      const replacement = target.cloneNode();
      target.replaceWith(replacement);
      target = canvas = replacement;
    }
    ctx = target.getContext("2d");
  }
  const clouds = createCloudField();
  const stars = createStarField();
  const lid = eyelid();
  const factor = mode === "off" ? 1 : 1229 / 950;
  const ducks = Array.from({ length: count }, (_, i) => ({
    asset: art[i % art.length], phase: (i * .569840291) % 1, x: (i * .754877666 + .5) % 1,
    depth: .4 + 1.35 * (i / Math.max(1, count - 1)) ** 1.35,
    period: 3100 + i % 53 * 31, offset: (i * 1997 + 450) % 4100,
  }));

  function prepare(asset) {
    if (renderer) renderer.prepare(asset);
    else if (asset.image.paintSprite) {
      const cache = surface(166);
      asset.image.paintSprite(cache, 166);
      asset.image = cache.canvas;
    }
    if (failed) throw Error("Grafikspeicher nicht verfügbar");
  }
  function draw(asset, x, y, w, h, angle, opacity = 1) {
    if (renderer) return renderer.draw(asset, x, y, w, h, angle, opacity);
    const c = Math.cos(angle), s = Math.sin(angle);
    ctx.setTransform(c, s, -s, c, x, y);
    ctx.globalAlpha = opacity;
    ctx.drawImage(asset.image, -w / 2, -h / 2, w, h);
  }
  function star(asset, x, y, w, h, alpha) { draw(asset, x, y, w, h, 0, alpha); }

  function frame(now, blink, sky) {
    const { width, height } = target;
    if (renderer) renderer.begin(width, height, night);
    else {
      ctx.resetTransform();
      ctx.clearRect(0, 0, width, height);
      ctx.imageSmoothingQuality = "low";
    }
    if (sky) stars(now, width, height, false, star, settings);
    const slices = sky && clouds.update(now, width, height, count, true, false, settings);
    const base = width < 600 ? 52 : 82;
    let layer = 0;
    for (let i = 0; i <= count; i++) {
      while (slices && layer < slices.length && slices[layer].before === i) {
        const part = slices[layer++];
        draw(part.asset, part.x, part.y, part.width, part.height, 0);
      }
      if (i === count) break;
      const duck = ducks[i];
      const p = (duck.phase + now * (.2 + .8 * duck.depth) / 14000) % 1;
      const size = base * duck.depth;
      const x = duck.x * width + Math.sin(p * 6.28 + i) * 15;
      const y = p * height;
      const angle = Math.sin(i + 8 * p) * .37;
      draw(duck.asset, x, y, size * factor, size * factor, angle);
      if (blink && (now + duck.offset) % duck.period < 140) {
        // Both eyes reuse one small patch, in the parent's coordinate system.
        const c = Math.cos(angle) * size, s = Math.sin(angle) * size;
        for (let eye = 0; eye < 2; eye++) {
          const u = eye ? .162 : -.164;
          draw(lid, x + u * c + .127 * s, y + u * s - .127 * c, size * .109, size * .109, angle);
        }
      }
    }
    if (renderer) renderer.end();
    if (failed) throw Error("Grafikspeicher nicht verfügbar");
  }
  return { prepare, frame, renderer, dispose: () => { if (renderer) renderer.dispose(); } };
}

function requestDuckFrame() {
  if (!pending && scene && !preparing && !document.hidden) pending = requestAnimationFrame(animate);
}

function animate(now) {
  pending = 0;
  if (preparing || !scene) return;
  if (prev && running) {
    const dt = now - prev;
    elapsed += dt;
    times.push(dt);
  }
  prev = now;
  try {
    scene.frame(elapsed, element("blink").checked, element("sky").checked);
  } catch (error) {
    if (scene.renderer) start(true);
    else {
      running = false;
      element("timing").textContent = error.message;
    }
    return;
  }
  if (running && now - sample > 1500 && times.length) {
    times.sort((a, b) => a - b);
    const p95 = times[Math.ceil(times.length * .95) - 1];
    const rate = 1000 * times.length / times.reduce((a, b) => a + b, 0);
    element("timing").textContent = (rate.toFixed(1) + " FPS · P95 " + p95.toFixed(1) + " ms").replaceAll(".", ",");
    sample = now;
    times.length = 0;
  }
  if (running) requestDuckFrame();
}

function resetSample() {
  times.length = 0;
  sample = performance.now();
  prev = 0;
  requestDuckFrame();
}

async function start(force2D = false) {
  if (preparing) return;
  preparing = true;
  const count = Number(form.elements.ducks.value);
  const n = Math.min(count, Number(form.elements.motifs.value));
  form.elements.motifs.value = String(n);
  const mode = form.elements.glow.value;
  const timing = element("timing"), details = element("details");
  const controls = [...form.elements, element("pause")];
  for (const control of controls) control.disabled = true;
  timing.textContent = "Vorbereitung …";
  details.textContent = "Testmotive werden vorbereitet …";
  if (scene) scene.dispose();
  scene = null;
  try {
    const source = await sourceImage(mode);
    const art = [], glow = createRainGlow();
    async function inSteps(label, work) {
      let slice = performance.now();
      for (let i = 0; i < n; i++) {
        work(i);
        if (performance.now() - slice > 5) {
          details.textContent = label + " · " + (i + 1) + " / " + n;
          await new Promise(requestAnimationFrame);
          slice = performance.now();
        }
      }
    }
    await inSteps("Testmotive zeichnen", i => art.push(testVariant(source, i, mode, glow)));
    scene = makeScene(canvas, count, art, mode, force2D);
    // Frontmost ducks get first choice of the large slots.
    const prepare = i => scene.prepare(art[(count - i - 1) % n]);
    try {
      await inSteps("Bilder vorbereiten", prepare);
    } catch (error) {
      if (!scene.renderer) throw error;
      scene.dispose();
      scene = makeScene(canvas, count, art, mode, true);
      await inSteps("Bilder vorbereiten", prepare);
    }
    elapsed = 0;
    running = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    element("pause").textContent = running ? "Pause" : "Weiter";
    const type = scene.renderer ? "WebGL 2" : "Canvas 2D";
    const label = form.elements.glow.selectedOptions[0].text;
    details.textContent = count + " Enten · " + n + (n === 1 ? " Testmotiv" : " Testmotive") + " · " + type + " · " + label;
    timing.textContent = running ? "Messung läuft …" : "Pausiert";
  } catch (error) {
    if (scene) scene.dispose();
    scene = null;
    details.textContent = "Test konnte nicht starten. " + error.message;
    timing.textContent = "Bitte erneut versuchen";
  } finally {
    preparing = false;
    for (const control of controls) control.disabled = false;
    resetSample();
  }
}

function resize() {
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  resetSample();
}

if (!new URLSearchParams(location.search).has("manual")) {
  if (innerWidth < 640) {
    form.elements.ducks.value = "400";
    form.elements.motifs.value = "60";
  }
  form.addEventListener("submit", e => { e.preventDefault(); start(); });
  for (const id of ["sky", "blink"]) element(id).addEventListener("change", resetSample);
  element("pause").addEventListener("click", e => {
    running = !running;
    element("timing").textContent = running ? "Messung läuft …" : "Pausiert";
    e.target.textContent = running ? "Pause" : "Weiter";
    resetSample();
  });
  element("fold").addEventListener("click", e => {
    const panel = element("panel");
    panel.hidden = !panel.hidden;
    e.target.textContent = panel.hidden ? "Ausklappen" : "Einklappen";
    e.target.setAttribute("aria-expanded", String(!panel.hidden));
  });
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", resetSample);
  resize();
  start();
}
