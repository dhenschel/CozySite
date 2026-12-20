// The glass is stationary. Project a falling duck towards it, then pose the
// bill, cheeks, wings and feet separately around their points of contact.
const HIT = 2.58;
const END = 8.25;
const TAU = Math.PI * 2;
const ink = "#09090b";
const sun = { coat: "#fffcf8", shade: "#ede4d8", shine: "#fff", beak: "#ffb20e", feet: "#f39708" };
const moon = { coat: "#fffdfb", shade: "#e1dded", shine: "#fff", beak: "#ffb927", feet: "#fb990b" };

function smooth(a, b, t) {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
}

// The first compression is followed by a much smaller recoil and settle.
function press(seconds) {
  if (seconds <= 0) return 0;
  return smooth(0, .068, seconds) * (1 + .44 * Math.exp(-7 * seconds) * Math.sin(31 * seconds));
}

function fill(c, color, line = 0) {
  c.fillStyle = color;
  c.fill();
  if (line) {
    c.strokeStyle = ink;
    c.lineWidth = line;
    c.stroke();
  }
}

function oval(c, x, y, rx, ry, color, angle = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, TAU);
  fill(c, color);
}

function line(c, color, width, x, y, a, b, u, v) {
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo(a, b, u, v);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

const paddle = new Path2D("M-42 28 C-53 3 -32 -44 -7 -50 Q8 -55 16 -41 C28 -54 54 -46 52 -22 C50 2 0 52 -25 45 Q-39 42 -42 28Z");
const toe = new Path2D("M-40 23 C-36 -18 -2 -47 16 -31 C34 -51 57 -27 43 -7 L55 -47 L-7 -67 L-50 -40Z");
function foot(c, palette, time, side, spread, drop) {
  const flat = press(time - .05);
  const kick = Math.sin(time * 17 + side * 1.4) * (spread + .7 * smooth(.25, .48, time)) *
    (1 - smooth(.62, 1.6, time));
  c.save();
  c.scale(side, 1);
  c.translate(166 + 35 * flat + 10 * kick, 165 - 58 * flat + 88 * drop + 15 * kick);
  c.rotate(.05 + flat * .65 + kick * .26 - .56 * drop);
  c.scale(1 + .1 * flat, 1 - .16 * flat + .14 * drop);
  c.fillStyle = palette.feet;
  c.fill(paddle);
  c.save();
  c.clip(paddle);
  c.fillStyle = palette.beak;
  c.fill(toe);
  c.restore();
  line(c, "#ffe68a", 4, -26, -27, -10, -50, 2, -43);
  c.strokeStyle = ink;
  c.lineWidth = 9;
  c.stroke(paddle);
  line(c, ink, 5, 15, -42, 13, -38, 13, -32);
  c.restore();
}

function wing(c, palette, time, side, spread, drop) {
  const flat = press(time - .025);
  const flap = Math.sin(9 * time + spread * 4.5 + .17 * side);
  // A last attempt at braking, then the tips catch and trail up the glass.
  const beat = (.12 + spread * .68) * flap * (1 - smooth(-.12, .04, time));
  const reach = 97 + spread * 39 + 45 * flat;
  c.save();
  c.scale(side, 1);
  c.translate(146 + 65 * flat - 24 * drop, -14 - 24 * flat + 19 * drop);
  c.rotate(-.43 + beat - .33 * flat - drop * (.25 + .07 * side));
  c.scale(1 + .12 * drop, 1 + .49 * flat);
  c.beginPath();
  c.moveTo(-33, -36);
  c.bezierCurveTo(32, -40, reach - 6, -52, reach, -13);
  c.bezierCurveTo(reach + 5, 25, 55, 55, 5, 47);
  c.bezierCurveTo(-40, 41, -48, -9, -33, -36);
  c.closePath();
  fill(c, palette.coat, 9);
  c.beginPath();
  c.moveTo(6, 42);
  c.quadraticCurveTo(reach * .74, 47, reach - 8, 2);
  c.quadraticCurveTo(reach * .68, 34, 3, 19);
  fill(c, palette.shade);
  c.restore();
}

// The lower half is free to sag even while the forehead stays put.
function body(c, palette, flat, drop) {
  const cheek = 211 + 54 * flat - 43 * drop;
  const brow = 175 + 55 * flat - 30 * drop;
  const top = -204 + 40 * flat - 38 * drop;
  const base = 205 - 49 * flat + 85 * drop;
  const waist = 30 - 17 * flat + drop * 47;
  const outline = new Path2D();
  outline.moveTo(0, top);
  outline.bezierCurveTo(brow * .72, top, brow - 6, -97, brow + 20, -32);
  outline.bezierCurveTo(cheek + 16, waist, cheek + 18, base, 0, base);
  outline.bezierCurveTo(-cheek - 18, base, -cheek - 16, waist, -brow - 20, -32);
  outline.bezierCurveTo(-brow + 6, -97, -brow * .72, top, 0, top);
  outline.closePath();
  c.fillStyle = palette.coat;
  c.fill(outline);
  c.save();
  c.clip(outline);
  c.beginPath();
  c.moveTo(-cheek - 18, waist);
  c.bezierCurveTo(-cheek + 20, base + 14, cheek * .42, base - 4, cheek * .61, base - 63);
  c.bezierCurveTo(cheek + 21, base - 115, cheek - 21, -98, brow * .44, top);
  c.lineTo(cheek + 70, top);
  c.lineTo(cheek + 70, base + 40);
  c.lineTo(-cheek - 30, base + 40);
  fill(c, palette.shade);
  line(c, palette.shine, 13, -brow * .7, top + 64, -brow * .49, top + 19, -31, top + 19);
  c.restore();
  // Stroke once after the clipped shading, including the region by the wings.
  c.strokeStyle = ink;
  c.lineWidth = 9;
  c.stroke(outline);
}

// Eye creases use the same inward pinch as the squinting duck. The lower
// lids cling to the glass for a beat, then open out of sync as it slips.
function eye(c, side, time, panic, flat, drop, palette) {
  const close = smooth(-.075, .012, time) - smooth(1.02 + side * .2, 1.42 + side * .2, time);
  const blink = smooth(-1.59, -1.51, time) - smooth(-1.51, -1.43, time);
  const tired = smooth(.97, 1.34, time);
  const squeeze = Math.max(close, blink);
  const x = 83 + 46 * flat - 13 * drop;
  const y = -65 - 6 * flat - 25 * drop;
  c.save();
  c.scale(side, 1);
  c.translate(x, y);
  c.rotate(-.05 - flat * .09 + drop * .35);
  if (flat > 0) {
    c.save();
    c.globalAlpha *= Math.min(flat, 1);
    // Warm flush pressed into two broad, shiny contact patches.
    oval(c, 35, 54 + drop * 9, 49, 21 + drop * 12, "#ffa79e91", .08);
    oval(c, 35, 53 + drop * 9, 42, 16 + drop * 8, "#ff998c53", .08);
    oval(c, 51, 45, 13, 4, "#ffffffdc", .08);
    oval(c, 29, 45, 4, 3.5, "#ffffffdc");
    c.restore();
  }
  if (squeeze < .96) {
    const rx = 22 + 7 * panic + tired;
    const ry = (23 + 9 * panic + 9 * drop) * (1 - squeeze);
    c.save();
    c.scale(1, ry / 23);
    oval(c, 0, 0, rx, 23, ink);
    oval(c, -2 * side, -10 + 3 * tired, 6.1, 6.1, "#fffef8");
    if (panic > 0) {
      c.globalAlpha *= panic;
      oval(c, 11 * side, 7, 3.8, 3.8, "#fffef8");
    }
    c.restore();
    if (tired > 0) {
      // Heavy upper lids droop independently; the stare is slightly askew.
      const level = -ry - 8 + tired * (18 + 5 * side + 3 * Math.sin(time * 4));
      c.beginPath();
      c.moveTo(-rx - 5, level + 2);
      c.quadraticCurveTo(0, level - 6, rx + 6, level + 3);
      c.lineTo(rx + 6, -ry - 3);
      c.lineTo(-rx - 5, -ry - 3);
      fill(c, palette.coat);
      line(c, ink, 5, -rx - 5, level + 2, 0, level - 6, rx + 6, level + 3);
    }
  }
  if (squeeze > 0) {
    c.save();
    c.globalAlpha *= smooth(.28, .85, squeeze);
    const spread = 22 + flat * 11;
    line(c, ink, 8, spread, -13 * close, 3, -13 * close, -spread, 1);
    line(c, ink, 8, -spread, 1, 2, 1, spread - 3, 10 * close);
    if (flat) line(c, "#6a4132", 3, spread - 8, 17, spread, 17, spread + 7, 22);
    c.restore();
  }
  if (panic + flat > 0) {
    c.globalAlpha *= Math.min(1, panic + flat);
    const lift = -38 - 9 * panic - 9 * drop + 13 * close;
    line(c, "#5a3524", 5, -24, lift, -6, lift - 6 - 9 * panic, 13, lift - 10 * close);
  }
  c.restore();
}

function bill(c, time, panic, drop) {
  const flat = press(time + .022);
  const slack = smooth(.64, 1.22, time);
  const wide = 55 + 42 * flat - 21 * drop - 13 * panic;
  const top = -34 + 11 * flat - 35 * drop;
  const depth = 25 + 8 * flat + 29 * panic + 7 * slack + 12 * drop;
  c.save();
  c.translate(0, top);
  c.scale(wide / 55, 1);
  // The upper bill sticks while gravity tugs at the softer lower edge.
  const outline = new Path2D();
  outline.moveTo(-54, -3);
  outline.quadraticCurveTo(-54, -16, -26, -13);
  outline.bezierCurveTo(-14, -30, 11, -32, 27, -14);
  outline.quadraticCurveTo(53, -18, 54, -5);
  outline.bezierCurveTo(57, depth * .58, 33, depth, 0, depth);
  outline.bezierCurveTo(-33, depth, -56, depth * .58, -54, -3);
  outline.closePath();
  c.fillStyle = "#ec8c06";
  c.fill(outline);
  c.save();
  c.clip(outline);
  const gape = 34 * panic + 6 * flat + 14 * slack;
  const center = 14 - 10 * flat - 6 * slack;
  if (gape > .5) {
    c.beginPath();
    c.moveTo(-47, -3);
    c.bezierCurveTo(-40, center + 2, -15, center + gape, 0, center + gape);
    c.bezierCurveTo(15, center + gape, 40, center + 2, 47, -3);
    c.closePath();
    fill(c, "#54251c");
  }
  c.beginPath();
  c.moveTo(-59, -6);
  c.bezierCurveTo(-39, 3 + 22 * flat, -12, center, 0, center);
  c.bezierCurveTo(12, center, 39, 3 + 22 * flat, 59, -6);
  c.lineTo(59, -36);
  c.lineTo(-59, -36);
  fill(c, "#ffaf09");
  if (flat > 0) {
    line(c, "#a34705", 2.8, -50, 1, -35, 18, -12, center + 1);
    line(c, "#a34705", 2.8, 50, 1, 35, 18, 12, center + 1);
  }
  line(c, "#ffdf63", 4.5, -45, -9, -38, -14, -25, -10);
  line(c, "#ffe373", 5, -24, -10, -5, -32, 18, -15);
  if (flat > 0) {
    c.globalAlpha *= Math.min(1, flat);
    for (const sign of [-1, 1]) oval(c, sign * 12, -12, 2.4, 3.6, "#be5e03", sign * -.36);
    oval(c, -32, 0, 8, 2.5, "#fff4b1");
  }
  c.restore();
  // Stroke in face coordinates for a constant contour on the wide bill.
  c.restore();
  const rim = new Path2D();
  rim.addPath(outline, { a: wide / 55, d: 1, f: top });
  c.strokeStyle = ink;
  c.lineWidth = 7;
  c.stroke(rim);
  // A soft tongue squashes out between the two halves of the bill. Its tip
  // stays on the pane a little longer, stretching into a comical long face.
  const length = smooth(.7, 1.36, time);
  if (!length) return;
  c.save();
  c.translate(0, top + center + 4);
  c.scale(length, length);
  const tip = 54 + 58 * drop;
  c.beginPath();
  c.moveTo(-24, 4);
  c.bezierCurveTo(-41, 28, -35, tip + 3, 5, tip);
  c.bezierCurveTo(44, tip, 34, 30, 21, 4);
  c.quadraticCurveTo(0, -7, -24, 4);
  fill(c, "#ff8e86", 5.5);
  line(c, "#d95659", 4, 0, 7, 2, 18, 1, tip * .45);
  line(c, "#ffd2be", 5, -20, tip - 21, -16, tip - 13, -9, tip - 11);
  c.restore();
}

// Condensation trails stay on the glass in the wake of the two wingtips,
// the flushed cheeks and the bill. A broad haze joins finer wet streaks.
const marks = [
  [-302, -133, 34], [-158, -24, 48], [0, -44, 71], [158, -33, 42], [296, -143, 37],
];
function smear(c, time, slide, drop, night) {
  if (slide < 1) return;
  c.save();
  c.globalAlpha *= smooth(.6, 1.12, time);
  const wet = night ? "#dff9ffa8" : "#ffffffd9";
  const tint = night ? "#9ccfff24" : "#3986b41a";
  const rise = Math.min(slide, 180);
  const fog = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  fog.addColorStop(0, "#e0f6ff72");
  fog.addColorStop(.68, "#e9faff50");
  fog.addColorStop(1, "#f7ffff00");
  c.save();
  c.translate(0, slide * .45 - 52);
  c.scale(267, slide * .53 + 145);
  oval(c, 0, 0, 1, 1, fog);
  c.restore();
  for (const [x, y, radius] of marks) {
    // The contact area narrows as the duck stretches out.
    const drift = -x * .105 * drop;
    const h = Math.max(0, slide - (Math.abs(x) > 250 ? 7 : 20) * drop);
    if (!h) continue;
    c.save();
    c.translate(x, y);
    const sheen = c.createLinearGradient(0, -radius, 0, h + 24);
    sheen.addColorStop(0, "#ffffff00");
    sheen.addColorStop(.26, "#e7faff64");
    sheen.addColorStop(.81, "#f5ffff33");
    sheen.addColorStop(1, "#ffffff00");
    for (let i = -3; i <= 3; i++) {
      const px = radius * i / 3.25;
      const seed = Math.sin(i * 35 + x);
      const py = -.5 * radius + seed * 23;
      const strength = i === 0 ? 1.5 : Math.abs(seed) * .6 + .23;
      line(c, sheen, radius * .44 * strength, px, py,
        px + seed * 4, h * .42, px + drift, h + seed * 22);
      if (i % 2 === 0) continue;
      const start = py + rise * (i + 3) * .034;
      const finish = start + rise * (.35 + .21 * seed);
      line(c, tint, 4, px - 2, start, px - 2, finish, px + drift * .2 - 2, finish + rise * .28);
      line(c, wet, 1.3 + strength, px, start, px, finish * .7, px + drift * .04, finish);
      oval(c, px, start, 2.4 * strength, 5 * strength, wet);
    }
    // A few glints follow the curved outside edge of each print.
    const r = radius * .75;
    line(c, wet, 3.5, -r, -2, -r * .7, -r * .54, -r * .17, -r * .6);
    oval(c, r * .19, -r * .58, 4, 2.6, wet);
    c.restore();
  }
  c.restore();
}

// Small splashes originate at the contact plane, independent of the slide.
function splashes(c, time) {
  if (time < 0 || time > 1.65) return;
  for (let i = 0; i < 18; i++) {
    const a = i * TAU / 18 + .09 * Math.sin(i * 5);
    const t = smooth(0, .28 + .03 * (i % 5), time);
    const r = 196 + (95 + 37 * Math.cos(i * 5)) * t;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r * .79 + 25 * time * time;
    const bead = i % 3 !== 0;
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.globalAlpha *= 1 - (bead ? smooth(.47, 1.55, time) : smooth(.14, .39, time));
    if (bead) {
      const size = 5 + 2.5 * Math.sin(i);
      oval(c, 0, 0, 1.32 * size, size, "#518eb785");
      oval(c, 0, -1, 1.24 * size, size, "#d4f4ffce");
      oval(c, -1, -2, 2.8, 2, "#fff");
    } else {
      line(c, "#fffffff2", 7, 0, 0, 23, 0, 45, 0);
      line(c, "#fff", 4, 1, 18, 8, 18, 19, 20);
    }
    c.restore();
  }
}

function duck(c, time, palette, drop, direction) {
  const approach = smooth(-1.06, -.1, time) * (1 - smooth(-.1, 0, time));
  const flat = press(time);
  const tilt = direction * (.17 * Math.sin(time * 3.4) * (1 - smooth(-1.5, 0, time))
    - .07 * approach + .045 * drop + .05 * Math.sin(25 * time) * Math.exp(-7 * Math.max(time, 0)) * flat);
  c.save();
  c.rotate(tilt);
  const glow = getGlowLevel();
  if (glow) {
    const halo = c.createRadialGradient(0, 0, 155, 0, 0, 305 + glow * 19);
    halo.addColorStop(0, lightHex + (glow === 1 ? "91" : "ea"));
    halo.addColorStop(1, lightHex + "00");
    c.save();
    c.scale(1 + .13 * flat, 1 - .2 * flat + .26 * drop);
    oval(c, 0, 0, 350, 350, halo);
    c.restore();
  }
  for (const sign of [-1, 1]) wing(c, palette, time, sign, approach, drop);
  body(c, palette, flat, drop);
  for (const sign of [-1, 1]) foot(c, palette, time, sign, approach, drop);
  for (const sign of [-1, 1]) eye(c, sign, time, approach, flat, drop, palette);
  bill(c, time, approach, drop);
  c.restore();
}

// The two soft window reflections stay anchored at impact while the
// feathers and beak move behind them. No tint over the rest of the sky.
function reflections(c, time, slide) {
  if (time < 0 || time > 4.65) return;
  c.save();
  c.globalAlpha *= smooth(.025, .14, time) * (1 - smooth(2.7, 4.65, time));
  c.translate(0, -8 + slide * .08);
  c.rotate(-.8);
  const gleam = c.createLinearGradient(-195, 0, 195, 0);
  gleam.addColorStop(0, "#dbfdff00");
  gleam.addColorStop(.33, "#d5faff4d");
  gleam.addColorStop(.68, "#ffffff66");
  gleam.addColorStop(1, "#e5faff00");
  c.fillStyle = gleam;
  c.fillRect(-195, -178, 390, 27);
  c.fillRect(-195, -144, 390, 8);
  c.fillRect(-195, 149, 390, 11);
  c.fillRect(-195, 167, 390, 40);
  c.restore();
}

// A narrow canvas follows the volume swept out by the flight and skid.
// No extra animation loop, texture uploads or changes to the rain pool.
export function startGlass() {
  const canvas = document.createElement("canvas");
  // Prefer a software-backed surface for just this small vector layer.
  // In Chrome the default path stalled on the first frame of several poses.
  // The main flock continues to use its own renderer.
  const c = canvas.getContext("2d", { willReadFrequently: true });
  if (!c) throw Error("Glass canvas unavailable");
  canvas.id = "glassEvent";
  canvas.setAttribute("aria-hidden", "true");
  const direction = Math.random() < .5 ? 1 : -1;
  const offset = (Math.random() - .5) * .23;
  let elapsed = 0, last = null, unit, ratio, center, top;
  let width, height, screen, density;
  duckBatch.after(canvas);

  function resize(w, h) {
    screen = w;
    height = h;
    density = devicePixelRatio;
    unit = Math.min(h / 960, w / 810, 1.52);
    width = Math.min(w, Math.ceil(800 * unit));
    const left = Math.round(Math.max(0, Math.min(w - width, w * (.5 + offset) - width * .5)));
    center = width / 2;
    top = Math.max(280 * unit, h * .34);
    ratio = Math.min(density || 1, 2.25, Math.sqrt(1400000 / (width * h)));
    Object.assign(canvas.style, { top: "0", left: left + "px", width: width + "px", height: h + "px" });
    canvas.width = Math.ceil(width * ratio);
    canvas.height = Math.ceil(h * ratio);
  }

  function destroy() {
    canvas.remove();
    canvas.width = canvas.height = 1;
  }

  function update(now, paused, night) {
    if (!paused && last !== null) elapsed += Math.max(0, Math.min(80, now - last)) / 1000;
    last = paused ? null : now;
    if (elapsed >= END) {
      destroy();
      return false;
    }
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
    if (w !== screen || h !== height || devicePixelRatio !== density) resize(w, h);
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, width, h);
    c.lineJoin = c.lineCap = "round";

    const time = elapsed - HIT;
    const flight = Math.min(1, elapsed / HIT);
    // Linear travel in depth projects to accelerating growth on the screen.
    const magnification = 1 / (1 + 6.2 * (1 - flight));
    const dx = direction * (185 * (1 - flight) + 33 * Math.sin(flight * TAU));
    const dy = (top + 35 * unit) * (flight - 1) + 20 * unit * Math.sin(flight * TAU);
    // Static friction, a short slip, a catch, then a progressively faster skid.
    const slip = smooth(.58, 1.28, time);
    const glide = Math.max(0, (time - 1.35) / 3.6);
    const slide = .37 * h / unit * (.12 * slip + .88 * glide ** 1.7);
    const drop = .45 * slip + .55 * smooth(1.48, 3.54, time);
    c.save();
    c.translate(center, top);
    c.scale(unit, unit);
    if (time >= 0) {
      smear(c, time, slide, drop, night);
      splashes(c, time);
    }
    c.save();
    c.translate(dx, dy / unit + slide);
    c.scale(magnification, magnification);
    duck(c, time, night ? moon : sun, drop, direction);
    c.restore();
    reflections(c, time, slide);
    c.restore();
    // Fade the completed drawing as one layer so the hidden roots of the
    // wings never show through the feathers, even in the final frames.
    canvas.style.opacity = (.78 + .22 * smooth(0, .8, flight)) * (1 - smooth(3.55, END - HIT, time));
    return true;
  }

  return { update, pause() { last = null; }, destroy };
}
