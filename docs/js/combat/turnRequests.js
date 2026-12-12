// Turn scheduling belongs to loop.js. Effects and orders request that scheduler
// through these bindings, without importing its attack execution dependencies.
// Installation replaces three functions once; no queue, timer or retained entity.
function unavailable() { throw new Error('Combat turn scheduler is not initialized.'); }
export let entiteTurn = unavailable;
export let entiteCamp = unavailable;
export let settleSideCombatTurns = unavailable;
export function configureTurnScheduler(handlers) {
  for (const key of ['entiteTurn', 'entiteCamp', 'settleSideCombatTurns']) {
    if (typeof handlers[key] !== 'function') throw new TypeError(`Missing turn handler: ${key}`);
  }
  ({ entiteTurn, entiteCamp, settleSideCombatTurns } = handlers);
}
