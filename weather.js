// The sky, precipitation, duck poses and strikes share one active clock.
// A manual preference never owns the encounter timer or unlocks a photo.
function createWeather() {
  const key = "cozysite.weather.v1";
  const modes = form.elements.weatherMode;
  const intensity = document.getElementById("weatherIntensity");
  const rays = document.getElementById("lightRaysToggle");
  let reduced = reducedMotion.matches;
  reducedMotion.addEventListener("change", e => {
    reduced = e.matches;
    requestDuckFrame();
  });
  const cloudMask = createCloudMask();
  const sky = createWeatherSky(document.getElementById("weatherSky"), cloudMask);
  const particles = document.getElementById("weatherParticles");
  const bolts = document.getElementById("weatherLightning");
  const frame = {
    time: 0, width: 1, height: 1, wind: 0, rain: 0, thunder: 0, storm: 0, snow: 0,
    gust: 0, flash: 0, cloudSpeed: 1, shade: 0,
  };
  const amounts = { rain: 0, thunder: 0, snow: 0, storm: 0 };
  let mode = "auto", event = null, last, precipitation, light, dirty = true;

  async function prepare(type) {
    const [water, electric] = await Promise.all([
      precipitation ? null : import("./precipitation.js?v=2"),
      type === "thunder" && !light ? import("./weather-light.js?v=2") : null,
    ]);
    precipitation ??= water.createPrecipitation(particles);
    if (electric) light ??= electric.createLightning(bolts, cloudMask);
  }

  function visit(type, seen) {
    const duration = type === "storm" ? 42 : type === "snow" ? 60 : 50;
    let elapsed = 0, previous;
    event = { type, strength: 0 };
    return {
      update(now, paused) {
        if (!paused && previous !== undefined) elapsed += Math.max(0, Math.min(.1, (now - previous) / 1000));
        previous = paused ? undefined : now;
        if (elapsed >= duration) {
          event = null;
          return false;
        }
        // A slow front, a sustained spell, then a longer clearing.
        const t = Math.min(1, elapsed / 5, (duration - elapsed) / 8);
        event.strength = t * t * (3 - 2 * t);
        if (seen && !paused && elapsed >= 3 && mode === "auto") {
          seen();
          seen = null;
        }
        return true;
      },
      pause() { previous = undefined; },
      destroy() {
        event = null;
        dirty = true;
        requestDuckFrame();
      },
    };
  }

  function choose() {
    if (WEATHER_TYPES.has(skyEvent?.type)) stopSkyEvent();
    mode = modes.value;
    if (WEATHER_TYPES.has(mode)) {
      const requested = mode;
      prepare(requested).then(() => {
        dirty = true;
        requestDuckFrame();
      }).catch(error => {
        if (mode !== requested) return;
        console.warn("CozySite: weather unavailable", error);
        modes.value = mode = "clear";
        save();
        requestDuckFrame();
      });
    }
    dirty = true;
    requestDuckFrame();
  }

  function save() {
    try {
      if (mode === "auto" && intensity.value === intensity.defaultValue && rays.checked) {
        localStorage.removeItem(key);
      } else {
        localStorage.setItem(key, JSON.stringify({
          mode, intensity: intensity.valueAsNumber, rays: rays.checked,
        }));
      }
    } catch { /* Private sessions can still use every weather control. */ }
  }

  function restore() {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(key)); } catch { return; }
    if (!saved) return;
    if (WEATHER_TYPES.has(saved.mode) || saved.mode === "clear") modes.value = saved.mode;
    if (Number.isFinite(saved.intensity)) intensity.value = saved.intensity;
    updateSkyValue(intensity);
    rays.checked = saved.rays !== false;
    choose();
  }

  function reset() {
    modes.value = "auto";
    rays.checked = true;
    choose();
    save();
  }

  intensity.addEventListener("input", () => { dirty = true; });
  form.addEventListener("change", ({ target }) => {
    if (target.name === "weatherMode" && target.checked) choose();
    else if (target !== rays && target !== intensity) return;
    dirty = true;
    save();
    requestDuckFrame();
  });

  function advance(now, paused, night, width, height, quality) {
    const dt = paused || last === undefined ? 0 : Math.max(0, Math.min(.1, (now - last) / 1000));
    last = paused ? undefined : now;
    frame.time += dt;
    frame.width = width;
    frame.height = height;
    frame.night = night;
    frame.style = skySettings.skyStyle;
    frame.quality = quality;
    const t = frame.time;
    const winter = skyEvent?.type === "christmas";
    const type = winter ? null : event?.type ?? mode;
    const strength = (event?.strength ?? 1) * skySettings.weatherIntensity / 100;
    const blend = paused ? (dirty ? 1 : 0) : 1 - Math.exp(-dt * (event ? 4 : 2.4));
    for (const id of WEATHER_TYPES) {
      const target = id === type && precipitation ? strength : 0;
      const delta = target - amounts[id];
      amounts[id] = Math.abs(delta) < .001 ? target : amounts[id] + delta * blend;
    }
    frame.thunder = amounts.thunder;
    frame.storm = amounts.storm;
    frame.rain = Math.min(1, .84 * amounts.rain + 1.18 * amounts.thunder);
    frame.snow = amounts.snow;
    frame.gust = .36 + .42 * Math.sin(t * 1.71) + .21 * Math.sin(t * 3.47 - 1.15);
    frame.wind = Math.min(1, .34 * amounts.rain + .73 * amounts.thunder + amounts.storm + .05 * amounts.snow);
    if (reduced) {
      frame.storm *= .28;
      frame.wind *= .28;
    }
    // The upper air changes much more slowly than a gust at duck height.
    frame.cloudSpeed = 1 + frame.wind * (.78 + .22 * Math.sin(t * .51)) + 1.2 * frame.storm;
    frame.shade = Math.min(.7, .52 * amounts.rain + 1.01 * amounts.thunder + .37 * amounts.storm);
    frame.starlight = Math.max(.06, 1 - frame.shade * 1.7 - .55 * amounts.snow);
    frame.showWind = windToggle.checked;
    frame.showRays = rays.checked && !night && !winter;
    frame.bolts = !reduced && type === "thunder";
    frame.reduced = reduced;
    frame.paused = paused;
    frame.flash = 0;
  }

  function draw(now, clouds) {
    if (light) frame.flash = light.draw(frame, clouds, now);
    sky(frame, clouds, amounts, dirty);
    if (precipitation) {
      const hidden = !(frame.rain || frame.snow || (frame.showWind && frame.wind));
      if (particles.hidden !== hidden) particles.hidden = hidden;
      precipitation.draw(frame);
    }
    dirty = false;
  }

  return { get mode() { return mode; }, frame, prepare, visit, advance, draw, reset, restore,
    pause() { last = undefined; } };
}

// The cloud sprites are CPU canvases. Project just their alpha into a small
// shared map. Never read back the duck canvas or the WebGL framebuffer.
function createCloudMask() {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const mask = { canvas, width: 0, height: 0, pixels: null };
  return (frame, clouds) => {
    if (!ctx) return null;
    const scale = (frame.quality < 1 ? 240 : 384) / Math.max(1, frame.width, frame.height);
    const w = Math.max(1, Math.round(frame.width * scale));
    const h = Math.max(1, Math.round(frame.height * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = mask.width = w;
      canvas.height = mask.height = h;
    } else ctx.clearRect(0, 0, w, h);
    for (const c of clouds) {
      ctx.drawImage(c.asset.image, (c.x - .5 * c.width) * scale, (c.y - .5 * c.height) * scale,
        c.width * scale, c.height * scale);
    }
    mask.pixels = ctx.getImageData(0, 0, w, h).data;
    return mask;
  };
}

// A virtual light above the frame looks through the upper cloud deck.
// Measure the opacity along each ray. Several hundred directions are
// sufficient, even on a large display. A gap widens with distance from
// the source, so a moving bank can split one shaft into several.
function createSunlight() {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const count = 384;
  const visibility = new Float32Array(count);
  const energy = new Float32Array(count);
  let field;
  const lobes = [
    // Offset, width and relative flux through thin gaps above the frame.
    [-.72,.085,.52], [-.55,.026,.44], [-.44,.093,.88], [-.32,.036,.69],
    [-.22,.014,.43], [-.11,.064,1], [.006,.029,.63], [.21,.095,.85],
    [.36,.023,.55], [.47,.077,.69], [.66,.04,.45], [.76,.073,.28],
  ];

  return (mask, time) => {
    if (!ctx || !mask) return null;
    const { width: w, height: h, pixels } = mask;
    if (!field || field.width !== w || field.height !== h) {
      canvas.width = w;
      canvas.height = h;
      field = ctx.createImageData(w, h);
    }
    const source = w * (.565 + .038 * Math.sin(time * .048));
    const slope = Math.min(1, w / h * 1.14);
    const center = -.096 + .025 * Math.sin(time * .064);
    const bottom = .54 * h;
    for (let i = 0; i < count; i++) {
      const u = 2 * i / (count - 1) - 1;
      const dx = (u * .63 + center) * slope;
      let obstruction = 0, opticalDepth = 0;
      for (let y = 0; y < bottom; y++) {
        const x = source + (y + .48 * h) * dx;
        const ix = Math.floor(x);
        if (ix < 0 || ix + 1 >= w) continue;
        const index = (ix + y * w) * 4 + 3;
        const alpha = (pixels[index] + (pixels[index + 4] - pixels[index]) * (x - ix)) / 255;
        const depth = alpha * Math.min(1, (bottom - y) / (.22 * h));
        obstruction = Math.max(obstruction, depth);
        opticalDepth += depth;
      }
      visibility[i] = Math.max(0, 1 - .84 * obstruction - opticalDepth * 1.7 / h);
    }
    // Soft penumbra, narrow highlights and a broader glow. Small
    // variations in the hidden high cloud layer drift independently.
    energy.fill(0);
    for (let j = 0; j < lobes.length; j++) {
      const [x, width, gain] = lobes[j];
      const pos = x + .036 * Math.sin(time * .081 + j);
      const mid = (pos + 1) * (count - 1) * .5;
      const spread = width * count;
      for (let i = Math.max(0, Math.floor(mid - spread)); i < Math.min(count, mid + spread); i++) {
        const d = (i - mid) / spread;
        energy[i] += gain * (1 - d * d) ** 4;
      }
    }
    for (let i = 4; i < count - 4; i++) {
      const v = (visibility[i - 4] + 2 * visibility[i - 2] + 3 * visibility[i] +
        2 * visibility[i + 2] + visibility[i + 4]) / 9;
      const x = 2 * i / (count - 1) - 1;
      energy[i] = (.83 * energy[i] + .25 * (1 - x * x)) * (.215 + .785 * v);
    }
    const out = field.data;
    let offset = 0;
    for (let y = 0; y < h; y++) {
      const t = y / h;
      const half = .63 * slope * (y + h * .48);
      const axis = source + center * slope * (y + h * .48);
      const taper = Math.min(1, (t + .018) / .325) * (1 - t ** 4) * (1 - .25 * t);
      const tint = Math.round(205 + 50 * t);
      const scale = (count - 1) / (2 * half);
      for (let x = 0; x < w; x++, offset += 4) {
        const ray = (x - axis + half) * scale;
        const i = Math.floor(ray);
        if (i < 4 || i >= count - 5) { out[offset + 3] = 0; continue; }
        const flux = energy[i] + (ray - i) * (energy[i + 1] - energy[i]);
        // Backlight the feathered edges. The full-resolution clouds and
        // ducks are drawn in front of this map and keep their own detail.
        const rim = pixels[offset + 3] / 255 * (1 - t) * (1 - Math.abs(2 * ray / count - 1));
        const sourceGlow = (1 - Math.abs(2 * ray / count - 1)) ** 2 * Math.max(0, 1 - t * 1.7);
        out[offset] = 255;
        out[offset + 1] = 249;
        out[offset + 2] = tint;
        out[offset + 3] = 255 * (flux * taper + rim * 1.24 + sourceGlow * .19);
      }
    }
    ctx.putImageData(field, 0, 0);
    return canvas;
  };
}

// Interpolate the sky palette on every transition frame. The more expensive
// light projection is cached independently, and sleeps during bad weather.
function createWeatherSky(canvas, cloudMask) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return () => {};
  const sunlight = createSunlight();
  const day = {
    rain: [0x60788e, 0xa3b6c4, 0xdee6e9], thunder: [0x27314f, 0x596782, 0xaabdd2],
    storm: [0x416984, 0x86abbc, 0xe0e7e5], snow: [0x98b9d1, 0xc8deed, 0xf4fbff],
  };
  const dark = {
    rain: [0x0d1729, 0x1a2c46, 0x324963], thunder: [0x080e20, 0x171c36, 0x413e62],
    storm: [0x0e1e33, 0x18344c, 0x425c70], snow: [0x1d2c50, 0x324665, 0x688198],
  };
  const weights = {};
  let next = 0, rays, lastNight, lastShow, lastWidth, lastHeight;
  const last = {};

  return (frame, clouds, amounts, dirty) => {
    const { width, height, time, quality, night, showRays } = frame;
    const resized = lastWidth !== width || lastHeight !== height;
    const tint = amounts.rain * 1.3 + amounts.thunder * 1.65 + amounts.storm * 1.3 + amounts.snow * 1.08;
    const light = showRays ? Math.max(0, 1 - 1.55 * tint) : 0;
    const refresh = light && (dirty || resized || !lastShow || time >= next || frame.paused);
    if (!dirty && !refresh && !resized && lastNight === night && lastShow === light &&
        amounts.rain === last.rain && amounts.thunder === last.thunder &&
        amounts.snow === last.snow && amounts.storm === last.storm) return;
    if (refresh) {
      rays = sunlight(cloudMask(frame, clouds), time);
      next = time + (quality === 0 ? .17 : .1);
    }
    lastWidth = width;
    lastHeight = height;
    lastNight = night;
    lastShow = light;
    Object.assign(last, amounts);
    const w = light && rays ? rays.width : tint ? 2 : 1;
    const h = light && rays ? rays.height : tint ? 128 : 1;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    } else ctx.clearRect(0, 0, w, h);
    if (light && rays) {
      ctx.globalAlpha = light;
      ctx.drawImage(rays, 0, 0);
    }
    if (tint) {
      weights.rain = amounts.rain * 1.3 / tint;
      weights.thunder = amounts.thunder * 1.65 / tint;
      weights.storm = amounts.storm * 1.3 / tint;
      weights.snow = amounts.snow * 1.08 / tint;
      const palette = night ? dark : day;
      const gradient = ctx.createLinearGradient(0, 0, 0, h);
      for (let i = 0; i < 3; i++) {
        let r = 0, g = 0, b = 0;
        for (const id of WEATHER_TYPES) {
          const color = palette[id][i];
          r += (color >> 16) * weights[id];
          g += ((color >> 8) & 255) * weights[id];
          b += (color & 255) * weights[id];
        }
        gradient.addColorStop(i === 1 ? .55 : i / 2, "rgb(" + Math.round(r) + "," + Math.round(g) + "," + Math.round(b) + ")");
      }
      ctx.fillStyle = gradient;
      ctx.globalAlpha = Math.min(1, tint);
      ctx.fillRect(0, 0, w, h);
    }
    ctx.globalAlpha = 1;
  };
}
