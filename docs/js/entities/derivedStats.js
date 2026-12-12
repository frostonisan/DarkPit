// Derived entity stat and Umbra contributions, independent of active combat effects.
import { getProgressiveRatio, calculateProgressivePower, getUmbraThreshold } from './statFormula.js';
import { balanceData } from '../data/balanceData.js';
import { getSafe } from './statAccess.js';
import { normalizeStatKey } from './statModifiers.js';
import { BASE_MAX_LEVEL, maxLevel, calculateLvlMaxBonus } from './levelRules.js';

export function calculateHpBattleRegenStrengthRatio(entite) {
  return calculateHpBattleRegenDetails(entite).attribute.value;
}

export function calculateHpBattleRegenIndestructibilityRatio(entite) {
  return calculateHpBattleRegenDetails(entite).source.value;
}

function calculateHpBattleRegenDetails(entite) {
  return globalThis.umbraProgression.indestructibilityRegenDetails(getSafe(entite, 'indestructibility', 0),
    getSafe(entite, 'strength', 0), 0, 0, undefined, getUmbraThreshold(entite));
}

export function hasteResult(entite, key, hasteValue = null) {
  const attribute = balanceData.attackTime.effects[key].attribute;
  return globalThis.umbraProgression.hasteDetails(key,
    Number(hasteValue ?? getHastePoints(entite)) || 0, Number(getSafe(entite, attribute, 0)) || 0,
    0, 0, globalThis.umbraProgression.getUmbraThreshold(entite));
}

export function calculateHasteCDReduc(entite) {
  return hasteResult(entite, 'attackCooldownReduc').generated;
}

export function calculateHasteRecupReduc(entite) {
  return hasteResult(entite, 'attackRecoveryReduc').generated;
}

export function calculateHastePrepReduc(entite, hasteValue) {
  return hasteResult(entite, 'attackPreparationReduc', hasteValue).generated;
}

export function calculateHasteExecReduc(entite) {
  return hasteResult(entite, 'attackExecutionReduc').generated;
}

export function calculateHasteProjectilSpeed(entite) {
  return hasteResult(entite, 'attackProjectileSpeed').generated;
}

export function toNumber(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export function getHastePoints(entite) {
  const h = getSafe(entite, "haste", null);
  if (typeof h === "number") return h;
  if (h && typeof h === "object") return Number(h.current ?? h.value ?? h.points ?? 0) || 0;
  return Number(entite?.haste ?? entite?.hastePoints ?? 0) || 0;
}

export function calculateLvlMaxBaseEntite(entite, config = {}) {
  const { baseMaxLevel = BASE_MAX_LEVEL } = {
    ...balanceData.level.will,
    ...config,
  };

  const rawBase = Number(getSafe(entite, "level.baseMax", NaN));
  if (Number.isFinite(rawBase)) return Math.max(0, Math.floor(rawBase));

  return baseMaxLevel;
}

export function calculateLvlMaxEntiteWithWill(entite, willValue, config = {}) {
  const base = calculateLvlMaxBaseEntite(entite, config);
  const bonus = calculateLvlMaxBonus(willValue, { ...config, baseMaxLevel: base });
  // Profanation grants a generation level, independent of the summon's own will.
  const grantedLevel = entite?.summonOrigin?.type === 'profanation'
    ? Math.max(0, Math.floor(Number(entite.summonOrigin.generatedLevel) || 0)) : 0;
  return Math.max(0, Math.min(Math.max(base + bonus, grantedLevel), config.hardMaxLevel ?? balanceData.level.will.hardMaxLevel ?? maxLevel));
}

export function calculateVitalityRegenPercent(vitality, strength = 0, limit = globalThis.umbraProgression.defaultUmbraThreshold) {
  return globalThis.umbraProgression.vitalityRegenDetails(vitality, strength, 0, 0, 0, limit).percent;
}

export function calculateVitalityRegenAmount(maxHP, regenPercent) {
  const hp = Math.max(0, toNumber(maxHP, 0));
  const p  = Math.max(0, toNumber(regenPercent, 0));

  // Bonus vitalité = 0 si pas de HP exploitable ou pas de %
  if (hp === 0 || p === 0) return 0;

  const raw = hp * (p / 100);

  // Arrondi au plus proche (0.5 -> supérieur), toujours entier >= 0
  return Math.max(0, Math.round(raw));
}

export function calculateTotalRegenAmount(baseRegenAmount, bonusRegenAmount = 0) {
  let base = Math.max(0, Math.round(toNumber(baseRegenAmount, 0)));
  if (base === 0) base = balanceData.regeneration.vitalityDayHp.minTotalBaseAmount;

  const bonus = Math.max(0, Math.round(toNumber(bonusRegenAmount, 0)));
  return base + bonus;
}

function getGeneratedUmbraStatsConfig() {
  return balanceData.generatedUmbraStats || { tiers: [], sources: {} };
}

export function getGeneratedUmbraStatConfigs() {
  const cfg = getGeneratedUmbraStatsConfig();
  const sources = cfg.sources && typeof cfg.sources === "object" ? cfg.sources : {};

  return Object.entries(sources).reduce((acc, [sourceKey, sourceCfg]) => {
    const source = normalizeStatKey(sourceKey);
    const target = normalizeStatKey(sourceCfg?.target);
    const attribute = normalizeStatKey(sourceCfg?.attribute);
    if (!source || !target || !attribute) return acc;
    const curve = balanceData.penetration.effects[target] ? balanceData.penetration.curve : sourceCfg;

    acc[source] = {
      source,
      target,
      attribute,
      progressive: !!sourceCfg.progressive,
      integerPool: !!sourceCfg.integerPool,
      minimumGenerated: Math.max(0, Number(sourceCfg.minimumGenerated) || 0),
      ratioPercent: !!sourceCfg.ratioPercent,
      maxPercent: Number(sourceCfg.maxPercent ?? curve.maxPercent) || 0,
      constant: Math.max(0, Number(sourceCfg.constant ?? curve.constant) || 0),
      flatPerPoint: Number(sourceCfg.flatPerPoint) || 0,
      decimals: Math.max(0, Number(sourceCfg.decimals ?? 0) || 0),
      tiers: Array.isArray(sourceCfg.tiers) ? sourceCfg.tiers : cfg.tiers,
      ratios: sourceCfg.ratios ? {
        source: Math.max(0, Number(sourceCfg.ratios.source ?? 1) || 0),
        attribute: Math.max(0, Number(sourceCfg.ratios.attribute) || 0),
      } : null,
    };
    return acc;
  }, {});
}

export function getGeneratedUmbraTargetKeys() {
  return [
    ...new Set(
      Object.values(getGeneratedUmbraStatConfigs())
        .map(cfg => cfg.target)
        .filter(Boolean)
    ),
  ];
}

export function getGeneratedUmbraStatConfig(sourceKey) {
  return getGeneratedUmbraStatConfigs()[normalizeStatKey(sourceKey)] || null;
}

export function getGeneratedUmbraStatTier(sourceKey, attributeValue) {
  const cfg = getGeneratedUmbraStatConfig(sourceKey);
  const attribute = Math.max(0, Number(attributeValue) || 0);
  const tiers = Array.isArray(cfg?.tiers) ? cfg.tiers : [];

  return tiers.find((tier) => {
    const min = Number(tier.minAttribute ?? 0) || 0;
    const rawMax = tier.maxAttribute === Infinity
      ? Infinity
      : Number(tier.maxAttribute ?? Infinity);
    const max = Number.isFinite(rawMax) ? rawMax : Infinity;
    return attribute >= min && attribute <= max;
  }) || tiers[0] || { minAttribute: 0, maxAttribute: Infinity, multiplier: 0 };
}

export function calculateGeneratedUmbraStatRatio(entite, sourceKey, attributeOverride = null) {
  const cfg = getGeneratedUmbraStatConfig(sourceKey);
  if (!cfg) return 0;
  if (cfg.progressive || cfg.ratioPercent) return cfg.ratios.source * getProgressiveRatio(getSafe(entite, cfg.source, 0), cfg.source, getUmbraThreshold(entite));
  if (cfg.ratios) return cfg.ratios.source;

  const attributeValue = Math.max(
    0,
    Number(attributeOverride ?? getSafe(entite, cfg.attribute, 0)) || 0
  );

  return Number(getGeneratedUmbraStatTier(sourceKey, attributeValue)?.multiplier ?? 0) || 0;
}

export function calculateGeneratedUmbraStatBonus(
  entite,
  sourceKey,
  sourceOverride = null,
  attributeOverride = null
) {
  const cfg = getGeneratedUmbraStatConfig(sourceKey);
  if (!cfg) return 0;

  const sourceValue = Math.max(
    0,
    Number(sourceOverride ?? getSafe(entite, cfg.source, 0)) || 0
  );
  if (sourceValue <= 0) return 0;

  if (cfg.ratioPercent) {
    const progression = globalThis.umbraProgression;
    const calculate = progression.penetration.effects[cfg.target] ? progression.penetrationDetails : progression.vivaciteDetails;
    return calculate(cfg.target, sourceValue, Number(attributeOverride ?? getSafe(entite, cfg.attribute, 0)) || 0,
      0, 0, undefined, getUmbraThreshold(entite)).generated;
  }
  if (cfg.progressive) return calculateProgressivePower(sourceValue,
    Number(attributeOverride ?? getSafe(entite, cfg.attribute, 0)) || 0, cfg, cfg.source, getUmbraThreshold(entite));

  const ratio = calculateGeneratedUmbraStatRatio(entite, cfg.source, attributeOverride);
  const attributeBonus = cfg.ratios
    ? Math.max(0, Number(attributeOverride ?? getSafe(entite, cfg.attribute, 0)) || 0) * cfg.ratios.attribute
    : 0;
  const factor = 10 ** cfg.decimals;
  const bonus = Math.round((sourceValue * ratio + attributeBonus) * factor) / factor;

  return Object.is(bonus, -0) ? 0 : bonus;
}

export function calculateGeneratedUmbraStats(entite) {
  const generated = {};

  for (const cfg of Object.values(getGeneratedUmbraStatConfigs())) {
    const bonus = calculateGeneratedUmbraStatBonus(entite, cfg.source);
    if (bonus > 0) {
      generated[cfg.target] = (Number(generated[cfg.target]) || 0) + bonus;
    }
  }

  return generated;
}

function weaponMasteryDetail(entity, key, points, strength) {
  return globalThis.umbraProgression.weaponMasteryDetails(key,
    points ?? getSafe(entity, 'weaponMastery', 0), strength ?? getSafe(entity, 'strength', 0),
    0, 0, globalThis.umbraProgression.getUmbraThreshold(entity));
}

export function calculateWeaponOrfevreWeaponMastery(entity, value) {
  return weaponMasteryDetail(entity, 'orfevre', value).source.value;
}

export function calculateWeaponOrfevreStrength(entity, value) {
  return weaponMasteryDetail(entity, 'orfevre', undefined, value).attribute.value;
}

export function calculateWeaponMasteryTrophyChance(entity, value) {
  return weaponMasteryDetail(entity, 'trophy', value).source.value;
}

export function calculateWeaponMasteryTrophyStrengthBonus(entity, value) {
  return weaponMasteryDetail(entity, 'trophy', undefined, value).attribute.value;
}

export function weaponMasteryChargeStrenghtRatioBonus() { return 0; }

export { calculateHpBattleRegenDetails, weaponMasteryDetail };
