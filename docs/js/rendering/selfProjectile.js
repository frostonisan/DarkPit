// Logical board pixels, combat milliseconds. Only the flight owns this pose.
// It is captured with projectile.visual, including the two stages of guidance.
export function createSelfArc(x, y, duration) {
  return {
    x, y, leadX: x, leadY: y, elapsed: 0, tail: 0,
    height: Math.max(0, Math.min(180, duration / 30, y - 32)),
  };
}

// Two cascaded first-order filters integrated over the actual time step.
// The remaining-time term brings the anchor to its target at the scheduled
// impact. A stationary caster needs no interpolation or geometry reads here.
export function advanceSelfArc(arc, elapsed, duration, targetX, targetY) {
  const t = Math.min(duration, Math.max(arc.elapsed, elapsed));
  if (t >= duration) {
    arc.x = arc.leadX = targetX;
    arc.y = arc.leadY = targetY;
  } else if (t > arc.elapsed && (arc.x !== targetX || arc.y !== targetY
      || arc.leadX !== targetX || arc.leadY !== targetY)) {
    const remaining = duration - arc.elapsed;
    arc.response ??= Math.min(1600, remaining / 3);
    const z = (t - arc.elapsed) / arc.response + 2 * Math.log(remaining / (duration - t));
    const decay = Math.exp(-z);
    arc.x = targetX + (arc.x - targetX + (arc.leadX - targetX) * z) * decay;
    arc.y = targetY + (arc.y - targetY + (arc.leadY - targetY) * z) * decay;
    arc.leadX = targetX + (arc.leadX - targetX) * decay;
    arc.leadY = targetY + (arc.leadY - targetY) * decay;
  }
  arc.elapsed = t;
  const progress = t / duration;
  // Both natures share the same parabola, including the turn at half time.
  return 4 * Math.max(0, Math.min(arc.height, arc.y - 32)) * progress * (1 - progress);
}
