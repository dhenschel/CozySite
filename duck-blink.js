// The rain and the editor use the same gap unless a motif specifies its own.
const DEFAULT_BLINK_SECONDS = 8;

// Eye centres and diameters on the original body, before adding any glow.
// Skip the glasses, lamp and squint: their surrounding artwork differs.
const DUCK_EYES = {
  duck: [[319 / 950, 356 / 950, 86 / 950], [629 / 950, 353 / 950, 84 / 950]],
  bread_duck: [[327.5 / 950, 311 / 950, 84 / 950], [629 / 950, 310.5 / 950, 83 / 950]],
  shaker_duck: [[325 / 950, 361.5 / 950, 95 / 950], [647 / 950, 357.5 / 950, 95 / 950]],
  spezi_duck: [[322.5 / 950, 328 / 950, 86 / 950], [631 / 950, 325 / 950, 86 / 950]],
  sign_duck: [[325 / 950, 277.5 / 950, 83 / 950], [619.5 / 950, 284.5 / 950, 83 / 950]],
  "30_duck": [[320.5 / 950, 234 / 950, 85 / 950], [616 / 950, 240 / 950, 86 / 950]],
  "50_duck": [[320 / 950, 252 / 950, 86 / 950], [626.5 / 950, 253 / 950, 87 / 950]],
  "80_duck": [[320.5 / 950, 234 / 950, 85 / 950], [616 / 950, 240 / 950, 86 / 950]],
};

// The rain and studio use the same timeline. A missing style is the
// original single blink, including its original 190 ms duration.
function duckBlinkDuration(style) {
  return style === "double" ? 450 : style === "wink" ? 310 : 190;
}

function createDuckBlinks(steps = 5) {
  // Both eyes of every duck share five little masks. Only the local
  // slow-motion preview needs more steps. The pupil narrows together
  // with its reflection until the lids meet in a soft arc.
  const lids = [];
  const span = 1.55;

  function makeLid(step) {
    const image = document.createElement("canvas");
    image.width = image.height = 96;
    // This 96 px decal is baked once and copied into the sprite cache.
    // Avoid compiling a GPU mask pipeline in the middle of the first blink.
    const ctx = image.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.translate(48, 48);
    ctx.scale(96 / span, 96 / span);
    const feathers = ctx.createRadialGradient(0, 0, .62, 0, 0, .765);
    feathers.addColorStop(0, "#fcf9f6");
    feathers.addColorStop(1, "rgba(252,249,246,0)");
    ctx.fillStyle = feathers;
    ctx.fillRect(-span / 2, -span / 2, span, span);

    // Feather less towards the bill. Its outline comes as close as .64
    // eye diameters to the pupil centre on the shaker variant.
    ctx.globalCompositeOperation = "destination-in";
    for (const sign of [-1, 1]) {
      const edge = ctx.createLinearGradient(sign * .476, .275, sign * .546, .315);
      edge.addColorStop(0, "#000");
      edge.addColorStop(1, "transparent");
      ctx.fillStyle = edge;
      ctx.fillRect(-span / 2, -span / 2, span, span);
    }
    ctx.globalCompositeOperation = "source-over";

    const closed = step / steps;
    const open = 1 - closed;
    const radius = .472 - .139 * closed;
    ctx.fillStyle = ctx.strokeStyle = "#030303";
    ctx.lineWidth = .185 * closed;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let i = 0; i < 64; i++) {
      const t = i * Math.PI / 32;
      const x = Math.cos(t);
      ctx.lineTo(x * radius, Math.sin(t) * .5 * open + (.11 - .13 * x * x) * closed);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (closed < .8) {
      ctx.fillStyle = "#fbfaf9";
      ctx.beginPath();
      ctx.ellipse(.005, .11 * closed - .24 * open, .135 * (1 - closed * closed), .13 * open, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    return { image };
  }

  return function blink(draw, eyes, phase, x, y, size, angle, haze = 0, style, winkRight = false) {
    if (eyes?.length !== 2 || !(phase > 0 && phase < 1)) return;
    if (style === "double") {
      // Short first blink, eyes fully open for 81 ms, gentler second blink.
      if (phase < .36) phase /= .36;
      else if (phase > .54) phase = (phase - .54) / .46;
      else return;
    }
    // Let a wink linger with just one eye closed. All styles reuse the
    // same poses, including the reflection and feathered edges.
    const wink = style === "wink";
    const step = Math.round(steps * Math.min(phase / (wink ? .26 : .34), 1, (1 - phase) / (wink ? .38 : .5)));
    if (!step) return;
    if (lids[step] === undefined) lids[step] = makeLid(step);
    if (!lids[step]) return;
    const c = Math.cos(angle) * size, s = Math.sin(angle) * size;
    const first = wink && winkRight ? 1 : 0;
    const end = wink ? first + 1 : 2;
    for (let i = first; i < end; i++) {
      const eye = eyes[i];
      const u = eye[0] - .5, v = eye[1] - .5;
      const side = eye[2] * size * span;
      draw(lids[step], x + u * c - v * s, y + u * s + v * c, side, side, angle, 1, haze);
    }
  };
}
