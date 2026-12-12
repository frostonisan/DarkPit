// Passive effect deadlines and read access. The effect executor owns scheduling and disposal.
import { combatNow as clockNow } from './timeline.js';
import { getSleepElapsed } from './control.js';
import { getSafe } from '../entities/statAccess.js';
import { getAttackNatureRules } from './attackNature.js';

const astralStates = new Map(), astralTasks = new Map();

const astralAlive = entity => entity && !entity.isDEAD && !entity.hasFled && !entity.battleStopped
  && !entity.statut?.includes('dead') && Number(entity.stats?.HP?.current) > 0;

function syncAstralityClock(entity, now = clockNow()) {
  const state = astralStates.get(entity);
  if (!state) return null;
  const sleeping = getSleepElapsed(entity, state.clockAt ?? now, now);
  state.clockAt = now;
  if (sleeping > 0) {
    for (const key of ['nextCheckAt', 'survivalReadyAt']) if (state[key] != null) state[key] += sleeping;
    // Sleep pauses healing and future procs, not an already active immunity.
    if (state.return) {
      state.return.startedAt += sleeping;
      state.return.expiresAt += sleeping;
    }
  }
  return state;
}

export function isAstralReturnActive(entity) {
  return (syncAstralityClock(entity)?.return?.expiresAt || 0) > clockNow();
}

export function astralCooldownRemaining(entity) {
  return Math.max(0, (syncAstralityClock(entity)?.survivalReadyAt || 0) - clockNow()) / 1000;
}

export function isAstralBodyActive(entity) {
  return astralAlive(entity) && Number(getSafe(entity, 'astrality', 0)) > 0
    && (syncAstralityClock(entity)?.body?.expiresAt || 0) > clockNow();
}

export function blocksAstralSpell(entity, attack) {
  return isAstralBodyActive(entity) && attack?.combatFunction === 'Attaquant'
    && !attack.natureEffectSecondary && !attack.type?.includes('alteration')
    && getAttackNatureRules(attack).key === 'blue';
}

const indestructibilityCooldowns = new Map(), indestructibilityTasks = new Map();

function syncIndestructibilityCooldown(entity) {
  const state = indestructibilityCooldowns.get(entity);
  if (!state) return null;
  const now = Math.max(state.clockAt, clockNow());
  state.expiresAt += getSleepElapsed(entity, state.clockAt, now);
  state.clockAt = now;
  return state;
}

export function indestructibilityCooldownRemaining(entity) {
  return Math.max(0, (syncIndestructibilityCooldown(entity)?.expiresAt || 0) - clockNow()) / 1000;
}

const esoterismCooldowns = new Map(), esoterismTasks = new Map();

function syncEsoterismCooldown(entity) {
  const state = esoterismCooldowns.get(entity);
  if (!state) return null;
  const now = Math.max(state.clockAt, clockNow());
  state.expiresAt += getSleepElapsed(entity, state.clockAt, now);
  state.clockAt = now;
  return state;
}

export function esoterismCooldownRemaining(entity) {
  return Math.max(0, (syncEsoterismCooldown(entity)?.expiresAt || 0) - clockNow()) / 1000;
}

const transcendentalCooldowns = new Map(), transcendentalTasks = new Map();

function syncTranscendentalCooldown(entity) {
  const state = transcendentalCooldowns.get(entity);
  if (!state) return null;
  // A late combat batch can use an earlier logical deadline than a UI read.
  // Never count a negative interval or count an already observed sleep twice.
  const now = Math.max(state.clockAt, clockNow());
  state.expiresAt += getSleepElapsed(entity, state.clockAt, now);
  state.clockAt = now;
  return state;
}

export function transcendentalCooldownRemaining(entity) {
  return Math.max(0, (syncTranscendentalCooldown(entity)?.expiresAt || 0) - clockNow()) / 1000;
}

export { astralStates, astralTasks, astralAlive, syncAstralityClock, indestructibilityCooldowns, indestructibilityTasks, syncIndestructibilityCooldown, esoterismCooldowns, esoterismTasks, syncEsoterismCooldown, transcendentalCooldowns, transcendentalTasks, syncTranscendentalCooldown };
