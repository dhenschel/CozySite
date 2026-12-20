// Only the Christmas event needs these brushes. The small grains stay round,
// while the nearest ice crystals turn slowly enough to see their branches.
function makeBrushes(night, style) {
  const comic = style === "comic";
  const ice = night ? "#d6ebff" : comic ? "#fffdf2" : "#ffffff";

  function brush(size, paint) {
    const image = document.createElement("canvas");
    image.width = image.height = size;
    const ctx = image.getContext("2d");
    ctx.translate(size / 2, size / 2);
    paint(ctx);
    return image;
  }

  const grain = brush(16, ctx => {
    if (style === "cotton") {
      const soft = ctx.createRadialGradient(0, 0, 0, 0, 0, 8);
      soft.addColorStop(0, ice);
      soft.addColorStop(.38, ice + "f8");
      soft.addColorStop(.62, ice + "a8");
      soft.addColorStop(1, ice + "00");
      ctx.fillStyle = soft;
      ctx.fillRect(-8, -8, 16, 16);
    } else {
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fillStyle = ice;
      if (comic) {
        ctx.shadowColor = "#8fc6ff";
        ctx.shadowOffsetY = 2;
      }
      ctx.fill();
    }
  });

  function crystal(kind) {
    return brush(64, ctx => {
      ctx.lineCap = ctx.lineJoin = "round";
      for (let arm = 0; arm < 6; arm++) {
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -26);
        if (kind === 2) {
          // A little faceted plate at each tip.
          ctx.moveTo(0, -13);
          ctx.lineTo(-5, -20);
          ctx.lineTo(0, -26);
          ctx.lineTo(5, -20);
          ctx.closePath();
        } else {
          ctx.moveTo(-7, -22);
          ctx.lineTo(0, -15);
          ctx.lineTo(7, -22);
          if (kind === 0) {
            ctx.moveTo(-5, -13);
            ctx.lineTo(0, -8);
            ctx.lineTo(5, -13);
          } else {
            ctx.moveTo(0, -9);
            ctx.lineTo(9 * Math.sin(Math.PI / 3), -4.5);
          }
        }
        ctx.rotate(Math.PI / 3);
      }
      // Keep the white branches legible when they drift over a bright cloud.
      ctx.strokeStyle = night ? "#79baff55" : comic ? "#74b4efc0" : "#56a3e57a";
      ctx.lineWidth = comic ? 8 : 7;
      ctx.stroke();
      ctx.strokeStyle = ice;
      ctx.lineWidth = comic ? 4.8 : 3.4;
      ctx.stroke();
    });
  }
  return [grain, crystal(0), crystal(1), crystal(2)];
}

function flake(index, origin) {
  const group = index / 14;
  const crystal = Number.isInteger(group);
  const depth = crystal ? .65 + Math.random() * .35 : Math.random();
  return {
    brush: crystal ? 1 + group % 3 : 0,
    // On a phone only a few crystals fit. Stagger them along both axes so
    // they don't all slip behind the controls between gusts.
    x: crystal ? (origin.x + group * .414 + Math.random() * .08) % 1 : Math.random(),
    y: crystal ? (origin.y + group * .618 + Math.random() * .08) % 1 : Math.random(),
    size: crystal ? 21 + Math.random() * 12 : 3.5 + 7.5 * depth ** 2,
    alpha: crystal ? .94 : .38 + .53 * depth,
    fall: crystal ? .043 + .006 * depth + Math.random() * .004 : .018 + .032 * depth + Math.random() * .012,
    drift: .45 + depth * .65,
    phase: Math.random() * Math.PI * 2,
    frequency: .65 + Math.random() * .9,
    spin: (Math.random() - .5) * .55,
  };
}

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
    if (lastOpacity !== intensity) {
      // The frost is a static background, so only the snow needs repainting.
      canvas.style.opacity = intensity;
      lastOpacity = intensity;
    }
    if (!intensity) return;
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2000000 / (w * h)));
    const resized = w !== width || h !== height || scale !== ratio;
    const restyled = night !== lastNight || style !== lastStyle;
    if (!resized && !restyled && now >= lastTime && now - lastTime < 13) return;
    lastTime = now;
    if (resized) {
      width = w;
      height = h;
      ratio = scale;
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      const count = Math.min(230, Math.round(36 + w * h / 9400));
      while (flakes.length < count) flakes.push(flake(flakes.length, origin));
      flakes.length = count;
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (!resized) ctx.clearRect(0, 0, w + 1, h + 1);
    if (restyled) {
      brushes = makeBrushes(night, style);
      lastNight = night;
      lastStyle = style;
      const frost = night ? "#8abfff" : "#e4faff";
      canvas.style.backgroundImage = `radial-gradient(ellipse, transparent 38%, ${frost}16 70%, ${frost}4d)`;
    }

    const t = now / 1000;
    const wind = 6 * t + 27 * Math.sin(t * .31) + 6 * Math.sin(t * .83);
    const sizeScale = Math.min(w, h) < 600 ? .83 : 1;
    const light = night ? .72 : 1;
    // Wrap outside the visible frame so even the large crystals glide in.
    for (const p of flakes) {
      const wave = t * p.frequency + p.phase;
      const sway = Math.sin(wave);
      const x = ((1 + p.x) * (w + 40) + (wind + 10 * sway) * p.drift) % (w + 40) - 20;
      const y = ((p.y + t * p.fall) % 1) * (h + 40) + 2 * Math.cos(2 * wave) - 20;
      const size = sizeScale * p.size;
      ctx.globalAlpha = light * p.alpha * (.93 + .07 * Math.cos(wave));
      if (p.brush) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p.phase + p.spin * t + .14 * sway);
        ctx.drawImage(brushes[p.brush], -size / 2, -size / 2, size, size);
        ctx.restore();
      } else {
        ctx.drawImage(brushes[0], x - size / 2, y - size / 2, size, size);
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
  for (const at of [9000, 23000, 38000]) {
    if (!rare.length) break;
    if (!bag.length) bag.push(...rare);
    visits.push({ at, family: bag.splice(Math.floor(random() * bag.length), 1)[0].family });
  }
  if (epic.length && random() < 1 / 3) {
    visits.push({ at: 15000 + random() * 18000, family: epic[Math.floor(random() * epic.length)].family });
  }
  return visits.sort((a, b) => a.at - b.at);
}

function ease(value) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

export function startChristmas(preview, outfits) {
  const canvas = document.createElement("canvas");
  canvas.id = "winterSky";
  canvas.setAttribute("aria-hidden", "true");
  const snow = createWinter(canvas);
  duckBatch.after(canvas);
  const visits = christmasVisits(CHRISTMAS_DUCKS);
  let elapsed = 0, last = null, end = 58000, wearing = false;
  const changes = [];

  // The change sweeps down the sky. Never exchange a favourite in someone's
  // hand or disturb its flight. Lifted outfits last until that bird leaves.
  function dressFlock(festive) {
    wearing = festive;
    for (const duck of duckPool) {
      const from = duck.familyKey;
      if (festive ? from !== "duck" || duck.normalFamilyKey !== "duck" : !outfits.includes(from)) continue;
      const y = Math.max(0, Math.min(1, duck.visual.top / duckCanvasHeight));
      const delay = reducedMotion.matches ? 0 : y * 2650 + Math.random() * 950;
      changes.push({ duck, from, to: festive ? choose(outfits) : "duck", at: elapsed + delay, mix: 0 });
    }
  }

  function updateOutfits() {
    for (let i = changes.length - 1; i >= 0; i--) {
      const change = changes[i];
      if (elapsed < change.at) continue;
      const { duck, from, to } = change;
      if (duck.isDragged || foregroundDucks.has(duck) ||
          duck.familyKey !== (change.switched ? to : from)) {
        duck.costumeChange = null;
      } else {
        change.mix = reducedMotion.matches ? 1 : ease((elapsed - change.at) / 460);
        if (change.mix >= .5 && !change.switched) {
          duck.normalFamilyKey = to;
          duck.preview = preview && to !== "duck";
          refreshDuckAssetVariant(duck);
          change.switched = true;
        }
        duck.costumeChange = change.mix < 1 ? change : null;
        if (duck.costumeChange) continue;
      }
      changes[i] = changes[changes.length - 1];
      changes.pop();
    }
  }

  function update(now, paused, night, style) {
    if (!paused && last !== null) elapsed += Math.max(0, Math.min(250, now - last));
    last = paused ? null : now;
    if (wearing !== (elapsed >= 1100 && elapsed < end)) dressFlock(!wearing);
    if (changes.length) updateOutfits();
    if (elapsed < end && visits.length && elapsed >= visits[0].at) {
      addVisitor(visits.shift().family, preview, now);
    }
    if (elapsed >= end + 5000) {
      snow.destroy();
      canvas.remove();
      return false;
    }
    snow.draw(elapsed, ease(elapsed / 4100) * (1 - ease((elapsed - end) / 5000)), night, style);
    return true;
  }

  return {
    update,
    pause() { last = null; },
    outfit() { return wearing ? choose(outfits) : null; },
    stop() {
      visits.length = 0;
      end = Math.min(end, wearing ? Math.max(5500, elapsed) : elapsed);
    },
  };
}
