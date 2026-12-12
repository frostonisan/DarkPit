// Observable combat flags, order side and interval ownership; no application orchestration.
import { clearInterval } from './clock.js';

let orderSide = null;

export function setOrderSide(side) {
    const previousSide = orderSide;
    orderSide = side;
    if (previousSide !== side) window.dispatchEvent(new CustomEvent('combatOrderSideChanged', { detail: { previousSide, side } }));
}

export function getOrderSide() {
    return orderSide;
}

export let gameStarted = false;

export let activeIntervals = [];

export function stopAllIntervals() {
    activeIntervals.forEach(clearInterval);
    activeIntervals = []; // Réinitialisation du tableau
}

export let gameOver = false;

export let isGameOverHandled = false;

export let battleOutcome = null;

export function isBattleFinished() {
    return battleOutcome !== null || gameOver === true;
}

export { orderSide };

// Application lifecycle transitions update these live bindings synchronously.
export function updateBattleState(next) {
  if (Object.hasOwn(next, 'gameStarted')) gameStarted = next.gameStarted;
  if (Object.hasOwn(next, 'gameOver')) gameOver = next.gameOver;
  if (Object.hasOwn(next, 'isGameOverHandled')) isGameOverHandled = next.isGameOverHandled;
  if (Object.hasOwn(next, 'battleOutcome')) battleOutcome = next.battleOutcome;
}

// The application resolves rewards and stage transitions synchronously. Lower
// combat modules request this decision without loading the application.
export let checkGameOver = () => { throw new Error('Battle resolution is not initialized.'); };
export function configureBattleResolution(resolve) {
  if (typeof resolve !== 'function') throw new TypeError('Missing battle resolver.');
  checkGameOver = resolve;
}
