import { entites } from '../entities/battleRoster.js';
import { isAdminMode } from '../storage/playerState.js';
import { isCombatInteractionBlocked } from '../combat/clock.js';
import { endDragHelperCleanup } from './drag.js';
import { ensureGameShell, overlayPoint, overlayRect } from './viewport.js';

const DRAG_DISTANCE = 4;
let gesture = null;
let suppressClickUntil = 0;
// Binding may be requested through the cyclic UI graph before evaluation reaches here.
var bound;

function sendDrag(type, target, current) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperties(event, {
    dataTransfer: { value: current.transfer },
    clientX: { value: current.x }, clientY: { value: current.y },
  });
  return target.dispatchEvent(event);
}

function transferFor(box) {
  // Mobile browsers need the payload, not native HTML drag support.
  const values = new Map(box ? [['text/plain', box.id]] : []);
  const normalize = type => type === 'text' ? 'text/plain' : type;
  return { getData: type => values.get(normalize(type)) || '',
    setData: (type, value) => values.set(normalize(type), String(value)),
    clearData: type => type ? values.delete(normalize(type)) : values.clear(),
    get types() { return [...values.keys()]; }, setDragImage() {},
    effectAllowed: 'all', dropEffect: 'none' };
}

function canDrag(box, sprite) {
  if (!sprite.isConnected || !sprite.draggable || isCombatInteractionBlocked()) return false;
  if (!box) return true; // Item/shop handlers retain ownership of eligibility.
  const entity = entites.find(e => String(e.id) === box.id.slice('Box_Entite_'.length));
  return entity && sprite.draggable && !entity.isDEAD && !entity.statut?.includes('dead')
    && !isCombatInteractionBlocked()
    && (entity.side === 'A' || isAdminMode() && window.levelRunning === 'admin');
}

function createPreview(current) {
  const source = current.box ? current.sprite.querySelector('canvas') : current.sprite;
  if (!source) return;
  const host = ensureGameShell();
  const rect = overlayRect(host, source), start = overlayPoint(host, current.startX, current.startY);
  const preview = document.createElement('div');
  preview.className = 'touch-entity-drag-preview';
  preview.setAttribute('aria-hidden', 'true');
  const copy = source.cloneNode(true);
  for (const node of [copy, ...copy.querySelectorAll('[id], [draggable]')]) {
    node.removeAttribute('id'); node.setAttribute('draggable', 'false');
  }
  if (source instanceof HTMLCanvasElement) copy.getContext('2d').drawImage(source, 0, 0);
  copy.style.cssText = 'width:100%;height:100%;margin:0;transform:none;';
  preview.append(copy);
  preview.style.width = `${rect.width}px`;
  preview.style.height = `${rect.height}px`;
  current.host = host;
  current.offsetX = start.x - rect.left;
  current.offsetY = start.y - rect.top;
  current.preview = preview;
  host.append(preview);
}

function paintDrag(current) {
  current.frame = null;
  if (gesture !== current || !current.active) return;
  if (!canDrag(current.box, current.sprite)) { cancelTouchDrag(); return; }
  if (current.preview) {
    const point = overlayPoint(current.host, current.x, current.y);
    current.preview.style.transform = `translate3d(${point.x - current.offsetX}px, ${point.y - current.offsetY}px, 0)`;
  }
  // One hit test per rendered frame, not one per incoming touchmove.
  const target = document.elementFromPoint(current.x, current.y);
  const hovered = current.box ? target?.closest('.hex') : target;
  if (hovered !== current.hovered) {
    if (current.hovered) sendDrag('dragleave', current.hovered, current);
    current.hovered = hovered;
    if (hovered) sendDrag('dragenter', hovered, current);
  }
  current.acceptsDrop = !sendDrag('dragover', hovered || document.body, current);
}

function finishGesture(drop = false) {
  const current = gesture;
  if (!current) return;
  if (current.finishing) return;
  current.finishing = true;
  if (current.frame !== null) window.cancelAnimationFrame(current.frame);
  try {
    if (current.active) {
      // Resolve the final finger position even if RAF has not painted it yet.
      if (drop && current.moved && canDrag(current.box, current.sprite)) {
        paintDrag(current);
        if (current.hovered && (current.box || current.acceptsDrop) && gesture === current) sendDrag('drop', current.hovered, current);
      }
      if (current.hovered) sendDrag('dragleave', current.hovered, current);
      // The drop may remove/rebuild its source; its own cleanup still runs.
      sendDrag('dragend', current.sprite, current);
      if (current.moved || !drop) suppressClickUntil = Date.now() + 600;
    }
  } finally {
    gesture = null;
    current.preview?.remove();
    if (current.active && !current.sprite.isConnected) endDragHelperCleanup();
    if (current.sprite.hasPointerCapture?.(current.pointerId)) current.sprite.releasePointerCapture(current.pointerId);
  }
}

export function cancelTouchDrag() { finishGesture(false); }

function startTouchDrag(current) {
  current.active = true;
  if (!sendDrag('dragstart', current.sprite, current)) { cancelTouchDrag(); return; }
  createPreview(current);
  paintDrag(current);
}

export function bindTouchDrag() {
  if (bound) return;
  bound = true;
  document.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch') return;
    if (gesture) { cancelTouchDrag(); return; }
    if (event.isPrimary === false || event.target.closest('button:not(.reinforcement-slot), input, select, textarea, a')) return;
    const item = event.target.closest('[draggable="true"]');
    const box = item?.matches('.inventory-item-icon') ? null : event.target.closest('#hexGrid [id^="Box_Entite_"]');
    const sprite = box ? box.querySelector('.sprite') : item;
    if (!sprite || !canDrag(box, sprite)) return;
    // Pick up on contact; releasing without a slide still reaches the click UI.
    event.stopPropagation();
    const current = { box, sprite, origin: box ? box.closest('.hex') : sprite.parentElement, pointerId: event.pointerId,
      startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY,
      active: false, moved: false, frame: null, hovered: null, transfer: transferFor(box) };
    gesture = current;
    try { sprite.setPointerCapture(event.pointerId); } catch { /* Detached/test pointer. */ }
    // Dans la sacoche en préparation, un toucher seul consulte la fiche.
    if (!sprite.closest('.battle-satchel--combat[data-preview]')) startTouchDrag(current);
  }, true);

  document.addEventListener('pointermove', event => {
    const current = gesture;
    if (!current || event.pointerId !== current.pointerId) return;
    current.x = event.clientX; current.y = event.clientY;
    current.moved ||= Math.hypot(current.x - current.startX, current.y - current.startY) >= DRAG_DISTANCE;
    if (!current.moved) return;
    event.preventDefault();
    if (!current.active) return startTouchDrag(current);
    if (current.frame === null) current.frame = window.requestAnimationFrame(() => paintDrag(current));
  }, { capture: true, passive: false });
  document.addEventListener('pointerup', event => {
    if (event.pointerId !== gesture?.pointerId) return;
    gesture.x = event.clientX; gesture.y = event.clientY;
    gesture.moved ||= Math.hypot(gesture.x - gesture.startX, gesture.y - gesture.startY) >= DRAG_DISTANCE;
    finishGesture(true);
  }, true);
  for (const type of ['pointercancel', 'lostpointercapture']) {
    document.addEventListener(type, event => {
      if (event.pointerId === gesture?.pointerId) cancelTouchDrag();
    }, true);
  }
  for (const type of ['click', 'dblclick', 'contextmenu']) {
    document.addEventListener(type, event => {
      if (Date.now() < suppressClickUntil || type === 'contextmenu' && gesture) {
        event.preventDefault(); event.stopImmediatePropagation();
      }
    }, true);
  }
  window.addEventListener('blur', cancelTouchDrag);
  window.addEventListener('resize', cancelTouchDrag);
  window.addEventListener('gameViewportChanged', cancelTouchDrag);
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelTouchDrag(); });
}
