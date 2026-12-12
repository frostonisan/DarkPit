// Movement capacity and starting reserve calculations; no combat turns or rendering.
import { getStatSystemResult } from './statRead.js';
import { calculateStatSources, getUmbraThreshold } from './statFormula.js';
import { balanceData } from '../data/balanceData.js';
import { getSafe } from './statAccess.js';
import { getStatSystemInputs } from './statInputs.js';

export function getMovementValue(entite) {
  const movement = getSafe(entite, 'movement', 0);
  return Math.max(0, Number(movement?.max ?? movement?.value ?? movement?.current ?? movement) || 0);
}

export function getMovementAgilityValue(entite) {
  return Math.max(0, Number(getSafe(entite, 'agility', 0)) || 0);
}

function movementDetail(entite, key) {
  return globalThis.umbraProgression.movementDetails(key, getMovementValue(entite),
    key === 'shift' || key === 'trailer' ? 0 : getMovementAgilityValue(entite), 0, 0, getUmbraThreshold(entite));
}

export function calculateMovementMaxCharges(entite) {
  return movementDetail(entite, 'shift').generated;
}

export function calculateMovementStartingChargeDetails(entite) {
  const detail = movementDetail(entite, 'starting');
  return { totalCurrent: detail.generated, basePercent: detail.base,
    agiRatioCurrent: detail.generated - detail.base, curve: detail };
}

export function calculateMovementStartingChargePercent(entite) {
  return calculateMovementStartingChargeDetails(entite).totalCurrent;
}

export function calculateMovementStartingCharges(entite) {
  const maximum = calculateMovementMaxCharges(entite);
  return Math.min(maximum, Math.ceil(maximum * calculateMovementStartingChargePercent(entite) / 100));
}

function nativeMovementStartingCharges(maximum, agility) {
  const cfg = balanceData.movement.charges, native = cfg.nativeStarting;
  const bonus = agility >= native.agilityCap ? native.maxAgilityBonusPercent
    : native.maxAgilityBonusPercent * (1 - Math.exp(-agility / native.divider));
  const percent = Math.round(Math.min(cfg.maxStartingPercent, cfg.baseStartingPercent + bonus));
  return Math.max(0, Math.ceil(maximum * percent / 100));
}

export function calculateMovementInitialCharges(entity, inputs, row) {
  const view = { stats: inputs, seuilUmbra: row.movementCurve?.limit ?? getUmbraThreshold(entity), _statSystemFormula: true };
  const initial = entity?.baseStats?.shift;
  const ownStart = initial && typeof initial === 'object' && initial.current != null
    ? Number(initial.current) || 0
    : nativeMovementStartingCharges(Math.max(0, row.value - row.generated), Math.max(0, Number(inputs.agility) || 0));
  return ownStart + calculateMovementStartingCharges(view);
}

export function calculateShiftDailyStartingChargeDetails(entite) {
  const inputs = entite?.baseStats ? getStatSystemInputs(entite) : entite?.stats || {};
  const row = getStatSystemResult(entite, 'shift') || calculateStatSources(inputs, 'shift',
    { effective: true, seuilUmbra: getUmbraThreshold(entite) });
  const view = { stats: inputs, seuilUmbra: row.movementCurve?.limit ?? getUmbraThreshold(entite), _statSystemFormula: true };
  const ownMaximum = Math.max(0, row.value - row.generated);
  const native = nativeMovementStartingCharges(ownMaximum, Math.max(0, Number(inputs.agility) || 0));
  const umbra = calculateMovementStartingCharges(view);
  return { native, umbra, total: native + umbra, umbraMaximum: row.generated,
    percent: calculateMovementStartingChargePercent(view) };
}

export function calculateShiftDailyStartingCharges(entite) {
  if (!entite?.stats?.shift || entite.stats.shift.baseDefault) return 0;
  return calculateShiftDailyStartingChargeDetails(entite).total;
}

export function calculateMovementMarathonChance(entite) {
  return movementDetail(entite, 'marathon').generated;
}

export function calculateMovementTrailerChance(entite) {
  return movementDetail(entite, 'trailer').generated;
}

export function getMarathonChance(entiteOrValue) {
  return Number(
    typeof entiteOrValue === "number"
      ? entiteOrValue
      : getSafe(entiteOrValue, "marathon", 0)
  ) || 0;
}

export function getTrailerChance(entiteOrValue) {
  return Number(
    typeof entiteOrValue === "number"
      ? entiteOrValue
      : getSafe(entiteOrValue, "trailer", 0)
  ) || 0;
}
