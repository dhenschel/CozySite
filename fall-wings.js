// The foreground stays attached to the camera. Derive each pose from elapsed
// time so dropped frames and replaying the scene don't change the flap cycle.
const day = {
  feathers: "#fdfaf7", shade: "#ede4d8", rim: "#fff",
  bill: "#fcaa0b", underside: "#e8900d", glint: "#ffea98",
};
const moonlight = {
  feathers: "#e2e8fb", shade: "#bac5e2", rim: "#f4f7ff",
  bill: "#ffae25", underside: "#d87919", glint: "#ffe39b",
};

function outline(ctx, tip, length) {
  ctx.beginPath();
  ctx.moveTo(-.55, .91);
  ctx.bezierCurveTo(-.68, -.42 * length, tip - .56, -length, tip, -length);
  ctx.bezierCurveTo(tip + .44, -length, .61, -.49 * length, .56, .91);
  ctx.closePath();
}

function wing(ctx, side, base, span, beat, panic, colours) {
  // A short recovery stroke folds the wing towards the face. The tip
  // bends behind the shoulder on the way up, then flicks back out.
  const phase = beat + .15 * Math.sin(beat);
  const lift = .5 + .5 * Math.sin(phase);
  const swing = Math.cos(phase);
  const angle = 1.04 - (.25 + .46 * panic) * lift;
  const length = span * (.65 + (.12 + .23 * panic) * lift);
  const tip = .05 + (.07 + panic * .12) * swing;
  const under = .31 + (.04 + panic * .05) * swing;

  ctx.save();
  ctx.translate(side * base, .38);
  ctx.scale(side, 1);
  ctx.rotate(angle);
  outline(ctx, tip, length);
  ctx.fillStyle = colours.feathers;
  ctx.fill();

  ctx.fillStyle = colours.shade;
  ctx.beginPath();
  ctx.moveTo(tip, -length);
  ctx.bezierCurveTo(tip + .44, -length, .61, -.49 * length, .56, .91);
  ctx.lineTo(-.23, .91);
  ctx.bezierCurveTo(under + .15, -.22 * length, tip + under, -.85 * length, tip, -length);
  ctx.fill();

  ctx.fillStyle = colours.rim;
  ctx.beginPath();
  ctx.moveTo(tip - .025, -length + .053);
  ctx.bezierCurveTo(tip - .34, -length + .043, -.54, -.67 * length, -.51, -.18 * length);
  ctx.bezierCurveTo(-.41, -.65 * length, tip - .24, -length + .16, tip - .025, -length + .053);
  ctx.fill();
  outline(ctx, tip, length);
  ctx.lineWidth = .067;
  ctx.stroke();
  ctx.restore();
}

// Only the far edge and top of the bill are in the duck's field of view.
const bill = new Path2D("M-97 32 C-122 -19 -101 -46 -57 -40 C-28 -65 25 -67 57 -40 C101 -46 122 -19 97 32Z");
const light = new Path2D("M-103 -16 Q-93 -43 -56 -37 C-28 -62 24 -64 56 -37 Q93 -43 103 -16 C59 6 -59 6 -103 -16Z");
const gloss = new Path2D("M-98 -22 Q-88 -42 -55 -36 C-28 -61 24 -63 55 -36 Q88 -42 98 -22 Q87 -34 53 -31 C22 -53 -26 -51 -53 -31 Q-85 -36 -98 -22Z");

function flap(seconds) {
  return 2 * Math.PI * seconds * (1.13 + .16 * seconds) + .15 * Math.sin(seconds * 5);
}

// Draw a single silhouette so the overlapping shapes have the same opacity.
export function drawShadow(ctx, seconds) {
  const beat = flap(seconds);
  ctx.fillStyle = "#0c3458";
  ctx.beginPath();
  ctx.ellipse(0, 0, 9.5, 7.3, 0, 0, Math.PI * 2);
  for (const side of [-1, 1]) {
    const phase = beat + side * .24;
    const reach = 13 - 3 * Math.sin(phase);
    ctx.moveTo(side * 7, 0);
    ctx.ellipse(side * 9, -1.5 * Math.sin(phase), reach - 7, 2.7,
      -.42 * side * Math.sin(phase), 0, Math.PI * 2);
    ctx.moveTo(side * 5, 6);
    ctx.ellipse(side * 5, 6, 2.9, 1.65, -.2 * side, 0, Math.PI * 2);
  }
  ctx.fill();
}

export function drawFirstPerson(ctx, width, height, seconds, panic, night) {
  if (width <= 0 || height <= 0) return;
  const colours = night ? moonlight : day;
  const beat = flap(seconds);
  const lag = (.09 + .18 * panic) * (1 + .6 * Math.sin(3.2 * seconds));
  const unit = Math.min(width * .166, height * .214);
  const span = Math.min(width * .405, height * .395) / unit;

  ctx.save();
  ctx.strokeStyle = "#050505";
  ctx.translate(width * .5, height);
  ctx.save();
  ctx.scale(unit, unit);
  const base = .16 - width * .5 / unit;
  wing(ctx, 1, base, span, beat + lag, panic, colours);
  wing(ctx, -1, base, span, beat - lag, panic, colours);
  ctx.restore();

  const scale = Math.min(width * .29, height * .34) / 220;
  ctx.scale(scale, scale);
  ctx.translate(4 * Math.sin(3 * seconds), 3 + (1.5 + 2.5 * panic) * Math.sin(beat - .7));
  ctx.rotate(.024 * Math.sin(seconds * 5.3) + .013 * panic * Math.cos(beat));
  ctx.fillStyle = colours.underside;
  ctx.fill(bill);
  ctx.fillStyle = colours.bill;
  ctx.fill(light);
  ctx.fillStyle = colours.glint;
  ctx.fill(gloss);
  ctx.lineWidth = 9;
  ctx.stroke(bill);
  ctx.restore();
  ctx.beginPath();
}
