// Bake small grains and sixfold crystals only when the sky artwork changes.
// All paths use the same 100-unit square, centered on the axis of rotation.
function makeBrushes(night, style, density) {
  const cotton = style === "cotton", comic = style === "comic";
  const ice = night ? "#e1f4ff" : comic ? "#fffdf2" : "#ffffff";
  const shade = night ? "#699ae0" : "#9bcdf5";

  function brush(size, paint) {
    const image = document.createElement("canvas");
    image.width = image.height = size;
    const ctx = image.getContext("2d", { willReadFrequently: true });
    ctx.translate(size / 2, size / 2);
    ctx.scale(size / 100, size / 100);
    paint(ctx);
    return image;
  }

  function grain(near) {
    return brush(near ? 64 : 20, ctx => {
      if (cotton) {
        const soft = ctx.createRadialGradient(-4, -5, 0, 0, 0, 50);
        soft.addColorStop(0, ice);
        soft.addColorStop(near ? .16 : .5, ice + "ee");
        soft.addColorStop(near ? .6 : .78, ice + (near ? "67" : "a8"));
        soft.addColorStop(1, ice + "00");
        ctx.fillStyle = soft;
        ctx.fillRect(-50, -50, 100, 100);
      } else {
        if (comic) {
          ctx.fillStyle = shade;
          ctx.beginPath();
          ctx.arc(0, 6, 40, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = ice;
        ctx.beginPath();
        ctx.arc(0, -2, 39, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  // Branchlets and faceted plates for Natur, flat geometry for Pur and
  // broad, rounded tips with a second layer of cel shading for Comic.
  const arms = cotton ? [
    "M0 0V-45 M-8-43L0-35 8-43 M-14-38L0-24 14-38 M-11-27L0-16 11-27 M-7-15L0-8 7-15",
    "M0 0V-43 M-8-34L0-45 8-34 0-22Z M-13-30L0-17 13-30 M-9-21L0-12 9-21 M0-9L7.8-4.5",
    "M0 0V-45 M-10-40L0-30 10-40 M-16-34L0-18 16-34 M-14-26L0-12 14-26 M0-10L8.66-5",
  ] : comic ? [
    "M0 0V-41 M-11-35L0-24 11-35",
    "M0 0V-42 M-10-28L0-18 10-28 M-6-38L0-32 6-38",
    "M0 0V-34 M-10-32L0-22 10-32 M0-42A5 5 0 1 1 0-32A5 5 0 1 1 0-42",
  ] : [
    "M0 0V-44 M-12-36L0-24 12-36",
    "M0 0V-22L-8-33 0-44 8-33 0-22",
    "M0-12V-44 M0-12L10.4-6 M-10-41L0-31 10-41",
  ];

  function crystal(arm, kind, close) {
    const path = new Path2D();
    const twig = new Path2D(arm);
    const veins = new Path2D();
    const detail = new Path2D(kind === 0
      ? "M-9-40V-33H-16 M9-40V-33H16 M-7-29V-23H-12 M7-29V-23H12"
      : "M-11-35V-29H-17 M11-35V-29H17 M-6-29V-24H-11 M6-29V-24H11");
    for (let i = 0; i < 6; i++) {
      const turn = new DOMMatrix().rotate(60 * i);
      path.addPath(twig, turn);
      if (cotton && close) veins.addPath(detail, turn);
    }
    return brush((close ? 80 : 30) * density, ctx => {
      ctx.lineCap = ctx.lineJoin = "round";
      function stroke(shape, color, width) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke(shape);
      }
      if (cotton) {
        stroke(path, night ? "#73bcff55" : "#348fc56b", close ? 5 : 6);
        if (close) stroke(veins, night ? "#c8edff" : "#f7feff", 1.7);
        stroke(path, ice, close ? 2.85 : 4);
      } else if (comic) {
        stroke(path, night ? "#4c6a9c" : "#5887b5", 13);
        stroke(path, shade, 10);
        ctx.translate(-.6, -1.2);
        stroke(path, ice, 7.5);
      } else {
        stroke(path, ice, 6);
      }
    });
  }

  // Rasterize near the display size. A single high-resolution brush
  // would shimmer as the smaller snowflakes turn.
  const small = arms.map((arm, i) => crystal(arm, i, false));
  const large = arms.map((arm, i) => crystal(arm, i, true));
  return [grain(false), grain(true), ...small, ...large];
}

// Mix depth layers in every stretch of the pool, from a few quiet flakes
// to the whole storm. Only one crystal in four passes close to the camera.
function flake(index, origin) {
  const group = index / 36;
  const crystal = Number.isInteger(group);
  const close = crystal && group % 4 === 3;
  const blur = index % 23 === 11 && !crystal;
  const depth = Math.random();
  const speed = close || blur ? 1.4 : crystal ? 1 : .32 + .8 * depth;
  return {
    brush: crystal ? (close ? 5 : 2) + group % 3 : blur ? 1 : 0,
    x: crystal ? (origin.x + group * .414 + Math.random() * .08) % 1 : Math.random(),
    y: crystal ? (origin.y + group * .618 + Math.random() * .08) % 1 : Math.random(),
    size: close ? 62 + depth * 32 : crystal ? 21 + depth * 21 :
      blur ? 16 + depth * 21 : 3.5 + depth * depth * 9.5,
    alpha: crystal ? .94 : blur ? .44 : .48 + .48 * depth,
    speed: speed * (.86 + .28 * Math.random()),
    fall: .76 + Math.random() * .48,
    phase: Math.random() * Math.PI * 2,
    frequency: 1.1 + Math.random() * 1.9,
    spin: (Math.random() - .5) * 1.05,
  };
}

export { makeBrushes as createSnowBrushes };

export function createWinter(canvas) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Snow canvas unavailable");
  const flakes = [];
  const origin = { x: Math.random(), y: Math.random() };
  let brushes, lastNight, lastStyle, lastOpacity;
  let width, height, ratio, lastTime;

  // Use the rain clock. There is no second animation loop or wall clock to
  // advance while the page is hidden, paused or showing the album.
  function draw(now, intensity, night, style) {
    const opacity = Math.min(1, intensity * 5);
    if (lastOpacity !== opacity) {
      canvas.style.opacity = lastOpacity = opacity;
    }
    if (!intensity) return;
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    // Beyond the pixel budget grow the brushes with the viewport instead
    // of adding thousands of tiny, subpixel flakes to a 4K screen.
    const extent = Math.sqrt(w * h / 2000000);
    const scale = Math.min(window.devicePixelRatio || 1, 2, 1 / extent);
    const resized = w !== width || h !== height || scale !== ratio;
    const restyled = night !== lastNight || style !== lastStyle || Math.round(scale) !== Math.round(ratio);
    if (!resized && !restyled && now >= lastTime && now - lastTime < 13) return;
    const dt = lastTime === undefined ? 0 : Math.max(0, now - lastTime) / 1000;
    lastTime = now;
    if (resized) {
      width = w;
      height = h;
      ratio = scale;
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      const count = Math.min(2600, Math.round(120 + w * h / 660));
      while (flakes.length < count) flakes.push(flake(flakes.length, origin));
      flakes.length = count;
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (!resized) ctx.clearRect(0, 0, w + 1, h + 1);
    if (restyled) {
      brushes = makeBrushes(night, style, Math.max(1, Math.round(scale)));
      lastNight = night;
      lastStyle = style;
      const frost = night ? "#9ccfff54" : "#dcf5ff9c";
      const air = night ? "#42619318" : "#427cb831";
      canvas.style.backgroundImage = `radial-gradient(ellipse, transparent 10%, ${air} 68%, ${frost})`;
    }

    // Integrate the wind as a velocity. Turning up the storm shouldn't
    // jump flakes to where they would have been at full speed all along.
    const t = now / 1000;
    const gust = .56 * Math.sin(.63 * t) + .29 * Math.sin(1.47 * t) + .15 * Math.cos(2.36 * t);
    const wind = 7 + 11 * Math.sin(.49 * t) + intensity * (154 + 150 * gust);
    const fall = 38 + intensity * (88 + 19 * gust);
    const sizeScale = Math.min(w, h) < 600 ? .75 : Math.min(1.75, Math.max(1, extent));
    const light = night ? .72 : 1;
    const count = flakes.length * intensity;
    const fade = flakes.length * .045;
    for (let i = 0; i < count; i++) {
      const p = flakes[i];
      const wave = t * p.frequency + p.phase;
      const sway = Math.sin(wave);
      const size = sizeScale * p.size;
      const step = dt * sizeScale * p.speed;
      const trail = !p.brush && i % 3 === 1;
      const span = trail ? size * 2.4 : size;
      // Gusts travel across the picture. Nearby grains turn together
      // while the front layer sweeps past the slower snow in the distance.
      const eddy = Math.sin(p.y * 8 + p.x * 5 - 2.6 * t) * intensity;
      const vx = wind + 43 * eddy + 19 * sway;
      const vy = fall * p.fall - 33 * eddy + 12 * sway;
      p.x = (1 + p.x + step * vx / (w + span)) % 1;
      p.y = (1 + p.y + step * vy / (h + span)) % 1;
      const x = p.x * (w + span) - span / 2;
      const y = p.y * (h + span) - span / 2;
      // Fade just the leading edge of the pool as flakes appear or melt.
      ctx.globalAlpha = light * p.alpha * (.92 + .08 * sway) * Math.min(1, (count - i) / fade);
      if (trail || p.brush > 1) {
        ctx.save();
        ctx.translate(x, y);
        if (trail) {
          // A short streak in the direction of travel makes the gusts
          // visible even against bright clouds.
          const stretch = intensity * Math.min(1.4, Math.sqrt(vx * vx + vy * vy) / 210);
          ctx.rotate(Math.atan2(vy, vx));
          ctx.scale(1 + stretch, 1 - .3 * stretch);
        } else {
          ctx.rotate(p.phase + p.spin * t + .16 * sway);
          ctx.scale(1, .9 + .1 * Math.cos(wave * .55));
        }
        ctx.drawImage(brushes[p.brush], -size / 2, -size / 2, size, size);
        ctx.restore();
      } else {
        ctx.drawImage(brushes[p.brush], x - size / 2, y - size / 2, size, size);
      }
    }
  }

  function destroy() {
    canvas.width = canvas.height = 1;
    canvas.style.backgroundImage = "";
    canvas.style.opacity = "";
    brushes = null;
    flakes.length = 0;
  }

  return { draw, destroy };
}

function choose(entries) {
  return entries[Math.floor(Math.random() * entries.length)];
}

// Keep a large future collection from turning one event into a bulk download.
export async function prepareChristmas() {
  const pool = CHRISTMAS_DUCKS.filter(entry => entry.rarity === "uncommon");
  const selected = [];
  while (pool.length && selected.length < 8) {
    selected.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0].family);
  }
  const bodies = NON_GLOWING_ASSET_SET.byKey;
  await Promise.all(selected.map(family => artStore.ensure(bodies[family], 256)));
  const ready = selected.filter(family => bodies[family].image);
  if (!ready.length) throw Error("No Christmas outfits available");
  return ready;
}

// These rolls happen once, independent of rain density, speed and respawns.
export function christmasVisits(entries, random = Math.random) {
  const rare = entries.filter(d => d.rarity === "rare");
  const epic = entries.filter(d => d.rarity === "epic");
  const visits = [];
  const bag = [];
  for (const at of [9000, 20000, 31000]) {
    if (!rare.length) break;
    if (!bag.length) bag.push(...rare);
    visits.push({ at, family: bag.splice(Math.floor(random() * bag.length), 1)[0].family });
  }
  if (epic.length && random() < 1 / 3) {
    visits.push({ at: 13000 + random() * 14000, family: epic[Math.floor(random() * epic.length)].family });
  }
  return visits.sort((a, b) => a.at - b.at);
}

function ease(value) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

export function startChristmas(preview, outfits, onSnow) {
  const canvas = document.createElement("canvas");
  canvas.id = "winterSky";
  canvas.setAttribute("aria-hidden", "true");
  const snow = createWinter(canvas);
  duckBatch.after(canvas);
  const visits = christmasVisits(CHRISTMAS_DUCKS);
  // Active time only. Snow arrives before the first seasonal birds and
  // lingers a little after the last ones have entered the frame.
  const peak = 7000;
  const thaw = peak + 30000;
  const end = thaw + 8000;
  let elapsed = 0, last = null, stoppedAt = null;
  let outfitChance = 0;

  function update(now, paused, night, style) {
    if (!paused && last !== null) elapsed += Math.max(0, Math.min(250, now - last));
    last = paused ? null : now;
    const time = stoppedAt ?? elapsed;
    const fade = stoppedAt === null ? 1 : 1 - ease((elapsed - stoppedAt) / 4000);
    if (elapsed >= end || !fade) {
      snow.destroy();
      canvas.remove();
      return false;
    }
    const intensity = ease(time / peak) * (1 - ease((time - thaw) / (end - thaw)));
    outfitChance = stoppedAt === null
      ? ease((time - 2000) / (peak - 2000)) * (1 - ease((time - thaw) / 6000))
      : 0;
    if (visits.length && elapsed >= visits[0].at) {
      addVisitor(visits.shift().family, preview, now);
    }
    snow.draw(elapsed, intensity * fade, night, style);
    if (onSnow && time >= 2000 && stoppedAt === null) {
      onSnow();
      onSnow = null;
    }
    return true;
  }

  return {
    update,
    pause() { last = null; },
    // Only called when a new duck enters. Never mutate a duck in flight,
    // even if the storm has ended or the same pool slot is held for a while.
    outfit() { return outfitChance && Math.random() < outfitChance ? choose(outfits) : null; },
    stop() {
      visits.length = 0;
      outfitChance = 0;
      stoppedAt ??= elapsed;
    },
  };
}
