import { resetAttackBar, updateAttackBarFromRemaining, beginRecoveryBar } from '../rendering/timers.js';
import { advanceCombatTimerState } from './timerState.js';
import {
  getMovementElapsed, getPhaseElapsed, isEntityActionPaused, isEntityMovementBlocked,
  recordSpectralTimingDelay,
} from './control.js';
import { combatNow, combatDelay } from './timeline.js';
import { updateTimerDisplay } from '../rendering/hud.js';
import { animateRecuperation } from '../rendering/animations.js';

function shouldUpdateAttackBar(phase) {
  // ✅ uniquement pendant la PREPARATION
  return phase === "preparationTime";
}

export async function runPhaseTimer(attacker, phase, duration, { canContinue = null } = {}) {
  const movementOrder = Boolean(attacker.orderPhase);
  const elapsed = movementOrder ? getMovementElapsed : (entity, from, to) => getPhaseElapsed(entity, from, to, phase);
  const blocked = movementOrder ? isEntityMovementBlocked : isEntityActionPaused;
  const saved = attacker._resumePhaseTimer?.phase === phase ? attacker._resumePhaseTimer : null;
  if (saved) delete attacker._resumePhaseTimer;
  const dur = saved?.duration ?? Math.max(1, Number(duration) || 1);
  let endTime = saved?.endTime ?? combatNow() + dur;
  let lastTick = saved?.lastTick ?? combatNow();
  const state = attacker._phaseTimer = { phase, duration: dur, endTime, lastTick, nextAt: saved?.nextAt, recoils: saved?.recoils || [],
    ...(saved?.spectralDelayUntil ? { spectralDelayUntil: saved.spectralDelayUntil } : {}) };
  const interrupted = () => attacker._phaseTimer !== state || (canContinue && !canContinue()) || attacker.isDEAD
    || attacker.statut?.includes('dead') || Number(attacker.stats?.HP?.current) <= 0 || attacker.battleStopped;
  if (interrupted()) return false;

  // console.log(`Timer started for phase: ${phase}, duration: ${dur}ms`);

  // ✅ Initialisation propre du remaining dès le début
  attacker[phase] = Math.max(0, endTime - combatNow());
  updateTimerDisplay(attacker, advanceCombatTimerState(attacker));

  // ✅ Barre: reset + premier affichage UNIQUEMENT si PREPARATION
  if (shouldUpdateAttackBar(phase)) {
    if (!saved) resetAttackBar(attacker);
    updateAttackBarFromRemaining(attacker, phase, dur);
  }

  while (true) {
    if (interrupted()) return false;
    const now = combatNow();
    let cursor = lastTick;
    for (const recoil of state.recoils.splice(0)) {
      const at = Math.max(cursor, Math.min(now, recoil.at));
      endTime += at - cursor - elapsed(attacker, cursor, at);
      const beforeRecoil = endTime;
      endTime = Math.min(at + dur, endTime + dur * recoil.percent / 100);
      if (recoil.spectral) recordSpectralTimingDelay(state, endTime - beforeRecoil, now);
      cursor = at;
    }
    endTime += now - cursor - elapsed(attacker, cursor, now);
    state.endTime = endTime; state.lastTick = lastTick = now;
    if (now >= endTime && !blocked(attacker, now)) break;

    // ✅ Update remaining AVANT le delay (évite le “préremplissage”)
    attacker[phase] = Math.max(0, endTime - combatNow());
    updateTimerDisplay(attacker, advanceCombatTimerState(attacker));

    // ✅ Barre: UNIQUEMENT si PREPARATION
    if (shouldUpdateAttackBar(phase)) {
      updateAttackBarFromRemaining(attacker, phase, dur);
    }

    state.nextAt = state.nextAt > combatNow() ? state.nextAt : Math.max(combatNow() + 1, Math.min(endTime, combatNow() + 50));
    await combatDelay(Math.max(0, state.nextAt - combatNow()));
    state.nextAt = null;
  }

  // Fin
  if (interrupted()) return false;
  if (attacker._phaseTimer === state) delete attacker._phaseTimer;
  attacker[phase] = (phase === "speedTimer") ? attacker.baseSpeedTimer : 0;
  // console.log(`Timer for phase: ${phase} has finished.`);
  updateTimerDisplay(attacker, advanceCombatTimerState(attacker));

  return;
}

export async function runEntityRecovery(attacker, duration, {
  canContinue = null,
  source = 'attack',
} = {}) {
  const recoveryDuration = Math.max(1, Number(duration) || 1);
  const isTargetSearchRecovery = source === 'target-search';

  attacker.currentPhase = isTargetSearchRecovery
    ? 'target-search-recovery'
    : 'attack_5';
  attacker.maxRecoveryTime = recoveryDuration;
  attacker.recoveryTime = recoveryDuration;
  if (isTargetSearchRecovery) {
    attacker.speedTimer = 0;
    attacker.preparationTime = 0;
    attacker.executionTime = 0;
    attacker.isATBFull = false;
  }

  const clearRecoveryBar = beginRecoveryBar(attacker, isTargetSearchRecovery);
  updateTimerDisplay(attacker, advanceCombatTimerState(attacker));

  const stopRecoveryAnimation = animateRecuperation(attacker, isTargetSearchRecovery ? null : attacker.currentAttack || null);
  const recovery = runPhaseTimer(attacker, 'recoveryTime', recoveryDuration, { canContinue });
  const phaseState = attacker._phaseTimer;
  try {
    const completed = await recovery;
    return completed !== false;
  } finally {
    stopRecoveryAnimation?.();
    if ((!canContinue || canContinue()) && (!attacker._phaseTimer || attacker._phaseTimer === phaseState)) {
      attacker.recoveryTime = 0;
      clearRecoveryBar();
      updateTimerDisplay(attacker, advanceCombatTimerState(attacker));
    }
  }
}
