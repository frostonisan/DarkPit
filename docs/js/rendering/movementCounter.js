// Movement counter nodes and differential updates, independent of the combat HUD.
import { setDOMText } from './displayBatch.js';
import { getStatSystemResult } from '../entities/statRead.js';
import { getEquipmentResourceCurrent } from '../items/resourceStocks.js';
import { setTimeout } from '../combat/clock.js';

function getMovementCounterState(entite) {
  const current = Math.round(Number(entite?.stats?.shift?.current) || 0);
  const max = Math.max(0, Math.round(Number(entite?.stats?.shift?.max) || 0));
  const durable = entite?.modifierStats?.durable;
  // Keep progression, but exclude equipment and temporary effects from the comparison.
  const native = entite?.baseStats ? getStatSystemResult({
    ...entite,
    modifierStats: { durable: { ...durable, stuff: { byId: {} } } },
    battleBoosts: {},
    _statSystemOverrides: undefined,
  }, 'shift') : null;
  const delta = entite?.baseStats ? max - (native?.value ?? 1) : 0;
  const extra = getEquipmentResourceCurrent(entite, 'shift')
    + Math.max(0, Number(entite?.resourceStocks?.shift?.temporary) || 0)
    + Math.max(0, Number(entite?.resourceStocks?.shift?.spell) || 0);
  return { current, max, delta, extra };
}

const movementCounterViews = new WeakMap();

export function renderMovementCounter(node, entite, state = getMovementCounterState(entite), restartAnimation = false) {
  const { current, max, delta, extra } = state;
  let text = node;
  if (node.classList.contains('movement-counter')) {
    text = node.querySelector('.counter-shift');
    if (!text) {
      text = document.createElement('span');
      text.className = 'counter-shift hu';
      node.appendChild(text);
    }
  }
  let view = movementCounterViews.get(text);
  if (!view || view.current.parentNode !== text || view.max.parentNode !== text || restartAnimation) {
    // A generated move starts a fresh bounce, including overlapping refills.
    // Other refreshes keep the text nodes instead of reconstructing the counter.
    text.innerHTML = `${text !== node ? ': ' : ''}<span class="current-shift current">${current}</span> / <span class="current-shift max">${max}</span>`;
    view = { current: text.querySelector('.current'), max: text.querySelector('.max') };
    movementCounterViews.set(text, view);
  } else {
    setDOMText(view.current, current);
    setDOMText(view.max, max);
    // The previous renderer replaced this node on every refresh, ending its bounce.
    if (view.current.classList.contains('bounce-shift')) view.current.classList.remove('bounce-shift');
  }
  const currentSpan = view.current;
  const maxSpan = view.max;
  currentSpan.classList.toggle('negative-shift', current < 0);
  currentSpan.classList.toggle('movement-reduced', delta < 0 || current < 0);
  currentSpan.classList.toggle('movement-overflow', delta >= 0 && current > max);
  currentSpan.classList.toggle('movement-buffed', delta >= 0 && current >= 0 && current <= max && (delta > 0 || extra > 0));
  maxSpan.classList.toggle('movement-reduced', delta < 0);
  maxSpan.classList.toggle('movement-buffed', delta > 0);
  node.classList.toggle('empty', current <= 0);
  node.classList.toggle('full', current >= max && max > 0);
  return currentSpan;
}

const displayedMovement = new WeakMap();

export function updateMovementDisplay(entite, { animate = true } = {}) {
  if (!entite?.id) return;

  const rawMovement = entite?.stats?.shift;
  if (!rawMovement || typeof rawMovement !== "object") return;

  const previousCurrent = Number(displayedMovement.get(rawMovement) ?? rawMovement.current);

  const current = Math.round(Number(rawMovement.current) || 0);
  const max = Math.max(0, Math.round(Number(rawMovement.max) || 0));

  const hasGeneratedMove =
    animate &&
    current > previousCurrent &&
    previousCurrent < max &&
    current <= max;

  const state = getMovementCounterState(entite);
  document
    .querySelectorAll(`[data-movement-entity-id="${entite.id}"]`)
    .forEach(el => {
      const currentSpan = renderMovementCounter(el, entite, state, hasGeneratedMove);

      if (hasGeneratedMove && currentSpan) {
        // renderMovementCounter just created this span: there is no animation
        // to cancel and no previous layout to force before its first bounce.
        currentSpan.classList.add("bounce-shift");

        setTimeout(() => {
          currentSpan.classList.remove("bounce-shift");
        }, 500);
      }

    });

  displayedMovement.set(rawMovement, current);
}

export function createMovementDisplay(entite) {
  const wrapper = document.createElement("div");
  wrapper.className = "movement-charge-display";
  wrapper.setAttribute("data-movement-entity-id", entite.id);
  renderMovementCounter(wrapper, entite);

  return wrapper;
}
