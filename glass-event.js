// The glass is stationary. Project a falling duck towards it, then pose the
// bill, cheeks, wings and feet separately around their points of contact.
const HIT = 2.58;
const EXIT = 7.15;
const END = 9.15;
const TAU = Math.PI * 2;
const ink = "#09090b";
const sun = { coat: "#fffcf8", shade: "#ede4d8", beak: "#ffb20e", feet: "#f39708" };
const moon = { coat: "#fffdfb", shade: "#e1dded", beak: "#ffb927", feet: "#fb990b" };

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
  const flat = press(time - .032);
  const kick = Math.sin(time * 17 + side * 1.4) * (spread + .7 * smooth(.25, .48, time)) *
    (1 - smooth(.62, 1.6, time));
  c.save();
  c.scale(side, 1);
  c.translate(166 + 35 * flat + 10 * kick, 165 - (58 - 9 * side) * flat + 43 * drop + 15 * kick);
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
  const reach = 97 + spread * 39 + 28 * flat;
  c.save();
  c.scale(side, 1);
  c.translate(146 + 65 * flat - 24 * drop, -14 - 24 * flat + 19 * drop);
  c.rotate(-.43 + beat + .05 * flat - drop * (.33 + .07 * side));
  c.scale(1 + .12 * drop, 1 + .37 * flat);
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

// The nearer cheek is pushed out and up against the pane. The forehead
// stays compressed as the weight of the body pulls the feet down.
function body(c, palette, flat, drop) {
  const cheek = 211 + 57 * flat - 19 * drop;
  const brow = 175 + 54 * flat - 14 * drop;
  const top = -204 + 50 * flat - 20 * drop;
  const base = 205 - 57 * flat + 41 * drop;
  const waist = 28 - 20 * flat + 18 * drop;
  const outline = new Path2D();
  outline.moveTo(-26 * flat, top);
  outline.bezierCurveTo(brow * .72, top, brow - 6, -104 + 24 * flat, brow + 16, -32 + 28 * flat);
  outline.bezierCurveTo(cheek + 26, waist + 23 * flat, cheek + 15, base, 14 * flat, base);
  outline.bezierCurveTo(-cheek - 24, base, -cheek - 53 * flat - 19, waist - 25 * flat,
    -brow - 20, -32 - 24 * flat);
  outline.bezierCurveTo(-brow + 6, -97 - 17 * flat, -brow * .74, top, -26 * flat, top);
  outline.closePath();
  c.fillStyle = palette.coat;
  c.fill(outline);
  c.save();
  c.clip(outline);
  c.beginPath();
  c.moveTo(-cheek - 30, waist);
  c.bezierCurveTo(-cheek + 20, base + 14, cheek * .42, base - 4, cheek * .61, base - 63);
  c.bezierCurveTo(cheek + 21, base - 115, cheek - 21, -98, brow * .44, top);
  c.lineTo(cheek + 70, top);
  c.lineTo(cheek + 70, base + 40);
  c.lineTo(-cheek - 70, base + 40);
  fill(c, palette.shade);
  c.restore();
  c.strokeStyle = ink;
  c.lineWidth = 9;
  c.stroke(outline);
}

// One catchlight per eye, just like duck.webp. The eye on the side
// bearing the pressure stays pinched while the other one reopens.
function eye(c, side, time, flat, drop) {
  const blink = smooth(-1.59, -1.51, time) - smooth(-1.51, -1.43, time);
  const peek = smooth(.73, 1.04, time) - smooth(2.83, 3.08, time);
  const close = smooth(-.075, .012, time) - (side > 0 ? peek : 0);
  const squeeze = Math.max(close, blink);
  const x = 83 + (side < 0 ? 72 : 39) * flat - 6 * drop;
  const y = -65 + (side < 0 ? -19 : 26) * flat - 20 * drop;
  c.save();
  c.scale(side, 1);
  c.translate(x, y);
  c.rotate(-.05 + (side < 0 ? .11 * flat : .23 * flat + .07 * drop));
  if (squeeze < .96) {
    c.save();
    c.scale(1 + .26 * flat, (1 - .34 * flat + .14 * drop) * (1 - squeeze));
    oval(c, 0, 0, 22, 23, ink);
    oval(c, 2 * side, -10, 6.1, 6.1, "#fffef8");
    c.restore();
  }
  if (squeeze > 0) {
    c.globalAlpha *= smooth(.28, .85, squeeze);
    const spread = 22 + flat * 10;
    line(c, ink, 7, spread, -7 * close, 3, -9 * close, -spread, 1);
    line(c, ink, 7, -spread, 1, 2, 1, spread - 3, 6 * close);
  }
  c.restore();
}

// Keep the original closed, three-lobed bill. The left corner catches
// first, folding the ridge upwards as the lower edge slips sideways.
function bill(c, time, drop) {
  const p = press(time + .022);
  const left = -54 - 44 * p + 9 * drop;
  const right = 54 + 47 * p - 9 * drop;
  const tip = -3 - 12 * p;
  const ridge = -13 - 6 * p;
  const base = 25 + 3 * p + 8 * drop;
  c.save();
  c.translate(-14 * p, -34 + 8 * p - 25 * drop);
  c.rotate(.12 * p + .09 * drop);
  const outline = new Path2D();
  outline.moveTo(left, tip);
  outline.quadraticCurveTo(left - 6 * p, tip - 15 - 12 * p, -26 - 27 * p, ridge);
  outline.bezierCurveTo(-14 - 29 * p, -30 - 28 * p, 11 - 19 * p, -32 - 18 * p, 27 + 6 * p, -14 + 6 * p);
  outline.quadraticCurveTo(right, -18 + 4 * p, right, -5 + 6 * p);
  outline.bezierCurveTo(right + 3, base * .58, 33 + 19 * p, base, 6 * p, base);
  outline.bezierCurveTo(-33 - 31 * p, base, left + 3 * p, 14 - 5 * p, left, tip);
  outline.closePath();
  c.fillStyle = "#ec8c06";
  c.fill(outline);
  c.save();
  c.clip(outline);
  c.beginPath();
  c.moveTo(left - 2, tip);
  c.bezierCurveTo(left + 18, 11 - 8 * p, right - 29, 17 + 14 * p, right + 1, -6 + 8 * p);
  c.lineTo(right + 4, -65);
  c.lineTo(left - 4, -65);
  fill(c, "#ffaf09");
  line(c, "#ffdf63", 4.5, left + 9, tip - 6 - 4 * p, left + 14, tip - 11 - 4 * p, -25 - 27 * p, ridge + 4);
  line(c, "#ffe373", 5, -25 - 27 * p, ridge + 4, -5 - 32 * p, -35 - 29 * p, 18 - 3 * p, -15 + 4 * p);
  c.restore();
  c.strokeStyle = ink;
  c.lineWidth = 7;
  c.stroke(outline);
  c.restore();
}

// The wipe is fixed on the pane. Reveal it up to each moving contact
// point so a wet streak doesn't stretch or shift as the duck slides.
const marks = [
  [-301, -84, 31, 1], [-168, -42, 49, 1], [-16, -41, 79, -1],
  [144, -4, 45, -1], [301, -84, 31, -1],
];
function smear(c, time, slide, bottom, night) {
  if (slide < 1) return;
  c.save();
  c.globalAlpha *= smooth(.6, 1.12, time);
  const wet = night ? "#dff9ffa8" : "#ffffffd9";
  const tint = night ? "#9ccfff24" : "#3986b41a";
  const fog = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  fog.addColorStop(0, "#e0f6ff72");
  fog.addColorStop(.68, "#e9faff50");
  fog.addColorStop(1, "#f7ffff00");
  c.save();
  c.beginPath();
  c.rect(-270, -190, 540, slide + 190);
  c.clip();
  c.translate(0, bottom / 2);
  c.scale(267, bottom / 2 + 175);
  oval(c, 0, 0, 1, 1, fog);
  c.restore();

  for (const [x, y, radius, side] of marks) {
    const wing = Math.abs(x) > 250;
    const length = bottom - y + 100;
    const h = Math.min(length, slide - Math.min(slide * .16, wing ? 18 : 22));
    c.save();
    c.translate(x, y);
    const sheen = c.createLinearGradient(0, -radius, 0, length);
    sheen.addColorStop(0, "#ffffff00");
    sheen.addColorStop(radius / (length + radius), "#e7faff50");
    sheen.addColorStop(.83, "#f5ffff2f");
    sheen.addColorStop(1, "#ffffff10");
    for (let i = -3; i <= 3; i++) {
      const px = radius * i / 3.25;
      const seed = Math.sin(i * 35 + x);
      const py = -.5 * radius * Math.sqrt(1 - (i / 3.25) ** 2) + seed * 12;
      const strength = i === 0 ? 1.1 : Math.abs(seed) * .63 + .23;
      const bend = (wing ? 51 * side : -x * .08) + seed * 4;
      // Use the same curve as it grows, even if the frame rate varies.
      const u = h / length;
      const off = bend * u * (2 - u);
      line(c, sheen, radius * .44 * strength, px, py,
        px + bend * u, (h + py) / 2, px + off, h);
      if (i % 2 === 0) continue;
      const start = py + 7 + (1 + seed) * radius * .42;
      const end = Math.min(h, start + 75 + 54 * seed);
      if (end <= start) continue;
      const edge = px + bend * end / length;
      line(c, tint, 4, px - 2, start, edge - 2, end, edge * 1.02 - 2, Math.min(h, end + 50));
      line(c, wet, 1.2 + strength, px, start, px, (end + start) / 2, edge, end);
      oval(c, px, start, 2.4 * strength, 5 * strength, wet);
      // Broken glints further down the pane vary with the individual print.
      const lower = length * (.5 + .21 * seed);
      if (h > lower) {
        const tail = Math.min(h, lower + 61 - 40 * seed);
        const a = px + bend * (1 - (1 - lower / length) ** 2);
        const b = px + bend * (1 - (1 - tail / length) ** 2);
        line(c, "#ebfaff80", 1.9, a, lower, (a + b) / 2, (tail + lower) / 2, b, tail);
        oval(c, b, tail, 2.1, 4.1, "#ffffff99");
      }
    }
    const r = radius * .75;
    c.scale(side, 1);
    line(c, wet, 3.2, -r, -2, -r * .7, -r * .54, -r * .17, -r * .6);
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

function duck(c, time, palette, drop) {
  const approach = smooth(-1.06, -.1, time) * (1 - smooth(-.1, 0, time));
  const flat = press(time);
  const tilt = .17 * Math.sin(time * 3.4) * (1 - smooth(-1.5, 0, time))
    - .07 * approach + .045 * drop + .05 * Math.sin(25 * time) * Math.exp(-7 * Math.max(time, 0)) * flat;
  c.save();
  c.rotate(tilt);
  const glow = getGlowLevel();
  if (glow) {
    const halo = c.createRadialGradient(0, 0, 155, 0, 0, 305 + glow * 19);
    halo.addColorStop(0, lightHex + (glow === 1 ? "91" : "ea"));
    halo.addColorStop(1, lightHex + "00");
    c.save();
    c.scale(1 + .13 * flat, 1 - .27 * flat + .04 * drop);
    oval(c, 0, 0, 350, 350, halo);
    c.restore();
  }
  for (const sign of [-1, 1]) wing(c, palette, time, sign, approach, drop);
  body(c, palette, flat, drop);
  for (const sign of [-1, 1]) foot(c, palette, time, sign, approach, drop);
  for (const sign of [-1, 1]) eye(c, sign, time, flat, drop);
  bill(c, time, drop);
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

// Size the layer to the flight path and cap the backing pixels even on HiDPI.
// No extra animation loop, texture uploads or changes to the rain pool.
export function startGlass(onImpact) {
  const canvas = document.createElement("canvas");
  // Prefer a software-backed surface for just this vector layer.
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
  let trailNight = null;
  // The pane is closer to the viewer than the falling raindrops.
  document.getElementById("weatherParticles").after(canvas);

  function resize(w, h) {
    screen = w;
    height = h;
    density = devicePixelRatio;
    trailNight = null;
    unit = Math.min(h / 525, w / 514);
    width = Math.min(w, Math.ceil(800 * unit));
    const left = Math.round(Math.max(0, Math.min(w - width, w * (.5 + offset) - width * .5)));
    center = width / 2;
    top = h * .45;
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
    const flight = Math.min(1, elapsed / HIT);
    // Keep the entire duck opaque until even the trailing wingtips have
    // crossed the lower edge. The finished print only needs compositing.
    canvas.style.opacity = (.78 + .22 * smooth(0, .8, flight)) * (1 - smooth(EXIT + .08, END, elapsed));
    if (elapsed >= EXIT && trailNight === night) return true;
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, width, h);
    c.lineJoin = c.lineCap = "round";

    const time = elapsed - HIT;
    // Static friction, a short slip, a catch, then an accelerating skid.
    // Travel is measured in duck coordinates, including room for the halo.
    const slip = smooth(.58, 1.28, time);
    const glide = Math.min(1, Math.max(0, (time - 1.35) / (EXIT - HIT - 1.35)));
    const bottom = (h - top) / unit;
    const slide = (bottom + 270) * (.06 * slip + .94 * glide ** 1.65);
    const drop = .45 * slip + .55 * smooth(1.48, 3.54, time);
    c.save();
    c.translate(center, top);
    c.scale(direction * unit, unit);
    if (time >= 0) {
      if (onImpact) {
        onImpact();
        onImpact = null;
      }
      smear(c, time, slide, bottom, night);
      splashes(c, time);
    }
    if (elapsed < EXIT) {
      // Approach in perspective, with a small sideways swing.
      const distance = 1 - flight;
      const magnification = 1 / (1 + distance * (7.4 + distance * 2.5));
      const dx = 185 * distance + 33 * Math.sin(flight * TAU);
      const dy = -(top / unit + 35) * distance + 20 * Math.sin(flight * TAU);
      c.save();
      c.translate(dx, dy + slide);
      c.scale(magnification, magnification);
      duck(c, time, night ? moon : sun, drop);
      c.restore();
      reflections(c, time, slide);
    } else {
      trailNight = night;
    }
    c.restore();
    return true;
  }

  return { update, pause() { last = null; }, destroy };
}
