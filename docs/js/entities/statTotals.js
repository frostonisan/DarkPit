// Apply evaluated stat totals while preserving spent life, armor and movement reserves.
import { capacity, getPointLimitedStatKeys, calculateStatSources } from './statFormula.js';
import { balanceData as B } from '../data/balanceData.js';
import { calculateMovementInitialCharges as D_calculateMovementInitialCharges } from './movementRules.js';

export function applyStatSystemTotals(entity, totals, inputs) {
  for (const key of getPointLimitedStatKeys()) if (Object.hasOwn(inputs, key)) totals[key] = capacity(inputs[key]);
  for (const row of calculateStatSources(inputs).values()) {
    // Regeneration is optional: keep absent sources absent in stored entities.
    // The live model still returns zero, including after removing the last source.
    if (row.key === 'hpBattleRegen' && !row.present) { delete totals[row.key]; continue; }
    if (row.key !== 'shift' && (row.critical || row.ratioPercent || row.vitalityRegen || row.bloodExecution || ['resilienceTotal', 'equilibreBalancedAttackChance', 'controlledSpeed'].includes(row.key))) { totals[row.key] = row.value; continue; }
    if (!row.present) {
      if (row.key === 'shift') {
        const current = Number(entity.stats?.shift?.current ?? totals.shift?.current) || 0;
        // A hard-reset admin entity stays blank until an explicit source is added.
        // Keep existing stock when a source disappears, just like ordinary pools.
        totals.shift = entity.adminZeroBaseline ? { current, max: 0 } : { current, max: 1, baseDefault: true };
        continue;
      }
      const preview = entity.modifierStats?.preview?.statLeveled;
      if (preview && [row.key, `${row.key}Plus`, row.origin].some(key => Object.hasOwn(preview, key))) {
        if (row.key === 'dayHpRegen') totals[row.key] = B.regeneration.vitalityDayHp.minTotalBaseAmount;
        else if (row.key === 'armor') {
          const stuffMax = totals.armor?.stuffMax || 0;
          totals.armor = { ...totals.armor, max: 0, current: Math.min(totals.armor?.current || 0, stuffMax),
            totalMax: stuffMax, externalMax: 0, robustnessMax: 0, regenMax: 0 };
        } else if (row.key === 'extraLife') totals.extraLife = { current: 0, max: 0 };
        else if (row.key === 'shift') totals.shift = { current: Number(entity.stats?.shift?.current) || 0, max: 1, baseDefault: true };
        else if (row.key === 'HP') totals.HP = { current: Math.min(totals.HP?.current || 0, 1), max: 1 };
        else totals[row.key] = 0;
      }
      continue;
    }
    if (['HP', 'armor', 'extraLife', 'shift'].includes(row.key)) {
      const previous = totals[row.key];
      const max = row.key === 'HP' ? Math.max(1, row.value) : row.value;
      const owned = entity.stats?.[row.key];
      const initial = entity.baseStats?.[row.key];
      // The preview has already applied the armor granted by the proposed level-up.
      const current = row.key === 'armor' && previous && typeof previous === 'object' ? previous.current
        : owned && typeof owned === 'object' ? owned.current
        : row.key === 'shift' ? D_calculateMovementInitialCharges(entity, inputs, row)
        : initial && typeof initial === 'object' && initial.current != null ? initial.current : max;
      const remaining = row.key === 'shift' ? Number(current) || 0 : Math.min(capacity(current), max);
      totals[row.key] = previous && typeof previous === 'object'
        ? { ...previous, max, current: remaining }
        : { max, current: remaining };
      if (row.key === 'shift') delete totals.shift.baseDefault;
      if (row.key === 'armor' && previous?.totalMax != null) {
        const robustnessMax = row.umbra > 0 ? Math.max(0, Math.round(row.generated + row.umbraFlat)) : 0;
        Object.assign(totals.armor, { max: robustnessMax, robustnessMax, regenMax: robustnessMax,
          externalMax: max - robustnessMax, totalMax: max + (previous.stuffMax || 0), current: previous.current });
      }
    } else totals[row.key] = row.value;
  }
  const velocity = calculateStatSources(inputs, 'velocity');
  if (velocity.present) totals.speed = globalThis.umbraProgression.velocityTiming(velocity.value, capacity(inputs.speed) || 1000).adjustedSpeed;
  return totals;
}
