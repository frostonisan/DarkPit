import {
  astralStates, astralTasks, astralAlive, syncAstralityClock, isAstralReturnActive, indestructibilityCooldowns,
  indestructibilityTasks, syncIndestructibilityCooldown, esoterismCooldowns, esoterismTasks,
  syncEsoterismCooldown, transcendentalCooldowns, transcendentalTasks, syncTranscendentalCooldown,
} from './passiveState.js';
import { astralReturnDue, astralReturnNextAt } from './astralReturn.js';
import { updateHealthBar } from '../rendering/vitalFeedback.js';
import { registerCombatState, combatData } from './clock.js';
import { combatNow as clockNow, scheduleCombatTask, cancelCombatTask } from './timeline.js';
import { entites } from '../entities/battleRoster.js';
import { updateTotalHealCounter } from '../rendering/hud.js';
import { setEntityEffectView, removeEntityEffectView } from '../ui/effectViews.js';
import { isEntityAsleep, canEntityProc } from './control.js';
import { saveEntityHPToStorage } from '../storage/entityStorage.js';
import { recordEntityCombatProc, recordEntityHealingReceived } from '../storage/combatLedger.js';
import { gameStarted, isBattleFinished } from './battleState.js';
import { getSafe } from '../entities/statAccess.js';
import { EffectMessage, showHealingFeedback } from '../rendering/effectFeedback.js';

export function getAstralityRuntime(entity) { return syncAstralityClock(entity); }

export function startAstralCooldown(entity) {
  const { seconds } = globalThis.umbraProgression.astralCooldownDetails(getSafe(entity, 'astrality', 0), getSafe(entity, 'agility', 0), undefined, globalThis.umbraProgression.getUmbraThreshold(entity));
  if (!(seconds > 0) || !Number.isFinite(seconds)) return;
  const state = syncAstralityClock(entity) || {};
  state.survivalReadyAt = clockNow() + seconds * 1000;
  astralStates.set(entity, state); armAstrality(entity);
}

function astralReturnView(entity, active) {
  document.querySelectorAll(`.health-bar[data-entity-id="${entity.id}"]`).forEach(bar => {
    bar.classList.toggle('astral-return-active', active);
  });
}

function astralView(entity, state) {
  syncAstralityClock(entity);
  astralReturnView(entity, (state.return?.expiresAt || 0) > clockNow());
  const active = (state.body?.expiresAt || 0) > clockNow();
  const sprite = document.getElementById(`spriteContainer_${entity.id}`);
  sprite?.classList.toggle('astral-body-active', active);
  if (sprite && active) sprite.style.setProperty('--astral-opacity', String(globalThis.umbraProgression.astrality.astralBody.opacity));
  for (const [kind, label] of [['body', 'Corps astral'], ['return', 'Retour astral']]) {
    const effect = state[kind], key = `${entity.id}-astral-${kind}`;
    if (!effect || effect.expiresAt <= clockNow()) { removeEntityEffectView(key); continue; }
    setEntityEffectView(entity, key, { kind: kind === 'body' ? 'astralBody' : 'astralReturn', label,
      stat: 'astrality', type: 'passive', endAt: () => {
        syncAstralityClock(entity);
        return effect.expiresAt;
      },
      read: () => ({ html: kind === 'body'
        ? 'Les attaques magiques pures hostiles ratent : dégâts et malus annulés.'
        : `Restauration : ${effect.delivered} / ${effect.amount} HP distribués. Survie fatale indisponible jusqu’à la fin de l’effet.` }) });
  }
}

function armAstrality(entity) {
  cancelCombatTask(astralTasks.get(entity)); astralTasks.delete(entity);
  const state = syncAstralityClock(entity); if (!state) return;
  if (isEntityAsleep(entity)) {
    const now = clockNow();
    const wakeAt = Math.max(now, ...(entity.controlIntervals?.sommeil || [])
      .filter(interval => interval.start <= now && interval.end > now).map(interval => interval.end));
    const next = Math.min(wakeAt, state.body?.expiresAt ?? Infinity);
    astralTasks.set(entity, scheduleCombatTask(() => tickAstrality(entity), Math.max(0, next - now)));
    return;
  }
  const returning = state.return;
  const healAt = returning ? astralReturnNextAt(returning, clockNow()) : undefined;
  const next = Math.min(state.body?.expiresAt ?? state.nextCheckAt ?? Infinity, healAt ?? Infinity, state.survivalReadyAt ?? Infinity);
  if (Number.isFinite(next)) astralTasks.set(entity, scheduleCombatTask(() => tickAstrality(entity), Math.max(0, next - clockNow())));
}

function tickAstrality(entity) {
  astralTasks.delete(entity);
  const state = syncAstralityClock(entity);
  if (!state) return;
  if (!astralAlive(entity) || isBattleFinished()) { clearAstralityEffects(entity); return; }
  const now = clockNow(), P = globalThis.umbraProgression;
  if (state.body && now >= state.body.expiresAt) {
    delete state.body;
    state.nextCheckAt = now + P.astrality.astralBody.checkSeconds * 1000;
  }
  if (isEntityAsleep(entity)) { astralView(entity, state); armAstrality(entity); return; }
  if (now >= state.survivalReadyAt) delete state.survivalReadyAt;
  const returning = state.return;
  if (returning) {
    const due = astralReturnDue(returning, now);
    const portion = Math.max(0, due - returning.delivered);
    returning.delivered += portion;
    const actual = Math.max(0, Math.min(portion, entity.stats.HP.max - entity.stats.HP.current));
    if (actual > 0) {
      entity.stats.HP.current += actual;
      entity.totalHeal = (Number(entity.totalHeal) || 0) + actual;
      recordEntityHealingReceived(entity, actual);
      saveEntityHPToStorage(entity); updateTotalHealCounter(entity.id, entity.totalHeal);
      updateHealthBar(entity.stats.HP.current, entity.stats.HP.max, entity.stats.armor?.current || 0, entity.stats.armor?.max || 0, entity.id, entity.stats.HP.uncorruptedMax || 0);
      showHealingFeedback(entity, actual);
    }
    if (now >= returning.expiresAt) delete state.return;
  }
  if (!state.body && now >= state.nextCheckAt) {
    const points = Number(getSafe(entity, 'astrality', 0)) || 0;
    const body = P.astralBodyDetails(points, getSafe(entity, 'intelligence', 0), undefined, P.getUmbraThreshold(entity));
    if (canEntityProc(entity) && points > 0 && Math.random() * 100 < body.value) {
      state.body = { startedAt: now, expiresAt: now + body.seconds * 1000 };
      delete state.nextCheckAt;
      recordEntityCombatProc(entity, 'astralBody');
      EffectMessage(entity, 'Corps astral !');
    } else state.nextCheckAt = now + P.astrality.astralBody.checkSeconds * 1000;
  }
  if (!state.return && !state.body && state.nextCheckAt == null && state.survivalReadyAt == null) {
    clearAstralityEffects(entity); return;
  }
  astralView(entity, state); armAstrality(entity);
}

export function ensureAstralityEffects(entity) {
  if (!gameStarted || !astralAlive(entity) || isBattleFinished()
    || !(Number(getSafe(entity, 'astrality', 0)) > 0)) return;
  const state = syncAstralityClock(entity) || {};
  if (state.body || state.nextCheckAt != null) return;
  state.nextCheckAt = clockNow() + globalThis.umbraProgression.astrality.astralBody.checkSeconds * 1000;
  astralStates.set(entity, state);
  armAstrality(entity);
}

export function startAstralReturn(entity) {
  if (!canEntityProc(entity)) return false;
  const P = globalThis.umbraProgression;
  const result = P.astralReturnDetails(getSafe(entity, 'astrality', 0), getSafe(entity, 'strength', 0), entity.stats?.HP?.max, getSafe(entity, 'agility', 0), undefined, P.getUmbraThreshold(entity));
  if (!(result.points > 0) || !(result.seconds > 0) || isAstralReturnActive(entity)) return false;
  const state = syncAstralityClock(entity) || {};
  if (!state.body && state.nextCheckAt == null) state.nextCheckAt = clockNow() + P.astrality.astralBody.checkSeconds * 1000;
  recordEntityCombatProc(entity, 'astralReturn');
  const now = clockNow();
  state.survivalReadyAt = now + result.seconds * 1000;
  state.return = { startedAt: now, expiresAt: state.survivalReadyAt,
    durationMs: result.seconds * 1000, amount: result.amount, delivered: 0, tickAmount: result.tickAmount };
  astralStates.set(entity, state); astralView(entity, state); armAstrality(entity);
  return true;
}

export function clearAstralityEffects(entity = null) {
  for (const [target] of astralStates) if (!entity || target === entity) {
    cancelCombatTask(astralTasks.get(target)); astralTasks.delete(target); astralStates.delete(target);
    document.getElementById(`spriteContainer_${target.id}`)?.classList.remove('astral-body-active');
    astralReturnView(target, false);
    removeEntityEffectView(`${target.id}-astral-body`); removeEntityEffectView(`${target.id}-astral-return`);
  }
}

registerCombatState('astrality', () => [...astralStates].map(([entity, state]) => ({ entity: entity.id, state: combatData(state) })),
  (saved, { entities }) => {
    clearAstralityEffects();
    for (const entry of saved) {
      const entity = entities.find(candidate => String(candidate.id) === String(entry.entity));
      if (!astralAlive(entity)) continue;
      astralStates.set(entity, entry.state); astralView(entity, entry.state); armAstrality(entity);
    }
  });

window.addEventListener('battleStarted', () => { clearAstralityEffects(); clearTranscendentalCooldown(); clearIndestructibilityCooldown(); clearEsoterismCooldown(); entites.forEach(ensureAstralityEffects); });

function armIndestructibilityCooldown(entity) {
  cancelCombatTask(indestructibilityTasks.get(entity)); indestructibilityTasks.delete(entity);
  const state = syncIndestructibilityCooldown(entity);
  if (!state) return;
  const now = clockNow(), sleeping = isEntityAsleep(entity);
  if (!astralAlive(entity) || (!sleeping && state.expiresAt <= now)) { clearIndestructibilityCooldown(entity); return; }
  const next = sleeping ? Math.max(now, ...(entity.controlIntervals?.sommeil || [])
    .filter(interval => interval.start <= now && interval.end > now).map(interval => interval.end)) : state.expiresAt;
  indestructibilityTasks.set(entity, scheduleCombatTask(() => armIndestructibilityCooldown(entity), Math.max(1, next - now)));
}

function showIndestructibilityCooldown(entity) {
  setEntityEffectView(entity, `${entity.id}-indestructibility-cooldown`, {
    kind: 'indestructibilityCooldown', stat: 'indestructibilityCooldown', type: 'passive', label: 'Cooldown d’Indestructibilité',
    endAt: () => syncIndestructibilityCooldown(entity)?.expiresAt || clockNow(),
    read: () => ({ html: 'Indestructibilité totale indisponible. Peau indestructible et la régénération restent actives.' }),
  });
}

export function startIndestructibilityCooldown(entity) {
  const P = globalThis.umbraProgression;
  const points = getSafe(entity, 'indestructibility', 0);
  if (!(points > 0)) return;
  const { seconds } = P.indestructibilityCooldownDetails(points, getSafe(entity, 'strength', 0), undefined, P.getUmbraThreshold(entity));
  if (!(seconds > 0) || !Number.isFinite(seconds)) return;
  const now = clockNow();
  indestructibilityCooldowns.set(entity, { expiresAt: now + seconds * 1000, clockAt: now });
  showIndestructibilityCooldown(entity); armIndestructibilityCooldown(entity);
}

export function clearIndestructibilityCooldown(entity = null) {
  for (const [target] of indestructibilityCooldowns) if (!entity || target === entity) {
    cancelCombatTask(indestructibilityTasks.get(target)); indestructibilityTasks.delete(target);
    indestructibilityCooldowns.delete(target); removeEntityEffectView(`${target.id}-indestructibility-cooldown`);
  }
}

registerCombatState('indestructibility', () => [...indestructibilityCooldowns].map(([entity]) => ({
  entity: entity.id, state: combatData(syncIndestructibilityCooldown(entity)),
})), (saved, { entities }) => {
  clearIndestructibilityCooldown();
  for (const entry of saved) {
    const entity = entities.find(candidate => String(candidate.id) === String(entry.entity));
    if (!astralAlive(entity) || !(entry.state?.expiresAt > clockNow())) continue;
    indestructibilityCooldowns.set(entity, entry.state);
    showIndestructibilityCooldown(entity); armIndestructibilityCooldown(entity);
  }
});

function armEsoterismCooldown(entity) {
  cancelCombatTask(esoterismTasks.get(entity)); esoterismTasks.delete(entity);
  const state = syncEsoterismCooldown(entity);
  if (!state) return;
  const now = clockNow(), sleeping = isEntityAsleep(entity);
  if (!astralAlive(entity) || (!sleeping && state.expiresAt <= now)) { clearEsoterismCooldown(entity); return; }
  const next = sleeping ? Math.max(now, ...(entity.controlIntervals?.sommeil || [])
    .filter(interval => interval.start <= now && interval.end > now).map(interval => interval.end)) : state.expiresAt;
  esoterismTasks.set(entity, scheduleCombatTask(() => armEsoterismCooldown(entity), Math.max(1, next - now)));
}

function showEsoterismCooldown(entity) {
  setEntityEffectView(entity, `${entity.id}-esoterism-cooldown`, {
    kind: 'esoterismCooldown', stat: 'esoterismCooldown', type: 'passive', label: 'Cooldown d’Ésotérisme',
    endAt: () => syncEsoterismCooldown(entity)?.expiresAt || clockNow(),
    read: () => ({ html: 'Protection ésotérique indisponible contre les dégâts magiques et perçants.' }),
  });
}

export function startEsoterismCooldown(entity) {
  const P = globalThis.umbraProgression;
  const points = getSafe(entity, 'esoterism', 0);
  if (!(points > 0)) return;
  const { seconds } = P.esoterismCooldownDetails(points, getSafe(entity, 'intelligence', 0), undefined, P.getUmbraThreshold(entity));
  if (!(seconds > 0) || !Number.isFinite(seconds)) return;
  const now = clockNow();
  esoterismCooldowns.set(entity, { expiresAt: now + seconds * 1000, clockAt: now });
  showEsoterismCooldown(entity); armEsoterismCooldown(entity);
}

export function clearEsoterismCooldown(entity = null) {
  for (const [target] of esoterismCooldowns) if (!entity || target === entity) {
    cancelCombatTask(esoterismTasks.get(target)); esoterismTasks.delete(target);
    esoterismCooldowns.delete(target); removeEntityEffectView(`${target.id}-esoterism-cooldown`);
  }
}

registerCombatState('esoterism', () => [...esoterismCooldowns].map(([entity]) => ({
  entity: entity.id, state: combatData(syncEsoterismCooldown(entity)),
})), (saved, { entities }) => {
  clearEsoterismCooldown();
  for (const entry of saved) {
    const entity = entities.find(candidate => String(candidate.id) === String(entry.entity));
    if (!astralAlive(entity) || !(entry.state?.expiresAt > clockNow())) continue;
    esoterismCooldowns.set(entity, entry.state);
    showEsoterismCooldown(entity); armEsoterismCooldown(entity);
  }
});

function armTranscendentalCooldown(entity) {
  cancelCombatTask(transcendentalTasks.get(entity)); transcendentalTasks.delete(entity);
  const state = syncTranscendentalCooldown(entity);
  if (!state) return;
  const now = clockNow();
  const sleeping = isEntityAsleep(entity);
  if (!sleeping && state.expiresAt <= now) { clearTranscendentalCooldown(entity); return; }
  const next = sleeping ? Math.max(now, ...(entity.controlIntervals?.sommeil || [])
    .filter(interval => interval.start <= now && interval.end > now).map(interval => interval.end)) : state.expiresAt;
  transcendentalTasks.set(entity, scheduleCombatTask(() => armTranscendentalCooldown(entity), Math.max(1, next - now)));
}

function showTranscendentalCooldown(entity) {
  setEntityEffectView(entity, `${entity.id}-transcendental-cooldown`, {
    kind: 'transcendentalCooldown', stat: 'transcendence', type: 'passive', label: 'Cooldown transcendantal',
    endAt: () => syncTranscendentalCooldown(entity)?.expiresAt || clockNow(),
    read: () => ({ html: 'Transcendance totale indisponible. Les résurrections consomment normalement leurs vies.' }),
  });
}

export function startTranscendentalCooldown(entity) {
  const P = globalThis.umbraProgression;
  const { seconds } = P.transcendenceCooldownDetails(getSafe(entity, 'transcendence', 0),
    getSafe(entity, 'intelligence', 0), undefined, P.getUmbraThreshold(entity));
  if (!(seconds > 0) || !Number.isFinite(seconds)) return;
  const now = clockNow();
  transcendentalCooldowns.set(entity, { expiresAt: now + seconds * 1000, clockAt: now });
  showTranscendentalCooldown(entity); armTranscendentalCooldown(entity);
}

export function clearTranscendentalCooldown(entity = null) {
  for (const [target] of transcendentalCooldowns) if (!entity || target === entity) {
    cancelCombatTask(transcendentalTasks.get(target)); transcendentalTasks.delete(target);
    transcendentalCooldowns.delete(target); removeEntityEffectView(`${target.id}-transcendental-cooldown`);
  }
}

registerCombatState('transcendence', () => [...transcendentalCooldowns].map(([entity]) => ({
  entity: entity.id, state: combatData(syncTranscendentalCooldown(entity)),
})), (saved, { entities }) => {
  clearTranscendentalCooldown();
  for (const entry of saved) {
    const entity = entities.find(candidate => String(candidate.id) === String(entry.entity));
    if (!astralAlive(entity) || !(entry.state?.expiresAt > clockNow())) continue;
    transcendentalCooldowns.set(entity, entry.state);
    showTranscendentalCooldown(entity); armTranscendentalCooldown(entity);
  }
});

export { armAstrality };
