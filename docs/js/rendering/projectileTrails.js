import { requestAnimationFrame, cancelAnimationFrame, registerCombatState, clockNow, removeCombatVisualAfter } from '../combat/clock.js';

const trails = new Set();
// Reuse only the inert sheet element, never a flight, callback, or impact.
// One large volley at most. Clearing the scene releases even detached nodes.
const sparePoses = [];
const MAX_SPARE_POSES = 80;
let pending = new Set(), frame = null;

// Heads and their attached trails share one RAF callback for the projectile
// group. No independent animation clock; idle = zero.
export function scheduleProjectileFrame(callback) {
  pending.add(callback);
  if (frame !== null) return;
  frame = requestAnimationFrame((now, stamp) => {
    frame = null;
    const callbacks = pending; pending = new Set();
    try { for (const callback of callbacks) void callback(now, stamp); }
    finally { flushProjectileTrails(); }
  });
}

export function createProjectileTrail(node, visual) {
  const trail = { node, visual, nx: 0, ny: 1 };
  trails.add(trail); node.appendChild(visual);
  return trail;
}

export function removeProjectileTrail(trail) {
  if (!trail || !trails.delete(trail)) return;
  const visual = trail.visual;
  visual.remove();
  if (trail.sheet && trail.node.isConnected && sparePoses.length < MAX_SPARE_POSES) {
    visual.removeAttribute('style');
    visual.removeAttribute('data-combat-visual-key');
    sparePoses.push(visual);
  }
}

// Twelve 304 x 128 poses followed by eight 152 x 152 impacts, all at 2x.
// The level loader owns the shared image. A flight owns just its current pose.
export function createNatureTrail(child, sheetUrl) {
  const visual = sparePoses.pop() || document.createElement('div');
  visual.className = 'nature-flight';
  visual.setAttribute('aria-hidden', 'true');
  const trail = createProjectileTrail(child, visual);
  trail.sheet = `url("${sheetUrl}")`;
  visual.style.backgroundImage = trail.sheet;
  return trail;
}

function paintNature(trail, dx, dy, elapsed, distance, curved) {
  const style = trail.visual.style;
  // The saved combat pose supplies elapsed time, including on the first frame after reload.
  const row = Math.floor(Math.max(0, elapsed) / 36) % 12;
  if (row !== trail.row) {
    trail.row = row;
    style.backgroundPositionY = `${-64 * row}px`;
  }
  const scale = Math.min(1, .32 + elapsed / 94);
  const x = dx * scale, y = dy * scale;
  if (trail.x !== x || trail.y !== y) {
    trail.x = x; trail.y = y;
    // The sheet bends down behind the tip. Mirror leftward arcs across
    // the vertical axis, keeping the tangent and the head anchor intact.
    const mirror = curved && x < 0;
    style.transform = `matrix(${x},${y},${mirror ? y : -y},${mirror ? -x : x},0,0)`;
  }
  // Reveal from the head, keeping the baked bend gentle even for very short shots.
  const length = Math.min(98, Math.max(2, distance - 16));
  if (trail.length === length) return;
  if (length === 98 || trail.length === 98) trail.visual.classList.toggle('full-tail', length === 98);
  trail.length = length;
  // Keep the reveal state identical when pause restores a fully extended shot.
  const span = curved ? Math.sqrt(98 * length) : 98;
  style.setProperty('--tail-scale', length / span);
  if (curved) style.setProperty('--tail-clip', length === 98 ? 'none' : `inset(0 0 0 ${98 - span}px)`);
}

const impactFrames = Array.from({ length: 8 }, (_, i) => ({
  backgroundPosition: `${-(i % 2) * 76}px ${-768 - Math.floor(i / 2) * 76}px`,
  offset: i / 8, easing: 'steps(1, end)',
}));

export function showNatureImpact(trail, parent) {
  const impact = document.createElement('div');
  impact.className = 'projectile-impacte nature-impact';
  impact.style.backgroundImage = trail.sheet;
  impact.style.transform = parent.style.transform;
  parent.after(impact);
  // Independent expiry lets the original hit callback settle at its normal time.
  // Combat pause snapshots the WAAPI pose and the remaining removal timer.
  impact.animate(impactFrames, { duration: 240, fill: 'forwards' });
  removeCombatVisualAfter(impact, 240);
}

function orientTrail(trail, dx, dy, length) {
  trail.nx = -dy; trail.ny = dx;
  const stretch = length / 96;
  const transform = `matrix(${dx * stretch}, ${dy * stretch}, ${-dy}, ${dx}, 0, 0)`;
  if (trail.transform !== transform) trail.visual.style.transform = trail.transform = transform;
  const opacity = length > .1 ? '0.84' : '0';
  if (trail.opacity !== opacity) trail.visual.style.opacity = trail.opacity = opacity;
}

export function updateMagicTrail(trail, dx, dy, distance, elapsed) {
  if (trail.sheet) paintNature(trail, dx, dy, elapsed, distance, false);
  else orientTrail(trail, dx, dy, Math.min(96, distance));
}

export function updatePhysicalTrail(trail, curve, endX, endY, progress, duration, distance, elapsed) {
  const dx = endX - curve.x;
  const dy = endY - curve.y - 4 * curve.height * (1 - 2 * progress);
  const speed = Math.hypot(dx, dy) || 1;
  if (trail.sheet) {
    paintNature(trail, dx / speed, dy / speed, elapsed, distance * progress, true);
  } else {
    const span = Math.min(progress, 112 / distance, 180 / duration);
    orientTrail(trail, dx / speed, dy / speed, Math.min(112, speed * span));
  }
}

export function flushProjectileTrails() {
  for (const trail of trails) if (!trail.node.isConnected) removeProjectileTrail(trail);
}

export function clearProjectileTrails() {
  sparePoses.length = 0;
  for (const trail of trails) trail.visual.remove();
  trails.clear();
}

// Called after the owner invalidates/removes the old flight DOM. Settle those
// cancelled visual promises now, before StopGame clears the combat clock.
export function cancelProjectileFrames() {
  if (frame !== null) cancelAnimationFrame(frame);
  frame = null;
  const callbacks = pending; pending = new Set();
  for (const callback of callbacks) void callback(clockNow(), 0);
}

registerCombatState('projectile-trails', () => null, () => {
  if (frame !== null) cancelAnimationFrame(frame);
  frame = null; pending.clear(); clearProjectileTrails();
});
