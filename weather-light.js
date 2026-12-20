// The cloud lights up first. A much shorter, branching channel then breaks
// out below it. Both maps are painted once and follow the emitting bank.
export function createLightning(canvas, cloudMask) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { draw: () => 0 };
  const glow = document.createElement("canvas");
  const source = { image: glow, bolt: { image: canvas }, opacity: 0 };
  const light = glow.getContext("2d", { willReadFrequently: true });
  let next, start, lastWidth, lastHeight, strength, pending, previous;

  function clear(release) {
    canvas.hidden = true;
    if (start !== undefined) {
      releaseRainImage(glow);
      releaseRainImage(canvas);
    }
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
        let origin = findOrigin(frame, cloudMask(frame, clouds), previous);
        const bank = emittingBank(clouds, origin);
        // Sampling at low resolution can place a pixel in a transparent
        // fringe. Never leave a leader hanging in open sky.
        if (!bank.length && origin.size) origin = findOrigin(frame, null);
        previous = bank.length ? { x: origin.x / width, y: origin.y / height } : null;
        source.first = bank[0];
        source.last = bank[bank.length - 1];
        source.anchorX = source.first?.x ?? 0;
        source.anchorY = source.first?.y ?? 0;
        source.depth = source.first?.cloudDepth ?? source.first?.depth ?? .36;
        // Most upper clouds are at depths .04–.43. Give that range enough
        // perspective without letting the rare nearest bank fill the screen.
        origin.near = Math.min(1, source.depth / .62);
        if (light && bank.length) illuminate(light, cloudMask(frame, bank), frame, origin);
        // Use the short build-up to split the CPU work across frames.
        pending = origin;
      }
    }
    if (start === undefined) return 0;
    const age = time - start;
    if (age >= .88 || width !== lastWidth || height !== lastHeight ||
        (source.first && !clouds.includes(source.first))) {
      clear(!frame.bolts);
      return 0;
    }
    if (pending && age >= .024 && !frame.paused) {
      paint(ctx, frame, pending, now, source);
      pending = undefined;
    }
    const flash = strength * Math.min(1, age / .093) * Math.exp(-4.65 * Math.max(0, age - .13)) *
      Math.min(1, (.88 - age) * 7);
    const channel = strength * Math.max(0, Math.min(1, (age - .055) / .037)) *
      Math.exp(-10.2 * Math.max(0, age - .142));
    source.dx = (source.first?.x ?? 0) - source.anchorX;
    source.dy = (source.first?.y ?? 0) - source.anchorY;
    source.opacity = pending ? 0 : channel * (.68 + .32 * Math.min(1, source.depth / .48));
    frame.source = source;
    return flash;
  }
  return { draw };
}

// Search for a substantial, painted cloud column with open air beneath.
// A sprite's bounding-box centre can be in a completely transparent region.
function findOrigin(frame, mask, previous) {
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
          // Give other banks a chance even when the same broad, high
          // cloud offers the clearest path for several discharges in a row.
          const variety = previous ? Math.min(1, .17 + 3.4 * Math.hypot(
            x / w - previous.x, inside / h - previous.y)) : 1;
          const score = variety * Math.min(1, span / (.1 * h)) * density * (.23 + .77 * room) *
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

// Locate the visible bank at the exit, ignoring transparent sprite padding.
// A rounded duck index can't distinguish two banks on a sparsely populated sky.
function emittingBank(clouds, origin) {
  if (!origin.size) return [];
  let transmission = 1;
  for (let i = clouds.length - 1; i >= 0; i--) {
    const part = clouds[i];
    const u = (origin.x - part.x) / part.width + .5;
    const v = (origin.y - part.y) / part.height + .5;
    if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;
    const image = part.asset.image;
    const alpha = image.getContext("2d").getImageData(u * image.width, v * image.height, 1, 1).data[3];
    transmission *= 1 - alpha / 255;
    if (transmission < .55) {
      return part.cloudDepth == null ? [part] : clouds.filter(c => c.cloudDepth === part.cloudDepth);
    }
  }
  return [];
}

// The whole bank scatters light. Measure its thickness and local centre
// line before laying a broken, buried discharge across the actual lobes.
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
  let left = w, right = 0, top = h, bottom = 0;
  const mass = new Float32Array(w);
  const moment = new Float32Array(w);
  for (let y = 0, i = 3; y < h; y++) {
    for (let x = 0; x < w; x++, i += 4) {
      const alpha = pixels[i] / 255;
      if (alpha < .025) continue;
      mass[x] += alpha;
      moment[x] += y * alpha;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  const span = Math.max(1, right - left);
  const blur = Math.max(2, Math.floor(span * .035));
  const phase = Math.random() * Math.PI * 2;
  for (let x = left; x <= right; x++) {
    if (!mass[x]) continue;
    let column = 0, total = 0;
    for (let k = Math.max(left, x - blur); k <= Math.min(right, x + blur); k++) {
      column += mass[k];
      total += moment[k];
    }
    const thickness = Math.max(2, column / (2 * blur + 1));
    const dx = (x - cx) / span;
    const offset = .1 * Math.sin(dx * 14 + phase) + .048 * Math.sin(dx * 33 - phase);
    const path = total / column + thickness * (.04 + offset);
    const lateral = 1 / (1 + 4.8 * dx * dx);
    const branch = (.54 + .46 * Math.cos(phase + dx * 17)) * lateral;
    for (let y = top; y <= bottom; y++) {
      const i = (y * w + x) * 4;
      const alpha = pixels[i + 3] / 255;
      if (!alpha) continue;
      const dy = (y - path) / thickness;
      const sheet = lateral / (1 + 2.8 * dy * dy);
      const vein = branch / (1 + 18 * dy * dy);
      const texture = pixels[i + 1] / 255;
      // Preserve the cloud's own highlights instead of clipping the centre
      // to white. The lighter blue edges fade with the original coverage.
      const light = (.15 + .63 * sheet + .22 * vein) * (.66 + .4 * texture);
      out[i] = 124 + light * 120;
      out[i + 1] = 154 + light * 95;
      out[i + 2] = 255;
      out[i + 3] = 255 * alpha * (.19 + .63 * light) * (.80 + .2 * origin.near);
    }
  }
  ctx.putImageData(image, 0, 0);
}

// Sample front to back so a discharge never singles out a duck hidden by
// another one. The ordinary pick test also knows the opacity of each cloud.
function findTarget(frame, origin, now, reach) {
  if (Math.random() > .34) return;
  const { width, height } = frame;
  let checks = 0;
  for (let i = duckPool.length - 1; i >= 0; i--) {
    const duck = duckPool[i];
    if (duck.isDragged || !duck.asset.image || foregroundDucks.has(duck) || duck.lightningAt >= 0) continue;
    const pose = getDuckVisualState(duck, now);
    const x = pose.left + pose.size * .5, y = pose.top + pose.displayHeight * .5;
    if (x < .1 * width || x > .9 * width || Math.abs(x - origin.x) > .53 * reach ||
        y < origin.base + .35 * reach || y > Math.min(.86 * height, origin.base + reach)) continue;
    if (findDuckAtPoint(x, y, now) === duck && weatherMotion.strike(duck, now)) return { x, y };
    if (++checks === 5) break;
  }
}

function paint(ctx, frame, origin, now, box) {
  const { width, height, style } = frame;
  const perspective = .46 + 1.28 * origin.near;
  const unit = Math.min(1.65, Math.max(.82, Math.min(width, height) / 760)) * perspective;
  const reach = (.28 + .84 * origin.near) * (height - origin.base);
  const comic = style === "comic", natural = style === "cotton";
  const target = findTarget(frame, origin, now, reach);
  const end = target || {
    x: Math.min(width * .93, Math.max(width * .07, origin.x + (Math.random() - .5) * reach * .79)),
    y: origin.base + (.78 + Math.random() * .34) * reach,
  };
  const root = { x: origin.x, y: origin.y + .34 * (origin.base - origin.y) };
  const path = fracture(root, end, comic ? 3 : natural ? 7 : 4);
  const span = end.y - origin.y;
  const strokes = [];
  const forks = comic ? 2 : natural ? 3 + Math.round(5 * origin.near) : 1;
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
  ctx.setTransform(scale, 0, 0, scale, -box.x * scale, -box.y * scale);
  for (const args of strokes) stroke(ctx, ...args);

  if (target) halo(ctx, target.x, target.y, 52 * unit, .87);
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
  const passes = branch ? [[6, "157,183,255,.06"], [3, "167,190,255,.14"], [1, "233,243,255,.91"]] :
    [[21, "138,157,255,.018"], [15, "138,160,255,.025"], [10, "138,167,255,.047"],
      [7, "149,179,255,.064"], [5, "155,188,255,.09"], [3.5, "160,198,255,.165"],
      [2.4, "178,216,255,.24"], [1.6, "203,221,255,.36"], [1, "254,255,255,1"]];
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
