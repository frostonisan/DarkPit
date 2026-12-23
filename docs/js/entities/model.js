import { buildWeaponOrfevreStuffModifier, getWeaponOrfevrePreviewActivePercent } from './statInputs.js';
import { generateUniqueID } from '../storage/identifiers.js';
// Entity enrichment and stat recomputation, independent of board and application lifecycle.
import { BASE_MAX_LEVEL, maxLevel, levelDetails } from './levelRules.js';
import {
  initModifierStats, isObjectStatDelta, addObjectStatDelta, statCapacityValue, addFlatModifierDelta,
  addPercentModifierDelta, roundWeaponOrfevreContribution, calculateWeaponOrfevreActivePercentFromStats,
  buildWeaponOrfevreStuffModifiersById, applyModifiers, applyDirectingPointLimits, getStatSystemInputs,
} from './statInputs.js';
import { calculateTranscendenceExtraLife } from './statMath.js';
import { ensureNativeLifeReserve } from './lifeReserve.js';
import { corruptHealthCapacity, blessHealthCapacity } from './healthCapacity.js';
import { gameStorage as localStorage } from '../storage/sessionStorage.js';
import { filterRestrictedUmbras } from '../procedural/proc-bareme.js';
import { applyStatSystemTotals } from './statTotals.js';
import { getStatSystemResult } from './statRead.js';
import { calculateStatSources, getUmbraThreshold } from './statFormula.js';
import { removeFromEquippedItemsStorage } from '../storage/equipmentStorage.js';
import { loadFromLocalStorage, getEquippedItemById, loadEquippedItems } from '../storage/valueStorage.js';
import { ensureEntityAttackInstances } from '../combat/attackResolution.js';
import { summonCriticalProfile, scaleCriticalAmount } from '../combat/damageRules.js';
import { syncEntityEssenceRewards } from '../items/essenceInventory.js';
import { attackDetails, allAttackDetails } from '../data/attackList.js';
import {
  toNumber, calculateLvlMaxBaseEntite, calculateLvlMaxEntiteWithWill, calculateVitalityRegenPercent,
  calculateVitalityRegenAmount, calculateTotalRegenAmount, calculateWeaponOrfevreWeaponMastery,
  calculateWeaponOrfevreStrength, calculateWeaponMasteryTrophyChance,
  calculateWeaponMasteryTrophyStrengthBonus, calculateGeneratedUmbraStats, getGeneratedUmbraTargetKeys,
  calculateHpBattleRegenStrengthRatio, calculateHpBattleRegenIndestructibilityRatio,
} from './derivedStats.js';
import { calculateMovementMarathonChance, calculateMovementTrailerChance } from './movementRules.js';
import { isRegenKey, toNonNegInt } from './lifeReserve.js';
import { getSafe } from './statAccess.js';
import { ensureEntityLevelObject as ensureCoreEntityLevelObject, getArchetypeUID, getClassFromAttributs } from './archetypeRules.js';
import { normalizeStatKey, normalizeStatModifierMap, normalizeStatModifierMapInPlace } from './statModifiers.js';
import { buildReverseArchetypePlan, hasReverseArchetypeConfig } from './archetypes.js';
import { balanceData } from '../data/balanceData.js';
import { ensureStuffArmorReserve, stripStuffArmorModifier, syncEntityArmorLayers } from '../items/armor.js';
import {
  stripStuffResourceModifiers, syncEntityResourceStocks, getEquipmentResourceMax, getEquipmentResourceCurrent,
  syncLifeCurrent,
} from '../items/resourceStocks.js';

function ensureEntityLevelObject(entity) {
  return ensureCoreEntityLevelObject(entity, { maxLevel });
}

const EXTRA_LIFE_REGEN_BASE = balanceData.regeneration.extraLife.baseMaxRegen;

const EXTRA_LIFE_REGEN_STEP = balanceData.regeneration.extraLife.step;

const ATTACK_TIME_REDUC_CAP = balanceData.attackTime.reductionCapPercent;

function drawSummonStats(pools) {
  if (pools.length < 2) return pools[0] || [];
  const pick = stats => stats[Math.floor(Math.random() * stats.length)];
  const selected = pools.map(pick);
  if (pools.length === 2) selected.push(pick(pools.flat().filter(stat => !selected.includes(stat))));
  return selected;
}

function grantSummonCritical(entite, critical, computed, basePlusMods) {
  const { pools, percent } = summonCriticalProfile(critical.nature, critical.bonus);
  const gains = entite.modifierStats.durable.summonCritical = {};
  if (!percent) return false;
  for (const stat of drawSummonStats(pools)) {
    // Speed is stored as a delay, preparation as a reduction of the base time.
    // Increasing either rate by x % divides its remaining delay by 1 + x/100.
    if (stat === 'speed') {
      const delay = basePlusMods.speed ?? 1000;
      if (basePlusMods.speed == null) entite.baseStats = { ...entite.baseStats, speed: delay };
      if (delay > 0) addFlatModifierDelta(gains, stat, Math.max(1, Math.round(delay / (1 + percent / 100))) - delay);
    } else if (stat === 'attackPreparationReduc') {
      const reduction = statCapacityValue(computed[stat]);
      const gain = Math.min(ATTACK_TIME_REDUC_CAP - reduction, (100 - reduction) * percent / (100 + percent));
      if (gain > 0) addFlatModifierDelta(gains, stat, gain);
    } else {
      const base = statCapacityValue(computed[stat]);
      if (base > 0) addFlatModifierDelta(gains, stat, scaleCriticalAmount(base, percent) - base);
    }
  }
  return Object.keys(gains).length > 0;
}

function getGameDaySafe() {
  const raw = localStorage.getItem("gameDay");
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

function pad3(i) {
  return String(i).padStart(3, "0");
}

export function ensureExtraLifeRegen(entite, extraLifeObj, config = {}) {
  const {
    baseMaxRegen = EXTRA_LIFE_REGEN_BASE,
    step = EXTRA_LIFE_REGEN_STEP,
    prune = true,
    preserveExisting = true,
  } = config;

  const day = getGameDaySafe();

  const max = Math.max(0, toNonNegInt(extraLifeObj?.max ?? 0) - getEquipmentResourceMax(entite, 'extraLife'));
  const cur = Math.min(Math.max(0, toNonNegInt(extraLifeObj?.current ?? max) - getEquipmentResourceCurrent(entite, 'extraLife')), max);

  // Pas d'extraLife => option : nettoyer
  if (max <= 0) {
    if (prune) delete entite.extraLifeRegen;
    return;
  }

  ensureNativeLifeReserve(entite, max, cur, day, baseMaxRegen, step, preserveExisting);
}

export function ensureEternalLifeRegen(entite, eternalLifeObj, config = {}) {
  const { prune = true, preserveExisting = true } = config;

  const day = getGameDaySafe();

  const max = Math.max(0, toNonNegInt(eternalLifeObj?.max) - getEquipmentResourceMax(entite, 'eternalLife'));
  const cur = Math.min(max, Math.max(0, toNonNegInt(eternalLifeObj?.current) - getEquipmentResourceCurrent(entite, 'eternalLife')));

  if (max <= 0) {
    if (prune) delete entite.eternalLifeRegen;
    return;
  }

  const isNewBlock = !entite.eternalLifeRegen || typeof entite.eternalLifeRegen !== "object";

  if (isNewBlock) {
    entite.eternalLifeRegen = { firstUpdate: day, lastUpdate: day };
  } else {
    entite.eternalLifeRegen.firstUpdate ??= day;
    entite.eternalLifeRegen.lastUpdate ??= day;
  }

  for (let index = 1; index <= max; index++) {
    const key = pad3(index);
    const prev = entite.eternalLifeRegen[key];
    entite.eternalLifeRegen[key] = {
      ...(prev && typeof prev === 'object' ? prev : {}),
      currentRegen: preserveExisting && prev ? Math.min(1, toNonNegInt(prev.currentRegen)) : Number(index <= cur),
      maxRegen: 1,
    };
  }
  if (prune) {
    for (const k of Object.keys(entite.eternalLifeRegen)) {
      if (isRegenKey(k) && Number(k) > max) delete entite.eternalLifeRegen[k];
    }
  }
}

export function updateExtraLifeRegenOrders(entite) {
  const regen = entite?.extraLifeRegen;
  if (!regen || typeof regen !== "object") return false;

  if (regen.groups) return false; // Ready ages are maintained by the compact reserve.
  const keys = Object.keys(regen).filter(isRegenKey).sort();

  // compteur = max(orderCounter, max(order existant))
  let counter = toNonNegInt(regen.orderCounter);

  for (const k of keys) {
    const ord = toNonNegInt(regen[k]?.order);
    if (ord > counter) counter = ord;
  }

  let changed = false;

  for (const k of keys) {
    const slot = regen[k];
    if (!slot || typeof slot !== "object") continue;

    const maxR = toNonNegInt(slot.maxRegen);
    const curR = toNonNegInt(slot.currentRegen);

    const isFull = maxR > 0 && curR >= maxR;
    const hasOrder = toNonNegInt(slot.order) > 0;

    if (isFull) slot.readySince ??= getGameDaySafe();
    else { delete slot.readySince; delete slot.order; }

    if (isFull && !hasOrder) {
      counter += 1;
      slot.order = counter;
      changed = true;
    }
  }

  // n'écrire orderCounter que si utile
  if (counter > 0) {
    if (regen.orderCounter !== counter) {
      regen.orderCounter = counter;
      changed = true;
    }
  } else {
    if ("orderCounter" in regen) {
      delete regen.orderCounter;
      changed = true;
    }
  }

  return changed;
}

export function syncExtraLifeCurrentFromRegen(entite) {
  return syncLifeCurrent(entite, 'extraLife');
}

export function updateEternalLifeRegenOrders(entite) {
  const regen = entite?.eternalLifeRegen;
  if (!regen || typeof regen !== "object") return false;

  const keys = Object.keys(regen).filter(isRegenKey).sort();

  // compteur = max(orderCounter, max(order existant))
  let counter = toNonNegInt(regen.orderCounter);

  for (const k of keys) {
    const ord = toNonNegInt(regen[k]?.order);
    if (ord > counter) counter = ord;
  }

  let changed = false;

  for (const k of keys) {
    const slot = regen[k];
    if (!slot || typeof slot !== "object") continue;

    // ✅ EternalLife : cycle fixe => maxRegen = 1
    if (slot.maxRegen !== 1) {
      slot.maxRegen = 1;
      changed = true;
    }

    const maxR = 1;
    const curR = toNonNegInt(slot.currentRegen);

    const isFull = curR >= maxR;
    const hasOrder = toNonNegInt(slot.order) > 0;

    if (isFull) slot.readySince ??= getGameDaySafe();
    else { delete slot.readySince; delete slot.order; }

    if (isFull && !hasOrder) {
      counter += 1;
      slot.order = counter;
      changed = true;
    }
  }

  // n'écrire orderCounter que si utile
  if (counter > 0) {
    if (regen.orderCounter !== counter) {
      regen.orderCounter = counter;
      changed = true;
    }
  } else {
    if ("orderCounter" in regen) {
      delete regen.orderCounter;
      changed = true;
    }
  }

  return changed;
}

export function syncEternalLifeCurrentFromRegen(entite) {
  return syncLifeCurrent(entite, 'eternalLife');
}

function getEntityCurrentLevel(entity) {
  // Garantit la présence de level.current / level.max
  ensureEntityLevelObject(entity);

  // Compatibilité avec d'anciens formats numériques
  const raw = (entity.level && typeof entity.level === 'object')
    ? entity.level.current
    : entity.level;

  const lvl = typeof raw === 'number' && !Number.isNaN(raw) ? raw : 1;
  return Math.max(1, Math.min(lvl, entity.level?.max ?? maxLevel));
}

const GENERATED_UMBRA_TARGET_KEYS = getGeneratedUmbraTargetKeys();

function normalizeBattleBoostsInPlace(entite) {
  const battleBoosts = entite?.battleBoosts;
  if (!battleBoosts || typeof battleBoosts !== "object") return;

  const normalized = {};

  for (const [key, boosts] of Object.entries(battleBoosts)) {
    const statKey = normalizeStatKey(key);
    if (!statKey) continue;

    const list = Array.isArray(boosts) ? boosts : [];
    normalized[statKey] ??= [];
    list.forEach(boost => {
      if (!boost || typeof boost !== "object") return;
      normalized[statKey].push({
        ...boost,
        stat: statKey,
      });
    });
  }

  entite.battleBoosts = normalized;
}

function normalizeEntityStatSources(entite) {
  if (!entite) return;

  if (entite.baseStats) normalizeStatModifierMapInPlace(entite.baseStats);

  const durable = entite.modifierStats?.durable;
  if (durable?.level) normalizeStatModifierMapInPlace(durable.level);
  if (durable?.adminLevel) normalizeStatModifierMapInPlace(durable.adminLevel);
  if (durable?.archetype) normalizeStatModifierMapInPlace(durable.archetype);
  if (durable?.statLeveled) normalizeStatModifierMapInPlace(durable.statLeveled);
  if (durable?.derived) normalizeStatModifierMapInPlace(durable.derived);

  const stuffById = durable?.stuff?.byId;
  if (stuffById && typeof stuffById === "object") {
    for (const key of Object.keys(stuffById)) {
      stuffById[key] = normalizeStatModifierMap(stuffById[key]);
    }
  }

  const preview = entite.modifierStats?.preview;
  if (preview?.statLeveled) normalizeStatModifierMapInPlace(preview.statLeveled);
  if (preview?.generated) normalizeStatModifierMapInPlace(preview.generated);
  if (preview?.total) normalizeStatModifierMapInPlace(preview.total);

  normalizeBattleBoostsInPlace(entite);
}

function isReverseArchetypeGenerated(entite) {
  return entite?.modifierStats?.durable?.archetypeMeta?.source === "reverseArchetype";
}

function hasConfirmedLevelUpStats(entite) {
  const statLeveled = entite?.modifierStats?.durable?.statLeveled;
  if (!statLeveled || typeof statLeveled !== "object") return false;

  return Object.values(statLeveled).some(value => {
    if (value && typeof value === "object") {
      return (Number(value.current ?? 0) || 0) !== 0 ||
        (Number(value.max ?? 0) || 0) !== 0;
    }

    return (Number(value ?? 0) || 0) !== 0;
  });
}

function hasConfirmedManualLevelUp(entite) {
  const meta = entite?.modifierStats?.durable?.levelUpMeta;
  if (!meta || meta.source !== "manualLevelUp") return false;

  const confirmedLevel = Number(meta.confirmedLevel ?? 0) || 0;
  const reverseMeta = entite?.modifierStats?.durable?.archetypeMeta || {};
  const reverseBaseLevel =
    Number(
      reverseMeta.level ??
      reverseMeta.requestedLevel ??
      meta.reverseBaseLevel ??
      0
    ) || 0;

  return confirmedLevel > Math.max(0, reverseBaseLevel);
}

function clearReverseArchetypeGeneration(entite) {
  if (!isReverseArchetypeGenerated(entite)) return;

  entite.modifierStats.durable.archetype = {};
  entite.modifierStats.durable.archetypeMeta = null;

  if (entite?.Archetype?.meta?.source === "reverseArchetype") {
    delete entite.Archetype;
  }
}

function applyReverseArchetypeGeneration(entite, options = {}) {
  initModifierStats(entite);

  if (
    options.forceReverseArchetype !== true &&
    (hasConfirmedLevelUpStats(entite) || hasConfirmedManualLevelUp(entite))
  ) {
    // Manual investments already account for these levels; preserve only the generation baseline.
    return null;
  }

  const plan = buildReverseArchetypePlan(entite, options);
  if (!plan) {
    clearReverseArchetypeGeneration(entite);
    return null;
  }

  entite.modifierStats.durable.archetype = plan.delta;
  entite.modifierStats.durable.archetypeMeta = plan.meta;
  entite.Archetype = {
    ...plan.archetypeState,
    meta: plan.meta,
  };
  assignExperienceFromLevel(entite, plan.meta.level);

  return plan;
}

function getArchetypeEntryStep(entry) {
  return Number(entry?.step ?? entry?.stage ?? 0) || 0;
}

function isManualArchetypeHistoryEntry(entry) {
  if (!entry || !entry.key) return false;
  if (getArchetypeEntryStep(entry) > 0) return true;
  return Array.isArray(entry.milestone) && entry.milestone.some(Boolean);
}

function normalizeArchetypeHistoryEntry(entry, keyOverride = null) {
  if (!entry) return null;
  const key = String(keyOverride ?? entry.key ?? "").trim().toLowerCase();
  if (!key) return null;

  const step = getArchetypeEntryStep(entry);
  const milestone = Array.isArray(entry.milestone)
    ? entry.milestone.slice(0, step)
    : [];

  return {
    key,
    level: Number(entry.level ?? 1) || 1,
    step,
    uid: entry.uid || getArchetypeUID(),
    milestone,
  };
}

function findBestManualArchetypeEntry(arch, key) {
  const targetKey = String(key || "").trim().toLowerCase();
  if (!targetKey) return null;

  const candidates = [];
  if (arch?.current?.key === targetKey && isManualArchetypeHistoryEntry(arch.current)) {
    candidates.push(arch.current);
  }
  if (Array.isArray(arch?.inProgress)) {
    candidates.push(
      ...arch.inProgress.filter(entry =>
        String(entry?.key || "").trim().toLowerCase() === targetKey &&
        isManualArchetypeHistoryEntry(entry)
      )
    );
  }

  return candidates
    .map(entry => normalizeArchetypeHistoryEntry(entry, targetKey))
    .filter(Boolean)
    .sort((a, b) =>
      (b.level - a.level) ||
      (b.step - a.step)
    )[0] || null;
}

function hasAwakenedArchetypeState(arch) {
  const nonEgare = (entry) => {
    const key = String(entry?.key || "").trim().toLowerCase();
    return !!key && key !== "egare";
  };

  if (nonEgare(arch?.current)) return true;
  if (Array.isArray(arch?.inProgress) && arch.inProgress.some(nonEgare)) return true;
  if (Array.isArray(arch?.achieve) && arch.achieve.some(entry =>
    nonEgare(entry) || String(entry?.key || "").trim().toLowerCase() === "egare"
  )) {
    return true;
  }

  return false;
}

function collectManualInProgressEntries(arch, currentEntry = null) {
  const byKeyLevel = new Map();
  const add = (entry) => {
    if (!isManualArchetypeHistoryEntry(entry)) return;
    const normalized = normalizeArchetypeHistoryEntry(entry);
    if (!normalized) return;

    const id = `${normalized.key}:${normalized.level}`;
    const existing = byKeyLevel.get(id);
    if (
      !existing ||
      normalized.step > existing.step ||
      (normalized.step === existing.step && normalized.milestone.length > existing.milestone.length)
    ) {
      byKeyLevel.set(id, normalized);
    }
  };

  if (Array.isArray(arch?.inProgress)) arch.inProgress.forEach(add);
  add(currentEntry);

  return [...byKeyLevel.values()];
}

function getEffectiveCurrentArchetypeLevel(arch, key, previousCurrent = null) {
  const targetKey = String(key || "").trim().toLowerCase();

  if (String(previousCurrent?.key || "").trim().toLowerCase() === targetKey) {
    return Number(previousCurrent.level ?? 1) || 1;
  }

  const achievedLevels = Array.isArray(arch?.achieve)
    ? arch.achieve
        .filter(entry => String(entry?.key || "").trim().toLowerCase() === targetKey)
        .map(entry => Number(entry?.level ?? 0) || 0)
    : [];

  const highestAchieved = Math.max(0, ...achievedLevels);
  return highestAchieved > 0 ? highestAchieved + 1 : 1;
}

export function resolveEffectiveArchetypeKey(entite, statsOverride = null, levelOverride = null) {
  if (entite?.archetypeFrozen === true) return 'egare';
  const stats = statsOverride || entite?.stats || {};
  const source = { ...entite, stats, modifierStats: { ...entite?.modifierStats, preview: null } };
  const arch = entite?.Archetype || null;
  const awakened = hasAwakenedArchetypeState(arch);
  const level = levelOverride ?? entite?.level?.current ?? 1;

  return String(
    getClassFromAttributs(
      getSafe(source, "strength", 0),
      getSafe(source, "agility", 0),
      getSafe(source, "intelligence", 0),
      level,
      awakened,
      entite
    ) || "egare"
  ).trim().toLowerCase();
}

export function syncEffectiveArchetypeCurrent(entite, statsOverride = null) {
  if (!entite?.Archetype) return entite;
  if (entite.Archetype?.meta?.source === "reverseArchetype") return entite;

  const arch = entite.Archetype;
  const effectiveKey = resolveEffectiveArchetypeKey(entite, statsOverride);
  const manualCurrent = findBestManualArchetypeEntry(arch, effectiveKey);
  const previousCurrent = arch.current || null;

  const current = manualCurrent || {
    key: effectiveKey,
    level: getEffectiveCurrentArchetypeLevel(arch, effectiveKey, previousCurrent),
    step: 0,
    uid:
      String(previousCurrent?.key || "").trim().toLowerCase() === effectiveKey
        ? (previousCurrent.uid || getArchetypeUID())
        : getArchetypeUID(),
    milestone: [],
  };

  arch.current = current;
  arch.inProgress = collectManualInProgressEntries(arch, current);
  if (Array.isArray(arch.achieve)) {
    arch.achieve = arch.achieve
      .filter(isManualArchetypeHistoryEntry)
      .map(entry => normalizeArchetypeHistoryEntry(entry))
      .filter(Boolean);
  } else {
    arch.achieve = [];
  }

  return entite;
}

function removeGeneratedStatsFromDurableLeveled(entite) {
  const statLeveled = entite?.modifierStats?.durable?.statLeveled;
  if (!statLeveled) return;

  // Autonomous values live here too; generated bonuses stay in durable.derived.
  for (const key of ['speed', 'weight']) {
    delete statLeveled[key];
  }
}

function readSnapshotStatCapacity(entity, key, fallback = 0) {
  return statCapacityValue(
    entity?.stats?.[key] ??
    entity?.baseStats?.[key] ??
    fallback
  );
}

export function buildStuffModifierDelta(item) {
  const delta = {};
  const effects = Array.isArray(item?.Stuffeffets) ? item.Stuffeffets : [];

  for (const eff of effects) {
    if (!eff || (eff.type !== "stat-buff" && eff.type !== "stat-malus")) continue;

    const sourceStat = normalizeStatKey(eff.stat);
    const stat = sourceStat && eff.variant === '+' && !sourceStat.endsWith('Plus') ? `${sourceStat}Plus` : sourceStat;
    const sign = eff.type === "stat-malus" ? -1 : 1;
    const value = stat === 'shift' && isObjectStatDelta(eff.value)
      ? { current: (Number(eff.value.current) || 0) * sign, max: (Number(eff.value.max) || 0) * sign }
      : multiplyStuffEffectValue(eff.value, sign);
    if (!stat) continue;

    if (isObjectStatDelta(value)) {
      delta[stat] = addObjectStatDelta(delta[stat], value);
      continue;
    }

    if (value && typeof value === "object") {
      if (typeof value.flat === "number") {
        addFlatModifierDelta(delta, stat, value.flat);
      }
      if (typeof value.percent === "number") {
        addPercentModifierDelta(delta, stat, value.percent);
      }
      continue;
    }

    const isPercent =
      eff.mode === "percent" ||
      eff.valueType === "percent" ||
      eff.percent === true;

    if (isPercent) {
      addPercentModifierDelta(delta, stat, value);
    } else {
      addFlatModifierDelta(delta, stat, value);
    }
  }

  return delta;
}

function multiplyStuffEffectValue(value, multiplier = 1) {
  const factor = Number(multiplier) || 1;

  if (isObjectStatDelta(value)) {
    return {
      current: (Number(value.current ?? value.max ?? 0) || 0) * factor,
      max: (Number(value.max ?? value.current ?? 0) || 0) * factor,
    };
  }

  if (value && typeof value === "object") {
    const out = {};
    if (typeof value.flat === "number") out.flat = value.flat * factor;
    if (typeof value.percent === "number") out.percent = value.percent * factor;
    return out;
  }

  return (Number(value) || 0) * factor;
}

function setWeaponOrfevreStuffMeta(entite, computedStuff, sourceStats) {
  initModifierStats(entite);
  entite.modifierStats.durable.stuff.orfevre = {
    activePercent: computedStuff.activePercent,
    source: {
      weaponOrfevre: roundWeaponOrfevreContribution(sourceStats?.weaponOrfevre ?? 0),
      weaponOrfevrePlus: roundWeaponOrfevreContribution(sourceStats?.weaponOrfevrePlus ?? 0),
      weaponMastery: roundWeaponOrfevreContribution(sourceStats?.weaponMastery ?? 0),
      strength: roundWeaponOrfevreContribution(sourceStats?.strength ?? 0),
    },
    byId: computedStuff.detailsById,
    bonusById: computedStuff.bonusById,
    effectiveById: computedStuff.byId,
  };
}

function findStuffItemData(equippedId, equippedItems) {
  if (!equippedId || typeof equippedId !== "string" || !equippedId.startsWith("e")) {
    return null;
  }

  return getEquippedItemById(equippedId, equippedItems);
}

function normalizeEquippedModifierId(itemId) {
  if (!itemId || typeof itemId !== "string" || !itemId.startsWith("e")) return null;
  return itemId;
}

export function syncEntityStuffModifiers(entite, { equippedItems } = {}) {
  if (!entite) return entite;

  initModifierStats(entite);

  const sourceStuff =
    entite.stuff && typeof entite.stuff === "object"
      ? entite.stuff
      : {};
  const normalizedStuff = {};
  const slotEquippedIds = new Set();

  for (const [slotKey, rawSlot] of Object.entries(sourceStuff)) {
    const rawIds = Array.isArray(rawSlot)
      ? rawSlot
      : [];
    const normalizedIds = rawIds
      .map(normalizeEquippedModifierId)
      .filter(Boolean);

    normalizedStuff[slotKey] = normalizedIds;
    normalizedIds.forEach(equippedId => slotEquippedIds.add(equippedId));
  }

  entite.stuff = normalizedStuff;

  const nextById = {};

  for (const equippedId of slotEquippedIds) {
    const item = findStuffItemData(equippedId, equippedItems);
    if (!item) continue;
    ensureStuffArmorReserve(item);

    const delta = stripStuffResourceModifiers(stripStuffArmorModifier(buildStuffModifierDelta(item)));

    if (delta && Object.keys(delta).length > 0) {
      nextById[equippedId] = delta;
    }
  }

  entite.modifierStats.durable.stuff.byId = nextById;

  return entite;
}

function refreshDerivedDurable(entite, baseStats, { stuffByIdOverride = null } = {}) {
  initModifierStats(entite);

  const primary = applyModifiers(
    baseStats,
    entite.modifierStats,
    { includeDerived: false, stuffByIdOverride }
  );

  Object.assign(primary, filterRestrictedUmbras(entite, primary));
  applyDirectingPointLimits(entite, primary);
  const generatedUmbraStats = calculateGeneratedUmbraStats({ stats: primary, seuilUmbra: getUmbraThreshold(entite) });

  for (const key of GENERATED_UMBRA_TARGET_KEYS) {
    const value = Number(generatedUmbraStats[key] || 0);
    if (value > 0) {
      entite.modifierStats.durable.derived[key] = value;
    } else {
      delete entite.modifierStats.durable.derived[key];
    }
  }

  // transcendence → extraLife (flat)
  const transPts = getTranscendencePoints(primary);
  const extraLifeBonus = calculateTranscendenceExtraLife(transPts, getUmbraThreshold(entite));

  if (extraLifeBonus > 0) entite.modifierStats.durable.derived.extraLife = extraLifeBonus;
  else delete entite.modifierStats.durable.derived.extraLife;

const weaponMasteryPts = Number(primary.weaponMastery ?? 0) || 0;

const chargeBonus = weaponMasteryPts > 0
  ? calculateWeaponMasteryCharge(entite, weaponMasteryPts)
  : 0;

if (chargeBonus > 0) {
  entite.modifierStats.durable.derived.charge = chargeBonus;
} else {
  delete entite.modifierStats.durable.derived.charge;
}
}

function normalizeEternalLifeSource(src) {
  if (typeof src === "number") {
    const count = toNonNegInt(src);
    return count > 0 ? { current: count, max: count } : null;
  }

  if (src && typeof src === "object") {
    const maxRaw = toNonNegInt(src.max ?? src.current ?? 0);
    if (maxRaw <= 0) return null;

    const curRaw = toNonNegInt(src.current ?? maxRaw);
    return { current: Math.min(curRaw, maxRaw), max: maxRaw };
  }

  return null;
}

function normalizeExtraLifeSource(src) {
  if (typeof src === "number") {
    const n = toNonNegInt(src);
    return n > 0 ? { current: n, max: n } : null;
  }

  if (src && typeof src === "object") {
    const max = toNonNegInt(src.max ?? src.current ?? 0);
    if (max <= 0) return null;

    const curRaw = toNonNegInt(src.current ?? max);
    const cur = Math.min(curRaw, max);

    // ✅ garder même si cur === 0
    return { current: cur, max };
  }

  return null;
}

function normalizeFadedLifeSource(src) {
  // src = number ou {current} → on retourne un INT >=0
  if (typeof src === "number") return toNonNegInt(src);

  if (src && typeof src === "object") {
    return toNonNegInt(src.current ?? 0);
  }

  return 0;
}

export function rescaleHPCurrent(previousHP, nextMax) {
  const max = Math.max(1, Math.round(Number(nextMax) || 1));
  const current = previousHP?.current;
  if (!Number.isFinite(current)) return max;
  if (current <= 0) return 0;
  const oldMax = previousHP?.max;
  if (!Number.isFinite(oldMax) || oldMax <= 0) return Math.min(current, max);
  if (oldMax === max) return Math.min(current, max);
  // Integer HP, without killing a living entity through rounding alone.
  return Math.min(max, Math.max(1, Math.round(Math.min(1, current / oldMax) * max)));
}

function computeFinalStats(
  basePlusMods,
  previousHP,
  oldArmorCurrent,
  prevExtraLifeObj,
  prevEternalLifeObj,
  prevFadedLifeNumber,
  baseExtraLifeSrc,
  baseEternalLifeSrc,
  baseFadedLifeSrc,
  baseDayHpRegenSrc = 0 // ✅ baseStats.dayHpRegen (ou 0 si absent)
) {
  const out = structuredClone(basePlusMods);

  if (typeof out.extraLife === "number") delete out.extraLife;
  if (typeof out.eternalLife === "number") delete out.eternalLife;
  if (typeof out.fadedLife === "number") delete out.fadedLife;

  // --- HP (HP.max FINAL après bonus Vitalité/derived déjà inclus dans basePlusMods.HP) ---
  const hpMaxRaw = Math.max(1, Math.round(basePlusMods.HP ?? 1));
  const newHpMax = hpMaxRaw;

  const newHpCurrent = rescaleHPCurrent(previousHP, newHpMax);

  out.HP = { current: newHpCurrent, max: newHpMax };

  // --- DAY HP REGEN (baseStats.dayHpRegen + bonus Vitalité indexé sur HP.max FINAL) ---
  const dayHpRegenBase = Math.max(0, Math.round(toNumber(baseDayHpRegenSrc ?? 0, 0)));

  const vitality = Math.max(0, toNumber(basePlusMods.vitality ?? 0, 0)); // ✅ vitalité finale (mods inclus)
  const regenPercent = calculateVitalityRegenPercent(vitality, Number(out.strength) || 0);          // ✅ %
  const dayHpRegenFromVitality = calculateVitalityRegenAmount(out.HP.max, regenPercent); // ✅ bonus HP

  out.dayHpRegen = Math.min(Math.floor(out.HP.max * balanceData.regeneration.vitalityDayHp.maxPercent / 100), calculateTotalRegenAmount(dayHpRegenBase, dayHpRegenFromVitality));   // ✅ total
  // ⚠️ on garde dayHpRegen même si 0 (pas de delete)

  // --- ARMOR ---
  const armorMaxRaw = Math.max(0, Math.round(basePlusMods.armor ?? 0));
  if (armorMaxRaw > 0) {
    const armorCur = (typeof oldArmorCurrent === "number")
      ? Math.min(oldArmorCurrent, armorMaxRaw)
      : armorMaxRaw;

    out.armor = { current: armorCur, max: armorMaxRaw };
  } else {
    if (out.armor && typeof out.armor === "object") delete out.armor;
  }
  // Native reserve only. applyStatSystemTotals adds the shared Umbra grant and
  // initializes its starting charges once, preserving an already owned pool.
  out.movement = Math.max(0, Number(basePlusMods.movement) || 0);
  const baseShift = basePlusMods.shift;
  out.shift = baseShift && typeof baseShift === 'object'
    ? { current: Number(baseShift.current) || 0, max: Math.max(0, Number(baseShift.max) || 0) }
    : { current: 0, max: 1, baseDefault: true };
  // --- EXTRA LIFE ---
  const hasOwn = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

  const explicitExtraCurrent =
    (baseExtraLifeSrc && typeof baseExtraLifeSrc === "object" && hasOwn(baseExtraLifeSrc, "current"))
      ? toNonNegInt(baseExtraLifeSrc.current)
      : null;

  const baseExtraNorm = normalizeExtraLifeSource(baseExtraLifeSrc);

  const baseExtraMax =
    baseExtraNorm?.max ??
    ((baseExtraLifeSrc && typeof baseExtraLifeSrc === "object" && hasOwn(baseExtraLifeSrc, "max"))
      ? toNonNegInt(baseExtraLifeSrc.max)
      : 0);

  const baseExtraCur = baseExtraNorm?.current ?? 0;

  // Preserve reductions until they have been applied to the native life pool.
  const modExtra = Number(basePlusMods.extraLife) || 0;
  const extraMax = toNonNegInt(baseExtraMax + modExtra);

  const prevExtraCur =
    (prevExtraLifeObj && typeof prevExtraLifeObj === "object")
      ? toNonNegInt(prevExtraLifeObj.current)
      : null;

  let extraCur;
  if (prevExtraCur !== null) extraCur = Math.min(prevExtraCur, extraMax);
  else if (explicitExtraCurrent !== null) extraCur = Math.min(explicitExtraCurrent, extraMax);
  else extraCur = Math.min(toNonNegInt(baseExtraCur + modExtra), extraMax);

  if (extraCur > extraMax) extraCur = extraMax;

  if (extraMax > 0) out.extraLife = { current: extraCur, max: extraMax };
  else delete out.extraLife;

  // --- FADED LIFE ---
  const baseFaded = normalizeFadedLifeSource(baseFadedLifeSrc);
  const modFaded  = toNonNegInt(basePlusMods.fadedLife ?? 0);

  let fadedCur = baseFaded + modFaded;

  const prevFadedCur = (typeof prevFadedLifeNumber === "number")
    ? toNonNegInt(prevFadedLifeNumber)
    : null;

  if (prevFadedCur !== null) fadedCur = prevFadedCur;

  if (fadedCur > 0) out.fadedLife = fadedCur;
  else delete out.fadedLife;

  // --- ETERNAL LIFE ---
  const baseEternal = normalizeEternalLifeSource(baseEternalLifeSrc);
  const modEternalRaw = toNonNegInt(basePlusMods.eternalLife ?? 0);

  const eternalMax = (baseEternal?.max || 0) + modEternalRaw;

  const prevEternalCur =
    (prevEternalLifeObj && typeof prevEternalLifeObj === "object")
      ? toNonNegInt(prevEternalLifeObj.current)
      : null;

  let eternalCur = (baseEternal?.current || 0) + modEternalRaw;

  if (prevEternalCur !== null) eternalCur = Math.min(prevEternalCur, eternalMax);

  if (eternalMax > 0) out.eternalLife = { current: eternalCur, max: eternalMax };
  else delete out.eternalLife;

  // --- SPEED / VELOCITY ---
  const baseSpeed = basePlusMods.speed ?? 1000;
  const velocity = basePlusMods.velocity ?? 0;

  if (velocity > 0 && baseSpeed) {
    const { adjustedSpeed } = calculateVelocityReduction(velocity, baseSpeed);
    out.speed = adjustedSpeed;
  } else {
    out.speed = baseSpeed;
  }

  return out;
}

export function projectEntityForPower(entity) {
  const projected = { ...entity, baseStats: structuredClone(entity.baseStats || entity.stats || {}),
    modifierStats: structuredClone(entity.modifierStats || {}), battleBoosts: {}, stuff: {} };
  initModifierStats(projected);
  projected.modifierStats.durable.stuff = { byId: {} };
  projected.modifierStats.preview = {};
  projected.modifierStats.temp = {};
  const base = structuredClone(projected.baseStats);
  refreshDerivedDurable(projected, base, { stuffByIdOverride: {} });
  const values = filterRestrictedUmbras(projected, applyModifiers(base, projected.modifierStats, { stuffByIdOverride: {} }));
  projected.stats = computeFinalStats(values, null, undefined, null, null, undefined,
    base.extraLife, base.eternalLife, base.fadedLife, base.dayHpRegen || 0);
  applyStatSystemTotals(projected, projected.stats, getStatSystemInputs(projected, { preview: false, combat: false }));
  return projected;
}

export function recomputeEntityStats(entite, options = {}) {
  if (!entite) return entite;
  entite.seuilUmbra = getUmbraThreshold(entite);
  entite.archetypeFrozen = entite.archetypeFrozen === true;
  if (entite.archetypeFrozen && entite.Archetype?.current) entite.Archetype.current.key = 'egare';

  const { persistEquipment = true } = options;
  const equippedItems = options.equippedItems ?? (persistEquipment
    ? loadEquippedItems()
    : loadFromLocalStorage('equippedItems', []));
  const hpBeforeRecompute = options.hpBeforeRecompute ?? (entite.stats?.HP ? { ...entite.stats.HP } : null);
  const resourceStatsBeforeRecompute = entite.stats;
  const recomputeOptions = { ...options, persistEquipment, equippedItems, hpBeforeRecompute };

  initModifierStats(entite);
  normalizeEntityStatSources(entite);
  removeGeneratedStatsFromDurableLeveled(entite);

  ensureEntityLevelObject(entite);
  const catalog = entite.adminOnly ? allAttackDetails : attackDetails;
  ensureEntityAttackInstances(entite, catalog);
  entite.level.baseMax ??= calculateLvlMaxBaseEntite(entite, { baseMaxLevel: BASE_MAX_LEVEL });

  const baseStatsRaw = entite.baseStats || {};
  syncEntityStuffModifiers(entite, { equippedItems });
  if (!options.skipReverseArchetype) {
    applyReverseArchetypeGeneration(entite, { maxLevel: entite.level.max });
  }
  ensureEntityAttackInstances(entite, catalog);

  // ✅ Sources “life pools”
  const baseEternalLifeSrc = baseStatsRaw.eternalLife;
  const baseExtraLifeSrc   = baseStatsRaw.extraLife;
  const baseFadedLifeSrc   = baseStatsRaw.fadedLife;

  // ✅ baseStats.dayHpRegen (ou legacy)
  const baseDayHpRegenSrc = baseStatsRaw.dayHpRegen ?? 0;

  // ✅ On retire ces clés du flux “stats num”
  const baseStats = structuredClone(baseStatsRaw);
  delete baseStats.extraLife;
  delete baseStats.fadedLife;
  delete baseStats.eternalLife;

  /*
   * Passe 1 : stuff brut uniquement.
   * Elle fixe le pourcentage Orfèvre actif avant amplification, en incluant
   * les apports bruts du stuff en weaponMastery, strength et weaponOrfevre.
   */
  refreshDerivedDurable(entite, baseStats);
  const rawBasePlusMods = applyModifiers(baseStats, entite.modifierStats);
  Object.assign(rawBasePlusMods, filterRestrictedUmbras(entite, rawBasePlusMods));
  applyDirectingPointLimits(entite, rawBasePlusMods);
  const weaponOrfevreSourceStats = {
    weaponOrfevre: rawBasePlusMods.weaponOrfevre ?? 0,
    weaponOrfevrePlus: rawBasePlusMods.weaponOrfevrePlus ?? 0,
    weaponMastery: rawBasePlusMods.weaponMastery ?? 0,
    strength: rawBasePlusMods.strength ?? 0,
  };
  const weaponOrfevreStuffPercent =
    calculateWeaponOrfevreActivePercentFromStats(weaponOrfevreSourceStats, getUmbraThreshold(entite));
  const effectiveStuff = buildWeaponOrfevreStuffModifiersById(
    entite.modifierStats.durable.stuff.byId,
    weaponOrfevreStuffPercent
  );
  setWeaponOrfevreStuffMeta(entite, effectiveStuff, weaponOrfevreSourceStats);

  /*
   * Passe 2 : même socle, mais avec les contributions positives du stuff
   * amplifiées une seule fois par le pourcentage fixé en passe 1.
   */
  refreshDerivedDurable(entite, baseStats, { stuffByIdOverride: effectiveStuff.byId });

  // ✅ basePlusMods (HP inclut derived.HP via modifierStats.durable.derived)
  const basePlusMods = applyModifiers(
    baseStats,
    entite.modifierStats,
    { stuffByIdOverride: effectiveStuff.byId }
  );
  Object.assign(basePlusMods, filterRestrictedUmbras(entite, basePlusMods));
  applyDirectingPointLimits(entite, basePlusMods);

  const capAttackTimeReducStats = (stats) => {
  [
    "attackCooldownReduc",
    "attackPreparationReduc",
    "attackExecutionReduc",
    "attackRecoveryReduc",
  "attackProjectileSpeed"
  ].forEach(key => {
    if (stats[key] === undefined) return;
    stats[key] = Math.min(key === 'attackProjectileSpeed' ? globalThis.umbraProgression.hasteProjectileMaximum() : ATTACK_TIME_REDUC_CAP, Math.max(0, Number(stats[key]) || 0));
  });
};

capAttackTimeReducStats(basePlusMods);

  basePlusMods.weight =
  calculateGeneratedWeight({ ...entite, stats: basePlusMods }) +
  Number(basePlusMods.weight || 0);

  basePlusMods.marathon =
  Number(basePlusMods.marathon || 0) +
  Number(calculateMovementMarathonChance({ stats: basePlusMods }) || 0);

basePlusMods.trailer =
  Number(basePlusMods.trailer || 0) +
  Number(calculateMovementTrailerChance({ stats: basePlusMods }) || 0);

const weaponMasteryValue = Number(basePlusMods.weaponMastery || 0);

if (weaponMasteryValue > 0) {
  basePlusMods.weaponOrfevre =
    Number(basePlusMods.weaponOrfevre || 0) +
    Number(calculateWeaponOrfevreWeaponMastery({ stats: basePlusMods, seuilUmbra: getUmbraThreshold(entite) }, weaponMasteryValue) || 0) +
    Number(calculateWeaponOrfevreStrength({ stats: basePlusMods, seuilUmbra: getUmbraThreshold(entite) }) || 0);

  basePlusMods.weaponCollector =
    Number(basePlusMods.weaponCollector || 0) +
    Number(calculateWeaponMasteryTrophyChance({ stats: basePlusMods, seuilUmbra: getUmbraThreshold(entite) }, weaponMasteryValue) || 0) +
    Number(calculateWeaponMasteryTrophyStrengthBonus({ stats: basePlusMods, seuilUmbra: getUmbraThreshold(entite) }) || 0);
}

// const hasteValue = Number(basePlusMods.haste || 0);

// if (hasteValue > 0) {
  // basePlusMods.attackCooldownReduc =
    // Number(basePlusMods.attackCooldownReduc || 0) +
    // Number(calculateHasteCDReduc({ stats: basePlusMods }) || 0);

  // basePlusMods.attackPreparationReduc =
    // Number(basePlusMods.attackPreparationReduc || 0) +
    // Number(calculateHastePrepReduc({ stats: basePlusMods }, hasteValue) || 0);

  // basePlusMods.attackExecutionReduc =
    // Number(basePlusMods.attackExecutionReduc || 0) +
    // Number(calculateHasteExecReduc({ stats: basePlusMods }) || 0);

  // basePlusMods.attackProjectileSpeed =
    // Number(basePlusMods.attackProjectileSpeed || 0) +
    // Number(calculateHasteProjectilSpeed({ stats: basePlusMods }) || 0);

  // basePlusMods.attackRecoveryReduc =
    // Number(basePlusMods.attackRecoveryReduc || 0) +
    // Number(calculateHasteRecupReduc({ stats: basePlusMods }) || 0);
// }

const hpBattleRegenEntity = { ...entite, stats: basePlusMods };
const nativeHpBattleRegen = Math.max(0, Number(basePlusMods.hpBattleRegen) || 0);
const indestructibility = Math.max(0, Number(basePlusMods.indestructibility) || 0);
let generatedHpBattleRegen = 0;

if (indestructibility > 0) generatedHpBattleRegen = Math.max(0, Number(calculateHpBattleRegenStrengthRatio(hpBattleRegenEntity)) || 0) + Math.max(0, Number(calculateHpBattleRegenIndestructibilityRatio(hpBattleRegenEntity)) || 0);

const finalHpBattleRegen = nativeHpBattleRegen + generatedHpBattleRegen;

if (finalHpBattleRegen > 0) basePlusMods.hpBattleRegen = finalHpBattleRegen;
else delete basePlusMods.hpBattleRegen;

  const prevCurrentArmor = entite?.stats?.armor?.current;
  const prevMaxArmor = entite?.stats?.armor?.max;

  const prevEternalLifeObj =
    (entite?.stats?.eternalLife && typeof entite.stats.eternalLife === "object")
      ? entite.stats.eternalLife
      : null;

  const prevExtraLifeObj =
    (entite?.stats?.extraLife && typeof entite.stats.extraLife === "object")
      ? entite.stats.extraLife
      : null;

  const prevFadedLifeNumber =
    (typeof entite?.stats?.fadedLife === "number")
      ? entite.stats.fadedLife
      : (entite?.stats?.HP && typeof entite.stats.HP === "object" ? 0 : undefined);

  const computed = computeFinalStats(
    basePlusMods,
    hpBeforeRecompute,
    prevCurrentArmor,
    prevExtraLifeObj,
    prevEternalLifeObj,
    prevFadedLifeNumber,
    baseExtraLifeSrc,
    baseEternalLifeSrc,
    baseFadedLifeSrc,
    baseDayHpRegenSrc // ✅ NEW
  );

  applyStatSystemTotals(entite, computed, getStatSystemInputs(entite, { preview: false, combat: false }));
  // Capture the summon’s own generated stats once, before initializing HP and
  // armor layers. A later recomputation must not multiply already granted gains.
  const critical = entite.summonOrigin?.critical;
  if (critical && !entite.modifierStats.durable.summonCritical
      && grantSummonCritical(entite, critical, computed, basePlusMods)) {
    return recomputeEntityStats(entite, { ...recomputeOptions, skipReverseArchetype: true });
  }
  // A blank admin test entity has no implicit daily regeneration; explicit gains still apply.
  if (entite.adminZeroBaseline && !basePlusMods.vitality && !basePlusMods.dayHpRegen && !basePlusMods.dayHpRegenPlus) {
    computed.dayHpRegen = 0;
  }
  // Armor is a live pool: retain active capacity buffs before reconciling its remaining layers.
  const activeArmor = getStatSystemResult({ ...entite,
    modifierStats: { ...entite.modifierStats, preview: {} } }, 'armor');
  if (activeArmor?.present) computed.armor = { ...computed.armor, max: activeArmor.value };
  // Temporary stat effects also affect live resource capacities. Keep spent
  // resources spent; HP alone follows its existing percentage-preserving rule.
  if (Object.values(entite.battleBoosts || {}).some(boosts => boosts.length)) {
    const activeInputs = getStatSystemInputs(entite, { preview: false });
    for (const key of ['HP', 'extraLife', 'shift']) {
      const active = calculateStatSources(activeInputs, key);
      if (!active.present && key !== 'HP' && !entite.battleBoosts?.[key]) continue;
      const max = key === 'HP' ? Math.max(1, active.value) : Math.max(0, active.value);
      computed[key] = { ...computed[key], max, current: key === 'shift' ? Number(computed[key]?.current) || 0 : Math.min(Number(computed[key]?.current) || 0, max) };
    }
  }
  computed.HP.current = rescaleHPCurrent(hpBeforeRecompute, computed.HP.max);
  if (hpBeforeRecompute?.blessingGain > 0) computed.HP = blessHealthCapacity(
    { ...computed.HP, current: hpBeforeRecompute.current }, hpBeforeRecompute.blessingGain);
  if (hpBeforeRecompute?.corruptionLoss > 0) computed.HP = corruptHealthCapacity(
    { ...computed.HP, current: hpBeforeRecompute.current }, hpBeforeRecompute.corruptionLoss, computed.HP.max);
  entite.stats = computed;
  syncEntityResourceStocks(entite, equippedItems, resourceStatsBeforeRecompute, getGameDaySafe());
  syncEntityArmorLayers(entite, {
    equippedItems,
    previousArmorCurrent: prevCurrentArmor,
    previousArmorMax: prevMaxArmor,
    robustnessArmorMax: activeArmor?.umbra > 0 ? activeArmor.generated + activeArmor.umbraFlat : 0,
  });

  // --- REGEN BLOCKS (EternalLife) ---
  ensureEternalLifeRegen(entite, entite.stats?.eternalLife, {
    prune: true,
    preserveExisting: true,
  });
  updateEternalLifeRegenOrders(entite);
  syncEternalLifeCurrentFromRegen(entite);

  // --- REGEN BLOCKS (ExtraLife) ---
  ensureExtraLifeRegen(entite, entite.stats?.extraLife, {
    baseMaxRegen: EXTRA_LIFE_REGEN_BASE,
    step: EXTRA_LIFE_REGEN_STEP,
    prune: true,
    preserveExisting: true,
  });
  updateExtraLifeRegenOrders(entite);
  syncExtraLifeCurrentFromRegen(entite);

  // --- LEVEL MAX (Will) ---
  const will = basePlusMods.will ?? entite.baseStats?.will ?? entite.will ?? 0;
  const previousLevelCurrent = entite.level.current;
  entite.level.max = calculateLvlMaxEntiteWithWill(entite, will, { baseMaxLevel: BASE_MAX_LEVEL });
  entite.level.current = Math.min(entite.level.current, entite.level.max);

  if (
    hasReverseArchetypeConfig(entite) &&
    entite.level.current !== previousLevelCurrent
  ) {
    if (!options.skipReverseArchetype) {
      applyReverseArchetypeGeneration(entite, { maxLevel: entite.level.max });
    }
    return recomputeEntityStats(entite, recomputeOptions);
  }

  // --- STUFF SLOTS ---
  const finalCharge = entite.stats.charge ?? baseStats.charge ?? 0;
  const protectedIds = options.protectChargeMalus === false ? new Set()
    : getChargeMalusEquipmentIds(entite, effectiveStuff.byId);
  const slotNormalization = normalizeStuffSlots(entite, finalCharge, { preserve: true, persistEquipment, protectedIds });
  if (slotNormalization.changed) {
    return recomputeEntityStats(entite, recomputeOptions);
  }

  syncEffectiveArchetypeCurrent(entite);
  syncEntityEssenceRewards(entite);

  entite.statut ??= ["alive"];
  return entite;
}

export function enrichEntityStats(entite) {
  if (!entite) return entite;

  entite.baseStats ??= {};                 // ✅ IMPORTANT
  entite.baseStats.will ??= entite.will ?? 0;

  ensureEntityLevelObject(entite);
  initModifierStats(entite);
  recomputeEntityStats(entite);

  return entite;
}

function modifierParts(value) {
  if (typeof value === 'number') return [{ value, mode: 'flat' }];
  if (!value || typeof value !== 'object') return [];
  const capacityKey = value.max !== undefined ? 'max' : 'current';
  return ['flat', 'percent', capacityKey].filter(key => Number.isFinite(value[key]))
    .map(key => ({ value: Number(value[key]), mode: key === 'percent' ? 'percent' : 'flat' }));
}

function negativeModifierParts(value) {
  return modifierParts(value).filter(part => part.value < 0);
}

function getChargeMalusEquipmentIds(entity, byId) {
  const protectedIds = new Set();
  const generatedCharge = overrides => {
    const primary = applyModifiers(entity.baseStats, entity.modifierStats, { includeDerived: false, stuffByIdOverride: overrides });
    applyDirectingPointLimits(entity, primary);
    return Number(primary.weaponMastery) > 0
      ? calculateWeaponMasteryCharge(entity, primary.weaponMastery)
      : 0;
  };
  const currentGenerated = generatedCharge(byId);
  for (const [id, delta] of Object.entries(byId)) {
    if (negativeModifierParts(delta.charge).length) { protectedIds.add(id); continue; }
    const withoutMalus = { ...delta };
    let indirect = false;
    for (const key of ['weaponMastery']) {
      if (!negativeModifierParts(delta[key]).length) continue;
      indirect = true;
      withoutMalus[key] = typeof delta[key] === 'number' ? 0
        : Object.fromEntries(Object.entries(delta[key]).map(([part, value]) => [part, Math.max(0, Number(value) || 0)]));
    }
    if (indirect && generatedCharge({ ...byId, [id]: withoutMalus }) > currentGenerated) protectedIds.add(id);
  }
  return protectedIds;
}

export function getEquipmentSlotKeys(entity) {
  return Object.keys(entity?.stuff || {}).filter(key => /^slot\d+$/.test(key))
    .sort((a, b) => Number(a.slice(4)) - Number(b.slice(4)));
}

export function normalizeStuffSlots(entity, charge = 0, { preserve = true, persistEquipment = true, protectedIds = new Set() } = {}) {
  const prev = (entity.stuff && typeof entity.stuff === 'object') ? entity.stuff : {};
  const maxSlots = balanceData.weaponMastery.charge.max;
  const slotCount = Math.max(0, Math.min(maxSlots, Math.round(Number(charge) || 0)));
  const slots = {};
  const allowed = new Set();
  const removedEquippedIds = [];
  if (preserve) {
    for (const slotKey of getEquipmentSlotKeys(entity)) {
      if (allowed.size < maxSlots && prev[slotKey]?.some(id => protectedIds.has(id))) allowed.add(slotKey);
    }
  }
  for (let i = 1; allowed.size < slotCount; i++) allowed.add(`slot${i}`);

  const collectRemovedIds = (rawSlot) => {
    const ids = Array.isArray(rawSlot) ? rawSlot : [];
    ids
      .filter(id => typeof id === "string" && id.startsWith("e"))
      .forEach(id => removedEquippedIds.push(id));
  };

  for (const slotKey of allowed) {

    const ids = preserve && Array.isArray(prev[slotKey])
      ? prev[slotKey].filter(id => typeof id === "string" && id.startsWith("e"))
      : [];

    slots[slotKey] = ids.slice(0, 1);
    ids.slice(1).forEach(id => removedEquippedIds.push(id));
  }

  if (preserve) {
    for (const [slotKey, rawSlot] of Object.entries(prev)
      .sort(([a], [b]) => Number(b.slice(4)) - Number(a.slice(4)))) {
      if (!allowed.has(slotKey)) {
        if (removedEquippedIds.length === 0 || Object.keys(slots).length >= maxSlots) collectRemovedIds(rawSlot);
        else if (Array.isArray(rawSlot) && rawSlot.length) slots[slotKey] = rawSlot;
      }
    }
  }

  entity.stuff = slots;

  const uniqueRemovedEquippedIds = [...new Set(removedEquippedIds)];
  for (const equippedId of uniqueRemovedEquippedIds) {
    delete entity.modifierStats?.durable?.stuff?.byId?.[equippedId];
    if (persistEquipment) removeFromEquippedItemsStorage(equippedId);
  }

  return {
    changed: uniqueRemovedEquippedIds.length > 0,
    removedEquippedIds: uniqueRemovedEquippedIds,
  };
}

export function getMovementWeightConfig() {
  return { ...balanceData.movement.weight };
}

export function calculateGeneratedWeight(entity, config = {}) {
  if (entity?.adminZeroBaseline && readSnapshotStatCapacity(entity, 'HP', 1) <= 1
      && ['strength', 'agility', 'intelligence'].every(key => !readSnapshotStatCapacity(entity, key, 0))) return 0;
  const {
    weightMultiplier,
    strengthRelayThreshold,
    strengthRelayRatio,
    intelligenceRatio,
    strengthPassiveRatio,
    minCarryingPower,
  } = {
    ...getMovementWeightConfig(),
    ...config,
  };

  const hpMax = Math.max(1, readSnapshotStatCapacity(entity, "HP", 1));

  const level = Math.max(
    1,
    Number(entity?.level?.current ?? entity?.level ?? 1) || 1
  );

  const strength = Math.max(1, readSnapshotStatCapacity(entity, "strength", 1));

  const agility = Math.max(1, readSnapshotStatCapacity(entity, "agility", 1));

  const intelligence = Math.max(0, readSnapshotStatCapacity(entity, "intelligence", 0));

  const hpPerLevel = hpMax / level;

  const strengthCanRelayAgility = agility <= strength / strengthRelayThreshold;

  const agilityFromStrength = strengthCanRelayAgility
    ? strength * strengthRelayRatio
    : 0;

  const agilityFromIntelligence = intelligence * intelligenceRatio;

  const effectiveAgility =
    Math.max(agility, agilityFromStrength) +
    agilityFromIntelligence +
    strength * strengthPassiveRatio;

  const carryingPower = Math.max(minCarryingPower, effectiveAgility);
  const weightIndex = hpPerLevel / carryingPower;

  return Math.max(0, Math.min(100, Math.round(weightIndex * weightMultiplier)));
}

export function calculateVelocityReduction(velocity, baseSpeed) {
  // Vélocité is already the final percentage; all consumers share this timing.
  return globalThis.umbraProgression.velocityTiming(velocity, baseSpeed);
}

function getTranscendencePoints(basePlusMods) {
  const v = Number(basePlusMods?.transcendence ?? 0);
  return Math.max(0, Number.isFinite(v) ? v : 0);
}

export function calculateWeaponMasteryCharge(entity, value) {
  const points = value ?? (typeof entity === 'number' ? entity : getSafe(entity, 'weaponMastery', 0));
  return globalThis.umbraProgression.weaponMasteryDetails('charge', points, 0, 0, 0,
    getUmbraThreshold(entity)).generated;
}

function assignExperienceFromLevel(entity, generatedLevel = getEntityCurrentLevel(entity)) {
  ensureEntityLevelObject(entity);

  const currentLevel = generatedLevel;
  const levelData = levelDetails.find(l => l.level === currentLevel);

  entity.experience = levelData?.totalExperience || 0;
  return entity;
}

export { ensureEntityLevelObject, GENERATED_UMBRA_TARGET_KEYS, normalizeEquippedModifierId, assignExperienceFromLevel };

export function getStuffWeaponOrfevreBoostDetails(entite, itemOrDelta, options = {}) {
  const activePercent =
    options.activePercent !== undefined
      ? options.activePercent
      : getWeaponOrfevrePreviewActivePercent(entite);
  const rawDelta = Array.isArray(itemOrDelta?.Stuffeffets)
    ? buildStuffModifierDelta(itemOrDelta)
    : (itemOrDelta || {});

  return buildWeaponOrfevreStuffModifier(rawDelta, activePercent);
}

export function setLevelModifier(entite, deltaObj) {
  initModifierStats(entite);
  entite.modifierStats.durable.level = {
    ...(entite.modifierStats.durable.level || {}),
    ...normalizeStatModifierMap(deltaObj),
  };
  return recomputeEntityStats(entite);
}

export function setArchetypeModifier(entite, deltaObj) {
  initModifierStats(entite);
  entite.modifierStats.durable.archetype = {
    ...(entite.modifierStats.durable.archetype || {}),
    ...normalizeStatModifierMap(deltaObj),
  };
  return recomputeEntityStats(entite);
}

export function upsertStuffModifier(entite, itemId, deltaObj) {
  initModifierStats(entite);
  const equippedId = normalizeEquippedModifierId(itemId);
  if (!equippedId) return entite;

  const delta = normalizeStatModifierMap(stripStuffResourceModifiers(stripStuffArmorModifier(deltaObj)));

  if (Object.keys(delta).length > 0) {
    entite.modifierStats.durable.stuff.byId[equippedId] = {
      ...(entite.modifierStats.durable.stuff.byId[equippedId] || {}),
      ...delta
    };
  } else {
    delete entite.modifierStats.durable.stuff.byId[equippedId];
  }
  return recomputeEntityStats(entite);
}

export function removeStuffModifier(entite, itemId) {
  const equippedId = normalizeEquippedModifierId(itemId);

  if (equippedId && entite?.modifierStats?.durable?.stuff?.byId?.[equippedId]) {
    delete entite.modifierStats.durable.stuff.byId[equippedId];
    return recomputeEntityStats(entite);
  }
  return entite;
}

export function assignUniqueIDToEntities(entities) {
  if (!entities) return;

  // If caller passed a single entity object, wrap it.
  if (!Array.isArray(entities)) {
    // If it's array-like (NodeList, arguments, etc.), convert it.
    if (typeof entities.length === "number") {
      entities = Array.from(entities);
    } else {
      entities = [entities];
    }
  }

  entities.forEach(e => {
    if (e && !e.id) e.id = generateUniqueID();
  });
}
