// Application popup panels and dismissal. Does not import gameplay or navigation.

const POPUP_ROOT_CLASS = "inventory-transfer-popup";

function getPopupHost() {
  if (typeof document === "undefined") return null;
  return document.querySelector(".Game-helper") || document.body;
}

function normalizePopupMode(mode = "auto") {
  return mode === "manual" ? "manual" : "auto";
}

function normalizePopupTone(tone = "normal") {
  return ["passive", "warning", "normal"].includes(tone) ? tone : "normal";
}

function setPopupContent(node, content, allowHTML = false) {
  if (!node) return;
  if (content instanceof Node) {
    node.appendChild(content);
    return;
  }
  if (allowHTML) {
    node.innerHTML = String(content ?? "");
    return;
  }
  node.textContent = String(content ?? "");
}

function removeExistingPopups(key = "global") {
  if (typeof document === "undefined") return;
  document
    .querySelectorAll(`.${POPUP_ROOT_CLASS}[data-popup-key="${key}"]`)
    .forEach(node => node.dismissPopup ? node.dismissPopup() : closePopupPanel(node));
}

export function dismissGamePopups() {
  document.querySelectorAll(`.${POPUP_ROOT_CLASS}`).forEach(panel => {
    if (panel.dismissPopup) panel.dismissPopup();
    else closePopupPanel(panel);
  });
}

function closePopupPanel(panel, { fade = false, fadeMs = 1500 } = {}) {
  if (!panel?.isConnected) return;
  const layer = panel.closest('.game-popup-layer') || panel;

  if (!fade) {
    layer.remove();
    return;
  }

  panel.classList.add("is-leaving");
  layer.classList.add("is-leaving");
  window.setTimeout(() => layer.remove(), Math.max(0, Number(fadeMs) || 0));
}

function buildPopupPanel({
  title = "",
  message = "",
  html = "",
  allowHTML = false,
  mode = "auto",
  tone = "normal",
  key = "global",
  className = "",
} = {}) {
  const normalizedMode = normalizePopupMode(mode);
  const normalizedTone = normalizePopupTone(tone);
  const panel = document.createElement("div");
  panel.className = [
    "inventory-transfer-confirm",
    "inventory-transfer-message",
    POPUP_ROOT_CLASS,
    `inventory-transfer-popup--${normalizedMode}`,
    `inventory-transfer-popup--${normalizedTone}`,
    className,
  ].filter(Boolean).join(" ");
  panel.dataset.popupKey = key;

  if (normalizedMode === "manual") {
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    panel.tabIndex = -1;
  } else {
    panel.setAttribute("role", "status");
    panel.setAttribute("aria-live", "polite");
  }

  const titleNode = document.createElement("div");
  titleNode.className = "inventory-transfer-confirm-title";
  titleNode.textContent = title;

  const text = document.createElement("div");
  text.className = "inventory-transfer-confirm-text";
  setPopupContent(text, html || message, allowHTML || Boolean(html));

  panel.append(titleNode, text);
  return panel;
}

export function showGamePopupMessage(options = {}) {
  if (typeof document === "undefined") {
    return normalizePopupMode(options.mode) === "manual"
      ? Promise.resolve(options.fallbackValue ?? false)
      : null;
  }

  const {
    mode = "auto",
    tone = "normal",
    key = "global",
    dismissExisting = true,
    duration = 2000,
    fadeMs = 1500,
    enterMs = 250,
    actions = null,
    extraContent = null,
    closeOnEscape = true,
    focusSelector = ".primary",
  } = options;
  const normalizedMode = normalizePopupMode(mode);
  const host = options.host ?? getPopupHost();
  if (!host) {
    return normalizedMode === "manual"
      ? Promise.resolve(options.fallbackValue ?? false)
      : null;
  }

  if (dismissExisting) removeExistingPopups(key);

  const panel = buildPopupPanel({ ...options, mode: normalizedMode, tone, key });
  const layer = document.createElement('div');
  layer.className = `game-popup-layer game-popup-layer--${normalizedMode}`;
  layer.style.setProperty('--popup-enter-duration', `${Math.max(0, Number(enterMs) || 0)}ms`);
  layer.style.setProperty('--popup-exit-duration', `${Math.max(0, Number(fadeMs) || 0)}ms`);
  const backdrop = document.createElement('div');
  backdrop.className = 'game-popup-backdrop';
  backdrop.setAttribute('aria-hidden', 'true');
  layer.append(backdrop, panel);

  if (extraContent instanceof Node) {
    panel.appendChild(extraContent);
  }

  if (normalizedMode === "auto") {
    host.appendChild(layer);
    const leaveDelay = Math.max(0, Number(enterMs) || 0) + Math.max(0, Number(duration) || 0);
    const removeDelay = leaveDelay + Math.max(0, Number(fadeMs) || 0);
    window.setTimeout(() => closePopupPanel(panel, { fade: true, fadeMs }), leaveDelay);
    window.setTimeout(() => layer.remove(), removeDelay + 25);
    return panel;
  }

  return new Promise(resolve => {
    const actionList = Array.isArray(actions) && actions.length
      ? actions
      : [
          { label: "Annuler", value: false },
          { label: "Continuer", value: true, primary: true },
        ];

    const actionRoot = document.createElement("div");
    actionRoot.className = "inventory-transfer-confirm-actions";

    let settled = false;
    const close = value => {
      if (settled) return;
      settled = true;
      closePopupPanel(panel, { fade: false });
      resolve(value);
    };
    panel.dismissPopup = () => close(false);

    actionList.forEach(action => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = action.label || "OK";
      if (action.primary) button.classList.add("primary");
      if (action.className) button.classList.add(action.className);
      button.addEventListener("click", () => close(action.value));
      actionRoot.appendChild(button);
    });

    if (closeOnEscape) {
      panel.addEventListener("keydown", event => {
        if (event.key === "Escape") close(false);
      });
    }

    panel.appendChild(actionRoot);
    host.appendChild(layer);

    const focusTarget = panel.querySelector(focusSelector) || panel.querySelector("button") || panel;
    focusTarget.focus?.({ preventScroll: true });
  });
}
