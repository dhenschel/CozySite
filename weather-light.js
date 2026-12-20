// Paint each discharge just once. Only its opacity changes during the decay.
export function createLightning(canvas) {
  // A single CPU paint avoids a cold GPU pipeline compilation on contact.
  // The browser composites the result while the discharge fades.
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { draw: () => 0 };
  let next, start, previousOpacity = 0, lastWidth, lastHeight;

  function clear(release) {
    canvas.hidden = true;
    start = undefined;
    if (release && canvas.width > 1) canvas.width = canvas.height = 1;
  }

  function draw(frame, clouds, now) {
    const { width, height, time, thunder } = frame;
    if (!frame.bolts) {
      if (next !== undefined) clear(true);
      next = undefined;
      return 0;
    }
    next ??= time + 2.5;
    if (!frame.paused && time >= next && thunder > .06) {
      // One local pulse, never a sequence of full-screen flashes.
      next = time + 5.3 + Math.random() * 4.7;
      start = time;
      lastWidth = width;
      lastHeight = height;
      const scale = Math.min(1.6, devicePixelRatio || 1,
        Math.sqrt((frame.quality ? 1450000 : 680000) / (width * height)));
      const w = Math.round(width * scale), h = Math.round(height * scale);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, width + 1, height + 1);
      paint(ctx, frame, clouds, now);
      previousOpacity = 0;
      canvas.style.opacity = "0";
      canvas.hidden = false;
    }
    if (start === undefined) return 0;
    const age = time - start;
    if (age >= .88 || width !== lastWidth || height !== lastHeight) {
      clear(false);
      return 0;
    }
    const alpha = Math.min(1, age / .082) * Math.exp(-4.3 * Math.max(0, age - .13)) *
      Math.min(1, (.88 - age) * 7) * Math.min(1, .6 + .75 * thunder);
    if (alpha !== previousOpacity) canvas.style.opacity = String(alpha);
    previousOpacity = alpha;
    return alpha;
  }

  return { draw };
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
        y < origin.y + .2 * height || y > .83 * height) continue;
    if (findDuckAtPoint(x, y, now) === duck && weatherMotion.strike(duck, now)) return { x, y };
    if (++checks === 5) break;
  }
}

function paint(ctx, frame, clouds, now) {
  const { width, height, style, night } = frame;
  const unit = Math.min(1.65, Math.max(.73, Math.min(width, height) / 750));
  const banks = clouds.filter(c => c.y > 0 && c.y < height * .42 &&
    c.x > width * .13 && c.x < width * .87 && c.width > width * .06);
  const bank = banks[Math.floor(Math.random() * banks.length)];
  const origin = bank ? { x: bank.x, y: bank.y + bank.height * .06 }
    : { x: width * (.23 + .54 * Math.random()), y: -8 };
  const target = findTarget(frame, origin, now);
  const end = target || {
    x: Math.min(width * .86, Math.max(width * .14, origin.x + (Math.random() - .5) * height * .71)),
    y: origin.y + height * (.33 + Math.random() * .24),
  };
  const radius = Math.min(width * .53, height * .4, (bank?.width || width) * .85 + 75);
  const x = origin.x, y = origin.y;

  // Accumulate the surrounding cloud silhouettes in the otherwise empty
  // overlay. Tint only their painted pixels, leaving gaps in the bank dark.
  for (const c of clouds) {
    if (Math.abs(c.x - x) > radius + c.width / 2 || Math.abs(c.y - y) > radius + c.height / 2) continue;
    ctx.drawImage(c.asset.image, c.x - c.width / 2, c.y - c.height / 2, c.width, c.height);
  }
  ctx.globalCompositeOperation = "source-in";
  const core = ctx.createRadialGradient(x, y, 0, x, y, radius);
  core.addColorStop(0, "#fff");
  core.addColorStop(.24, "rgba(227,239,255,.92)");
  core.addColorStop(.57, "rgba(167,186,255,.45)");
  core.addColorStop(1, "rgba(123,135,252,0)");
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, width + 1, height + 1);
  ctx.globalCompositeOperation = "source-over";
  halo(ctx, x, y, radius * .9, night ? .24 : .34);
  const comic = style === "comic", plain = style === "plain";
  const bolt = fracture(origin, end, comic ? 3 : plain ? 4 : 6);
  if (!plain) {
    const count = comic ? 1 : 3;
    const spread = end.y - origin.y;
    for (let i = 0; i < count; i++) {
      const fork = bolt[Math.floor(bolt.length * (.13 + .22 * i + .18 * Math.random()))];
      const tip = { x: fork.x + (i % 2 ? 1 : -1) * spread * (.15 + Math.random() * .22),
        y: fork.y + spread * (.14 + Math.random() * .27) };
      stroke(ctx, fracture(fork, tip, comic ? 2 : 4), unit * (comic ? 2.5 : .85), true);
    }
  }
  stroke(ctx, bolt, unit * (comic ? 5 : plain ? 2.7 : 2.1), !target);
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

function fracture(a, b, depth) {
  const points = [a];
  function split(from, to, n) {
    if (!n) return points.push(to);
    const offset = (Math.random() - .5) * .39;
    const dx = to.x - from.x, dy = to.y - from.y;
    const mid = { x: from.x + .5 * dx + dy * offset, y: from.y + .5 * dy - dx * offset };
    split(from, mid, n - 1);
    split(mid, to, n - 1);
  }
  split(a, b, depth);
  return points;
}

function stroke(ctx, points, width, fadeEnd) {
  const a = points[0], b = points[points.length - 1];
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  for (const point of points) ctx.lineTo(point.x, point.y);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const [size, color] of [[11, "140,157,255,.09"], [5, "167,204,255,.21"],
    [2.4, "178,222,255,.54"], [1, "255,255,255,1"]]) {
    const ink = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
    ink.addColorStop(0, "rgba(" + color + ")");
    ink.addColorStop(.52, "rgba(" + color + ")");
    if (fadeEnd) ink.addColorStop(1, "rgba(172,198,255,0)");
    ctx.strokeStyle = ink;
    ctx.lineWidth = size * width;
    ctx.stroke();
  }
}
