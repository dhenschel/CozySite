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
      type === "thunder" && !light ? import("./weather-light.js?v=3") : null,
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
      if (mode === "auto" && intensity.value === intensity.defaultValue && !rays.checked) {
        localStorage.removeItem(key);
      } else {
        localStorage.setItem(key, JSON.stringify({
          mode, intensity: intensity.valueAsNumber, gapLight: rays.checked,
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
    // Older versions saved "rays: true" even when only the rain setting
    // changed. Only restore deliberate opt-ins to the new gap lighting.
    rays.checked = saved.gapLight === true;
    choose();
  }

  function reset() {
    modes.value = "auto";
    rays.checked = false;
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

// Only a break in the visible upper cloud deck can admit light. Walk
// down the small opacity map, carrying that light diagonally into the
// next row. No light is injected above the clouds or on an empty sky.
function createSunlight() {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  let field, cover, left, flux;

  return mask => {
    if (!ctx || !mask) return null;
    const { width: w, height: h, pixels } = mask;
    if (!field || field.width !== w || field.height !== h) {
      canvas.width = w;
      canvas.height = h;
      field = ctx.createImageData(w, h);
      cover = new Float32Array(w);
      left = new Float32Array(w);
      flux = new Float32Array(w + 1);
    }
    const out = field.data;
    const span = Math.min(.21 * h, .28 * w);
    const across = Math.exp(-1 / span);
    const above = Math.exp(-1 / (.046 * h));
    const scatter = Math.exp(-1 / (.52 * h));
    const slant = Math.min(1, w / h);
    const gain = 1 / (.035 * h);
    cover.fill(0);
    flux.fill(0);

    for (let y = 0, offset = 0; y < h; y++) {
      const t = y / h;
      const upper = Math.max(0, Math.min(1, (.58 - t) / .24));
      if (upper) {
        // Find both shoulders of each gap, allowing a small height
        // difference. Wider openings lose contrast continuously.
        let shoulder = 0;
        for (let x = 0; x < w; x++) {
          const a = pixels[offset + 4 * x + 3] / 255;
          cover[x] = Math.max(a, cover[x] * above);
          left[x] = shoulder;
          shoulder = Math.max(cover[x], shoulder * across);
        }
        shoulder = 0;
        for (let x = w - 1; x >= 0; x--) {
          const gap = 1 - cover[x];
          const opening = Math.max(0, left[x] * shoulder - cover[x] - .09);
          left[x] = upper * gap * gap * opening;
          shoulder = Math.max(cover[x], shoulder * across);
        }
      }

      // Interpolating two neighbours widens the penumbra with distance.
      // Read the previous row left to right so the same buffer can hold
      // both rows. Lower clouds interrupt the transmitted light.
      const taper = 1 - t ** 4;
      for (let x = 0; x < w; x++, offset += 4) {
        const dx = slant * (.46 - .24 * x / w);
        const incoming = flux[x] + dx * (flux[x + 1] - flux[x]);
        const transmission = 1 - .38 * pixels[offset + 3] / 255;
        const beam = incoming * scatter * transmission;
        const light = upper ? left[x] : 0;
        flux[x] = beam + (1 - beam) * Math.min(1, light * gain);
        out[offset] = 255;
        out[offset + 1] = 249;
        out[offset + 2] = 199 + 52 * t;
        out[offset + 3] = 255 * taper * (.77 * flux[x] + .34 * light);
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
      rays = clouds.length ? sunlight(cloudMask(frame, clouds)) : null;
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
