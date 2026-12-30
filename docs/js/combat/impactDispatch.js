// All impacts, including periodic effects and summoned attacks, use the same
// resolver in vitals.js. It installs these bindings after loading its handlers.
// Direct function bindings preserve synchronous results, exceptions and ordering.
function unavailable() { throw new Error('Combat impact resolver is not initialized.'); }
export let applyDamage = unavailable;
export let applyEffect = unavailable;
export let LifeandDeath = unavailable;
export function configureImpactResolution(handlers) {
  for (const key of ['applyDamage', 'applyEffect', 'LifeandDeath']) {
    if (typeof handlers[key] !== 'function') throw new TypeError(`Missing impact handler: ${key}`);
  }
  ({ applyDamage, applyEffect, LifeandDeath } = handlers);
}
