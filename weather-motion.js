// Sample the same moving air as the rain. The inputs are active seconds and
// CSS pixels. Nothing is integrated in apply(): a hit test can ask for the
// pose again without advancing a duck or changing the next frame.
function createWeatherMotion() {
  let time = 0, width = 1, height = 1, gust = 0, strength = 0, reach = 0;

  function update(frame) {
    time = frame.time;
    width = Math.max(1, frame.width);
    height = Math.max(1, frame.height);
    gust = frame.gust;
    strength = .36 * frame.wind + .64 * frame.storm;
    reach = Math.min(205, width * .23, height * .32);
  }

  function reset(duck, fresh = false) {
    // On release the new path already starts at the pointer. Let the wind
    // catch this duck again gradually, without moving any of its neighbours.
    duck.windRelease = fresh || !strength ? -Infinity : time;
    if (fresh) duck.lightningAt = -Infinity;
  }

  function strike(duck, now = performance.now()) {
    if (duck.isDragged || duck.animationPausedAt || duck.spawnMode === "super-sign" ||
        duck.lightningAt >= 0) return false;
    // Shorten the actual flight, preserving the exact phase at contact.
    // Rendering, picking, the lower edge and respawning all use this clock.
    const boost = 1.65;
    const elapsed = (now - duck.animationStartedAt) / 1000;
    duck.delay = elapsed - (elapsed - duck.delay) / boost;
    duck.duration /= boost;
    duck.lightningAt = time;
    return true;
  }

  function apply(duck, pose) {
    if (!strength || duck.isDragged || duck.spawnMode === "super-sign") return;
    const x = pose.left + pose.size * .5;
    const y = pose.top + pose.displayHeight * .5;
    const u = time >= duck.windRelease ? Math.min(1, (time - duck.windRelease) / .72) : 1;
    const weight = strength * u * u * (3 - 2 * u) * (.58 + .42 * duck.motionScale);
    // The front of a gust lifts a group together. Smaller eddies have an
    // individual phase, so the flock doesn't move like a single flat sheet.
    const phase = time * 3.5 - x / width * 4 + y / height * 6;
    const wave = Math.sin(phase);
    const eddy = Math.sin(duck.id * 2.4 + time * 2.13 + y / height * 2.6);
    const dx = reach * weight * (.67 * gust + .32 * wave + .22 * eddy);
    // Soften the outward part of a gust near the edge. Taper lift to zero
    // at both ends of a flight so the normal clearance stays sufficient.
    const room = .8 * Math.max(0, dx > 0 ? width - x : x);
    pose.left += dx * room / Math.sqrt(1 + room * room + dx * dx);
    const inside = Math.max(0, Math.min(1, y / 90, (height - y) / 90));
    pose.top -= reach * weight * (.12 * wave + .05 * eddy) * inside;
    pose.rotation += weight * (15 * gust + 16 * Math.cos(phase) + 10 * eddy);

    const age = time - duck.lightningAt;
    if (age >= 0 && age < .7 && duck.lightningAt > duck.windRelease) {
      pose.rotation += 28 * Math.sin(age * 20) * (1 - age / .7) ** 2 * duck.rotationDirection;
    }
  }

  return { update, apply, reset, strike };
}
