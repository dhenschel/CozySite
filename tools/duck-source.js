"use strict";

// Shared between the local studio and the importer. The master is always
// square, before adding any light. Coordinates are fractions of that square.
const DuckSource = (() => {
  const size = 950;
  const tiers = [96, 128, 256, 512];
  const format = "cozysite.duck.v1";

  function slug(text) {
    return text.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue")
      .replace(/ß/g, "ss").normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "_").slice(0, 48).replace(/^_+|_+$/g, "");
  }

  function validate(entry) {
    const { id, family, names, rarity, eyes, blinkSeconds, blinkStyle } = entry || {};
    const key = /^[a-z0-9][a-z0-9_-]{0,62}$/;
    if (typeof id !== "string" || !key.test(id)) throw Error("Die ID braucht Kleinbuchstaben oder Ziffern am Anfang und darf bis zu 63 Zeichen lang sein.");
    if (typeof family !== "string" || !key.test(family) || !family.endsWith("_duck") || family === "squint_duck") {
      throw Error("Der Bildname muss mit _duck enden und darf nur Kleinbuchstaben, Zahlen, - und _ enthalten. squint_duck ist reserviert.");
    }
    const clean = {};
    for (const lang of ["de", "en", "fr", "es"]) {
      const name = names?.[lang];
      if (typeof name !== "string" || !name.trim() || name.trim().length > 64 || /[\u0000-\u001f]/.test(name)) {
        throw Error("Bitte den Namen für " + lang.toUpperCase() + " prüfen. Erlaubt sind bis zu 64 Zeichen.");
      }
      clean[lang] = name.trim();
    }
    if (!["uncommon", "rare", "epic"].includes(rarity)) throw Error("Unbekannte Seltenheit.");
    const result = { id, family, rarity, names: clean };
    if (entry.collection !== undefined) {
      if (entry.collection !== "christmas") throw Error("Unbekannte Kollektion.");
      result.collection = entry.collection;
    }
    if (eyes != null) {
      if (!Array.isArray(eyes) || eyes.length !== 2 ||
          !eyes.every(eye => Array.isArray(eye) && eye.length === 3 && eye.every(Number.isFinite) &&
            eye[2] >= .02 && eye[2] <= .20 && eye.slice(0, 2).every(p => p > eye[2] * .6 && p < 1 - eye[2] * .6)) ||
          eyes[1][0] - eyes[0][0] < (eyes[0][2] + eyes[1][2]) * .6) {
        throw Error("Bitte die beiden Augen im Bild prüfen.");
      }
      result.eyes = eyes.map(eye => eye.map(n => +n.toFixed(5)));
      if (blinkSeconds != null) {
        if (!Number.isFinite(blinkSeconds) || blinkSeconds < 2 || blinkSeconds > 15) throw Error("Der Blinzelabstand muss zwischen 2 und 15 Sekunden liegen.");
        result.blinkSeconds = blinkSeconds;
      }
    }
    if (blinkStyle !== undefined) {
      if (blinkStyle !== "double" && blinkStyle !== "wink") throw Error("Unbekannte Augenanimation.");
      if (!result.eyes) throw Error("Für die Augenanimation müssen beide Augen festgelegt sein.");
      result.blinkStyle = blinkStyle;
    }
    return result;
  }

  function placement({ data, width, height }, fit = true) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 ||
        width > 4096 || height > 4096 || data?.length !== width * height * 4) {
      throw Error("Bitte ein Bild mit höchstens 4096 × 4096 Pixeln auswählen.");
    }
    let left = width, top = height, right = -1, bottom = -1, clear = 0, visible = 0;
    for (let y = 0, i = 3; y < height; y++) {
      for (let x = 0; x < width; x++, i += 4) {
        const a = data[i];
        if (a < 8) clear++;
        if (a < 16) continue;
        if (a >= 128) visible++;
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
    if (visible < 16) throw Error("Die Vorlage enthält kein deutlich sichtbares Motiv.");
    if (clear < width * height * .005) throw Error("Bitte ein freigestelltes PNG mit transparentem Hintergrund verwenden.");
    const edge = !left || !top || right === width - 1 || bottom === height - 1;
    const span = Math.max(right - left + 1, bottom - top + 1);
    // Keep an already well-framed master (including the original duck) intact.
    const reframe = fit && (width !== height || span / width < .91 || span / width > .99 || edge);
    if (!reframe) {
      left = top = 0;
      right = width - 1;
      bottom = height - 1;
    }
    const w = right - left + 1, h = bottom - top + 1;
    const scale = (reframe ? 916 : size) / Math.max(w, h);
    const dw = Math.max(1, Math.round(w * scale)), dh = Math.max(1, Math.round(h * scale));
    return { left, top, width: w, height: h, dw, dh, dx: (size - dw) >> 1, dy: (size - dh) >> 1, edge, reframe, span };
  }

  return { size, tiers, format, slug, validate, placement };
})();

if (typeof module !== "undefined") module.exports = DuckSource;
