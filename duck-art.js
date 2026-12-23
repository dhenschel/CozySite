"use strict";

function duckArtTier(pixels) {
  return pixels <= 128 ? 128 : pixels <= 256 ? 256 : 512;
}

function duckArtUrl(family, pixels) {
  return duckTierUrl(family, duckArtTier(pixels));
}

function duckTierUrl(family, tier) {
  return versionedUrl("images/ducks/web/" + tier + "/" + family + ".webp");
}

// Count separate motifs, not ducks. Plan in the rain's draw order, then
// request the biggest useful copy of each motif once. No eager catalogue load.
function createDuckArtStore(onChange, release, makeGlow) {
  const maxBytes = 32 * 1024 * 1024;
  const maxPending = 4;
  const resident = new Set();
  const waiting = new Map();
  const priority = new Set();
  const requested = [];
  // The optional manifest lives with the catalogue. It adds no requests
  // for ordinary rain, individual encounters or compact collections.
  const tiles = new Map();
  if (typeof DUCK_SHEETS !== "undefined" && typeof createImageBitmap === "function") {
    for (const {key, families} of DUCK_SHEETS) {
      if (!/^[0-9a-f]{16}$/.test(key) || families.length !== 16 || new Set(families).size !== 16) continue;
      const sheet = {key, members: [], failed: false};
      families.forEach((family, index) => tiles.set(family, {sheet, index}));
    }
  }
  let frame = 0, bytes = 0, active = 0;
  let useSmallestTier = false;
  let color = "#e8c93c";

  function create(family, localUrl = null) {
    const tile = localUrl ? null : tiles.get(family);
    const body = {
      tile, localUrl,
      family, path: "non_glowing_version/" + family, url: localUrl ? null : duckArtUrl(family, 256),
      sourceWidth: 950, sourceHeight: 950, image: null, level: 0,
      glows: [], size: 0, bytes: 0, last: 0, frame: -1, kept: -1, pixels: 0, urgent: false,
      loadPromise: null, failedSize: 0, retryAt: 0, task: null,
    };
    if (tile) tile.sheet.members[tile.index] = body;
    return body;
  }

  function refresh(body) {
    for (const asset of body.glows) {
      asset.image = body.image && makeGlow(body.image, asset.level, body.family, color);
      asset.coreRadius = undefined;
    }
  }

  function glow(body, level) {
    const asset = { body, family: body.family, level, image: null, sourceWidth: 1229, sourceHeight: 1229 };
    body.glows.push(asset);
    return asset;
  }

  function setColor(value) {
    if (color === value) return;
    color = value;
    // Keep the 2D copies and recolour in place as they become visible.
    for (const body of resident) {
      for (const asset of body.glows) asset.image.color = color;
    }
  }

  function replace(body, image, size) {
    if (body.image) {
      release(body.image);
      body.image.close?.();
    }
    bytes -= body.bytes;
    body.bytes = image ? (image.naturalWidth || image.width) * (image.naturalHeight || image.height) * 4 : 0;
    bytes += body.bytes;
    body.size = size;
    body.image = image;
    body.hitMask = body.coreRadius = undefined;
    refresh(body);
    if (image) resident.add(body);
    else resident.delete(body);
  }

  function read(url) {
    return new Promise(resolve => {
      const probe = new Image();
      probe.decoding = "async";
      probe.onload = async () => {
        try { await probe.decode(); } catch { /* onload already succeeded */ }
        probe.onload = probe.onerror = null;
        resolve(probe);
      };
      probe.onerror = () => {
        probe.onload = probe.onerror = null;
        resolve(null);
      };
      probe.src = url;
    });
  }

  async function decode(body, size) {
    // Private artwork uses the same resolution and decode budget, but a
    // missing local image must never trigger a request to the website.
    let url = body.localUrl ? await body.localUrl(size) : duckTierUrl(body.family, size);
    if (!url) return null;
    let image = await read(url);
    // Keep dense previews decoded across tint changes. Otherwise the browser
    // may evict and synchronously decode hundreds of WebPs on the next draw.
    if (image && size <= 128 && typeof createImageBitmap === "function") {
      // WebGL ignores UNPACK_PREMULTIPLY_ALPHA_WEBGL for ImageBitmap.
      try { image = await createImageBitmap(image, { premultiplyAlpha: "premultiply" }); }
      catch { /* The HTML image remains a usable source. */ }
    }
    if (!body.localUrl && !image && !body.image) {
      url = versionedUrl("images/ducks/" + body.path + ".png");
      image = await read(url);
      if (image && image.naturalWidth > size) {
        // Keep only the requested tier even when the browser falls back to
        // the original master. The DOM still uses the original URL.
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (ctx) {
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(image, 0, 0, size, size);
          image = canvas;
        }
      }
    }
    return { image, url };
  }

  function obsolete(task) {
    return !task.urgent && task.body.frame !== frame && task.body.kept !== frame;
  }

  function settle(task, source) {
    const { body, size } = task;
    const now = performance.now();
    if (obsolete(task)) {
      // Leaving a preview while paused can make this the very last update.
      // Don't retain the tail of a download that nobody needs any more.
      source?.image?.close?.();
    } else if (source?.image) {
      body.url = source.url;
      replace(body, source.image, size);
      body.last = now;
      body.failedSize = 0;
    } else {
      // A failed upgrade leaves the smaller, usable copy on screen.
      body.failedSize = size;
      body.retryAt = now + 30000;
      if (!body.image && body.onMissing) queueMicrotask(body.onMissing);
    }
    body.task = body.loadPromise = null;
    task.resolve(body);
  }

  function complete(urgent) {
    active--;
    pump();
    onChange(active + waiting.size, urgent);
  }

  async function load(task) {
    let source;
    // A browser can refuse an image or the fallback sizing canvas when
    // resources are exhausted. Never leave a worker slot or caller waiting.
    try { source = await decode(task.body, task.size); }
    catch { /* Treat a decoder exception like a failed image request. */ }
    settle(task, source);
    complete(task.urgent);
  }

  async function loadSheet(sheet, tasks) {
    const atlas = await read("images/ducks/web/sheets/" + sheet.key + ".webp").catch(() => null);
    let pixels;
    if (atlas?.naturalWidth === 384 && atlas.naturalHeight === 384) {
      // Cropping the HTML image sixteen times can decode the entire WebP
      // for every small rectangle. Share one decoded bitmap instead.
      try { pixels = await createImageBitmap(atlas, {premultiplyAlpha:"premultiply"}); }
      catch { /* Continue with individual files. */ }
    }
    if (!pixels) sheet.failed = true;
    for (const task of tasks) {
      if (obsolete(task)) {
        settle(task);
        continue;
      }
      if (!sheet.failed) {
        const {index} = task.body.tile;
        try {
          const image = await createImageBitmap(pixels, index % 4 * 96, (index >> 2) * 96, 96, 96,
            {premultiplyAlpha:"premultiply"});
          // A DOM image used in the search game still needs the individual URL.
          settle(task, {image, url:duckTierUrl(task.body.family, 96)});
          continue;
        } catch { sheet.failed = true; }
      }
      // Old clients, a missing sheet or a failed crop fall back to the
      // individual files, still respecting the same four worker slots.
      waiting.set(task.body, task);
      if (task.urgent) priority.add(task);
    }
    pixels?.close?.();
    complete(tasks.some(task => task.urgent));
  }

  function pump() {
    while (active < maxPending && waiting.size) {
      const next = priority.size ? priority.values().next().value : waiting.values().next().value;
      const sheet = next.body.tile?.sheet;
      if (sheet && !sheet.failed && next.size === 96 && !next.urgent) {
        const tasks = [];
        for (const body of sheet.members) {
          const task = waiting.get(body);
          if (task?.size === 96 && !task.urgent) tasks.push(task);
        }
        // Only pay for the extra tiles when at least 75% are wanted now.
        if (tasks.length >= 12) {
          for (const task of tasks) waiting.delete(task.body);
          active++;
          loadSheet(sheet, tasks);
          continue;
        }
      }
      priority.delete(next);
      waiting.delete(next.body);
      active++;
      load(next);
    }
  }

  function expedite(body) {
    body.task.urgent = true;
    if (waiting.has(body)) priority.add(body.task);
  }

  function request(body, size, urgent = false) {
    if (body.task) {
      if (waiting.has(body)) body.task.size = Math.max(size, body.task.size);
      if (urgent) expedite(body);
      return;
    }
    if (body.size >= size) return;
    if (body.failedSize === size && performance.now() < body.retryAt) return;
    body.loadPromise = new Promise(resolve => {
      body.task = { body, size, urgent, resolve };
      waiting.set(body, body.task);
      if (urgent) priority.add(body.task);
    });
  }

  async function ensure(asset, size = 256) {
    const body = asset.body || asset;
    body.last = performance.now();
    // An explicit retry in the game can bypass the passive rain's backoff.
    if (!body.task && !body.image) body.retryAt = 0;
    if (body.task) {
      request(body, size, true);
      await body.loadPromise;
    }
    request(body, size, true);
    pump();
    if (body.task) await body.loadPromise;
    return asset;
  }

  function begin() {
    frame++;
    requested.length = 0;
  }

  function retain(asset, now) {
    // A small motif can spend seconds drifting just outside the viewport.
    // Keep an existing copy while it belongs to a falling duck, but don't
    // start a download or pin an obsolete high-resolution copy.
    const body = asset.body || asset;
    body.kept = frame;
    if (body.size <= 128) body.last = now;
  }

  function need(body, pixels, urgent) {
    if (body.frame !== frame) {
      requested.push(body);
      body.pixels = pixels;
      body.urgent = urgent;
      body.frame = frame;
    } else {
      if (pixels > body.pixels) body.pixels = pixels;
      if (urgent) body.urgent = true;
    }
  }

  function end(now, compact = false) {
    // Drop queued preview images when their ducks have already gone away.
    for (const [body, task] of waiting) {
      if (task.urgent || body.frame === frame) continue;
      waiting.delete(body);
      body.task = body.loadPromise = null;
      task.resolve(body);
    }
    // A dense preview stays small. Keep the hero and the held duck sharp.
    if (requested.length >= 256) useSmallestTier = true;
    else if (requested.length < 160) useSmallestTier = false;
    const limit = useSmallestTier ? 96 : requested.length <= 16 ? 512 : requested.length <= 64 ? 256 : 128;
    let downgrade = null;
    for (const body of requested) {
      body.last = now;
      const desired = duckArtTier(body.pixels);
      const size = body.urgent ? desired : body.family === "duck" ? Math.max(256, desired) : Math.min(limit, desired);
      if (size > body.size) request(body, size, body.urgent);
      if (!downgrade && body.size > limit && !body.urgent && body.family !== "duck" &&
          !body.task && !body.failedSize) downgrade = body;
    }
    pump();
    if (!compact && requested.length && frame % 120 !== 0 && bytes <= maxBytes) return;
    // At 1,000 actively displayed 96px sources even the smallest tier
    // exceeds the soft budget. Avoid scanning every resident twice per frame.
    if (compact || frame % 30 === 0 || !requested.length) {
      for (const body of resident) {
        if (body.task || body.frame === frame || body.family === "duck") continue;
        const idle = now - body.last;
        if ((compact && body.kept !== frame) || idle > 20000 || (bytes > maxBytes && idle > 2000)) {
          replace(body, null, 0);
        }
      }
    }
    // Many formerly enlarged motifs can be live together after a resize.
    // Replace those large copies gradually. Reuse them until the small one is ready.
    if (bytes > maxBytes && downgrade && active < maxPending && !waiting.size) {
      const body = downgrade;
      body.loadPromise = new Promise(resolve => {
        body.task = { body, size: limit, urgent: false, resolve };
        waiting.set(body, body.task);
      });
      pump();
    }
  }
  return { create, glow, setColor, ensure, begin, retain, need, end,
    stats: () => ({ bytes, loaded: resident.size, active, queued: waiting.size }) };
}
