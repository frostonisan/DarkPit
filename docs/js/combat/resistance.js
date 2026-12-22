// Resistance and penetration resolution on evaluated entity statistics.
import { getSafe } from '../entities/statAccess.js';
import { clampPenetrationPercent } from '../entities/statMath.js';
import { getStatSystemResult } from '../entities/statRead.js';
import { balanceData } from '../data/balanceData.js';
import { piercingResistanceMultiplier } from './damageRules.js';

const toPositiveNumber = (value) => Math.max(0, Number(value) || 0);

function getResistanceConstant(override = null) {
  return override ?? globalThis.umbraProgression.getResistanceConstant('physicalResistance');
}

function calculateResistanceReductionRatio(resistanceValue, resistanceConstant = null) {
  return globalThis.umbraProgression.resistanceReductionRatio(resistanceValue,
    getResistanceConstant(resistanceConstant));
}

export function calculateResistanceReductionPercent(resistanceValue, resistanceConstant = null) {
  return calculateResistanceReductionRatio(resistanceValue, resistanceConstant) * 100;
}

export function calculatePenetrationPercent(entite, statKey, valueOverride = null) {
  const system = getStatSystemResult(entite, statKey);
  if (system) return system.value;
  const cfg = balanceData.penetration.curve;
  const penValue = Number(valueOverride ?? getSafe(entite, statKey, 0)) || 0;

  // Normal penetration is already a percentage. Umbra/+ conversion belongs
  // to the shared stat system and must not be applied a second time in combat.
  const maximum = entite && calculateResistanceBreak(entite, statKey).floor < 0 ? Number.MAX_VALUE : cfg.maxPercent;
  return clampPenetrationPercent(penValue, maximum);
}

export function calculateResistanceBreak(entity, penetrationKey) {
  const row = getStatSystemResult(entity, penetrationKey);
  if (row?.penetrationCurve) return row.penetrationCurve.breaking;
  const P = globalThis.umbraProgression, origin = P.penetration.effects[penetrationKey].origin;
  return P.resistanceBreakDetails(origin, getSafe(entity, origin, 0), P.getUmbraThreshold(entity));
}

export function calculatePhysicalPenPercent(entite) {
  return calculatePenetrationPercent(entite, "physicalPen");
}

export function calculateMagicalPenPercent(entite) {
  return calculatePenetrationPercent(entite, "magicalPen");
}

export function calculateResistances(target, totalDamageSources = {}, attacker = null, { inert = false, precise = false } = {}) {
  const physicalResistanceBase = toPositiveNumber(getSafe(target, "physicalResistance", 0));
  const magicalResistanceBase = toPositiveNumber(getSafe(target, "magicalResistance", 0));

  const penetration = key => {
    const row = attacker && getStatSystemResult(attacker, key);
    return { percent: row?.value ?? (attacker ? calculatePenetrationPercent(attacker, key) : 0),
      floor: row?.penetrationCurve?.breaking.floor ?? (attacker ? calculateResistanceBreak(attacker, key).floor : 0) };
  };
  const physicalPen = penetration('physicalPen'), magicalPen = penetration('magicalPen');
  const physicalPenPercent = physicalPen.percent, magicalPenPercent = magicalPen.percent;
  const P = globalThis.umbraProgression;
  const physical = P.penetratedResistanceDetails(physicalResistanceBase, physicalPenPercent, physicalPen.floor, P.getResistanceConstant('physicalResistance'));
  const magical = P.penetratedResistanceDetails(magicalResistanceBase, magicalPenPercent, magicalPen.floor, P.getResistanceConstant('magicalResistance'));
  const physicalResistance = physical.value, magicalResistance = magical.value;
  // Every source is already pooled as resistance points. Penetration and
  // the unlocked floor precede the single shared (signed) conversion.
  const physicalRatio = physical.reduction;
  const magicalRatio = magical.reduction;
  // Only damage pays the shared defense. Piercing heals use the raw differential.
  const sharedReduction = Math.max(0, Math.min(physicalRatio, magicalRatio));
  const piercingMultiplier = piercingResistanceMultiplier(physicalResistance, magicalResistance)
    * (1 - sharedReduction * balanceData.resistance.piercing.sharedReductionRatio);
  const round = precise ? value => value : Math.floor;
  const physicalDamageAfter = damage => round(toPositiveNumber(damage) * (1 - physicalRatio));
  const magicalDamageAfter = damage => round(toPositiveNumber(damage) * (1 - magicalRatio));

  const piercingDamage = toPositiveNumber(totalDamageSources.piercingDamage);
  const physicalDamage = toPositiveNumber(totalDamageSources.physical);
  const magicalDamage = toPositiveNumber(totalDamageSources.magical);
  const hybridalDamage = toPositiveNumber(totalDamageSources.hybridalDamage);

  let reducedHybrid = 0;

  if (hybridalDamage > 0) {
    const physicalSplit = Math.max(0, Math.min(1, Number(balanceData.resistance.hybrid.splitRatio) || 0.5));
    const hybridPhysicalPart = hybridalDamage * physicalSplit;
    const hybridMagicalPart = hybridalDamage - hybridPhysicalPart;

    reducedHybrid =
      physicalDamageAfter(hybridPhysicalPart) +
      magicalDamageAfter(hybridMagicalPart);
  }

  const afterPhysical = physicalDamageAfter(physicalDamage);
  const afterMagical = inert ? magicalDamageAfter(afterPhysical) : afterPhysical;
  return {
    reducedpiercingDamage: piercingDamage * piercingMultiplier,
    reducedPhysicalDamage: afterMagical,
    reducedMagicalDamage: magicalDamageAfter(magicalDamage),
    reducedHybridalDamage: reducedHybrid,
    details: {
      inert: inert ? { before: physicalDamage, afterPhysical, afterMagical } : null,
      physicalResistanceBase,
      magicalResistanceBase,
      physicalPenPercent,
      magicalPenPercent,
      physicalResistance,
      magicalResistance,
      physicalResistanceFloor: physicalPen.floor,
      magicalResistanceFloor: magicalPen.floor,
      piercingMultiplier,
      physicalReductionPercent: Number((physicalRatio * 100).toFixed(2)),
      magicalReductionPercent: Number((magicalRatio * 100).toFixed(2)),
    },
  };
}
