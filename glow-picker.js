"use strict";

// Shared by the rain and the standalone studio. No native OS picker,
// external library or additional image downloads. Only build it on demand.
function openGlowPicker(trigger, preview, restore, night) {
  const labels = {
    de: ["Leuchtfarbe", "Farbton", "Sättigung", "Helligkeit", "Hex-Farbcode", "Abbrechen", "Übernehmen", "Beispiel #87CEFF"],
    en: ["Glow colour", "Hue", "Saturation", "Brightness", "Hex colour", "Cancel", "Apply", "Example #87CEFF"],
    fr: ["Couleur du halo", "Teinte", "Saturation", "Luminosité", "Code hexadécimal", "Annuler", "Appliquer", "Exemple #87CEFF"],
    es: ["Color del halo", "Tono", "Saturación", "Brillo", "Color hexadecimal", "Cancelar", "Aplicar", "Ejemplo #87CEFF"],
  };
  const [title, hueLabel, satLabel, valLabel, hexLabel, cancelLabel, applyLabel, errorLabel] =
    labels[document.documentElement.lang.split("-")[0]] || labels.en;
  function add(parent, tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    parent.append(node);
    return node;
  }
  function range(parent, name, max) {
    const slider = add(parent, "input", "glow-range");
    slider.type = "range";
    slider.setAttribute("aria-label", name);
    slider.max = max;
    slider.step = "1";
    return slider;
  }
  const dialog = add(document.body, "dialog", "glow-picker");
  dialog.classList.toggle("glow-night", night);
  dialog.setAttribute("aria-labelledby", "glow-title");
  const head = add(dialog, "div", "glow-heading");
  add(head, "h2", "", title).id = "glow-title";
  const sample = add(head, "div", "glow-sample");
  sample.setAttribute("aria-hidden", "true");
  const duck = add(sample, "img", "");
  duck.alt = "";
  duck.src = document.querySelector('link[rel="icon"]').href;

  const plane = add(dialog, "div", "glow-plane");
  const marker = add(plane, "span", "glow-marker");
  const sat = range(plane, satLabel, 100);
  const val = range(plane, valLabel, 100);
  const hue = range(dialog, hueLabel, 360);
  const row = add(dialog, "label", "glow-code");
  const dot = add(row, "span", "glow-dot");
  const format = add(row, "span", "", "HEX");
  const error = add(row, "span", "glow-error", errorLabel);
  error.id = "glow-error";
  const code = add(row, "input", "glow-hex");
  code.type = "text";
  code.autocomplete = "off";
  code.spellcheck = false;
  code.setAttribute("aria-label", hexLabel);
  code.setAttribute("aria-describedby", error.id);
  const actions = add(dialog, "div", "glow-buttons");
  const cancel = add(actions, "button", "glow-cancel", cancelLabel);
  const apply = add(actions, "button", "glow-apply", applyLabel);
  cancel.type = apply.type = "button";

  let h = 0, s = 0, v = 0, candidate = trigger.value, frame = 0, changed = false;
  function setHex(hex) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
    const max = Math.max(r, g, b), delta = max - Math.min(r, g, b);
    // Keep the hue when crossing a grey, and the saturation at black.
    if (delta) {
      const sector = max === r ? (g - b) / delta : max === g ? 2 + (b - r) / delta : 4 + (r - g) / delta;
      h = (sector * 60 + 360) % 360;
    }
    if (max) s = delta / max;
    v = max;
    candidate = hex;
  }
  function channel(offset) {
    const k = (h / 60 + offset) % 6;
    const value = v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1)));
    return Math.round(255 * value).toString(16).padStart(2, "0");
  }
  function update(fromText = false, first = false) {
    if (!fromText) candidate = "#" + channel(5) + channel(3) + channel(1);
    if (!fromText || first) code.value = candidate.toUpperCase();
    dialog.style.setProperty("--glow-hex", candidate);
    dialog.style.setProperty("--glow-hue", "hsl(" + h + " 100% 50%)");
    marker.style.left = s * 100 + "%";
    marker.style.top = (1 - v) * 100 + "%";
    hue.value = Math.round(h);
    sat.value = Math.round(s * 100);
    val.value = Math.round(v * 100);
    hue.setAttribute("aria-valuetext", hue.value + "°");
    for (const axis of [sat, val]) axis.setAttribute("aria-valuetext", axis.value + " %");
    code.removeAttribute("aria-invalid");
    error.hidden = true;
    dot.hidden = format.hidden = false;
    apply.disabled = false;
    if (!first && !frame) frame = requestAnimationFrame(() => {
      frame = 0;
      changed = true;
      preview(candidate);
    });
  }
  function point(e) {
    const bounds = plane.getBoundingClientRect();
    const clamp = n => Math.max(0, Math.min(1, n));
    s = clamp((e.clientX - bounds.left) / bounds.width);
    v = clamp(1 - (e.clientY - bounds.top) / bounds.height);
    update();
  }
  plane.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    e.preventDefault();
    code.blur();
    plane.setPointerCapture(e.pointerId);
    point(e);
  };
  plane.onpointermove = e => { if (plane.hasPointerCapture(e.pointerId)) point(e); };
  for (const axis of [sat, val]) {
    axis.oninput = () => {
      if (axis === sat) s = +sat.value / 100;
      else v = +val.value / 100;
      update();
    };
    axis.onkeydown = e => {
      // Both axes work from either focus stop on a physical keyboard.
      const other = axis === sat ? val : sat;
      const keys = axis === sat ? ["ArrowDown", "ArrowUp"] : ["ArrowLeft", "ArrowRight"];
      if (!keys.includes(e.key)) return;
      e.preventDefault();
      other.valueAsNumber += e.key === keys[0] ? -1 : 1;
      other.oninput();
    };
  }
  hue.oninput = () => { h = +hue.value; update(); };
  code.onfocus = () => code.select();
  code.oninput = () => {
    let raw = code.value.trim().replace(/^#/, "").toLowerCase();
    if (/^[0-9a-f]{3}$/.test(raw)) raw = raw.replace(/./g, "$&$&");
    if (!/^[0-9a-f]{6}$/.test(raw)) {
      apply.disabled = true;
      code.setAttribute("aria-invalid", "true");
      error.hidden = false;
      dot.hidden = format.hidden = true;
      return;
    }
    setHex("#" + raw);
    update(true);
  };

  function finish(save) {
    if (!dialog.open || (save && apply.disabled)) return;
    cancelAnimationFrame(frame);
    if (save) preview(candidate);
    else if (changed) restore();
    dialog.close();
    dialog.remove();
    trigger.focus({ preventScroll: true });
  }
  dialog.onkeydown = e => {
    e.stopPropagation();
    if (e.key === "Enter" && e.target === code && !e.isComposing) {
      e.preventDefault();
      finish(true);
    }
  };
  dialog.oncancel = e => { e.preventDefault(); finish(false); };
  function onBackdrop(e) {
    if (e.target !== dialog) return false;
    const rect = dialog.getBoundingClientRect();
    return e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom;
  }
  let outside = false;
  dialog.onpointerdown = e => { outside = onBackdrop(e); };
  dialog.onclick = e => { if (outside && onBackdrop(e)) finish(false); };
  cancel.onclick = () => finish(false);
  apply.onclick = () => finish(true);
  setHex(candidate);
  update(true, true);
  dialog.showModal();
  return dialog;
}
