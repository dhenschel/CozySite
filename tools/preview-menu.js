// Loaded on demand by the loopback preview. Nothing here is published by Pages.
const labels = {
  vision: "Sehtest", guardian: "Nachtwache", "super-sign": "Du bist toll", fall: "Sturzflug",
  christmas: "Weihnachten", glass: "An der Scheibe",
  rain: "Regen", thunder: "Gewitter", snow: "Schneefall", storm: "Sturm",
};

function showDuck(family) {
  // An old ?event=fall tab otherwise covers the selected artwork with its
  // central button. The flight is still available in this menu.
  if (fallPreview) fallPreview.hidden = true;
  const duck = createCanvasDuck();
  configureFreshDuckSpawn(duck, null, 0, family);
  duck.preview = true;
  // Start inside the frame so the artwork can also be inspected while paused.
  const ice = family === "xmas_ice_duck";
  const x = duckCanvasWidth / 2 - (ice ? getDuckDrift(duck, 0) : 0);
  const y = duckCanvasHeight * (ice ? .5 : .3);
  setDuckPath(duck, x - duck.size / 2, y - duck.displayHeight / 2,
    duckCanvasHeight + duck.size, duck.duration);
  restartDuckAnimation(duck);
  visitors.push(duck);
  requestDuckFrame();
}

export function openPreview() {
  if (!previewParams || activeDuckDrag || hasActiveSuperEvent() || document.querySelector("dialog[open]")) return;
  const paused = isRainPaused();
  const dialog = document.createElement("dialog");
  dialog.className = "game-card";
  dialog.lang = "de";
  dialog.setAttribute("aria-label", "Lokale Vorschau");
  function add(tag, text, parent = dialog) {
    const node = document.createElement(tag);
    node.textContent = text;
    parent.append(node);
    return node;
  }

  add("h2", "Lokale Vorschau");
  add("p", "Vorschauen zählen nicht als Fund.");
  const select = add("select", "");
  select.setAttribute("aria-label", "Besondere Ente");
  Object.assign(select.style, { width: "100%", padding: "10px", background: "var(--soft)",
    border: "2px solid var(--edge)", borderRadius: "16px" });
  for (const [label, entries] of [["Klassik", SPECIAL_DUCKS], ["Weihnachten", CHRISTMAS_DUCKS]]) {
    const group = add("optgroup", "", select);
    group.label = label;
    for (const duck of entries) group.append(new Option(duck.names.de, duck.family));
  }
  const spawn = add("button", "Ente zeigen");
  spawn.className = "primary";
  spawn.style.marginBlock = "12px 24px";
  spawn.onclick = () => dialog.close("duck");

  add("strong", "Super-Events");
  if (paused) add("p", "Für alle Events den Regen fortsetzen.");
  const events = add("div", "");
  Object.assign(events.style, { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px", margin: "10px 0" });
  for (const type of SUPER_EVENT_TYPES) {
    const button = add("button", labels[type] || type, events);
    button.style.backgroundColor = "var(--soft)";
    button.disabled = paused && type !== "fall";
    button.onclick = () => dialog.close(type);
  }
  add("button", "Schließen").onclick = () => dialog.close();
  dialog.onclose = () => {
    dialog.remove();
    if (!paused) setRainPaused(false);
    if (dialog.returnValue === "duck") showDuck(select.value);
    else if (dialog.returnValue) startSuperEvent(true, dialog.returnValue);
  };

  if (!glassCard.inert) {
    setPanelExpanded(false);
    panelToggle.focus();
  }
  if (!paused) setRainPaused(true);
  document.body.append(dialog);
  dialog.showModal();
}
