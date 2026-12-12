// Live stat reads from entity inputs. Snapshot lifetime is owned by statReadContext.
import { capacity, getUmbraStatKeys, readPointLimitedKeys, calculateStatSources } from './statFormula.js';
import { STAT_SYSTEM_ORIGINS, STAT_POINT_INPUTS } from '../data/statSources.js';
import { getStatSystemInputs as E_getStatSystemInputs } from './statInputs.js';
import { readStatSnapshotEntry } from './statReadContext.js';

function statDisplayRead(entity) {
  return readStatSnapshotEntry(entity, E_getStatSystemInputs);
}

export function getDirectingStatResult(entity, key) {
  if (!entity?.baseStats || entity._statSystemFormula
    || (!getUmbraStatKeys().has(key) && !readPointLimitedKeys().has(key))) return null;
  const inputs = statDisplayRead(entity)?.inputs || E_getStatSystemInputs(entity);
  if (!Object.hasOwn(inputs, key)) return null;
  return { ...inputs[STAT_POINT_INPUTS]?.[key], value: capacity(inputs[key]) };
}

export function getEntityVelocityTiming(entity) {
  if (!entity?.baseStats || entity._statSystemFormula) return null;
  const inputs = statDisplayRead(entity)?.inputs || E_getStatSystemInputs(entity);
  const velocity = calculateStatSources(inputs, 'velocity');
  if (!velocity.present) return null;
  const base = E_getStatSystemInputs(entity, { combat: false });
  // Flat/percentage combat speed modifiers still apply after Vélocité in getSafe.
  return globalThis.umbraProgression.velocityTiming(velocity.value, capacity(base.speed) || 1000);
}

export function getStatSystemResult(entity, key) {
  if (!entity?.baseStats || entity._statSystemFormula || !STAT_SYSTEM_ORIGINS[key]) return null;
  const cached = statDisplayRead(entity);
  if (cached?.results.has(key)) return cached.results.get(key);
  const row = calculateStatSources(cached?.inputs || E_getStatSystemInputs(entity), key);
  const preview = entity.modifierStats?.preview?.statLeveled;
  const changed = preview && [key, `${key}Plus`, row.origin].some(source => Object.hasOwn(preview, source));
  const result = row.critical || row.ratioPercent || row.vitalityRegen || row.bloodExecution || row.present || (changed && key !== 'dayHpRegen') ? row : null;
  cached?.results.set(key, result);
  return result;
}

export { statDisplayRead };
