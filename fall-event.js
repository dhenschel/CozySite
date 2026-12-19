// Loaded only for the flight. The ground is one perspective-transformed
// illustration. The translucent foreground has a separate pixel budget.
import { createLandscape, createHorizon, drawSwimmers } from "./fall-landscape.js?v=2";
import { createRearPoses, drawFirstPerson, drawShadow } from "./fall-wings.js?v=2";

const TAU = Math.PI * 2;
const MAP_SIZE = 2000;
const CLICK = 1.6;
const ENTER = CLICK + .9;
// Extra free fall above the cloud deck. Keep the final approach in its
// original time coordinates so the pond, shadow and fade stay in sync.
const HIGH_SKY = 2.4;
const BLACK = 6.52;
const RETURN = BLACK + 1;
const END = RETURN + .78;

function smooth(a, b, t) {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
}

async function rearView() {
  const image = new Image();
  image.decoding = "async";
  image.src = "images/ducks/web/back_version/duck_back_wings_up.webp";
  try {
    await image.decode();
    return image;
  } catch {
    return null;
  }
}

export async function prepareFall(night, signal, closeUp) {
  const [{ image: front }, rear] = await Promise.all([closeUp, rearView()]);
  if (signal.aborted) return;
  if (!front) throw new Error("Missing duck artwork");
  const back = createRearPoses(night, rear);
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

// A small compositor layer follows the real duck. Avoid repainting a
// full-screen overlay while the ordinary rain is still running.
function makePointer() {
  const pointer = document.createElement("canvas");
  pointer.className = "fall-cursor";
  pointer.width = 44;
  pointer.height = 56;
  const g = pointer.getContext("2d");
  g.scale(2, 2);
  g.lineJoin = "round";
  g.fillStyle = "#fff";
  g.strokeStyle = "#151515";
  g.lineWidth = 1.25;
  const arrow = new Path2D("M2 2V20L6.6 15.6L10.1 23.8L13.5 22.35L10 14.3H16.6Z");
  g.fill(arrow);
  g.stroke(arrow);
  return pointer;
}

function guide(pointer, w, h, time, x, y, size) {
  if (time >= CLICK + .26) {
    pointer.hidden = true;
    return;
  }
  // One relaxed sweep, slight overshoot, a final aiming correction and a
  // short press. Keep the tip on the moving bird during the last moments.
  const progress = smooth(.04, 1.16, time);
  const reach = 1 - progress;
  const bend = Math.sin(progress * Math.PI);
  const correction = smooth(.86, 1.1, time) - smooth(1.17, 1.46, time);
  const press = smooth(CLICK - .02, CLICK + .04, time) - smooth(CLICK + .1, CLICK + .16, time);
  const off = Math.min(20, size * .2);
  const px = x + (w + 5 - x) * reach - off * correction + 1.3 * press;
  const py = y + (.71 * h - y) * reach - .1 * h * bend + off * .4 * correction + press;
  pointer.style.transform = "translate3d(" + Math.round(px - 2) + "px," + Math.round(py - 2) + "px,0)";
  if (time >= CLICK) pointer.style.opacity = 1 - smooth(CLICK + .12, CLICK + .26, time);
}

function approach(ctx, w, h, time, front, pointer, subject) {
  const pose = subject?.();
  // A single duck may be offscreen, or the whole flock may fly past before
  // the pointer arrives. In that case let an ordinary duck enter from above.
  const lead = Math.min(time / CLICK, 1);
  const x = pose?.x ?? .46 + .035 * Math.sin(lead * 2.2);
  const y = pose?.y ?? -.12 + .56 * lead;
  const angle = pose?.angle ?? -.21 + .23 * lead;
  const size = pose?.size ?? Math.min(116, Math.min(w, h) * .22);
  guide(pointer, w, h, time, w * x + size * .035, h * y + size * .04, size);
  if (pose && time < CLICK) return;
  const zoom = smooth(CLICK + .12, ENTER + .07, time);
  const lift = smooth(CLICK, CLICK + .15, time) * (1 - zoom);
  const start = size * (1 + lift * .065);
  const diameter = start * Math.pow(Math.max(1, 2.2 * Math.max(w, h) / start), zoom);
  ctx.save();
  ctx.translate(w * (x + (.5 - x) * zoom), h * (y + (.5 - y) * zoom) + zoom * diameter * .13);
  ctx.rotate(angle * (1 - zoom));
  if (pose) ctx.globalAlpha = smooth(CLICK, CLICK + .09, time);
  ctx.drawImage(front, -diameter / 2, -diameter / 2, diameter, diameter);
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
  [.51,2.36,74,1.4,-.08], [.14,2.95,62,4.7,.14],
];

function birds(ctx, w, h, time, camera, back) {
  if (time > 5.2) return;
  const { f, sin, cos } = camera;
  const air = time + HIGH_SKY;
  const initialF = Math.max(w * .77, h * .72);
  const fall = .68 * air ** 2 + 5.3 * Math.max(0, air - 1.65) ** 2;
  for (const [u, v, z, phase, tilt] of flock) {
    const x = (u - .5) * w * z / initialF + 2.4 * Math.sin(phase + air * 1.8);
    // Let the last birds clear even a tall phone before the pond fills it.
    const initialY = (v - .5) * z * Math.min(h / initialF, v > 1.8 ? .84 : 1.4);
    const y = initialY + Math.sin(phase * 2 + air * 2.1) + (6 - z / 76) * air - fall;
    const depth = z * cos + y * sin;
    if (depth < 8) continue;
    const scale = f / depth;
    const cx = w * .5 + x * scale;
    const cy = h * .5 + (y * cos - z * sin) * scale;
    const size = Math.min(w, h) * 18 / depth;
    if (cy < -size || cy > h + size) continue;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt + .17 * Math.sin(phase + air * 1.6) + .055 * air * Math.cos(phase));
    ctx.globalAlpha = 1 - (z - 66) / 1550;
    const lift = .5 + .5 * Math.sin(phase + air * (3.7 + .28 * air));
    const pose = back[Math.round(lift * (back.length - 1))];
    ctx.drawImage(pose, -size / 2, -size / 2, size, size);
    ctx.restore();
  }
}

// Cloud banks above and below the viewer use the current rain's cached
// volumes. Crossing their altitude changes the parallax, not their texture.
const banks = [
  [.33, 542, 1230, .85], [.83, 610, 976, .72],
  [.79, 1180, 670, .68], [.06, 989, 540, .76], [.46, 1094, 430, .34],
  [.84, 944, 338, .61], [.19, 848, 270, .54], [.63, 710, 390, .5],
  [.9, 605, 248, .77], [.32, 500, 358, .68],
  [.91, 246, 115, .49], [.09, 217, 14, .47], [.66, 150, -126, .42],
  [.13, 1068, 84, .72], [.91, 981, 76, .86], [.17, 851, 72, .87], [.97, 750, 64, .77],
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
    const cx = w * (.5 + (u - .5) * ref / depth) + (8 + 14 * Math.min(1, 120 / depth)) * Math.sin(time * .82 + z);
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

// A downward-facing camera sees radial motion. Crossfade between two
// continuous streams so a line never stops or reverses during the turn.
function rush(ctx, w, h, time, night) {
  const age = time + HIGH_SKY;
  const speed = smooth(.35, 4.65, age);
  if (!speed) return;
  const tilt = smooth(2.2, 4.65, time);
  const travel = age * (.42 + age * .097);
  const unit = Math.min(1.6, Math.max(.85, Math.min(w, h) / 580));
  ctx.fillStyle = night ? "#d4ebff" : "#ffffff";
  function streak(px, py, dx, dy, thickness, alpha) {
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(px, py);
    const side = thickness / Math.hypot(dx, dy);
    ctx.lineTo(px + dx * .8 - dy * side, py + dy * .8 + dx * side);
    ctx.lineTo(px + dx, py + dy);
    ctx.lineTo(px + dx * .8 + dy * side, py + dy * .8 - dx * side);
    ctx.fill();
  }
  if (tilt < 1) {
    for (let i = 0; i < 32; i++) {
      const t = (i * .414 + travel * (.67 + .092 * (i % 5))) % 1;
      const column = (i * .618034 + .19) % 1 - .5;
      const edge = Math.abs(column) * 2;
      const length = h * (.045 + .135 * speed) * (.54 + .46 * edge);
      const x = w * (.5 + column * (.83 + .25 * t));
      const y = h * (1.24 - 1.36 * t);
      streak(x, y, .18 * column * length * w / h, -length, unit * (.5 + edge * .85),
        Math.sin(t * Math.PI) * (1 - tilt) * (.18 + .59 * edge) * Math.sqrt(speed));
    }
  }
  if (tilt > 0) {
    for (let i = 0; i < 44; i++) {
      const t = (i * .618 + travel * (.62 + .076 * (i % 5))) % 1;
      const angle = i * 2.4;
      const x = Math.sin(angle) * w, y = Math.cos(angle) * h;
      const radius = .11 + .53 * t * t;
      const length = .026 + .127 * t;
      streak(w / 2 + x * radius, h / 2 + y * radius, x * length, y * length,
        unit * (.6 + t), Math.sin(t * Math.PI) * .66 * tilt);
    }
  }
  ctx.globalAlpha = 1;
}

function nightSky(ctx, w, h, t, camera) {
  if (t > 4) return;
  ctx.fillStyle = "#fffbe9";
  for (let i = 1; i < 65; i++) {
    const y = h * ((i * .754877) % 1) - camera.sin * camera.f;
    if (y < 0 || y > camera.horizon) continue;
    ctx.globalAlpha = (.45 + .28 * Math.sin(t * 2 + i)) * (1 - smooth(2.1, 4, t)) *
      smooth(0, h * .1, camera.horizon - y);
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
  drawShadow(ctx, time + HIGH_SKY);
  ctx.restore();
}

function project(map, horizon, w, h, time, camera) {
  // Plane at world Y = altitude, with Z going towards the horizon. Rotate
  // into eye space before projection. CSS perspective looks towards -Z.
  const pitch = .25 * smooth(-1.32, 3.8, time) + (Math.PI / 2 - .25) * smooth(2.38, 5.94, time);
  const sin = camera.sin = Math.sin(pitch);
  const cos = camera.cos = Math.cos(pitch);
  const wide = .25 * smooth(2.4, 4.7, time) - .16 * smooth(5.3, 6.5, time);
  const f = camera.f = Math.max(w * .77, h * .72) * (1 - wide);
  const altitude = camera.altitude = 940 - 26 * time - 17 * time ** 2 + 9.5 * Math.max(0, 2.38 - time) ** 2;
  const far = smooth(-1.55, 2.35, time);
  if (time < 4.65) {
    const height = camera.horizon = .93 * h - far * .23 * h - f * sin;
    horizon.style.transform = "translateY(" + height + "px)";
    horizon.style.opacity = far * (1 - smooth(3.32, 4.65, time));
  } else horizon.hidden = true;
  if (time < 2.48) return;
  const y = altitude * cos;
  const z = f - altitude * sin;
  const drift = camera.drift = 16 * Math.sin(time * 1.5) * (1 - smooth(4.5, 6.2, time));
  map.style.transform = "perspective(" + f + "px) translate3d(" + drift + "px," + y + "px," +
    z + "px) rotateX(" + (Math.PI / 2 - pitch) + "rad) scale(" + MAP_SIZE / map.width + ")";
  map.style.opacity = smooth(2.48, 4.65, time);
}

function play({ night, map, front, back, fallSubject, freeze, label, signal, restore, wind, stars, clouds: sprites }) {
  const dialog = document.createElement("dialog");
  dialog.id = "fallEvent";
  dialog.setAttribute("aria-label", label);
  const world = document.createElement("div");
  world.className = "fall-world";
  world.hidden = true;
  map.style.margin = -map.width / 2 + "px";
  const horizon = createHorizon(night);
  horizon.className = "fall-horizon";
  map.style.opacity = 0;
  world.append(horizon, map);
  const pointer = makePointer();
  const subject = fallSubject(CLICK);
  const canvas = document.createElement("canvas");
  canvas.className = "fall-view";
  const ctx = canvas.getContext("2d");
  const camera = {};
  let frame = 0, w = 0, h = 0, start, frozen = false, returned = false;
  function size() {
    w = Math.max(1, dialog.clientWidth);
    h = Math.max(1, dialog.clientHeight);
    const ratio = Math.min(1.75, devicePixelRatio, Math.sqrt(1850000 / (w * h)));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  }
  function draw(clock) {
    if (!frozen && clock >= CLICK) {
      frozen = true;
      freeze();
    }
    if (frozen || !subject) ctx.clearRect(0, 0, w, h);
    const air = clock - ENTER;
    if (air < 0) {
      approach(ctx, w, h, clock, front, pointer, subject);
      blink(ctx, w, h, smooth(ENTER - .33, ENTER - .03, clock));
      return;
    }
    const t = air - HIGH_SKY;
    if (t < BLACK) {
      if (world.hidden) {
        pointer.hidden = true;
        world.hidden = false;
      }
      const panic = smooth(.68, 6.8, air);
      project(map, horizon, w, h, t, camera);
      if (stars && night) nightSky(ctx, w, h, t, camera);
      water(ctx, w, h, camera, t);
      drawSwimmers(ctx, w, h, camera, t, front, night);
      clouds(ctx, w, h, t, camera, sprites, false);
      birds(ctx, w, h, t, camera, back);
      clouds(ctx, w, h, t, camera, sprites, true);
      if (wind) rush(ctx, w, h, t, night);
      drawFirstPerson(ctx, w, h, air, panic, night);
      blink(ctx, w, h, 1 - smooth(.03, .35, air));
    } else {
      if (!world.hidden) world.hidden = true;
      // Let the rain and the controls settle behind the final part of the
      // blackout. Keep the extra hold time free of hidden rain frames.
      if (!returned && t >= RETURN - .4) {
        returned = true;
        restore();
      }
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
        if (clock >= ENTER + HIGH_SKY + END) return stop();
        draw(clock);
        frame = requestAnimationFrame(tick);
      } catch (error) { stop(error); }
    }
    try {
      dialog.append(world, canvas, pointer);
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
