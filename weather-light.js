// The cloud lights up first. A much shorter, branching channel then breaks
// out below it. Both maps are painted once and only their opacity animates.
export function createLightning(canvas, cloudMask) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { draw: () => 0 };
  const glow = document.createElement("canvas");
  const source = { image: glow, before: 0, channel: canvas, opacity: 0 };
  const light = glow.getContext("2d", { willReadFrequently: true });
  let next, start, lastWidth, lastHeight, strength, pending;

  function clear(release) {
    canvas.hidden = true;
    if (start !== undefined) releaseRainImage(glow);
    start = pending = undefined;
    if (release && canvas.width > 1) canvas.width = canvas.height = 1;
  }

  function draw(frame, clouds, now) {
    const { width, height, time, thunder } = frame;
    frame.source = null;
    // A settings change stops new discharges. Let a pulse already visible
    // finish fading, unless motion is reduced or the scene is frozen.
    if (!frame.bolts) {
      next = undefined;
      // A pending channel has not appeared yet and must not strike during snow.
      if (frame.reduced || frame.paused || start === undefined || pending) {
        if (start !== undefined || canvas.width > 1) clear(true);
        return 0;
      }
    } else {
      next ??= time + 2.5;
      if (!frame.paused && time >= next && thunder > .06) {
        next = time + 5.3 + Math.random() * 4.7;
        start = time;
        lastWidth = width;
        lastHeight = height;
        strength = Math.min(1, .6 + .75 * thunder);
        const mask = cloudMask(frame, clouds);
        const origin = findOrigin(frame, mask);
        // Draw the light at the depth of the source. A duck in front
        // keeps its outline, while a distant one can catch the glow.
        source.before = 0;
        for (const c of clouds) {
          if (Math.abs(origin.x - c.x) < .44 * c.width && Math.abs(origin.y - c.y) < .46 * c.height) {
            source.before = c.before;
          }
        }
        if (light && mask) illuminate(light, mask, frame, origin);
        // Use the short build-up to split the CPU work across frames.
        pending = { mask, origin };
      }
    }
    if (start === undefined) return 0;
    const age = time - start;
    if (age >= .88 || width !== lastWidth || height !== lastHeight) {
      clear(!frame.bolts);
      return 0;
    }
    if (pending && age >= .024 && !frame.paused) {
      const { mask, origin } = pending;
      const hit = paint(ctx, frame, mask, origin, now, source);
      // Keep contact with a struck duck visible. In a dense WebGL flock
      // preserve the narrow core at screen resolution, outside the atlas.
      canvas.hidden = !(hit || rainRenderer || !light || !mask);
      pending = undefined;
    }
    const flash = strength * Math.min(1, age / .093) * Math.exp(-4.65 * Math.max(0, age - .13)) *
      Math.min(1, (.88 - age) * 7);
    const channel = strength * Math.max(0, Math.min(1, (age - .055) / .037)) *
      Math.exp(-10.2 * Math.max(0, age - .142));
    if (!canvas.hidden) canvas.style.opacity = String(channel);
    if (light && glow.width > 0) {
      source.opacity = pending ? 0 : channel;
      frame.source = source;
    }
    return flash;
  }
  return { draw };
}

// Search for a substantial, painted cloud column with open air beneath.
// A sprite's bounding-box centre can be in a completely transparent region.
function findOrigin(frame, mask) {
  const { width, height } = frame;
  let best = 0, root;
  if (mask) {
    const { width: w, height: h, pixels } = mask;
    const preferred = (.17 + Math.random() * .66) * w;
    const clearance = Math.max(2, Math.floor(h * .065));
    for (let x = Math.floor(w * .08); x < w * .92; x += 2) {
      let top = -1;
      for (let y = 0; y < .58 * h; y++) {
        const a = pixels[4 * (y * w + x) + 3];
        if (a >= 145) {
          if (top < 0) top = y;
          continue;
        }
        if (top < 0) continue;
        const span = y - top;
        if (span >= 2 && y > .045 * h) {
          const inside = Math.max(top, y - Math.ceil(Math.min(span * .52, h * .08)));
          const center = 4 * (inside * w + x) + 3;
          const pad = Math.min(4, x, w - x - 1) * 4;
          const density = (pixels[center] + pixels[center - pad] + pixels[center + pad]) / 765;
          const room = 1 - pixels[((y + clearance) * w + x) * 4 + 3] / 255;
          const proximity = 1 / (1 + Math.abs(x - preferred) * 5 / w);
          const score = Math.min(1, span / (.1 * h)) * density * (.23 + .77 * room) *
            (.3 + .7 * proximity) * (1 - y / h) * (.83 + Math.random() * .17);
          if (score > best) {
            best = score;
            root = { x: (x + .5) * width / w, y: (inside + .5) * height / h,
              base: y * height / h, size: span * height / h };
          }
        }
        top = -1;
      }
    }
  }
  // With clouds disabled, let the channel enter through the top edge.
  return root || { x: width * (.23 + .54 * Math.random()), y: -.06 * height, base: 0, size: 0 };
}

// Scatter light through the surrounding cloud volume. Dense interiors,
// translucent fringes and the surrounding air receive different amounts.
function illuminate(ctx, mask, frame, origin) {
  const { width: w, height: h, pixels } = mask;
  const canvas = ctx.canvas;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const image = ctx.createImageData(w, h);
  const out = image.data;
  const cx = origin.x * w / frame.width;
  const cy = (origin.y + .46 * (origin.base - origin.y)) * h / frame.height;
  const radius = Math.max(1, Math.min(.51 * w, .29 * h, (.145 * frame.height + origin.size * .9) * h / frame.height));
  const warm = frame.night ? 0 : 10;
  const left = Math.max(0, Math.floor(cx - 2 * radius));
  const right = Math.min(w, Math.ceil(cx + 2 * radius));
  const start = Math.max(0, Math.floor(cy - radius));
  const end = Math.min(h, Math.ceil(cy + 1.25 * radius));
  const side = Math.random() > .5 ? 1 : -1;
  for (let x = left; x < right; x++) {
    const dx = (x - cx) / radius;
    const bend = .029 * Math.sin(dx * 14 + side) + .015 * Math.sin(dx * 29);
    for (let y = start; y < end; y++) {
      const dy = (y - cy) / radius;
      const i = (y * w + x) * 4;
      const cloud = pixels[i + 3] / 255;
      // Keep variation from the painted cotton even in the brightest area.
      // An uneven lateral glow follows the cloud, with a tighter hot core
      // at the exit. Avoid clipping a whole disk to white.
      const v = dy + bend;
      const core = Math.max(0, 1 - 10 * dx * dx - 22 * v * v);
      const spill = Math.max(0, 1 - 1.4 * dx * dx - 3 * dy * dy);
      const bank = Math.max(0, 1 - .52 * dx * dx - 2.4 * v * v);
      const lobe = Math.max(0, 1 - 2.4 * (dx - side * .56) ** 2 - 7 * (dy + .12) ** 2);
      const texture = .7 + .30 * pixels[i] / 255;
      const scattered = (.54 * bank * bank + .2 * lobe * lobe + .25 * core) * cloud * texture;
      const haze = .095 * spill * spill + .12 * core * core * core;
      const brightness = Math.min(1, .57 * core + .61 * scattered);
      out[i] = 132 + warm + 122 * brightness;
      out[i + 1] = 166 + warm + 92 * brightness;
      out[i + 2] = 255;
      out[i + 3] = 255 * Math.min(.83, scattered + haze);
    }
  }
  ctx.putImageData(image, 0, 0);
}

// Sample front to back so a discharge never singles out a duck hidden by
// another one. The ordinary pick test also knows the opacity of each cloud.
function findTarget(frame, origin, now) {
  if (Math.random() > .34) return;
  const { width, height } = frame;
  let checks = 0;
  for (let i = duckPool.length - 1; i >= 0; i--) {
    const duck = duckPool[i];
    if (duck.isDragged || !duck.asset.image || foregroundDucks.has(duck) || duck.lightningAt >= 0) continue;
    const pose = getDuckVisualState(duck, now);
    const x = pose.left + pose.size * .5, y = pose.top + pose.displayHeight * .5;
    if (x < .1 * width || x > .9 * width || Math.abs(x - origin.x) > height * .44 ||
        y < origin.base + .2 * height || y > .83 * height) continue;
    if (findDuckAtPoint(x, y, now) === duck && weatherMotion.strike(duck, now)) return { x, y };
    if (++checks === 5) break;
  }
}

function paint(ctx, frame, mask, origin, now, box) {
  const { width, height, style } = frame;
  const unit = Math.min(1.65, Math.max(.74, Math.min(width, height) / 760));
  const comic = style === "comic", natural = style === "cotton";
  const target = findTarget(frame, origin, now);
  const end = target || {
    x: Math.min(width * .93, Math.max(width * .07, origin.x + (Math.random() - .5) * height * .74)),
    y: origin.base + (.54 + Math.random() * .51) * (height - origin.base),
  };
  const root = { x: origin.x, y: origin.y + .34 * (origin.base - origin.y) };
  const path = fracture(root, end, comic ? 3 : natural ? 7 : 4);
  const span = end.y - origin.y;
  const strokes = [];
  const forks = comic ? 2 : natural ? 6 : 1;
  let side = Math.random() > .5 ? 1 : -1;
  for (let i = 0; i < forks; i++) {
    const fork = path[Math.floor(path.length * (.11 + (i + Math.random()) * .68 / forks))];
    const length = span * (.13 + Math.random() * .27) * (1 - i * .08);
    side *= -1;
    const tip = { x: fork.x + length * side * (.33 + Math.random() * .76),
      y: fork.y + length * (.26 + Math.random() * .81) };
    const branch = fracture(fork, tip, comic ? 2 : natural ? 5 : 3);
    if (natural && i < 4) {
      const start = branch[11];
      const twig = { x: start.x + .26 * length * side, y: start.y + length * .5 };
      strokes.push([fracture(start, twig, 3), unit * .48, true, true]);
    }
    strokes.push([branch, unit * (comic ? 2.4 : 1.28 - .11 * i), true, true]);
  }
  strokes.push([path, unit * (comic ? 4.7 : natural ? 1.94 : 2.5), !target, false]);

  // Limit rasterisation and compositing to the channel's bounding box.
  let left = width, top = height, right = 0, bottom = 0;
  for (const [points] of strokes) {
    for (const p of points) {
      left = Math.min(left, p.x);
      top = Math.min(top, p.y);
      right = Math.max(right, p.x);
      bottom = Math.max(bottom, p.y);
    }
  }
  const pad = (target ? 54 : comic ? 51 : 28) * unit;
  box.x = Math.max(0, Math.floor(left - pad));
  box.y = Math.max(0, Math.floor(top - pad));
  box.w = Math.max(1, Math.min(width, Math.ceil(right + pad)) - box.x);
  box.h = Math.max(1, Math.min(height, Math.ceil(bottom + pad)) - box.y);
  const scale = Math.min(1.6, devicePixelRatio || 1,
    Math.sqrt((frame.quality ? 640000 : 310000) / (box.w * box.h)));
  const canvas = ctx.canvas;
  canvas.width = Math.ceil(box.w * scale);
  canvas.height = Math.ceil(box.h * scale);
  Object.assign(canvas.style, {
    left: box.x + "px", top: box.y + "px", width: box.w + "px", height: box.h + "px",
  });
  ctx.setTransform(scale, 0, 0, scale, -box.x * scale, -box.y * scale);
  for (const args of strokes) stroke(ctx, ...args);

  // The actual painted edge cuts the channel, including holes in a bank.
  // Leave the far end legible through thinner clouds along the path.
  if (mask && origin.size) {
    ctx.globalCompositeOperation = "destination-out";
    ctx.drawImage(mask.canvas, 0, 0, width, height);
    ctx.globalCompositeOperation = "source-over";
  }
  if (target) halo(ctx, target.x, target.y, 52 * unit, .87);
  return !!target;
}

function halo(ctx, x, y, radius, alpha) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, "rgba(249,252,255," + alpha + ")");
  gradient.addColorStop(.4, "rgba(179,219,255," + alpha * .62 + ")");
  gradient.addColorStop(1, "rgba(152,176,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
}

// Vary the split point as well as the lateral displacement. This gives
// long leaders with short jagged runs instead of evenly spaced zigzags.
function fracture(a, b, depth) {
  const points = [a];
  function split(from, to, n) {
    if (!n) return points.push(to);
    const t = .33 + .34 * Math.random();
    const offset = (Math.random() - .5) * (n > 4 ? .35 : .49);
    const dx = to.x - from.x, dy = to.y - from.y;
    const mid = { x: from.x + t * dx + dy * offset, y: from.y + t * dy - dx * offset };
    split(from, mid, n - 1);
    split(mid, to, n - 1);
  }
  split(a, b, depth);
  return points;
}

function stroke(ctx, points, width, fadeEnd, branch) {
  const a = points[0], b = points[points.length - 1];
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  // A diffuse sheath surrounds a fine, nearly white channel.
  const passes = branch ? [[5, "157,183,255,.19"], [1, "233,243,255,.91"]] :
    [[21, "138,157,255,.04"], [10, "138,167,255,.095"], [4, "155,188,255,.22"],
      [2, "178,216,255,.48"], [1, "254,255,255,1"]];
  for (const [size, color] of passes) {
    const ink = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
    ink.addColorStop(0, "rgba(" + color + ")");
    ink.addColorStop(branch ? .19 : .62, "rgba(" + color + ")");
    if (fadeEnd) ink.addColorStop(1, "rgba(172,198,255,0)");
    ctx.strokeStyle = ink;
    ctx.lineWidth = size * width;
    ctx.stroke();
  }
}
