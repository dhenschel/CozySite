// Loaded only for the flight. The ground is one perspective-transformed
// illustration. The translucent foreground has a separate pixel budget.
import { createLandscape } from "./fall-landscape.js?v=1";
import { drawFirstPerson, drawShadow } from "./fall-wings.js?v=1";

const TAU = Math.PI * 2;
const MAP_SIZE = 2000;
const ENTER = 1.55;
const BLACK = 6.52;
const RETURN = 6.92;
const END = RETURN + .78;

function smooth(a, b, t) {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
}

async function picture(file, fallback) {
  const image = new Image();
  image.decoding = "async";
  image.src = file;
  try {
    await image.decode();
  } catch {
    image.src = fallback;
    await image.decode();
  }
  return image;
}

export async function prepareFall(night, signal) {
  const [front, rear] = await Promise.all([
    picture("images/ducks/web/512/duck.webp", "images/ducks/non_glowing_version/duck.png"),
    picture("images/ducks/web/back_version/duck_back.webp", "images/ducks/back_version/duck_back.png"),
  ]);
  if (signal.aborted) return;
  // Filter the small, shared rear view once instead of minifying the full
  // image for every bird on every frame.
  const back = document.createElement("canvas");
  back.width = back.height = 256;
  const sprite = back.getContext("2d");
  sprite.imageSmoothingQuality = "high";
  sprite.drawImage(rear, 0, 0, 256, 256);
  if (night) {
    sprite.globalCompositeOperation = "source-atop";
    sprite.fillStyle = "#7094ec30";
    sprite.fillRect(0, 0, 256, 256);
  }
  const side = Math.max(innerWidth, innerHeight) <= 1024 ? 1536 : 2048;
  const map = createLandscape(side, night);
  // Blend the remote edges of the terrain into the horizon once.
  const g = map.getContext("2d");
  g.globalCompositeOperation = "destination-in";
  for (const fade of [g.createLinearGradient(0, 0, side, 0), g.createLinearGradient(0, 0, 0, side)]) {
    fade.addColorStop(0, "transparent");
    fade.addColorStop(.14, "#fff");
    fade.addColorStop(.86, "#fff");
    fade.addColorStop(1, "transparent");
    g.fillStyle = fade;
    g.fillRect(0, 0, side, side);
  }
  g.globalCompositeOperation = "source-over";
  return options => play({ ...options, night, front, back, map });
}

const pointer = new Path2D("M0 0 L2 41 Q2 44 5 42 L14 33 L21 48 Q22 50 25 49 L31 46 Q33 45 32 43 L25 29 L38 29 Q41 29 39 26 Z");

function approach(ctx, w, h, time, front, subject) {
  const short = Math.min(w, h);
  const { x, y, angle, size } = subject || { x: .48, y: .39, angle: -.16, size: short * .21 };
  const zoom = smooth(.84, ENTER + .07, time);
  const press = smooth(.68, .75, time) - smooth(.75, .91, time);
  const cx = w * (x + (.5 - x) * zoom);
  const cy = h * (y + (.5 - y) * zoom);
  const start = Math.max(size, 24);
  const diameter = start * Math.pow(Math.max(1, 2.2 * Math.max(w, h) / start), zoom) * (1 - .13 * press);
  ctx.fillStyle = "rgba(10,30,57," + (.29 * smooth(.05, .65, time) + .68 * zoom) + ")";
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(cx, cy + zoom * diameter * .13);
  ctx.rotate(angle * (1 - zoom));
  ctx.globalAlpha = smooth(0, .23, time);
  ctx.drawImage(front, -diameter / 2, -diameter / 2, diameter, diameter);
  ctx.restore();

  const progress = smooth(.04, .72, time);
  const unit = Math.min(1.35, short / 500);
  const tx = cx + start * .09 + (w - cx + 60) * (1 - progress);
  const ty = cy + start * .06 + (h * .72 - cy) * (1 - progress) - Math.sin(Math.PI * progress) * short * .1;
  ctx.save();
  ctx.translate(tx, ty);
  if (time > .69) {
    const wave = smooth(.69, 1.12, time);
    ctx.globalAlpha = 1 - wave;
    ctx.strokeStyle = "#ffcc4b";
    ctx.lineWidth = 6 * unit;
    ctx.beginPath();
    ctx.arc(0, 0, (7 + 94 * wave) * unit, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = "white";
    ctx.lineWidth = 2 * unit;
    ctx.stroke();
  }
  ctx.globalAlpha = 1 - smooth(.79, .98, time);
  const scale = unit * (1 - press * .24);
  ctx.scale(scale, scale);
  ctx.rotate(-.16);
  ctx.lineWidth = 3.8;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#172b44";
  ctx.fillStyle = "#fffefa";
  ctx.fill(pointer);
  ctx.stroke(pointer);
  ctx.restore();
}

function blink(ctx, w, h, amount) {
  if (amount <= 0) return;
  ctx.fillStyle = "#080d19";
  if (amount >= 1) return ctx.fillRect(0, 0, w, h);
  const gap = h * (1 - amount) * .52;
  const curve = Math.sin(amount * Math.PI) * .12 * h;
  for (const sign of [-1, 1]) {
    const lid = h / 2 + sign * (gap - curve);
    const edge = sign < 0 ? 0 : h;
    ctx.beginPath();
    ctx.moveTo(0, edge);
    ctx.lineTo(0, lid);
    ctx.quadraticCurveTo(w / 2, lid + sign * curve * 2, w, lid);
    ctx.lineTo(w, edge);
    ctx.fill();
  }
}

// Positions at eye opening, followed by depth, sway phase and roll.
// Nearby birds rise through the view faster once the observer accelerates.
const flock = [
  [.69,.14,235,1.3,-.08], [.25,.24,198,2.4,.15], [.48,.36,165,.2,-.18],
  [.86,.56,144,4.5,.1], [.38,.75,123,2,.07], [.09,.51,98,1.7,-.14],
  [.66,.67,82,5.2,.13], [.32,1.18,77,2.8,-.25], [.86,1.58,66,2.1,.19],
];

function birds(ctx, w, h, time, camera, back) {
  if (time > 4.3) return;
  const { f, sin, cos } = camera;
  const fall = Math.max(0, time - 1.35) ** 2;
  for (const [u, v, z, phase, tilt] of flock) {
    const x = (u - .5) * w * z / f + 2.4 * Math.sin(phase + time * 1.8);
    const y = (v - .5) * h * z / f + Math.sin(phase * 2 + time * 2.1) - 2 * time - fall * 18;
    const depth = z * cos + y * sin;
    if (depth < 8) continue;
    const scale = f / depth;
    const cx = w * .5 + x * scale;
    const cy = h * .5 + (y * cos - z * sin) * scale;
    const size = Math.min(w, h) * 18 / depth;
    if (cy < -size || cy > h + size) continue;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt + .17 * Math.sin(phase + time * 1.6) + .09 * time * Math.cos(phase));
    ctx.globalAlpha = .99 - (z - 66) / 530;
    ctx.drawImage(back, -size / 2, -size / 2, size, size);
    ctx.restore();
  }
}

// Cloud banks above and below the viewer use the current rain's cached
// volumes. Crossing their altitude changes the parallax, not their texture.
const banks = [
  [.79, 950, 670, .68], [.09, 819, 540, .76], [.46, 894, 430, .34],
  [.84, 748, 338, .61], [.19, 659, 270, .54], [.48, 475, 360, .68],
  [.91, 246, 115, .49], [.09, 217, 14, .47], [.66, 150, -126, .42],
  [.11, 807, 69, .88], [.99, 719, 53, .78],
];

function clouds(ctx, w, h, time, camera, sprites, near) {
  if (!sprites) return;
  const { f, sin, cos, altitude } = camera;
  for (const [u, level, z, span] of banks) {
    if ((level > 700 && z < 100) !== near) continue;
    const y = altitude - level;
    const depth = z * cos + y * sin;
    if (depth < 12) continue;
    const ref = Math.max(z, level > 700 ? 85 : 305);
    const width = Math.min(w * 1.8, h * 2.5, span * Math.max(w * .85, h * .6) * ref / depth);
    const cx = w * (.5 + (u - .5) * ref / depth) + 7 * Math.sin(time + z);
    const cy = h / 2 + f * (y * cos - z * sin) / depth;
    if (cy < -width * .5 || cy > h + width * .5 || cx < -width / 2 || cx > w + width / 2) continue;
    ctx.globalAlpha = (near ? .93 : .8) * smooth(12, 72, depth);
    const high = z % 2 === 0 ? sprites.crown.image : sprites.billow.image;
    const base = sprites.base.image;
    const side = sprites.left.image;
    ctx.drawImage(high, cx - width * .32, cy - width * .24, width * .52, width * .52 * high.height / high.width);
    ctx.drawImage(side, cx - width * .02, cy - width * .14, width * .43, width * .43 * side.height / side.width);
    ctx.drawImage(base, cx - width * .5, cy - width * .067, width, width * base.height / base.width);
  }
  ctx.globalAlpha = 1;
}

// Short streaks rise past the face and spread out from the vanishing
// point as the camera pitches down. No blur pass or particle allocation.
function rush(ctx, w, h, time, panic, night) {
  if (!panic) return;
  const radius = Math.hypot(w, h);
  const tilt = smooth(2.4, 5, time);
  ctx.strokeStyle = night ? "#bddbff" : "#ffffff";
  ctx.lineCap = "round";
  for (let i = 0; i < 48; i++) {
    const t = (i * .618 + time * (.39 + .061 * (i % 5)) + .065 * time * time) % 1;
    const a = i * 2.4;
    const x = Math.sin(a), y = Math.cos(a);
    const r = .14 + .6 * t * t;
    const length = (.013 + .081 * t) * radius * panic;
    const px = w / 2 + x * radius * r;
    const py = h / 2 + y * radius * r - (1 - tilt) * (t - .5) * h;
    ctx.globalAlpha = Math.sin(t * Math.PI) * .46 * panic;
    ctx.lineWidth = 1 + (i % 3) * .52;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + x * tilt * length, py + (y * tilt - (1 - tilt)) * length);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function nightSky(ctx, w, h, t, camera) {
  if (t > 4) return;
  ctx.fillStyle = "#fffbe9";
  for (let i = 1; i < 65; i++) {
    const y = h * ((i * .754877) % 1) - camera.sin * camera.f;
    if (y < 0) continue;
    ctx.globalAlpha = (.45 + .28 * Math.sin(t * 2 + i)) * (1 - smooth(2.1, 4, t));
    ctx.beginPath();
    ctx.arc(w * ((i * .414214) % 1), y, .7 + i % 4 * .37, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function water(ctx, w, h, camera, time) {
  if (time < 5) return;
  const { f, sin, cos, altitude } = camera;
  const scale = f / (altitude * sin);
  const cx = w / 2 + camera.drift * scale;
  const cy = h / 2 + f * cos / sin;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = "#ddffff";
  ctx.lineCap = "round";
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 8; i++) {
    const t = time * 3 + i * 2.4;
    const x = 68 * Math.sin(i * 4.12) + 4 * Math.cos(t);
    const y = 33 * Math.cos(i * 4.12) + 3 * Math.sin(t);
    ctx.globalAlpha = (.42 + .28 * Math.sin(t)) * smooth(5, 5.85, time);
    ctx.beginPath();
    ctx.moveTo(x - 6, y);
    ctx.quadraticCurveTo(x, y + 3 * Math.sin(t), x + 7, y);
    ctx.stroke();
  }
  ctx.globalAlpha = .42 * smooth(5.25, 6.3, time);
  drawShadow(ctx, time);
  ctx.restore();
}

function project(map, w, h, time, camera) {
  // Plane at world Y = altitude, with Z going towards the horizon. Rotate
  // into eye space before projection. CSS perspective looks towards -Z.
  const pitch = 1.57 * smooth(2.38, 5.94, time);
  const sin = camera.sin = Math.sin(pitch);
  const cos = camera.cos = Math.cos(pitch);
  const wide = .25 * smooth(2.4, 4.7, time) - .16 * smooth(5.3, 6.5, time);
  const f = camera.f = Math.max(w * .77, h * .72) * (1 - wide);
  const altitude = camera.altitude = 940 - 26 * time - 17 * time * time;
  const y = altitude * cos;
  const z = f - altitude * sin;
  const drift = camera.drift = 16 * Math.sin(time * 1.5) * (1 - smooth(4.5, 6.2, time));
  map.style.transform = "perspective(" + f + "px) translate3d(" + drift + "px," + y + "px," +
    z + "px) rotateX(" + (Math.PI / 2 - pitch) + "rad) scale(" + MAP_SIZE / map.width + ")";
  map.style.opacity = smooth(2.48, 4.65, time);
}

function play({ night, map, front, back, subject, label, signal, restore, wind, stars, clouds: sprites }) {
  const dialog = document.createElement("dialog");
  dialog.id = "fallEvent";
  dialog.setAttribute("aria-label", label);
  const world = document.createElement("div");
  world.className = "fall-world";
  world.hidden = true;
  map.style.margin = -map.width / 2 + "px";
  world.append(map);
  const canvas = document.createElement("canvas");
  canvas.className = "fall-view";
  const ctx = canvas.getContext("2d");
  const camera = {};
  let frame = 0, w = 0, h = 0, start, returned = false;
  function size() {
    w = Math.max(1, dialog.clientWidth);
    h = Math.max(1, dialog.clientHeight);
    const ratio = Math.min(1.75, devicePixelRatio, Math.sqrt(1850000 / (w * h)));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  }
  function draw(clock) {
    ctx.clearRect(0, 0, w, h);
    const t = clock - ENTER;
    if (t < 0) {
      approach(ctx, w, h, clock, front, subject);
      blink(ctx, w, h, smooth(1.22, 1.52, clock));
      return;
    }
    if (t < BLACK) {
      if (world.hidden) world.hidden = false;
      const panic = smooth(1.1, 5.9, t);
      project(map, w, h, t, camera);
      if (stars && night) nightSky(ctx, w, h, t, camera);
      water(ctx, w, h, camera, t);
      clouds(ctx, w, h, t, camera, sprites, false);
      birds(ctx, w, h, t, camera, back);
      clouds(ctx, w, h, t, camera, sprites, true);
      if (wind) rush(ctx, w, h, t, panic, night);
      drawFirstPerson(ctx, w, h, t, panic, night);
      blink(ctx, w, h, 1 - smooth(.03, .35, t));
    } else if (!returned) {
      returned = true;
      world.hidden = true;
      restore();
    }
    if (t > 5.95) {
      ctx.globalAlpha = smooth(5.95, BLACK, t) * (1 - smooth(RETURN, END, t));
      ctx.fillStyle = "#050811";
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }
  }

  return new Promise((resolve, reject) => {
    const skip = () => stop();
    function stop(error) {
      signal.removeEventListener("abort", skip);
      cancelAnimationFrame(frame);
      if (dialog.open) dialog.close();
      dialog.remove();
      window.removeEventListener("resize", size);
      canvas.width = canvas.height = map.width = map.height = 1;
      if (error) reject(error);
      else resolve();
    }
    function tick(now) {
      try {
        start ??= now;
        const clock = (now - start) / 1000;
        if (clock >= ENTER + END) return stop();
        draw(clock);
        frame = requestAnimationFrame(tick);
      } catch (error) { stop(error); }
    }
    try {
      dialog.append(world, canvas);
      document.body.append(dialog);
      dialog.showModal();
      size();
      dialog.addEventListener("cancel", e => { e.preventDefault(); skip(); });
      dialog.addEventListener("click", skip);
      dialog.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          skip();
        }
      });
      signal.addEventListener("abort", skip, { once: true });
      window.addEventListener("resize", size);
      frame = requestAnimationFrame(tick);
    } catch (error) { stop(error); }
  });
}
