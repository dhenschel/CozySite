"use strict";

// Only private, re-encoded artwork lives here. No filenames or user IDs are
// used as request paths. Reading the album index never decodes an image.
const personalDucks = (() => {
  const database = "cozysite.personal";
  const tiers = [96, 128, 256, 512];
  const urls = new Map();
  let connection;

  function failure(code) {
    return Object.assign(new Error(code), { code });
  }

  function open() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(database, 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore("entries", { keyPath: "id" });
        request.result.createObjectStore("images");
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onclose = db.onversionchange = () => {
          db.close();
          connection = null;
        };
        resolve(db);
      };
      request.onerror = () => reject(failure("storage"));
    });
  }

  // Commit metadata and every size together. An import that runs out of
  // space must leave neither an empty album card nor orphaned pictures.
  async function transaction(mode, run) {
    try {
      const db = await (connection ??= open().catch(error => {
        connection = null;
        throw error;
      }));
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(["entries", "images"], mode);
        tx.onabort = () => reject(failure("storage"));
        try {
          const result = run(tx.objectStore("entries"), tx.objectStore("images"));
          tx.oncomplete = () => resolve(result?.result);
        } catch {
          tx.abort();
        }
      });
    } catch {
      throw failure("storage");
    }
  }

  function describe({ id, name }) {
    return {
      id, family: id.replace("-", "_"), collection: "personal", personal: true,
      rarity: "uncommon", names: { de: name, en: name, fr: name, es: name },
    };
  }

  async function list() {
    // On a fresh site don't create a database until the first import.
    if (!connection) {
      try {
        if (indexedDB.databases && !(await indexedDB.databases()).some(db => db.name === database)) return [];
      } catch {
        // Some browsers restrict enumeration but still support open().
      }
    }
    const records = await transaction("readonly", entries => entries.getAll());
    return records.sort((a, b) => a.created - b.created).map(describe);
  }

  async function validate(file) {
    if (!file?.size) throw failure("format");
    if (file.size > 12 * 1024 * 1024) throw failure("size");
    const data = new DataView(await file.arrayBuffer().catch(() => { throw failure("format"); }));
    if (data.byteLength < 33 || data.getUint32(0) !== 0x89504e47 || data.getUint32(4) !== 0x0d0a1a0a ||
        data.getUint32(8) !== 13 || data.getUint32(12) !== 0x49484452) throw failure("format");
    const width = data.getUint32(16), height = data.getUint32(20);
    if (!width || !height || width > 4096 || height > 4096) throw failure("size");
    // Reject animations before decoding instead of silently losing frames.
    let pixels = false;
    for (let i = 33; i + 12 <= data.byteLength; i += 12 + data.getUint32(i)) {
      const type = data.getUint32(i + 4);
      if (type === 0x6163544c) throw failure("format"); // acTL
      if (type === 0x49444154) pixels = true; // IDAT
      if (type === 0x49454e44 && pixels && data.getUint32(i) === 0) return; // IEND
    }
    throw failure("format");
  }

  async function decode(file) {
    if (typeof createImageBitmap === "function") return createImageBitmap(file);
    const image = new Image();
    image.src = URL.createObjectURL(file);
    try { await image.decode(); }
    finally { URL.revokeObjectURL(image.src); }
    return image;
  }

  // Bound scratch memory and fit the visible motif, including translucent
  // edges, into the same square that the rain and the generated glow use.
  async function prepare(file) {
    await validate(file);
    const image = await decode(file);
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1024 / Math.max(image.width, image.height));
    const w = canvas.width = Math.max(1, Math.round(image.width * scale));
    const h = canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    try {
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(image, 0, 0, w, h);
    } finally { image.close?.(); }
    const pixels = ctx.getImageData(0, 0, w, h).data;
    let left = w, top = h, right = -1, bottom = -1;
    for (let y = 0, i = 3; y < h; y++) {
      for (let x = 0; x < w; x++, i += 4) {
        if (pixels[i] < 8) continue;
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x);
        bottom = Math.max(bottom, y);
      }
    }
    if (right < 0) throw failure("empty");
    const width = right - left + 1, height = bottom - top + 1;
    const copy = document.createElement("canvas");
    const images = [];
    for (const tier of tiers) {
      copy.width = copy.height = tier;
      const target = copy.getContext("2d");
      target.imageSmoothingQuality = "high";
      const factor = tier * .96 / Math.max(width, height);
      const dw = width * factor, dh = height * factor;
      target.drawImage(canvas, left, top, width, height, (tier - dw) / 2, (tier - dh) / 2, dw, dh);
      const blob = await new Promise(resolve => copy.toBlob(resolve, "image/png"));
      if (!blob) throw failure("storage");
      images.push(blob);
    }
    return images;
  }

  // Decode and normalize only once. The preview and the saved image come
  // from the same resized pixels and the original file can be released.
  async function draft(file) {
    let images;
    try { images = await prepare(file); }
    catch (error) { throw typeof error.code === "string" ? error : failure("format"); }
    const filename = file.name;
    return { thumbnail: images[1], save: name => store(filename, name, images) };
  }

  async function add(file, name) {
    return (await draft(file)).save(name);
  }

  async function store(filename, name, images) {
    const token = crypto.getRandomValues(new Uint8Array(16));
    const id = "personal-" + Array.from(token, n => n.toString(16).padStart(2, "0")).join("");
    const title = name?.trim() || filename?.replace(/\.png$/i, "").replace(/[_-]+/g, " ") || "";
    const clean = Array.from(title.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, "").trim());
    const record = { id, created: Date.now(), name: clean.slice(0, 64).join("") || "PNG" };
    const entry = describe(record);
    await transaction("readwrite", (entries, art) => {
      entries.add(record);
      tiers.forEach((tier, i) => art.add(images[i], entry.family + ":" + tier));
    });
    return entry;
  }

  function revoke(key) {
    if (!urls.has(key)) return;
    URL.revokeObjectURL(urls.get(key));
    urls.delete(key);
  }

  async function url(family, pixels = 256) {
    const key = family + ":" + (tiers.find(tier => tier >= pixels) || 512);
    if (!urls.has(key)) {
      const blob = await transaction("readonly", (_, art) => art.get(key));
      if (!blob) throw failure("storage");
      if (!urls.has(key)) urls.set(key, URL.createObjectURL(blob));
    }
    const src = urls.get(key);
    urls.delete(key);
    urls.set(key, src);
    // Bound the compressed image cache as well as the renderer's textures.
    if (urls.size > 128) revoke(urls.keys().next().value);
    return src;
  }

  async function remove(id) {
    const keys = tiers.map(tier => id.replace("-", "_") + ":" + tier);
    await transaction("readwrite", (entries, art) => {
      entries.delete(id);
      for (const key of keys) art.delete(key);
    });
    for (const key of keys) revoke(key);
  }

  return { list, validate, draft, add, remove, url };
})();
