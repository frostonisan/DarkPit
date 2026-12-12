// Derived stat summaries and equipment maluses, independent of scene creation.
import { getMovementWeightConfig, calculateGeneratedWeight } from './model.js';
import { applyModifiers } from './statInputs.js';
import { getStatSystemResult } from './statRead.js';
import { toNumber } from './derivedStats.js';
import { getStatContributions } from './statProvenance.js';
import { getSafe } from './statAccess.js';
import { normalizeStatKey } from './statModifiers.js';
import { balanceData } from '../data/balanceData.js';

export function BaseDayHpRegen(entite) {
  const baseStats = entite?.baseStats ?? {};
  const durable   = entite?.modifierStats?.durable?.statLeveled ?? {};

  const base = toNumber(baseStats.dayHpRegen ?? 0, 0);
  const dur  = toNumber(durable.dayHpRegen ?? 0, 0);

  return Math.max(0, base + dur);
}

export function getStatBeforeGeneration(entity, key, fallback = 0) {
  const values = applyModifiers(entity?.baseStats || {}, entity?.modifierStats, {
    stuffByIdOverride: entity?.modifierStats?.durable?.stuff?.orfevre?.effectiveById ?? null,
  });
  return values[key] ?? fallback;
}

export function getStatMalusSources(entity, stat) {
  const key = normalizeStatKey(stat);
  const sources = getStatContributions(entity, key, { includePreview: true, includePlus: true }).filter(source => source.malus);
  if (!sources.length) return sources;
  const unit = key === 'speed' ? ' ms' : getStatSystemResult(entity, key)?.unit || '';
  return sources.map(source => ({ ...source, unit }));
}

export function getMovementWeightMalus(entity, config = {}) {
  const cfg = {
    ...getMovementWeightConfig(),
    ...config,
  };

  const weight = Math.max(
    0,
    Math.min(
      100,
      Number(getSafe(entity, "weight", calculateGeneratedWeight(entity))) || 0
    )
  );

  let weightClass = "feather-weight";
  let label = "Poids plume";
  let malus = 0;

  if (weight >= cfg.heavyLimit) {
    weightClass = "super-heavy-weight";
    label = "Poids grotesque";
    malus = cfg.superHeavyMalus;
  } else if (weight >= cfg.middleLimit) {
    weightClass = "heavy-weight";
    label = "Poids lourd";
    malus = cfg.heavyMalus;
  } else if (weight >= cfg.lightLimit) {
    weightClass = "middle-weight";
    label = "Poids moyen";
    malus = cfg.middleMalus;
  } else if (weight >= cfg.featherLimit) {
    weightClass = "light-weight";
    label = "Poids léger";
    malus = 0;
  }

  return {
    weight,
    weightClass,
    label,
    malus,
    hasShiftWeightMalus: malus > 0,
    shiftCostModifier: malus,
  };
}

export function calculateVitalityBonus(vitality, strength = 0, limit = globalThis.umbraProgression.defaultUmbraThreshold) {
  return globalThis.umbraProgression.calculateProgressivePower(Math.max(0, vitality), Math.max(0, strength),
    balanceData.generatedStats.vitalityHp, 'vitality', limit);
}

export function getBloodThirstyPercent(valueOrEntite) {
  return Number(
    typeof valueOrEntite === "number"
      ? valueOrEntite
      : getSafe(valueOrEntite, "bloodThirsty", 0)
  ) || 0;
}

export function calculateEsoterismPercent(entity, pointsOverride) {
  if (!entity) return 0;
  const P = globalThis.umbraProgression;
  return P.esoterismChanceDetails(pointsOverride ?? getSafe(entity, 'esoterism', 0), P.getUmbraThreshold(entity)).value;
}
