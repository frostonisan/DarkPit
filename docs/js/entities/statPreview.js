// Progression stat previews computed without writing saves or refreshing UI.
import { STAT_SYSTEM_ORIGINS } from '../data/statSources.js';
import { applyStatSystemTotals } from './statTotals.js';
import { getPointLimitedStatKeys } from './statFormula.js';
import { calculateVitalityBonus } from './statSummary.js';
import { rescaleHPCurrent, calculateVelocityReduction, calculateWeaponMasteryCharge } from './model.js';
import { calculateTotalWeight } from './weight.js';
import { calculateRobustnessBonus } from '../items/armor.js';
import { getStatSystemInputs, getWeaponOrfevrePreviewActivePercent, getWeaponOrfevreStuffPreviewDelta } from './statInputs.js';
import { calculateTranscendenceExtraLife } from './statMath.js';
import { getEquipmentResourceCurrent } from '../items/resourceStocks.js';
import { normalizeStatKey, normalizeStatModifierMapInPlace } from './statModifiers.js';
import {
  toNumber, calculateHpBattleRegenStrengthRatio, calculateHpBattleRegenIndestructibilityRatio,
  weaponMasteryChargeStrenghtRatioBonus, calculateWeaponOrfevreWeaponMastery, calculateWeaponOrfevreStrength,
  calculateWeaponMasteryTrophyChance, calculateWeaponMasteryTrophyStrengthBonus, calculateGeneratedUmbraStats,
  getGeneratedUmbraTargetKeys,
} from './derivedStats.js';
import { calculateMovementMarathonChance, calculateMovementTrailerChance } from './movementRules.js';

const GENERATED_UMBRA_TARGET_KEYS = getGeneratedUmbraTargetKeys();

const PREVIEW_GENERATED_ONLY_KEYS = new Set([
  "HP",
  "armor",
  "extraLife",
  ...GENERATED_UMBRA_TARGET_KEYS,
  "speed",
  "charge",
  "weaponOrfevre",
  "weaponCollector",
  "bloodThirsty",
  "marathon",
  "trailer",
  "weight",
  "dayHpRegen",
]);

function ensurePreviewGenerated(entite) {
  entite.modifierStats ??= {};
  entite.modifierStats.preview ??= { statLeveled: {} };
  entite.modifierStats.preview.statLeveled ??= {};
  entite.modifierStats.preview.generated ??= {};
  return entite.modifierStats.preview.generated;
}

function isZeroPreviewDelta(value) {
  if (isObjStat(value)) {
    return (
      Number(value.current ?? 0) === 0 &&
      Number(value.max ?? 0) === 0
    );
  }

  if (value && typeof value === "object") {
    return (
      Number(value.flat ?? 0) === 0 &&
      Number(value.percent ?? 0) === 0
    );
  }

  return Number(value ?? 0) === 0;
}

function normalizeFlatPercentDelta(value) {
  if (typeof value === "number") {
    return {
      flat: Number(value) || 0,
      percent: 0,
    };
  }

  return {
    flat: Number(value?.flat ?? 0) || 0,
    percent: Number(value?.percent ?? 0) || 0,
  };
}

function setPreviewGeneratedStat(entite, key, value) {
  key = normalizeStatKey(key);
  if (!entite || !key) return;

  const generated = ensurePreviewGenerated(entite);

  if (isZeroPreviewDelta(value)) {
    delete generated[key];
    return;
  }

  generated[key] = isObjStat(value)
    ? normObj(value)
    : value && typeof value === "object"
      ? normalizeFlatPercentDelta(value)
      : Number(value ?? 0);
}

function addPreviewGeneratedStat(entite, key, value) {
  key = normalizeStatKey(key);
  if (!entite || !key || isZeroPreviewDelta(value)) return;

  const generated = ensurePreviewGenerated(entite);
  const current = generated[key];
  let next;

  if (isObjStat(current) || isObjStat(value)) {
    next = addObj(current, value);
  } else if (
    (current && typeof current === "object") ||
    (value && typeof value === "object")
  ) {
    const a = normalizeFlatPercentDelta(current);
    const b = normalizeFlatPercentDelta(value);
    next = {
      flat: a.flat + b.flat,
      percent: a.percent + b.percent,
    };
  } else {
    next = (Number(current ?? 0) || 0) + (Number(value ?? 0) || 0);
  }

  setPreviewGeneratedStat(entite, key, next);
}

function clearPreviewGeneratedStat(entite, key) {
  key = normalizeStatKey(key);
  const generated = entite?.modifierStats?.preview?.generated;
  if (!generated || !key) return;
  delete generated[key];
}

function clearPreviewGeneratedStats(entite) {
  if (!entite?.modifierStats?.preview) return;
  entite.modifierStats.preview.generated = {};
}

function removeGeneratedStatsFromPreviewLeveled(entite) {
  const statLeveled = entite?.modifierStats?.preview?.statLeveled;
  if (!statLeveled) return;

  normalizeStatModifierMapInPlace(statLeveled);

  for (const key of PREVIEW_GENERATED_ONLY_KEYS) {
    if (STAT_SYSTEM_ORIGINS[key]) continue;
    delete statLeveled[key];
  }
}

function applyPreviewDelta(target, key, delta) {
  key = normalizeStatKey(key);
  if (!target || !key) return;

  if (key === "shift") {
    const rawDelta = isObjStat(delta)
      ? Number(delta.max ?? delta.current ?? 0)
      : Number(delta ?? 0);
    const shift = isObjStat(target.shift)
      ? normObj(target.shift)
      : normObj(Number(target.shift ?? 0) || 0);

    target.shift = {
      current: Math.max(0, shift.current + rawDelta),
      max: Math.max(0, shift.max + rawDelta),
    };
    return;
  }

  if (isObjStat(delta)) {
    target[key] = addObj(target[key], delta);
    return;
  }

  if (delta && typeof delta === "object") {
    const flat = Number(delta.flat ?? 0) || 0;
    const percent = Number(delta.percent ?? 0) || 0;
    const baseValue = Number(target[key] ?? 0) || 0;
    const afterFlat = baseValue + flat;
    target[key] = percent
      ? afterFlat * (1 + percent / 100)
      : afterFlat;
    return;
  }

  target[key] =
    Number(target[key] ?? 0) +
    Number(delta ?? 0);
}

function applyPreviewDeltaSet(target, deltas = {}, { skip = new Set() } = {}) {
  normalizeStatModifierMapInPlace(deltas);
  for (const [key, delta] of Object.entries(deltas || {})) {
    if (skip.has(key)) continue;
    applyPreviewDelta(target, key, delta);
  }
}

export function isObjStat(v) {
  return v && typeof v === "object" && ("current" in v || "max" in v);
}

function normObj(v) {
  if (typeof v === "number") return { current: v, max: v };
  return { current: Number(v?.current ?? 0), max: Number(v?.max ?? 0) };
}

function addObj(a, b) {
  const A = normObj(a);
  const B = normObj(b);
  return { current: A.current + B.current, max: A.max + B.max };
}

export function getConfirmedStatValue(entite, key, fallback = 0) {
  const value = entite?.stats?.[key] ?? entite?.baseStats?.[key] ?? fallback;
  if (value && typeof value === "object") {
    return Number(value.max ?? value.current ?? fallback) || 0;
  }

  return Number(value ?? fallback) || 0;
}

export const EXTRA_LIFE_GIVEN_EVERY_MAX = 10;

function countGrantedExtraLifeCurrentFromMax(maxExtraLife, everyMax = EXTRA_LIFE_GIVEN_EVERY_MAX) {
  const m = Math.floor(Number(maxExtraLife ?? 0));
  if (m <= 0) return 0;

  const n = Math.max(1, Math.floor(Number(everyMax ?? 10)));
  // 1er current au 1er max, puis 1 current à chaque palier de n max
  return 1 + Math.floor(m / n);
}

export function giveCurrentExtraLife(beforeMax, afterMax, everyMax = EXTRA_LIFE_GIVEN_EVERY_MAX) {
  const before = countGrantedExtraLifeCurrentFromMax(beforeMax, everyMax);
  const after  = countGrantedExtraLifeCurrentFromMax(afterMax, everyMax);
  return after - before;
}

function syncPreviewGeneratedDeltaFromTotals(entite, total, key, delta, metaKey) {
  const preview = entite?.modifierStats?.preview;
  if (!preview || !total) return;

  if (isZeroPreviewDelta(delta)) {
    if (!ensurePreviewGenerated(entite)[key]) {
      clearPreviewGeneratedStat(entite, key);
    }
    if (metaKey) delete preview.meta?.derived?.[metaKey];
    return;
  }

  addPreviewGeneratedStat(entite, key, delta);
  applyPreviewDelta(total, key, delta);

  if (metaKey) {
    preview.meta ??= {};
    preview.meta.derived ??= {};
    preview.meta.derived[metaKey] = true;
  }
}

function syncPreviewCoreDerivedFromTotals(entite, total) {
  const preview = entite?.modifierStats?.preview;
  if (!preview?.statLeveled || !total) return;

  delete preview.statLeveled.HP;
  delete preview.statLeveled.armor;
  delete preview.statLeveled.speed;
  delete preview.statLeveled.extraLife;

  const baseVit = getConfirmedStatValue(entite, "vitality", 0);
  const nextVit = Math.max(0, Number(total.vitality ?? baseVit) || 0);
  const baseStrength = getConfirmedStatValue(entite, "strength", 0);
  const limit = globalThis.umbraProgression.getUmbraThreshold(entite);
  const deltaHP = calculateVitalityBonus(nextVit, Number(total.strength) || 0, limit)
    - calculateVitalityBonus(baseVit, baseStrength, limit);

  syncPreviewGeneratedDeltaFromTotals(
    entite,
    total,
    "HP",
    deltaHP
      ? {
          current: deltaHP > 0 ? deltaHP : 0,
          max: deltaHP,
        }
      : 0,
    "hpFromVitality"
  );

  const baseRob = getConfirmedStatValue(entite, "robustness", 0);
  const nextRob = Math.max(0, Number(total.robustness ?? baseRob) || 0);
  const nextStrength = Math.max(0, Number(total.strength ?? baseStrength) || 0);
  const deltaArmor = calculateRobustnessBonus(nextRob, nextStrength, globalThis.umbraProgression.getUmbraThreshold(entite)) - calculateRobustnessBonus(baseRob, baseStrength, globalThis.umbraProgression.getUmbraThreshold(entite));

  syncPreviewGeneratedDeltaFromTotals(
    entite,
    total,
    "armor",
    deltaArmor
      ? {
          current: deltaArmor > 0 ? deltaArmor : 0,
          max: deltaArmor,
        }
      : 0,
    "armorFromRobustness"
  );

  const baseTr = Math.max(0, getConfirmedStatValue(entite, "transcendence", 0));
  const nextTr = Math.max(0, Number(total.transcendence ?? baseTr) || 0);
  const beforeExtraMax = calculateTranscendenceExtraLife(baseTr, globalThis.umbraProgression.getUmbraThreshold(entite));
  const afterExtraMax = calculateTranscendenceExtraLife(nextTr, globalThis.umbraProgression.getUmbraThreshold(entite));
  const deltaExtraMax = afterExtraMax - beforeExtraMax;
  const deltaExtraCurrent = giveCurrentExtraLife(
    beforeExtraMax,
    afterExtraMax,
    EXTRA_LIFE_GIVEN_EVERY_MAX
  );

  syncPreviewGeneratedDeltaFromTotals(
    entite,
    total,
    "extraLife",
    (deltaExtraMax || deltaExtraCurrent)
      ? {
          current: deltaExtraCurrent,
          max: deltaExtraMax,
        }
      : 0,
    "extraLifeFromTranscendence"
  );

  const baseSpeed = Number(entite?.baseStats?.speed ?? 1000) || 0;
  const oldAdjusted = getConfirmedStatValue(entite, "speed", baseSpeed) || baseSpeed;
  const nextVel = Math.max(0, Number(total.velocity ?? 0) || 0);
  const newAdjusted =
    baseSpeed > 0 && nextVel > 0
      ? calculateVelocityReduction(nextVel, baseSpeed).adjustedSpeed
      : baseSpeed;
  const speedDelta = newAdjusted - oldAdjusted;

  syncPreviewGeneratedDeltaFromTotals(
    entite,
    total,
    "speed",
    speedDelta,
    "speedFromVelocity"
  );
}

function applyPreviewWeaponOrfevreStuffDelta(entite, total) {
  const preview = entite?.modifierStats?.preview;
  if (!preview || !total) return;

  const previewActivePercent = getWeaponOrfevrePreviewActivePercent(entite);
  const stuffDelta = getWeaponOrfevreStuffPreviewDelta(entite, previewActivePercent);
  const entries = Object.entries(stuffDelta);

  if (!entries.length) {
    delete preview.meta?.derived?.stuffWeaponOrfevre;
    return;
  }

  for (const [key, delta] of entries) {
    applyPreviewDelta(total, key, delta);
    addPreviewGeneratedStat(entite, key, delta);
  }

  preview.meta ??= {};
  preview.meta.derived ??= {};
  preview.meta.derived.stuffWeaponOrfevre = {
    activePercent: previewActivePercent,
    delta: stuffDelta,
  };
}

function getPreviewNumber(stats, key) {
  return Math.max(0, Number(stats?.[key] ?? 0) || 0);
}

function calculateGeneratedChargeFromStats(stats) {
  const weaponMastery = getPreviewNumber(stats, "weaponMastery");
  if (weaponMastery <= 0) return 0;

  return (
    Number(calculateWeaponMasteryCharge(null, weaponMastery) || 0) +
    Number(weaponMasteryChargeStrenghtRatioBonus(null, getPreviewNumber(stats, "strength")) || 0)
  );
}

function calculateGeneratedWeaponOrfevreFromStats(stats) {
  const weaponMastery = getPreviewNumber(stats, "weaponMastery");
  if (weaponMastery <= 0) return 0;

  return (
    Number(calculateWeaponOrfevreWeaponMastery(null, weaponMastery) || 0) +
    Number(calculateWeaponOrfevreStrength(null, getPreviewNumber(stats, "strength")) || 0)
  );
}

function calculateGeneratedWeaponCollectorFromStats(stats) {
  const weaponMastery = getPreviewNumber(stats, "weaponMastery");
  if (weaponMastery <= 0) return 0;

  return (
    Number(calculateWeaponMasteryTrophyChance(null, weaponMastery) || 0) +
    Number(calculateWeaponMasteryTrophyStrengthBonus(null, getPreviewNumber(stats, "strength")) || 0)
  );
}

function calculateGeneratedMarathonFromStats(stats) {
  return Number(calculateMovementMarathonChance({ stats }) || 0);
}

function calculateGeneratedTrailerFromStats(stats) {
  return Number(calculateMovementTrailerChance({ stats }) || 0);
}

function calculateGeneratedUmbraTargetFromStats(stats, targetKey) {
  const generated = calculateGeneratedUmbraStats({ stats });
  return Number(generated?.[targetKey] || 0);
}

function sanitizeChargePreviewDelta(entite) {
  const previewStats = entite?.modifierStats?.preview?.statLeveled;
  if (!previewStats) return;

  normalizeStatModifierMapInPlace(previewStats);

  const chargeDelta = previewStats.charge;
  if (typeof chargeDelta === "number" && chargeDelta < 0) {
    delete previewStats.charge;
  }
}

function applyGeneratedStat(entite, total, key, calculator) {
  const currentStats = entite?.stats || {};
  const currentGenerated = Number(calculator(currentStats, entite) || 0);
  const nextGenerated = Number(calculator(total, entite) || 0);
  const currentFinal = Number(currentStats?.[key] ?? 0) || 0;
  const previewBeforeGeneratedDelta = Number(total?.[key] ?? currentFinal) || 0;
  const generatedDelta = nextGenerated - currentGenerated;
  const nextFinal = Math.max(0, previewBeforeGeneratedDelta + generatedDelta);

  if (nextFinal || currentFinal || previewBeforeGeneratedDelta) {
    total[key] = nextFinal;
  } else {
    delete total[key];
  }

  addPreviewGeneratedStat(entite, key, generatedDelta);
  return generatedDelta;
}

function syncPreviewShiftFromMovement(entite, total) {
  const oldMovement = Math.max(0, Math.round(Number(entite?.stats?.movement ?? 0) || 0));
  const newMovement = Math.max(0, Math.round(Number(total?.movement ?? 0) || 0));

  if (oldMovement === newMovement) return;

  const previewShift = total?.shift;
  const oldShift = entite?.stats?.shift;
  const shiftSource =
    previewShift && typeof previewShift === "object"
      ? previewShift
      : oldShift;
  const hasShift = shiftSource && typeof shiftSource === "object";
  const oldCurrent = hasShift
    ? Math.max(0, Math.round(Number(shiftSource.current) || 0))
    : 0;
  const oldMax = hasShift
    ? Math.max(0, Math.round(Number(shiftSource.max) || 0))
    : oldMovement;

  if (newMovement > 0) {
    const deltaMax = newMovement - oldMovement;
    const max = Math.max(0, oldMax + deltaMax);
    const current = Math.max(
      0,
      Math.min(oldCurrent + Math.max(0, deltaMax), max)
    );

    total.shift = { current, max };
    return;
  }

  total.shift = { current: 0, max: 1, baseDefault: true };
}

function applyGeneratedPreviewStats(entite, total) {
  const preview = entite?.modifierStats?.preview;
  if (!preview || !total) return;

  preview.meta ??= {};
  preview.meta.derived ??= {};

  const chargeDelta = applyGeneratedStat(
    entite,
    total,
    "charge",
    calculateGeneratedChargeFromStats
  );

  if (chargeDelta) {
    preview.meta.derived.chargeFromWeaponMastery = true;
    preview.meta.derived.chargeDelta = chargeDelta;
  } else {
    delete preview.meta.derived.chargeFromWeaponMastery;
    delete preview.meta.derived.chargeDelta;
  }

  applyGeneratedStat(
    entite,
    total,
    "weaponOrfevre",
    calculateGeneratedWeaponOrfevreFromStats
  );

  applyGeneratedStat(
    entite,
    total,
    "weaponCollector",
    calculateGeneratedWeaponCollectorFromStats
  );

  applyGeneratedStat(
    entite,
    total,
    "marathon",
    calculateGeneratedMarathonFromStats
  );

  applyGeneratedStat(
    entite,
    total,
    "trailer",
    calculateGeneratedTrailerFromStats
  );

  GENERATED_UMBRA_TARGET_KEYS.forEach((targetKey) => {
    if (targetKey === 'armor') return; // Handled by the existing current/max pool preview.
    applyGeneratedStat(
      entite,
      total,
      targetKey,
      (stats) => calculateGeneratedUmbraTargetFromStats(stats, targetKey)
    );
  });

  syncPreviewShiftFromMovement(entite, total);
}

function computeDayHpRegenFromTotals(entite, total, deltas) {
  // vitality et HP.max = VALEURS PREVIEW (donc total)
  const vitality = toNumber(total?.vitality ?? 0, 0);

  const hp = total?.HP;
  const maxHP =
    (hp && typeof hp === "object")
      ? toNumber(hp.max ?? 0, 0)
      : toNumber(hp ?? 0, 0);

  const inputs = getStatSystemInputs(entite);
  return globalThis.umbraProgression.vitalityRegenDetails(vitality, Number(total.strength) || 0,
    maxHP, Number(inputs.dayHpRegen) || 0, Number(inputs.dayHpRegenPlus) || 0,
    globalThis.umbraProgression.getUmbraThreshold(entite)).value;
}

function computeHpBattleRegenFromTotals(entite, total, deltas) {
  const nativeHpBattleRegen = Math.max(0, getConfirmedStatValue(entite, "hpBattleRegen", 0));
  const permanentIndestructibility = Math.max(0, getConfirmedStatValue(entite, "indestructibility", 0));
  const previewIndestructibility = Math.max(0, Number(total?.indestructibility) || 0);
  const permanentStrength = Math.max(0, getConfirmedStatValue(entite, "strength", 0));
  const previewStrength = Math.max(0, Number(total?.strength) || 0);

  /*
   * On retire d'abord la génération permanente déjà incluse
   * dans entite.stats.hpBattleRegen.
   */
  const permanentGenerated = permanentIndestructibility > 0 ? Math.max(0, Number(calculateHpBattleRegenStrengthRatio({ ...entite, stats: { ...entite.stats, strength: permanentStrength, indestructibility: permanentIndestructibility } })) || 0) + Math.max(0, Number(calculateHpBattleRegenIndestructibilityRatio({ ...entite, stats: { ...entite.stats, strength: permanentStrength, indestructibility: permanentIndestructibility } })) || 0) : 0;
  const nativeOnly = Math.max(0, nativeHpBattleRegen - permanentGenerated);
  const previewEntity = { ...entite, stats: { ...total, strength: previewStrength, indestructibility: previewIndestructibility } };
  const previewGenerated = previewIndestructibility > 0 ? Math.max(0, Number(calculateHpBattleRegenStrengthRatio(previewEntity)) || 0) + Math.max(0, Number(calculateHpBattleRegenIndestructibilityRatio(previewEntity)) || 0) : 0;

  const directHpBattleRegenDelta = Math.max(
  0,
  Number(deltas?.hpBattleRegen) || 0
);

return Math.max(
  0,
  nativeOnly +
  directHpBattleRegenDelta +
  previewGenerated
);
}

export function ComputeStatPreview(entite) {
  if (!entite?.stats) return;

  entite.modifierStats ??= {};
  entite.modifierStats.preview ??= {
    statLeveled: {}
  };

  entite.modifierStats.preview.statLeveled ??= {};
  normalizeStatModifierMapInPlace(entite.modifierStats.preview.statLeveled);
  const sourceDeltas = Object.fromEntries(Object.entries(entite.modifierStats.preview.statLeveled)
    .filter(([key]) => STAT_SYSTEM_ORIGINS[key]));
  if (entite.modifierStats.preview.generated) {
    normalizeStatModifierMapInPlace(entite.modifierStats.preview.generated);
  }

  clearPreviewGeneratedStats(entite);
  removeGeneratedStatsFromPreviewLeveled(entite);
  sanitizeChargePreviewDelta(entite);

  const base = entite.stats;
  const deltas =
    entite.modifierStats.preview.statLeveled || {};

  const total = {};

  // 2) Copie des stats permanentes.
  for (const [k, v] of Object.entries(base)) {
    total[k] = isObjStat(v)
      ? normObj(v)
      : v;
  }

  // 3) Application des deltas de level-up.
  applyPreviewDeltaSet(total, deltas, { skip: PREVIEW_GENERATED_ONLY_KEYS });

  // 4) Écart de stuff boosté si Orfèvre change dans l'aperçu.
  applyPreviewWeaponOrfevreStuffDelta(entite, total);
  const directingInputs = getStatSystemInputs(entite);
  for (const key of getPointLimitedStatKeys()) if (Object.hasOwn(directingInputs, key)) total[key] = directingInputs[key];

  // 5) Dérivés classiques recalculés depuis les totaux déjà prévisualisés.
  syncPreviewCoreDerivedFromTotals(entite, total);

  // 6) Régénération journalière avec les valeurs preview.
  const dayHpRegenBeforeGenerated = Number(total.dayHpRegen ?? 0) || 0;
  total.dayHpRegen =
    computeDayHpRegenFromTotals(
      entite,
      total,
      deltas
    );
  const dayHpRegenGeneratedDelta =
    (Number(total.dayHpRegen ?? 0) || 0) -
    dayHpRegenBeforeGenerated;

  addPreviewGeneratedStat(entite, "dayHpRegen", dayHpRegenGeneratedDelta);

  // 7) Régénération de combat avec strength et indestructibility preview.
  const previewHpBattleRegen =
    computeHpBattleRegenFromTotals(
      entite,
      total,
      deltas
    );

  if (previewHpBattleRegen > 0) {
    total.hpBattleRegen =
      previewHpBattleRegen;
  } else {
    delete total.hpBattleRegen;
  }

  // 8) Dérivés complets identiques au recalcul final, mais seulement dans l'aperçu.
  applyGeneratedPreviewStats(entite, total);
  Object.assign(entite.modifierStats.preview.statLeveled, sourceDeltas);
  const inputs = getStatSystemInputs(entite);
  applyStatSystemTotals(entite, total, inputs);

  if (total.shift) {
    total.shift.current = Number(base.shift?.current || 0)
      - getEquipmentResourceCurrent(entite, 'shift')
      + getEquipmentResourceCurrent(entite, 'shift', getWeaponOrfevrePreviewActivePercent(entite));
  }

  if (total.HP && typeof total.HP === 'object') {
    total.HP.max = Math.max(1, Math.round(Number(total.HP.max) || 1));
    total.HP.current = rescaleHPCurrent(base.HP, total.HP.max);
    const generatedHP = entite.modifierStats.preview.generated?.HP;
    if (generatedHP && typeof generatedHP === 'object') {
      generatedHP.current = total.HP.current - base.HP.current;
    }
  }

  const weightSource = entite.battleBoosts?.weight?.length
    ? getStatSystemInputs(entite, { combat: false }).weight : inputs.weight;
  total.weight = calculateTotalWeight(entite, total, weightSource);
  addPreviewGeneratedStat(entite, 'weight', total.weight - (base.weight || 0));
  entite.modifierStats.preview.total = total;

  return total;
}

export { PREVIEW_GENERATED_ONLY_KEYS, ensurePreviewGenerated, isZeroPreviewDelta, removeGeneratedStatsFromPreviewLeveled, addObj };
