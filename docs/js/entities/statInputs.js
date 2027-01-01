// Entity stat inputs and equipment modifier composition; cache owner for input reads.
import { filterRestrictedUmbras } from './umbraRestrictions.js';
import { STAT_POINT_INPUTS } from '../data/statSources.js';
import {
  calculateStatSources, getPointLimitedStatKeys, getStatPointThreshold, getUmbraThreshold,
  calculateStatPointLimit,
} from './statFormula.js';
import { isPercentModifier, normalizeStatKey, normalizeStatModifierMap } from './statModifiers.js';
import { balanceData } from '../data/balanceData.js';

const OBJECT_STAT_KEYS = new Set(["HP", "armor", "extraLife", "shift"]);

// Volonté determines the level cap. Weight, charges and life pools are discrete.
export const fixedBirthStats = new Set(['will', 'charge', 'weight', 'extraLife', 'fadedLife', 'eternalLife', 'shift']);

// Rebuild from intrinsic sources only. A reset removes progression but preserves
// the individual's birth stats and exceptional Umbra. Never scale gear twice.
export function refreshAlphaBonus(entity) {
  const durable = entity.modifierStats.durable;
  const intrinsic = applyModifiers(entity.baseStats, { durable: {
    archetype: durable.archetype, level: durable.level, statLeveled: durable.statLeveled,
  } }, { includeDerived:false, readOnly:true });
  const bonus = {};
  for (const [key, stat] of Object.entries(intrinsic)) {
    if (fixedBirthStats.has(key)) continue;
    const value = statCapacityValue(stat) - statCapacityValue(entity.baseStatSources?.crystal?.[key]);
    if (value > 0) bonus[key] = key === 'speed' ? Math.max(1, Math.round(value / 1.5)) - value : Math.round(value / 2);
  }
  const unlocked = entity.wild?.alphaUmbra;
  if (unlocked) bonus[unlocked] = (bonus[unlocked] || 0) + 1;
  durable.alpha = bonus;
}

const WEAPON_ORFEVRE_AMPLIFICATION_CONFIG =
  balanceData.weaponOrfevre.equipmentAmplification || {};

const WEAPON_ORFEVRE_DETAIL_PRECISION =
  WEAPON_ORFEVRE_AMPLIFICATION_CONFIG.detailPrecision || 100;

const WEAPON_ORFEVRE_EFFECTIVE_PRECISION =
  WEAPON_ORFEVRE_AMPLIFICATION_CONFIG.effectivePrecision || 1;

const LOWER_IS_BETTER_STUFF_KEYS = new Set(["speed", "weight"]);

function initModifierStats(entite) {
  if (!entite.modifierStats) {
    entite.modifierStats = {
      durable: {
        stuff: { byId: {}, orfevre: { activePercent: 0, byId: {} } },
        level: {},
        adminLevel: {},
        archetype: {},
        archetypeMeta: null,
        statLeveled: {},
        derived: {} // ✅ NEW
      }
    };
  } else {
    entite.modifierStats.durable ??= {};
    entite.modifierStats.durable.stuff ??= { byId: {} };
    entite.modifierStats.durable.stuff.byId ??= {};
    entite.modifierStats.durable.stuff.orfevre ??= { activePercent: 0, byId: {} };
    entite.modifierStats.durable.stuff.orfevre.byId ??= {};
    entite.modifierStats.durable.level ??= {};
    entite.modifierStats.durable.adminLevel ??= {};
    entite.modifierStats.durable.statLeveled ??= {};
    entite.modifierStats.durable.archetype ??= {};
    entite.modifierStats.durable.archetypeMeta ??= null;
    entite.modifierStats.durable.derived ??= {}; // ✅ NEW
  }
}

function isObjectStatDelta(value) {
  return value && typeof value === "object" && ("current" in value || "max" in value);
}

function toObjectStatDelta(value) {
  if (typeof value === "number") {
    return { current: value, max: value };
  }

  return {
    current: Number(value?.current ?? value?.max ?? 0) || 0,
    max: Number(value?.max ?? value?.current ?? 0) || 0,
  };
}

function addObjectStatDelta(a, b) {
  const left = toObjectStatDelta(a ?? 0);
  const right = toObjectStatDelta(b ?? 0);

  return {
    current: left.current + right.current,
    max: left.max + right.max,
  };
}

function statCapacityValue(value) {
  if (value && typeof value === "object") {
    return Number(value.max ?? value.current ?? 0) || 0;
  }

  return Number(value ?? 0) || 0;
}

function addFlatModifierDelta(delta, stat, value) {
  stat = normalizeStatKey(stat);
  const val = Number(value) || 0;
  if (!stat || !val) return;

  if (OBJECT_STAT_KEYS.has(stat)) {
    delta[stat] = addObjectStatDelta(delta[stat], val);
    return;
  }

  const current = delta[stat];
  if (typeof current === "number") {
    delta[stat] = current + val;
  } else if (current && typeof current === "object") {
    current.flat = (current.flat ?? 0) + val;
    delta[stat] = current;
  } else {
    delta[stat] = val;
  }
}

// The live model and the Power projection read the same modifier shapes.
export function buildStuffModifierDelta(item) {
  const delta = {};
  const percentages = new Map();
  for (const effect of item?.Stuffeffets || []) {
    if (effect?.type !== 'stat-buff' && effect?.type !== 'stat-malus') continue;
    const key = normalizeStatKey(effect.stat);
    if (!key) continue;
    const stat = effect.variant === '+' && !key.endsWith('Plus') ? key + 'Plus' : key;
    const sign = effect.type === 'stat-malus' ? -1 : 1;
    const value = effect.value;
    if (isObjectStatDelta(value)) {
      delta[stat] = addObjectStatDelta(delta[stat], {
        current: sign * (Number(value.current ?? (stat === 'shift' ? 0 : value.max)) || 0),
        max: sign * (Number(value.max ?? (stat === 'shift' ? 0 : value.current)) || 0),
      });
    } else {
      const object = value && typeof value === 'object';
      const relative = isPercentModifier(effect);
      const flat = object ? value.flat : relative ? 0 : value;
      const percent = object ? value.percent : relative ? value : 0;
      if (flat) addFlatModifierDelta(delta, stat, sign * flat);
      if (percent) percentages.set(stat, (percentages.get(stat) || 0) + sign * percent);
    }
  }
  for (const [stat, percent] of percentages) {
    // Reserve currents are tracked by the item. Only its capacity scales.
    if (isObjectStatDelta(delta[stat])) delta[stat] = statCapacityValue(delta[stat]);
    addPercentModifierDelta(delta, stat, percent);
  }
  return delta;
}

function addPercentModifierDelta(delta, stat, value) {
  stat = normalizeStatKey(stat);
  const val = Number(value) || 0;
  if (!stat || !val) return;

  const current = delta[stat];
  if (!current || typeof current !== "object") {
    delta[stat] = {};
    if (typeof current === "number") {
      delta[stat].flat = current;
    }
  }

  delta[stat].percent = (delta[stat].percent ?? 0) + val;
}

function roundToPrecision(value, precision = 1) {
  const n = Number(value) || 0;
  if (!Number.isFinite(n)) return 0;
  const factor = Math.max(1, Number(precision) || 1);
  const rounded = Math.round(n * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function roundWeaponOrfevreContribution(value) {
  return roundToPrecision(value, WEAPON_ORFEVRE_DETAIL_PRECISION);
}

function roundWeaponOrfevreEffectiveContribution(value) {
  return roundToPrecision(value, WEAPON_ORFEVRE_EFFECTIVE_PRECISION);
}

function getPositiveWeaponOrfevrePercent(percent) {
  const value = Number(percent) || 0;
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

export function isBeneficialStuffNumber(stat, value) {
  const raw = Number(value) || 0;
  const statKey = normalizeStatKey(stat);

  if (LOWER_IS_BETTER_STUFF_KEYS.has(statKey)) {
    return raw < 0;
  }

  return raw > 0;
}

function adjustStuffNumberByWeaponOrfevre(value, activePercent, { effective = true, stat = null } = {}) {
  const raw = Number(value) || 0;
  if (!raw || activePercent <= 0) {
    return roundWeaponOrfevreContribution(raw);
  }

  const beneficial = isBeneficialStuffNumber(stat, raw);
  // Same active Orfevre calculation and rounding; penalties approach zero without becoming bonuses.
  const boosted = raw * (beneficial ? 1 + activePercent / 100 : Math.max(0, 1 - activePercent / 100));
  return effective
    ? roundWeaponOrfevreEffectiveContribution(boosted)
    : roundWeaponOrfevreContribution(boosted);
}

function cloneModifierValue(value) {
  if (typeof value === "number") {
    return roundWeaponOrfevreContribution(value);
  }

  if (isObjectStatDelta(value)) {
    return {
      current: roundWeaponOrfevreContribution(value.current ?? value.max ?? 0),
      max: roundWeaponOrfevreContribution(value.max ?? value.current ?? 0),
    };
  }

  if (value && typeof value === "object") {
    const out = {};
    if (typeof value.flat === "number") {
      out.flat = roundWeaponOrfevreContribution(value.flat);
    }
    if (typeof value.percent === "number") {
      out.percent = roundWeaponOrfevreContribution(value.percent);
    }
    return out;
  }

  return 0;
}

function isZeroModifierValue(value) {
  if (typeof value === "number") {
    return Math.abs(value) < 0.000001;
  }

  if (isObjectStatDelta(value)) {
    return (
      Math.abs(Number(value.current ?? 0) || 0) < 0.000001 &&
      Math.abs(Number(value.max ?? 0) || 0) < 0.000001
    );
  }

  if (value && typeof value === "object") {
    return (
      Math.abs(Number(value.flat ?? 0) || 0) < 0.000001 &&
      Math.abs(Number(value.percent ?? 0) || 0) < 0.000001
    );
  }

  return true;
}

function scaleStuffModifierValueByWeaponOrfevre(value, activePercent, options = {}) {
  if (typeof value === "number") {
    return adjustStuffNumberByWeaponOrfevre(value, activePercent, options);
  }

  if (isObjectStatDelta(value)) {
    return {
      current: adjustStuffNumberByWeaponOrfevre(value.current ?? value.max ?? 0, activePercent, options),
      max: adjustStuffNumberByWeaponOrfevre(value.max ?? value.current ?? 0, activePercent, options),
    };
  }

  if (value && typeof value === "object") {
    const out = {};
    if (typeof value.flat === "number") {
      out.flat = adjustStuffNumberByWeaponOrfevre(value.flat, activePercent, options);
    }
    if (typeof value.percent === "number") {
      out.percent = adjustStuffNumberByWeaponOrfevre(value.percent, activePercent, options);
    }
    return out;
  }

  return 0;
}

function subtractModifierValue(nextValue, previousValue) {
  if (isObjectStatDelta(nextValue) || isObjectStatDelta(previousValue)) {
    const next = toObjectStatDelta(nextValue ?? 0);
    const previous = toObjectStatDelta(previousValue ?? 0);
    return {
      current: roundWeaponOrfevreContribution(next.current - previous.current),
      max: roundWeaponOrfevreContribution(next.max - previous.max),
    };
  }

  if (
    (nextValue && typeof nextValue === "object") ||
    (previousValue && typeof previousValue === "object")
  ) {
    const toFlatPercent = (value) => {
      if (typeof value === "number") {
        return { flat: value, percent: 0 };
      }
      return cloneModifierValue(value);
    };
    const next = toFlatPercent(nextValue);
    const previous = toFlatPercent(previousValue);
    const out = {};
    const flat = roundWeaponOrfevreContribution(
      (Number(next.flat ?? 0) || 0) - (Number(previous.flat ?? 0) || 0)
    );
    const percent = roundWeaponOrfevreContribution(
      (Number(next.percent ?? 0) || 0) - (Number(previous.percent ?? 0) || 0)
    );

    if (flat) out.flat = flat;
    if (percent) out.percent = percent;
    return out;
  }

  return roundWeaponOrfevreContribution(
    (Number(nextValue ?? 0) || 0) - (Number(previousValue ?? 0) || 0)
  );
}

function addModifierValueToDelta(delta, stat, value) {
  stat = normalizeStatKey(stat);
  if (!stat || isZeroModifierValue(value)) return;

  if (typeof value === "number") {
    addFlatModifierDelta(delta, stat, value);
    return;
  }

  if (isObjectStatDelta(value)) {
    delta[stat] = addObjectStatDelta(delta[stat], value);
    return;
  }

  if (value && typeof value === "object") {
    if (typeof value.flat === "number") {
      addFlatModifierDelta(delta, stat, value.flat);
    }
    if (typeof value.percent === "number") {
      addPercentModifierDelta(delta, stat, value.percent);
    }
  }
}

export function calculateWeaponOrfevreActivePercentFromStats(stats = {}, threshold) {
  return roundWeaponOrfevreContribution(calculateStatSources(stats, 'weaponOrfevre',
    { effective: true, seuilUmbra: threshold }).value);
}

export function buildWeaponOrfevreStuffModifier(rawDelta = {}, activePercent = 0) {
  const percent = getPositiveWeaponOrfevrePercent(activePercent);
  const canonicalRawDelta = normalizeStatModifierMap(rawDelta || {});
  const effective = {};
  const bonus = {};
  const details = {};

  for (const [stat, rawValue] of Object.entries(canonicalRawDelta)) {
    const raw = cloneModifierValue(rawValue);
    if (['extraLife', 'eternalLife'].includes(stat)) {
      effective[stat] = raw;
      continue;
    }
    const total = scaleStuffModifierValueByWeaponOrfevre(rawValue, percent, { stat });
    const exactTotal = scaleStuffModifierValueByWeaponOrfevre(rawValue, percent, { effective: false, stat });
    const extra = subtractModifierValue(total, raw);
    const exactExtra = subtractModifierValue(exactTotal, raw);

    if (!isZeroModifierValue(total)) effective[stat] = total;
    if (!isZeroModifierValue(extra)) bonus[stat] = extra;

    if (percent > 0 && !isZeroModifierValue(raw)) {
      details[stat] = {
        stat,
        raw,
        bonus: extra,
        exactBonus: exactExtra,
        exactTotal,
        total,
        activePercent: percent,
      };
    }
  }

  return { activePercent: percent, raw: structuredClone(canonicalRawDelta), effective, bonus, details };
}

export function buildWeaponOrfevreStuffModifiersById(rawById = {}, activePercent = 0) {
  const percent = getPositiveWeaponOrfevrePercent(activePercent);
  const byId = {};
  const bonusById = {};
  const detailsById = {};

  for (const [equippedId, rawDelta] of Object.entries(rawById || {})) {
    const computed = buildWeaponOrfevreStuffModifier(normalizeStatModifierMap(rawDelta), percent);

    if (Object.keys(computed.effective).length > 0) {
      byId[equippedId] = computed.effective;
    }
    if (Object.keys(computed.bonus).length > 0) {
      bonusById[equippedId] = computed.bonus;
    }
    if (Object.keys(computed.details).length > 0) {
      detailsById[equippedId] = computed.details;
    }
  }

  return { activePercent: percent, byId, bonusById, detailsById };
}

export function getWeaponOrfevreStuffActivePercent(entite) {
  return getPositiveWeaponOrfevrePercent(
    entite?.modifierStats?.durable?.stuff?.orfevre?.activePercent ?? 0
  );
}

export function getWeaponOrfevrePreviewActivePercent(entite) {
  const source =
    entite?.modifierStats?.durable?.stuff?.orfevre?.source ||
    {
      weaponOrfevre: entite?.stats?.weaponOrfevre ?? 0,
      weaponMastery: entite?.stats?.weaponMastery ?? 0,
      strength: entite?.stats?.strength ?? 0,
    };
  const preview = normalizeStatModifierMap(entite?.modifierStats?.preview?.statLeveled || {});
  let previewStrength = Number(source.strength) || 0;
  if (preview.strength != null) {
    const raw = applyModifiers(entite.baseStats, entite.modifierStats, { includeDerived: false,
      stuffByIdOverride: entite.modifierStats?.durable?.stuff?.byId || {} });
    const delta = preview.strength;
    raw.strength = (statCapacityValue(raw.strength) + (typeof delta === 'number' ? delta : Number(delta.flat) || 0))
      * (1 + (Number(delta?.percent) || 0) / 100);
    applyDirectingPointLimits(entite, raw, { preview: true });
    previewStrength = Number(raw.strength) || 0;
  }

  return calculateWeaponOrfevreActivePercentFromStats({
    weaponOrfevrePlus: (Number(source.weaponOrfevrePlus) || 0) + (Number(preview.weaponOrfevrePlus) || 0),
    weaponOrfevre:
      (Number(source.weaponOrfevre ?? 0) || 0) +
      (Number(preview.weaponOrfevre ?? 0) || 0),
    weaponMastery:
      (Number(source.weaponMastery ?? 0) || 0) +
      (Number(preview.weaponMastery ?? 0) || 0),
    strength: previewStrength,
  }, getUmbraThreshold(entite));
}

export function getWeaponOrfevreStuffPreviewDelta(entite, previewActivePercent = null) {
  if (!entite) return {};
  initModifierStats(entite);

  const currentPercent = getWeaponOrfevreStuffActivePercent(entite);
  const nextPercent =
    previewActivePercent === null || previewActivePercent === undefined
      ? getWeaponOrfevrePreviewActivePercent(entite)
      : previewActivePercent;

  if (roundWeaponOrfevreContribution(currentPercent) === roundWeaponOrfevreContribution(nextPercent)) {
    return {};
  }

  const rawById = entite?.modifierStats?.durable?.stuff?.byId || {};
  const currentStuff = buildWeaponOrfevreStuffModifiersById(rawById, currentPercent).byId;
  const previewStuff = buildWeaponOrfevreStuffModifiersById(rawById, nextPercent).byId;
  const delta = {};
  const ids = new Set([
    ...Object.keys(currentStuff),
    ...Object.keys(previewStuff),
  ]);

  for (const equippedId of ids) {
    const currentDelta = currentStuff[equippedId] || {};
    const previewDelta = previewStuff[equippedId] || {};
    const stats = new Set([
      ...Object.keys(currentDelta),
      ...Object.keys(previewDelta),
    ]);

    for (const stat of stats) {
      const diff = subtractModifierValue(previewDelta[stat], currentDelta[stat]);
      addModifierValueToDelta(delta, stat, diff);
    }
  }

  return delta;
}

function accumulateModifier(target, mod) {
  if (!mod) return;
  for (const k of Object.keys(mod)) {
    const statKey = normalizeStatKey(k);
    if (!statKey) continue;
    const v = mod[k];
    if (typeof v === 'number') {
      target.flat[statKey] = (target.flat[statKey] ?? 0) + v;
    } else if (v && typeof v === 'object') {
      if (isObjectStatDelta(v)) {
        target.object[statKey] = addObjectStatDelta(target.object[statKey], v);
      }
      if (typeof v.flat === 'number') {
        target.flat[statKey] = (target.flat[statKey] ?? 0) + v.flat;
      }
      if (typeof v.percent === 'number') {
        target.percent[statKey] = (target.percent[statKey] ?? 0) + v.percent;
      }
    }
  }
}

function aggregateDurableModifiers(modifierStats, { includeDerived = true, stuffByIdOverride = null } = {}) {
  const acc = { flat: {}, percent: {}, object: {} };
  if (!modifierStats) return acc;

  if (modifierStats.durable?.level) accumulateModifier(acc, modifierStats.durable.level);
  if (modifierStats.durable?.adminLevel) accumulateModifier(acc, modifierStats.durable.adminLevel);
  if (modifierStats.durable?.archetype) accumulateModifier(acc, modifierStats.durable.archetype);
  if (modifierStats.durable?.summonCritical) accumulateModifier(acc, modifierStats.durable.summonCritical);
  if (modifierStats.durable?.alpha) accumulateModifier(acc, modifierStats.durable.alpha);

  const byId = stuffByIdOverride ?? modifierStats.durable?.stuff?.byId ?? {};
  for (const itemId of Object.keys(byId)) accumulateModifier(acc, byId[itemId]);

  if (modifierStats.durable?.statLeveled) accumulateModifier(acc, modifierStats.durable.statLeveled);

  if (includeDerived && modifierStats.durable?.derived) {
    accumulateModifier(acc, modifierStats.durable.derived);
  }

  return acc;
}

function applyModifiers(baseStats = {}, modifierStats, { includeDerived = true, stuffByIdOverride = null, readOnly = false } = {}) {
  // Read-only projections replace top-level values; object deltas also produce
  // new objects. Cloning every reserve is needed only for writable entity stats.
  const base = readOnly ? { ...baseStats } : structuredClone(baseStats);
  const { flat, percent, object } = aggregateDurableModifiers(
    modifierStats,
    { includeDerived, stuffByIdOverride }
  );

  for (const k of Object.keys(flat)) {
    const baseVal = statCapacityValue(base[k]);
    base[k] = baseVal + flat[k];
  }

  for (const k of Object.keys(percent)) {
    const baseVal = statCapacityValue(base[k]);
    const capacity = baseVal + statCapacityValue(object[k]);
    base[k] = Math.round(capacity * (1 + percent[k] / 100));
    if (object[k]) delete object[k];
  }

  for (const k of Object.keys(object)) {
    const delta = object[k];

    if (k === "shift") {
      base[k] = addObjectStatDelta(base[k], delta);
      continue;
    }

    if (OBJECT_STAT_KEYS.has(k)) {
      base[k] = statCapacityValue(base[k]) + Number(delta.max ?? delta.current ?? 0);
      continue;
    }

    base[k] = statCapacityValue(base[k]) + Number(delta.max ?? delta.current ?? 0);
  }

  return base;
}

function applyDirectingPointLimits(entity, values, { preview = false } = {}) {
  const durable = entity?.modifierStats?.durable || {};
  const naturalBase = { ...entity?.baseStats };
  for (const key of getPointLimitedStatKeys()) {
    naturalBase[key] = statCapacityValue(naturalBase[key]) - statCapacityValue(entity?.baseStatSources?.crystal?.[key]);
  }
  const natural = applyModifiers(naturalBase, { durable: {
    level: durable.level, archetype: durable.archetype, statLeveled: durable.statLeveled, alpha: durable.alpha,
  } }, { includeDerived: false, readOnly: true });
  const details = {};
  for (const key of getPointLimitedStatKeys()) {
    if (!Object.hasOwn(values, key)) continue;
    const delta = preview ? entity?.modifierStats?.preview?.statLeveled?.[key] : 0;
    const flat = typeof delta === 'number' ? delta : statCapacityValue(delta?.flat ?? delta?.max ?? delta?.current);
    const points = (statCapacityValue(natural[key]) + flat) * (1 + (Number(delta?.percent) || 0) / 100);
    const crystal = statCapacityValue(entity?.baseStatSources?.crystal?.[key]);
    details[key] = calculateStatPointLimit(points, statCapacityValue(values[key]) - points - crystal, crystal, getStatPointThreshold(entity, key));
    values[key] = details[key].value;
  }
  values[STAT_POINT_INPUTS] = details;
  return values;
}

var statInputReads;

export function getStatSystemInputs(entity, { preview = true, combat = true } = {}) {
  const durable = entity?.modifierStats?.durable || {};
  const canReuse = entity
    && !(preview && entity.modifierStats?.preview?.statLeveled && durable.stuff?.orfevre);
  const mode = (preview ? 1 : 0) + (combat ? 2 : 0);
  const signature = canReuse ? JSON.stringify([
    entity.baseStats, entity.baseStatSources, durable.level, durable.adminLevel,
    durable.archetype, durable.statLeveled, durable.alpha, durable.summonCritical, durable.stuff?.byId, durable.stuff?.orfevre?.effectiveById,
    preview ? entity.modifierStats?.preview?.statLeveled : null,
    combat ? entity.battleBoosts : null, entity.Archetype, entity.archetypeFrozen,
    entity.seuilUmbra, entity._statSystemOverrides, balanceData.generatedUmbraStats.progression,
    getPointLimitedStatKeys(),
  ]) : null;
  const previous = canReuse && statInputReads?.get(entity)?.get(mode);
  if (previous && previous.signature === signature) return { ...previous.values };
  const values = applyModifiers(entity?.baseStats || {}, entity?.modifierStats, {
    includeDerived: false,
    stuffByIdOverride: durable.stuff?.orfevre?.effectiveById ?? null,
    readOnly: true,
  });
  const add = (key, delta) => {
    const current = statCapacityValue(values[key]);
    const flat = typeof delta === 'number' ? delta : statCapacityValue(delta?.flat ?? delta?.max ?? delta?.current);
    values[key] = (current + flat) * (1 + (Number(delta?.percent) || 0) / 100);
  };
  if (preview) {
    for (const [key, delta] of Object.entries(entity?.modifierStats?.preview?.statLeveled || {})) add(key, delta);
    if (entity?.modifierStats?.preview?.statLeveled && durable.stuff?.orfevre) {
      for (const [key, delta] of Object.entries(getWeaponOrfevreStuffPreviewDelta(entity))) add(key, delta);
    }
  }
  if (combat) for (const [key, boosts] of Object.entries(entity?.battleBoosts || {})) {
    const flat = boosts.filter(boost => boost.mode === 'flat').reduce((sum, boost) => sum + (Number(boost.value) || 0), 0);
    const percent = boosts.filter(boost => boost.mode === 'percent').reduce((sum, boost) => sum + (Number(boost.value) || 0), 0);
    add(key, { flat, percent });
  }
  Object.assign(values, filterRestrictedUmbras(entity, values));
  applyDirectingPointLimits(entity, values, { preview });
  // Attack views provide already evaluated, restricted source values.
  Object.assign(values, entity?._statSystemOverrides);
  if (canReuse) {
    statInputReads ??= new WeakMap();
    let modes = statInputReads.get(entity);
    if (!modes) { modes = new Map(); statInputReads.set(entity, modes); }
    modes.set(mode, { signature, values: { ...values } });
  }
  return values;
}

export { initModifierStats, isObjectStatDelta, addObjectStatDelta, statCapacityValue, addFlatModifierDelta, addPercentModifierDelta, roundWeaponOrfevreContribution, applyModifiers, applyDirectingPointLimits };
