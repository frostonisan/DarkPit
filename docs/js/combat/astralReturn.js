// Pure projection of the healing budget onto the combat clock. No per-HP loop.
// Every due portion is retained, including the final incomplete tick.
const amountAt = (effect, index) => Math.min(effect.amount, index * effect.tickAmount);
const deadline = (effect, amount) => {
  const product = effect.durationMs * amount;
  return effect.startedAt + (Number.isFinite(product) ? product / effect.amount : effect.durationMs * (amount / effect.amount));
};

export function astralReturnDue(effect, now) {
  if (now >= effect.expiresAt) return effect.amount;
  if (now < effect.startedAt || !(effect.amount > 0)) return effect.delivered;
  let low = Math.floor(effect.delivered / effect.tickAmount);
  let high = Math.ceil(effect.amount / effect.tickAmount);
  // Binary search also terminates beyond the exact-integer range of Number.
  // Absolute deadlines match the scheduler, avoiding epoch rounding loops.
  while (low < high) {
    const middle = Math.ceil(low + (high - low) / 2);
    if (middle <= low || middle >= high) {
      if (deadline(effect, amountAt(effect, high)) <= now) low = high;
      break;
    }
    if (deadline(effect, amountAt(effect, middle)) <= now) low = middle;
    else high = middle - 1;
  }
  return Math.max(effect.delivered, amountAt(effect, low));
}

export function astralReturnNextAt(effect, now) {
  if (effect.delivered >= effect.amount) return effect.expiresAt;
  const next = Math.min(effect.amount, effect.delivered + effect.tickAmount);
  const at = deadline(effect, next);
  // At huge budgets, multiple ticks share one representable millisecond.
  // Schedule their complete due budget at the next clock instant, never at now.
  return Math.min(effect.expiresAt, at > now ? at : now + Math.max(1, Math.abs(now) * Number.EPSILON));
}
