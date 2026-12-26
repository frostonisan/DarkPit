import { balanceData } from '../data/balanceData.js';
import { capacity, calculateStatSources, getUmbraThreshold } from './statFormula.js';

const EMPTY_ADMIN_PROFILE = Object.freeze({ HP: 1, strength: 0, agility: 0, intelligence: 0 });

export function getMovementWeightConfig() {
  const config = balanceData.movement.weight;
  return { ...config, automaticRatios: [...config.automaticRatios] };
}

function birthProfile(entity) {
  const base = entity?.baseStats ?? entity?.stats ?? {};
  const hp = entity?.baseStats && (base.vitality || base.HPPlus)
    ? calculateStatSources(base, 'HP', { seuilUmbra: getUmbraThreshold(entity) }).value
    : capacity(base.HP);
  return {
    HP: Math.max(1, hp),
    strength: capacity(base.strength),
    agility: capacity(base.agility),
    intelligence: capacity(base.intelligence),
  };
}

// Capture the original capacities once, before progression, crystals or equipment.
export function initializeWeightBirth(entity) {
  // Hard reset clears every saved source. Its original profile is already known.
  if (entity.adminZeroBaseline) return;
  entity.baseStatSources ??= {};
  entity.baseStatSources.weightBirth ??= birthProfile(entity);
}

function carryingPower(stats, config) {
  return config.baseCarryingPower
    + Math.max(0, capacity(stats.agility)) * config.agilityRatio
    + Math.max(0, capacity(stats.strength)) * config.strengthRatio
    + Math.max(0, capacity(stats.intelligence)) * config.intelligenceRatio;
}

function automaticWeight(ratio, config) {
  const knots = config.automaticRatios;
  const limits = [0, config.featherLimit, config.lightLimit, config.middleLimit, config.heavyLimit, 100];
  for (let i = 1; i < knots.length; i++) {
    if (ratio > knots[i]) continue;
    const progress = (ratio - knots[i - 1]) / (knots[i] - knots[i - 1]);
    return Math.round(limits[i - 1] + progress * (limits[i] - limits[i - 1]));
  }
  return 100;
}

function clampWeight(value) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function getWeightDetails(entity, stats = entity?.stats, config = balanceData.movement.weight) {
  const original = entity?.baseStatSources?.weightBirth ??
    (entity?.adminZeroBaseline ? EMPTY_ADMIN_PROFILE : birthProfile(entity));
  const initialRatio = original.HP / carryingPower(original, config);
  const birth = clampWeight(entity?.baseStats?.weight ??
    (entity?.adminZeroBaseline ? 0 : automaticWeight(initialRatio, config)));
  const current = stats ?? original;
  const portage = carryingPower(current, config);
  const ratio = Math.max(1, capacity(current.HP ?? original.HP)) / portage;
  // Symmetric variation around birth. The level and remaining HP play no part.
  const variation = config.maximumVariation * (ratio - initialRatio) / (ratio + initialRatio);
  const generated = clampWeight(birth + variation);
  return { birth, portage, generated, variation: generated - birth, maximumVariation: config.maximumVariation };
}

export function calculateGeneratedWeight(entity, config = {}) {
  return getWeightDetails(entity, entity?.stats, { ...balanceData.movement.weight, ...config }).generated;
}

export function calculateTotalWeight(entity, stats, modifiedBase) {
  // The modifiers pass already includes the declared birth weight. Count only its delta.
  const direct = capacity(modifiedBase) - capacity(entity.baseStats?.weight)
    + capacity(entity.baseStatSources?.crystal?.weight);
  return clampWeight(getWeightDetails(entity, stats).generated + direct);
}
