// Numerical stat conversions, without entity state or combat initialization.
import { balanceData } from '../data/balanceData.js';

export function clampPenetrationPercent(value, maximum = balanceData.penetration.curve.maxPercent) {
  return Math.max(0, Math.min(maximum, Number(value) || 0));
}

export function calculateHypercognitionEssenceCount(value, limit) {
  return globalThis.umbraProgression.hypercognitionEssenceDetails(value, limit).value;
}

export function calculateTranscendenceExtraLife(points, limit) {
  return globalThis.umbraProgression.transcendenceExtraLifeDetails(points, limit).value;
}

export function calculateDodgePercent(points) {
  return globalThis.umbraProgression.dodgeChancePercent(points);
}

export function calculatePrecisionPercent(points) {
  return globalThis.umbraProgression.precisionPercent(points);
}

export function calculateIndestructibilityPercent(points, limit) {
  return globalThis.umbraProgression.indestructibilityChanceDetails(points, limit).value;
}

export function calculateHastePercent(points, limit) {
  return globalThis.umbraProgression.hasteDetails('attackPreparationReduc', points, 0, 0, 0, limit).generated;
}

export function calculateAstralityPercent(points) {
  return globalThis.umbraProgression.astralityChanceDetails(points).value;
}
