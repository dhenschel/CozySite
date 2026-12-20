// One transparent weather layer. It shares the flock's clock and only the
// snow artwork with Christmas. No additional downloads or animation loop.
import { createSnowBrushes } from "./winter.js?v=5";

const tau = Math.PI * 2;
const wrap = n => n - Math.floor(n);

function brush(width, height, paint) {
  const image = document.createElement("canvas");
  image.width = width;
  image.height = height;
  // Rasterize these tiny, single-use sources on the CPU. The full-screen
  // canvas still uses the browser's regular accelerated drawImage path.
  paint(image.getContext("2d", { willReadFrequently: true }));
  return image;
}

// Broad defocused glints passing near the camera, also used for wind spray.
function mist(night) {
  return brush(48, 48, c => {
    const tint = night ? "#d2eaff" : "#ffffff";
    const radial = c.createRadialGradient(24, 24, 0, 24, 24, 24);
    radial.addColorStop(0, tint);
    radial.addColorStop(.38, tint + "ad");
    radial.addColorStop(1, tint + "00");
    c.fillStyle = radial;
    c.fillRect(0, 0, 48, 48);
  });
}

// Short exposures in the distance, longer trails with a second reflected
// highlight up close. Bake all shading once instead of a gradient per drop.
function streak(night, style, near) {
  const light = night ? "#def4ff" : "#ffffff";
  const shade = night ? "#729ddf" : "#579bd0";
  return brush(near ? 12 : 5, near ? 90 : 33, c => {
    c.scale(c.canvas.width / 12, c.canvas.height / 90);
    if (style === "plain") {
      c.fillStyle = light;
      c.fill(new Path2D("M3 8a3 3 0 0 1 6 0v74a3 3 0 0 1 -6 0Z"));
    } else if (style === "comic") {
      c.fillStyle = shade;
      c.fill(new Path2D("M6 3 Q18 89 6 89 Q-6 89 6 3Z"));
      c.fillStyle = night ? "#91cbff" : "#b7eaff";
      c.fill(new Path2D("M6 14 Q14 84 6 84 Q-2 84 6 14Z"));
      c.fillStyle = light;
      c.fill(new Path2D("M5 30 Q8 73 4 73 Q2 73 5 30Z"));
    } else {
      const beam = c.createLinearGradient(0, 0, 0, 90);
      beam.addColorStop(0, light + "00");
      beam.addColorStop(.25, light + "86");
      beam.addColorStop(.48, light + (near ? "4d" : "ab"));
      beam.addColorStop(.84, light);
      beam.addColorStop(1, light + "00");
      c.fillStyle = shade + "66";
      c.fill(new Path2D("M6 14 Q16 86 7 89 L6 14Z"));
      c.fillStyle = beam;
      c.fill(new Path2D("M6 0 Q13 90 5 90 Q0 90 6 0Z"));
      c.fillStyle = light;
      c.fillRect(4, 66, 2, 9);
    }
  });
}

// Each band shares a shear transform. This keeps the streak aligned with
// travel as a gust turns, with no rotation or state stack per raindrop.
const depths = [
  // share, speed, width, opacity
  [.54, 365, 2.8, .63],
  [.31, 605, 3.8, .82],
  [.13, 930, 5.45, .94],
  [.02, 1420, 11, .33],
];

// Keep each particle in place as intensity or adaptive quality changes.
// Only the trailing band needs to fade. Everything before it is fully
// visible, and the unused end of the pool can sleep until the next shower.
function particlePool() {
  return { items: [], solid: 0, visible: 0 };
}

function fadeParticles(pool, amount, step, make) {
  const { items, visible } = pool;
  while (items.length < amount) items.push(make(items.length));
  const end = Math.max(visible, amount);
  // A delayed frame must not bring a whole group in at full brightness.
  // While paused, apply explicit setting changes in a single paint.
  step = step ? Math.min(.12, step) : 1;
  let i = Math.min(pool.solid, Math.floor(amount));
  pool.solid = i;
  for (; i < end; i++) {
    const p = items[i];
    const old = i < visible ? p.fade : 0;
    const target = Math.max(0, Math.min(1, amount - i));
    const u = old < target ? Math.min(target, old + step) : Math.max(target, old - step);
    if (!u) break;
    if (u === 1) pool.solid++;
    p.fade = u;
    p.alpha = p.opacity * u * u * (3 - 2 * u);
  }
  pool.visible = i;
}

function makeDrop() {
  return {
    x: Math.random(), y: Math.random(), speed: .74 + Math.random() * .52,
    opacity: .46 + .54 * Math.random(), fade: 0, alpha: 0,
  };
}

function shower(c, layers, brushes, frame, dt, unit, count, ratio) {
  const { width, height, time, rain, wind, night, gust, flash = 0 } = frame;
  const w = width + 140 * unit, h = height + 140 * unit;
  const light = (night ? .76 : 1) * (1 + .38 * flash) * Math.min(1, rain * 3);
  const speed = (.8 + .25 * rain) * unit;
  for (let layer = 0; layer < depths.length; layer++) {
    const [share, velocity, thickness, alpha] = depths[layer];
    const pool = layers[layer];
    fadeParticles(pool, count * share * rain, dt * 4, makeDrop);
    const slant = .055 + wind * (.23 + .38 * gust + .07 * Math.sin(2.4 * time + layer)) * (1.3 - .15 * layer);
    c.setTransform(ratio, 0, ratio * slant, ratio, 0, 0);
    const step = velocity * speed;
    const size = thickness * unit;
    for (let i = 0; i < pool.visible; i++) {
      const p = pool.items[i];
      const dy = step * p.speed;
      p.x = wrap(p.x + dt * dy * slant / w);
      p.y = wrap(p.y + dt * dy / h);
      const x = p.x * w - 70 * unit, y = p.y * h - 70 * unit;
      const length = dy * (.032 + .006 * layer);
      const wide = size * p.speed;
      const opacity = alpha * p.alpha * light;
      if (opacity < .002) continue;
      c.globalAlpha = Math.min(1, opacity);
      c.drawImage(brushes[layer], x - y * slant - wide * .5, y - length / 2, wide, length);
    }
  }
}

function makeFlake(i) {
  const crystal = i % 16 === 0;
  const near = crystal && i % 80 === 32;
  const depth = Math.random();
  const blur = !crystal && i % 27 === 9;
  const kind = crystal ? (near ? 5 : 2) + i % 3 : blur ? 1 : 0;
  return {
    kind, x: Math.random(), y: Math.random(), phase: tau * Math.random(),
    spin: .74 * (Math.random() - .5), frequency: .73 + 1.18 * Math.random(),
    size: near ? 42 + depth * 17 : crystal ? 19 + depth * 16 :
      blur ? 18 + depth * 11 : 3.7 + depth * depth * 7.5,
    opacity: crystal ? .94 : blur ? .39 : .55 + .44 * depth,
    speed: near || blur ? 1.36 : crystal ? .95 : .39 + depth * .77,
    fade: 0, alpha: 0,
  };
}

function snowfall(c, flakes, brushes, frame, dt, unit, amount, ratio) {
  const { width, height, time, night, snow, wind, gust } = frame;
  const light = (night ? .77 : 1) * Math.min(1, snow * 4);
  const air = 9 + 12 * Math.sin(time * .62) + wind * (47 + 69 * gust);
  fadeParticles(flakes, amount, dt * 2.5, makeFlake);
  for (let i = 0; i < flakes.visible; i++) {
    const p = flakes.items[i];
    const phase = time * p.frequency + p.phase;
    const sway = Math.sin(phase);
    const size = unit * p.size, distance = dt * p.speed * unit;
    p.x = wrap(p.x + distance * (air + 32 * sway) / (width + size));
    p.y = wrap(p.y + distance * (52 + 9 * Math.sin(phase * 2)) / (height + size));
    const x = p.x * (width + size) - size / 2, y = p.y * (height + size) - size / 2;
    const opacity = light * p.alpha;
    if (opacity < .002) continue;
    c.globalAlpha = opacity;
    if (p.kind > 1) {
      const a = p.phase + p.spin * time + .19 * sway;
      const cos = ratio * Math.cos(a), sin = ratio * Math.sin(a);
      const tilt = .8 + .2 * Math.cos(phase * .7);
      c.setTransform(cos, sin, -sin * tilt, cos * tilt, x * ratio, y * ratio);
      c.drawImage(brushes[p.kind], -size / 2, -size / 2, size, size);
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
    } else {
      c.drawImage(brushes[p.kind], x - size / 2, y - size / 2, size, size);
    }
  }
}

function feather(night, style) {
  return brush(100, 60, c => {
    const plume = new Path2D("M13 44Q17 32 12 26Q19 27 21 32Q17 23 23 15L28 21L29 13Q38 5 54 6L49 10Q66 5 95 17Q86 21 78 28L65 29L71 32Q60 45 41 44L45 40Q29 47 13 44Z");
    const quill = new Path2D("M4 54Q31 20 79 16Q26 26 7 56Z");
    c.fillStyle = night ? "#e1f4ff" : "#fffdf9";
    if (style === "comic") {
      c.lineJoin = "round";
      c.lineWidth = 5;
      c.strokeStyle = night ? "#5d799d" : "#6e91b6";
      c.stroke(plume);
      c.stroke(quill);
    }
    c.fill(plume);
    if (style !== "plain") {
      c.save();
      c.clip(plume);
      c.fillStyle = night ? "#c4deed" : "#e2eaf0";
      c.fill(new Path2D("M4 54Q33 20 79 16L100 60H0Z"));
      c.lineWidth = 2;
      c.strokeStyle = night ? "#e9faff" : "#fff";
      c.stroke(new Path2D("M23 39Q32 40 37 37 M34 32L54 35 M51 25L66 25"));
      c.restore();
    }
    c.fillStyle = night ? "#8eb4d5" : "#a8bdce";
    c.fill(quill);
  });
}

// Streamers breathe and shed smaller wisps as they pass. Their lift and
// speed follow the same travelling wave as the ducks in the wind.
function gusts(c, lanes, fog, plume, frame, dt, unit, intensity) {
  const { width, height, time, gust, style, night, storm } = frame;
  const comic = style === "comic", natural = style === "cotton";
  const scale = Math.min(1, width / 775) * unit;
  const span = Math.max(.56, scale) * 520;
  const run = width + span;
  const count = Math.min(lanes.length, Math.ceil(3 + width / 550));
  c.fillStyle = night ? "#deeaff" : "#ffffff";
  for (let i = 0; i < count; i++) {
    const lane = lanes[i];
    const wave = Math.sin(time * 3.5 - (lane.x * run - span / 2) / width * 4 + lane.y * 6);
    const v = (405 + 120 * Math.sin(i * 5)) * (.68 + gust * .86 + wave * .21);
    lane.x += dt * unit * v / run;
    if (lane.x >= 1) {
      lane.x -= 1;
      lane.pass++;
      lane.y = lane.base + .12 * Math.sin(lane.pass * 2.4 + i);
    }
    const x = lane.x * run - span / 2;
    const phase = i * 7.82 + time * 2.83;
    const y = height * lane.y + unit * (-33 * wave + 23 * Math.sin(phase * .4));
    const length = span * (.61 + .09 * Math.cos(phase) + .13 * gust);
    const alpha = intensity * (.72 + .24 * wave + .28 * gust) * (night ? .69 : 1);
    const bend = 24 * unit * Math.sin(phase * .64);
    c.save();
    c.translate(x, y);
    c.rotate(.1 * Math.cos(phase) + .1 * wave);
    // Soft air in Natur, two clean arcs in Pur, and a curling tip in Comic.
    if (natural) {
      for (let j = 0; j < 14; j++) {
        const u = wrap(j / 14 + time * .35) - .5;
        const haze = (34 + 14 * Math.sin(phase + j)) * unit;
        const lift = bend * .42 * Math.sin(tau * u) + 7 * unit * Math.cos(phase + j);
        c.globalAlpha = alpha * .21 * Math.cos(Math.PI * u);
        c.drawImage(fog, length * (u - .17), lift - haze / 2, length * .34, haze);
      }
    }
    const lines = natural ? 5 : 2;
    for (let j = 0; j < lines; j++) {
      const half = length * (j ? .28 + .11 * Math.sin(phase + j * 7) : comic ? .37 : .5);
      const dx = j ? length * .11 * Math.sin(phase * .8 + j) : 0;
      const dy = j ? (13 + j * 3 + 6 * Math.cos(phase + j)) * unit * (j % 2 ? 1 : -1) : 0;
      const depth = bend * (j ? .72 : 1.38);
      const thick = unit * (natural ? j ? 1.22 : 2.2 : comic ? j ? 3.8 : 6 : j ? 2 : 3);
      c.globalAlpha = Math.min(1, alpha * (natural ? j ? .46 : .62 : .91));
      c.beginPath();
      c.moveTo(dx - half, dy);
      const curl = comic && !j ? 2 * unit : 0;
      c.bezierCurveTo(dx - half * .22, dy - depth - thick, dx, dy + depth - thick, dx + half, dy - curl);
      if (curl) {
        const r = (24 + 6 * wave) * unit;
        c.bezierCurveTo(half + r, -curl, half + r, -1.9 * r, half, -1.9 * r);
        c.bezierCurveTo(half - .7 * r, -1.9 * r, half - r, -.65 * r, half - .23 * r, -.88 * r);
        c.bezierCurveTo(half - 1.14 * r, -.36 * r, half - 1.13 * r, -2.04 * r, half, -2.04 * r);
        c.bezierCurveTo(half + 1.19 * r, -2.04 * r, half + 1.28 * r, curl, half, curl);
      }
      c.bezierCurveTo(dx, dy + depth + thick, dx - half * .22, dy - depth + thick, dx - half, dy);
      c.fill();
    }
    // A single wisp of down rolls on its shaft every other crossing.
    if (storm && !i && lane.pass % 2 === 0) {
      const size = 39 * unit;
      c.globalAlpha = .94 * storm;
      c.translate(length * .17 * Math.cos(phase), size * .82 * Math.sin(phase * 1.4));
      c.rotate(phase * .78 + .62 * Math.sin(phase * 1.4));
      c.scale(1, .16 + .84 * Math.abs(Math.sin(phase * .86)));
      c.drawImage(plume, -size / 2, -size * .3, size, size * .6);
    }
    c.restore();
  }
}

export function createPrecipitation(canvas) {
  const c = canvas.getContext("2d");
  if (!c) throw Error("Weather canvas unavailable");
  const drops = depths.map(particlePool);
  const flakes = particlePool();
  const lanes = [.19, .65, .41, .84, .28, .52, .12].map((y, i) => ({ x: wrap(.24 + i * .618), y, base: y, pass: 0 }));
  let last, ratio, style, night, fog, plume, streaks, snowBrushes;
  let lastRain, lastSnow, lastAir;

  function draw(frame) {
    const { width, height, time, quality, rain, snow, wind, storm = 0 } = frame;
    const air = frame.showWind === false ? 0 : Math.max(storm, (wind * wind - .04) * .55, 0);
    if ((!rain && !snow && !air) || width <= 0 || height <= 0) {
      if (last !== undefined) destroy();
      return;
    }
    const area = width * height;
    const budget = quality < 1 ? .54 : quality < 2 ? .86 : 1.52;
    // Distant droplets do not need a full retina surface under heavy load.
    const maxScale = quality < 1 ? .85 : quality < 2 ? 1 : 2;
    const scale = Math.min(devicePixelRatio || 1, maxScale, Math.sqrt(budget * 1e6 / area));
    const w = Math.max(1, Math.round(width * scale)), h = Math.max(1, Math.round(height * scale));
    const resize = canvas.width !== w || canvas.height !== h;
    const repaint = style !== frame.style || night !== frame.night;
    const dt = last === undefined ? 0 : Math.min(.1, Math.max(0, time - last));
    // Paused scenes can still receive a new mode or intensity from settings.
    const unchanged = rain === lastRain && snow === lastSnow && air === lastAir;
    // Keep a single cadence across modes, including the last drops of rain.
    const interval = quality < 1 ? .015 : .0075;
    if (!resize && !repaint && time >= last && dt < interval && (dt || unchanged)) return;
    last = time;
    if (!rain && lastRain) for (const layer of drops) layer.solid = layer.visible = 0;
    if (!snow && lastSnow) flakes.solid = flakes.visible = 0;
    lastRain = rain;
    lastSnow = snow;
    lastAir = air;
    if (resize) {
      canvas.width = w;
      canvas.height = h;
    }
    if (repaint) {
      night = frame.night;
      style = frame.style;
      fog = plume = streaks = snowBrushes = null;
    }
    if (Math.round(scale) !== Math.round(ratio)) snowBrushes = null;
    ratio = scale;
    const extent = Math.max(1, Math.sqrt(area / 2000000));
    const unit = Math.min(width, height) < 600 ? .8 : Math.min(1.9, extent);
    const density = Math.min(2e6, area) * (quality < 1 ? .5 : quality < 2 ? .75 : 1);
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (!resize) c.clearRect(0, 0, width + 1, height + 1);
    if (air) {
      fog ??= mist(night);
      if (storm) plume ??= feather(night, style);
      gusts(c, lanes, fog, plume, frame, dt, unit, air);
    }
    if (rain) {
      fog ??= mist(night);
      if (!streaks) {
        const distant = streak(night, style, false);
        streaks = [distant, distant, streak(night, style, true), fog];
      }
      shower(c, drops, streaks, frame, dt, unit, 52 + density / 2050, ratio);
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    if (snow) {
      snowBrushes ??= createSnowBrushes(night, style, Math.max(1, Math.round(scale)));
      snowfall(c, flakes, snowBrushes, frame, dt, unit, (41 + density / 5300) * snow, ratio);
    }
  }

  function destroy() {
    canvas.width = canvas.height = 1;
    last = undefined;
    fog = plume = streaks = snowBrushes = null;
    flakes.solid = flakes.visible = flakes.items.length = 0;
    for (const layer of drops) layer.solid = layer.visible = layer.items.length = 0;
  }

  return { draw, destroy };
}
