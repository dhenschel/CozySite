// The sky, precipitation, duck poses and strikes share one active clock.
// A manual preference never owns the encounter timer or unlocks a photo.
function createWeather() {
  const key = "cozysite.weather.v1";
  const modes = form.elements.weatherMode;
  const intensity = document.getElementById("weatherIntensity");
  const lightning = document.getElementById("lightningToggle");
  const rays = document.getElementById("lightRaysToggle");
  let reduced = reducedMotion.matches;
  reducedMotion.addEventListener("change", e => {
    reduced = e.matches;
    requestDuckFrame();
  });
  const sky = createWeatherSky(document.getElementById("weatherSky"));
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
      precipitation ? null : import("./precipitation.js?v=1"),
      type === "thunder" && !light ? import("./weather-light.js?v=1") : null,
    ]);
    precipitation ??= water.createPrecipitation(particles);
    if (electric) light ??= electric.createLightning(bolts);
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
      if (mode === "auto" && intensity.value === intensity.defaultValue && rays.checked && lightning.checked) {
        localStorage.removeItem(key);
      } else {
        localStorage.setItem(key, JSON.stringify({
          mode, intensity: intensity.valueAsNumber, rays: rays.checked, lightning: lightning.checked,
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
    lightning.checked = saved.lightning !== false;
    choose();
  }

  function reset() {
    modes.value = "auto";
    rays.checked = lightning.checked = true;
    choose();
    save();
  }

  intensity.addEventListener("input", () => { dirty = true; });
  form.addEventListener("change", ({ target }) => {
    if (target.name === "weatherMode" && target.checked) choose();
    else if (target !== lightning && target !== rays && target !== intensity) return;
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
    frame.cloudSpeed = 1 + frame.wind * (3.4 + 2.3 * frame.gust) + 7 * frame.storm;
    frame.shade = Math.min(.7, .52 * amounts.rain + 1.01 * amounts.thunder + .37 * amounts.storm);
    frame.starlight = Math.max(.06, 1 - frame.shade * 1.7 - .55 * amounts.snow);
    frame.showWind = windToggle.checked;
    frame.showRays = rays.checked && !night && !winter;
    frame.bolts = lightning.checked && !reduced && type === "thunder" && !winter;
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

// Low-resolution sky plate, behind both ducks and clouds. Project high banks
// into an angular fan so gaps in the cloud deck modulate individual beams.
function createWeatherSky(canvas) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  let next = 0, stamp = "", wasVisible = false;
  const shafts = [
    // direction from vertical, half-width, brightness
    [.16,.085,.38], [.285,.025,.42], [.345,.06,.65], [.438,.025,.37],
    [.51,.12,.87], [.625,.038,.44], [.697,.052,.61], [.85,.12,.35],
  ];
  const day = {
    rain: ["#60788e", "#a3b6c4", "#dee6e9"], thunder: ["#27314f", "#596782", "#aabdd2"],
    storm: ["#416984", "#86abbc", "#e0e7e5"], snow: ["#98b9d1", "#c8deed", "#f4fbff"],
  };
  const dark = {
    rain: ["#0d1729", "#1a2c46", "#324963"], thunder: ["#080e20", "#171c36", "#413e62"],
    storm: ["#0e1e33", "#18344c", "#425c70"], snow: ["#1d2c50", "#324665", "#688198"],
  };

  // One tapered, feathered strip for all angles and screen densities.
  // Localise the work to the beam instead of shading the entire sky per ray.
  let beam;
  function makeBeam() {
    const strip = document.createElement("canvas");
    strip.width = 96;
    strip.height = 144;
    const brush = strip.getContext("2d", { willReadFrequently: true });
    if (!brush) return null;
    const band = brush.createLinearGradient(-1, 0, 1, 0);
    band.addColorStop(0, "rgba(255,255,229,0)");
    band.addColorStop(.24, "rgba(255,255,229,.48)");
    band.addColorStop(.5, "rgba(255,255,237,.94)");
    band.addColorStop(.67, "rgba(255,255,229,.67)");
    band.addColorStop(1, "rgba(255,255,229,0)");
    brush.fillStyle = band;
    for (let y = 0; y < strip.height; y++) {
      const t = y / strip.height;
      const half = strip.width * .5 * (.32 + t) / 1.32;
      brush.setTransform(half, 0, 0, 1, strip.width * .5, y);
      brush.globalAlpha = 1 - t * t * (3 - 2 * t);
      brush.fillRect(-1, 0, 2, 1);
    }
    return strip;
  }

  function drawShafts(frame, clouds, width, height, opacity) {
    if (beam === undefined) beam = makeBeam();
    if (!beam) return;
    const t = frame.time;
    const slope = Math.min(1, frame.width / frame.height * 1.14);
    const ox = width * (.82 + .032 * Math.sin(t * .045));
    const oy = -height * .32;
    const glow = ctx.createRadialGradient(ox, oy, 0, ox, oy, height * 1.29);
    glow.addColorStop(0, "rgba(255,244,197,.4)");
    glow.addColorStop(.68, "rgba(255,253,216,.08)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.globalAlpha = opacity;
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
    for (let i = 0; i < shafts.length; i++) {
      const [angle, size, power] = shafts[i];
      const drift = Math.sin(t * .082 + i * .72);
      const dx = (angle + drift * .03) * slope;
      let transmission = 1;
      for (const cloud of clouds) {
        const y = cloud.y / frame.height;
        if (y < -.12 || y > .48) continue;
        const x = ox / width * frame.width - dx * (y + .32) * frame.height;
        const d = Math.abs(cloud.x - x) / cloud.width;
        if (d < .5) transmission *= 1 - (.5 - d) * .68;
      }
      const spread = size * slope;
      const half = (height - oy) * spread * (1 + dx * dx);
      ctx.globalAlpha = opacity * (.41 + drift * .055) * power * (.49 + .51 * transmission);
      ctx.setTransform(1, 0, -dx, 1, ox + dx * oy, 0);
      ctx.drawImage(beam, -half, 0, 2 * half, height);
    }
    ctx.resetTransform();
    ctx.globalAlpha = 1;
  }

  return (frame, clouds, amounts, dirty) => {
    const { width, height, time, quality, night, showRays } = frame;
    const haze = Math.min(1, amounts.rain * 1.28 + amounts.thunder * 1.6 + amounts.snow + amounts.storm);
    const rays = showRays ? Math.max(0, 1 - 1.55 * haze) : 0;
    if (!haze && !rays) {
      if (wasVisible) canvas.width = canvas.height = 1;
      wasVisible = false;
      return;
    }
    if (wasVisible && !dirty && !frame.paused && time < next) return;
    next = time + (quality === 0 ? .14 : .085);
    const scale = Math.min(1, (quality === 0 ? 240 : 420) / Math.max(width, height));
    const w = Math.max(1, Math.round(width * scale)), h = Math.max(1, Math.round(height * scale));
    const signature = [w,h,night,amounts.rain,amounts.thunder,amounts.storm,amounts.snow,rays].join();
    if (!rays && wasVisible && stamp === signature) return;
    stamp = signature;
    wasVisible = true;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    } else ctx.clearRect(0, 0, w, h);
    if (rays) drawShafts(frame, clouds, w, h, rays);
    for (const id of WEATHER_TYPES) {
      if (!amounts[id]) continue;
      const colors = (night ? dark : day)[id];
      const gradient = ctx.createLinearGradient(0, 0, 0, h);
      gradient.addColorStop(0, colors[0]);
      gradient.addColorStop(.55, colors[1]);
      gradient.addColorStop(1, colors[2]);
      ctx.fillStyle = gradient;
      ctx.globalAlpha = Math.min(1, amounts[id] * (id === "thunder" ? 1.65 : id === "snow" ? 1.08 : 1.3));
      ctx.fillRect(0, 0, w, h);
    }
    ctx.globalAlpha = 1;
  };
}
