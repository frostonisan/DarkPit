import { battleLogs } from './journal.js';
import { attemptAlterationResistance } from './statistics.js';
import {
  calculateMovementMaxCharges, calculateMovementStartingCharges, getMarathonChance, getMovementValue,
  getTrailerChance,
} from '../entities/movementRules.js';
import { balanceData } from '../data/balanceData.js';
import { refillNaturalMovement, spendMovementCharges } from '../items/resourceStocks.js';
import { canEntityProc, isEntityMovementBlocked } from './control.js';
import { getMovementWeightMalus } from '../entities/statSummary.js';

export function ensureMovementState(entite, { reset = false } = {}) {
  if (!entite) return { current: 0, max: 0 };
  if (!entite.stats) entite.stats = {};

  const rawShift = entite.stats.shift;
  const hasShiftObject = rawShift && typeof rawShift === "object";

  const max = hasShiftObject
    ? Math.max(0, Math.round(Number(rawShift.max) || 0))
    : Math.max(0, Math.round(calculateMovementMaxCharges(entite)));

  if (reset || !hasShiftObject) {
    entite.stats.shift = {
      ...(rawShift?.baseDefault ? { baseDefault: true } : {}),
      current: hasShiftObject
        ? Math.round(Number(rawShift.current) || 0)
        : calculateMovementStartingCharges(entite),
      max,
    };

    return entite.stats.shift;
  }

  entite.stats.shift.max = max;
  entite.stats.shift.current = Math.round(Number(entite.stats.shift.current) || 0);
  return entite.stats.shift;
}

export function refillEntityMovement(entite, amount = balanceData.movement.charges.refillBaseAmount) {
  const movement = ensureMovementState(entite);

  if (movement.max <= 0) {
    return movement;
  }

  const before = movement.current;

  const isAlreadyFull = movement.current >= movement.max;

  const trailer = isAlreadyFull
    ? { success: false, chance: 0, roll: null, disabled: true, reason: "movement-full" }
    : attemptMovementTrailer(entite);

  const refillAmount = trailer.success
    ? balanceData.movement.charges.trailerRefillAmount
    : Math.max(0, Math.round(Number(amount) || 0));
  refillNaturalMovement(entite, refillAmount);

  movement.trailer = trailer;

  if (movement.current > before && before < movement.max && movement.current <= movement.max) {
    battleLogs("trail_move_generated", { entity: entite });
  }

  console.log(
    `👣 Recharge mouvement : ${entite.name} ${before}/${movement.max} → ${movement.current}/${movement.max}`
  );

  return movement;
}

export function attemptMovementMarathon(entite) {
  if (!canEntityProc(entite)) return { success: false, chance: 0, roll: null };
  const chance = Math.max(
    0,
    Math.min(balanceData.movement.charges.chanceMaxPercent, Number(getMarathonChance(entite)) || 0)
  );
  if (chance <= 0) {
    return {
      success: false,
      chance,
      roll: null,
    };
  }

  const roll = Math.random() * 100;
  const success = roll < chance;

  console.log(
    `🏃 Marathonien : ${entite.name} | ${chance}% | roll ${roll.toFixed(2)} → ${
      success ? "✅ déplacement gratuit" : "❌ charge consommée"
    }`
  );

  return {
    success,
    chance,
    roll: Number(roll.toFixed(2)),
  };
}

export function attemptMovementTrailer(entite) {
  if (!canEntityProc(entite)) return { success: false, chance: 0, roll: null };
  const movementValue = getMovementValue(entite);

  if (movementValue <= 0) {
    return {
      success: false,
      chance: 0,
      roll: null,
      disabled: true,
    };
  }

  const chance = Math.max(
    0,
    Math.min(balanceData.movement.charges.chanceMaxPercent, Number(getTrailerChance(entite)) || 0)
  );

  if (chance <= 0) {
    return {
      success: false,
      chance,
      roll: null,
    };
  }

  const roll = Math.random() * 100;
  const success = roll < chance;

  return {
    success,
    chance,
    roll: Number(roll.toFixed(2)),
  };
}

export function consumeEntityMovement(entite, amount = 1) {
  const rawMovement = entite?.stats?.shift;
  if (isEntityMovementBlocked(entite)) return { allowed: false, consumed: false, reason: 'immobilised', movement: rawMovement };

  if (
    !rawMovement ||
    typeof rawMovement !== "object" ||
    rawMovement.current == null ||
    Number(rawMovement.current) < 1
  ) {
    return {
      allowed: false,
      consumed: false,
      reason: "not-enough-current-movement",
      movement: rawMovement || { current: 0, max: 0 },
    };
  }

  const movement = ensureMovementState(entite);

  const marathon = attemptMovementMarathon(entite);

  if (marathon.success) {
    return {
      allowed: true,
      consumed: false,
      reason: "marathon",
      movement,
      marathon,
    };
  }

  const weight = getMovementWeightMalus(entite);
  const weightResistance = weight.shiftCostModifier > 0
    ? attemptAlterationResistance(entite, entite, { type: ['entrave'], effectName: 'weight', increasesMovementCost: true }) : null;
  const cost = Math.max(1, Math.round(Number(amount) || 1))
    + (weightResistance?.canceled ? 0 : Number(weight?.shiftCostModifier || 0));

  const before = movement.current;
  spendMovementCharges(entite, cost);

  console.log(
    `👣 Mouvement consommé : ${entite.name} ${before}/${movement.max} → ${movement.current}/${movement.max} coût ${cost}`
  );

  return {
    allowed: true,
    consumed: true,
    reason: "consumed",
    movement,
    marathon,
    cost,
    weight,
    weightResistance,
  };
}
