import { ensureEntityLevelObject, getEntityLevelCurrent, getEntityLevelMax } from './progressionState.js';
import {
  PREVIEW_GENERATED_ONLY_KEYS, ensurePreviewGenerated, isZeroPreviewDelta,
  removeGeneratedStatsFromPreviewLeveled, isObjStat, addObj, getConfirmedStatValue, EXTRA_LIFE_GIVEN_EVERY_MAX,
  giveCurrentExtraLife, ComputeStatPreview,
} from './statPreview.js';
import { refillNativeLife } from './lifeReserve.js';
import { gameStorage as localStorage } from "../storage/sessionStorage.js";
import { STAT_SYSTEM_ORIGINS } from '../data/statSources.js';

import { calculateVitalityBonus } from './statSummary.js';
import { recomputeEntityStats, updateExtraLifeRegenOrders, updateEternalLifeRegenOrders, calculateVelocityReduction } from './model.js';
import { entites } from './battleRoster.js';
import { levelDetails } from './levelRules.js';
import { calculateRobustnessBonus } from '../items/armor.js';
import { getStatSystemInputs } from './statInputs.js';
import { calculateTranscendenceExtraLife } from './statMath.js';
import { getEquipmentResourceCurrent, syncLifeCurrent } from "../items/resourceStocks.js";
import { getAvailablePlayerExperience, spendPlayerExperience, creditPlayerExperience } from '../storage/playerState.js';
import { removeFromEquippedItemsStorage } from '../storage/equipmentStorage.js';
import { loadFromLocalStorage, saveToLocalStorage } from '../storage/valueStorage.js';
import { resetEntityAttackEssences } from "../items/essenceInventory.js";
import { syncEntityLinkedEssenceInventory } from "../items/essences.js";
import { getSafe } from './statAccess.js';
import { CLASS_INDEX, DEFAULT_CYCLE } from '../data/cycleData.js';
import { STAT_INDEX } from '../data/statsData.js';
import {
  getArchetypeConfig, getArchetypeMilestones, getArchetypeUID, getClassFromAttributs, getClassLabel,
  getCycleForKey, getCycleLenFor, resolveMutation,
} from './archetypeRules.js';
import { normalizeStatKey, normalizeStatModifierMapInPlace } from './statModifiers.js';

import { recordEntityProgression, countCompletedArchetypes } from '../storage/combatLedger.js';
import { grantEntityRobustnessArmor } from "../items/armor.js";
import { updateExperienceDisplay } from '../rendering/playerCounters.js';

// Reset progression and restore the entity's native state.
const RESET_FIELDS = [
  'level', 'experience', 'modifierStats', 'Archetype',
  'stats', 'stuff', 'extraLifeRegen', 'eternalLifeRegen', 'resourceStocks',
  'attackDetails', 'attacks', 'currentAttack', 'currentAttackId', 'attackEssenceInventory',
  'nativeAttacks', 'modifierAttacks', 'attackSelection',
];

function clonePlainData(value, ancestors = new Set()) {
  if (typeof value === 'function' || typeof value === 'symbol') return undefined;
  if (!value || typeof value !== 'object') return value;
  if (ancestors.has(value)) return undefined;
  if (!Array.isArray(value) && Object.getPrototypeOf(value) !== Object.prototype
      && Object.getPrototypeOf(value) !== null) return undefined;
  ancestors.add(value);
  const copy = Array.isArray(value) ? [] : {};
  for (const [key, entry] of Object.entries(value)) {
    const cloned = clonePlainData(entry, ancestors);
    if (cloned !== undefined) copy[key] = cloned;
  }
  ancestors.delete(value);
  return copy;
}

function rejectReset(message) {
  return { ok: false, refundXP: 0, refundPercent: 0, removedEssenceIds: [], returnedEquipmentIds: [], message };
}

function validateReset(entity) {
  if (!entity || entity.id == null || !entity.baseStats || !entity.stats?.HP) {
    return rejectReset('Entite introuvable ou statistiques absentes.');
  }
  if (entity.isDEAD || entity.isDead || entity.statut?.includes('dead') || !(Number(entity.stats.HP.current) > 0)) {
    return rejectReset('Une entite morte ne peut pas etre remise a zero.');
  }
  return null;
}

function equipmentIds(entity) {
  return new Set(Object.entries(entity.stuff || {})
    .sort(([a], [b]) => Number(b.slice(4)) - Number(a.slice(4)))
    .flatMap(([, ids]) => ids).filter(id => typeof id === 'string'));
}

function clearProgression(entity) {
  entity.level = { ...entity.level, current: 1 };
  entity.experience = 0;
  entity.modifierStats ??= {};
  entity.modifierStats.durable ??= {};
  const durable = entity.modifierStats.durable;
  for (const key of ['level', 'adminLevel', 'statLeveled', 'archetype', 'derived']) durable[key] = {};
  durable.archetypeMeta = null;
  delete durable.levelUpMeta;
  delete entity.modifierStats.preview;
  entity.Archetype = {
    current: { key: 'egare', level: 1, step: 0, milestone: [] },
    inProgress: [],
    achieve: [],
  };
}

function restoreResetResources(entity, fadedLife) {
  entity.stats.HP.current = entity.stats.HP.max;
  // Faded lives are consumable charges, never a refillable pool.
  const remaining = fadedLife + getEquipmentResourceCurrent(entity, 'fadedLife');
  if (remaining > 0) entity.stats.fadedLife = remaining;
  else delete entity.stats.fadedLife;
  for (const key of ['extraLife', 'eternalLife']) {
    const pool = entity.stats[key];
    if (!pool) continue;
    pool.current = pool.max;
    const reserve = entity[`${key}Regen`];
    if (reserve?.groups) refillNativeLife(reserve);
    for (const [slotKey, slot] of Object.entries(reserve || {})) {
      if (/^\d{3,}$/.test(slotKey)) slot.currentRegen = slot.maxRegen;
    }
    syncLifeCurrent(entity, key);
  }
  updateExtraLifeRegenOrders(entity);
  updateEternalLifeRegenOrders(entity);
}

export function previewEntityReset(entity) {
  const rejected = validateReset(entity);
  if (rejected) return rejected;

  // The refund uses committed stats, including battle boosts, never a level-up preview.
  const committed = { ...entity, modifierStats: { durable: entity.modifierStats?.durable } };
  const will = Number(getSafe(committed, 'will', 0)) || 0;
  const refundPercent = 30 + will;
  const investedXP = Math.max(0, Number(entity.experience) || 0);
  const refundXP = Math.floor(investedXP * refundPercent / 100);
  const projection = clonePlainData(entity);
  const beforeEquipment = equipmentIds(projection);
  const fadedLife = Math.max(0, (Number(entity.stats.fadedLife) || 0) - getEquipmentResourceCurrent(entity, 'fadedLife'));

  clearProgression(projection);
  const essenceReset = resetEntityAttackEssences(projection);
  if (!essenceReset.ok) return rejectReset(essenceReset.message);
  recomputeEntityStats(projection, { persistEquipment: false, protectChargeMalus: false });
  restoreResetResources(projection, fadedLife);
  const keptEquipment = equipmentIds(projection);

  return {
    ok: true,
    refundXP,
    refundPercent,
    removedEssenceIds: essenceReset.removedEssenceIds,
    returnedEquipmentIds: [...beforeEquipment].filter(id => !keptEquipment.has(id)),
    message: 'Entite remise au niveau 1.',
    projection,
  };
}

function applyProjection(target, projection) {
  const data = clonePlainData(projection);
  for (const key of RESET_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(data, key)) target[key] = data[key];
    else delete target[key];
  }
  // Keep the current attack attached to its live definition.
  target.currentAttack = target.attackDetails?.find(attack => (
    (attack.functionName || attack.attackId) === target.currentAttackId
  )) || target.currentAttack;
}

function persistAndSyncReset(entity) {
  const sameId = candidate => candidate && String(candidate.id) === String(entity.id);
  const saved = clonePlainData(entity);
  const armyA = loadFromLocalStorage('selectedArmyA', []);
  const inArmyA = Array.isArray(armyA) && armyA.some(sameId);
  if (inArmyA) saveToLocalStorage('selectedArmyA', armyA.map(entry => sameId(entry) ? saved : entry));

  const armyB = loadFromLocalStorage('ArmyB', { armies: {} });
  let changedArmyB = false;
  for (const army of Object.values(armyB?.armies || {})) {
    if (!Array.isArray(army.entities) || !army.entities.some(sameId)) continue;
    army.entities = army.entities.map(entry => sameId(entry) ? saved : entry);
    changedArmyB = true;
  }
  if (changedArmyB) saveToLocalStorage('ArmyB', armyB);

  const pools = [entites];
  if (typeof window !== 'undefined') pools.push(window.entites, window.selectedArmyA, window.selectedArmyB);
  for (const pool of pools) {
    if (!Array.isArray(pool)) continue;
    for (const copy of pool) {
      if (copy !== entity && sameId(copy)) applyProjection(copy, entity);
    }
  }
  return inArmyA;
}

export async function resetEntityProgression(entity, { refundExperience = true } = {}) {
  const rejected = validateReset(entity);
  if (rejected) return rejected;
  // Keep the asynchronous transaction boundary before committing the reset.
  await Promise.resolve();
  const preview = previewEntityReset(entity);
  if (!preview.ok) return preview;
  const { projection, ...result } = preview;
  const oldStats = clonePlainData(entity.stats);
  const adminShare = Math.min(1, Math.max(0, Number(entity.adminExperienceSpent) || 0) / Math.max(1, Number(entity.experience) || 0));
  if (!refundExperience) result.refundXP = 0;

  recordEntityProgression(entity);
  applyProjection(entity, projection);
  entity.adminExperienceSpent = 0;
  for (const id of result.returnedEquipmentIds) removeFromEquippedItemsStorage(id);
  syncEntityLinkedEssenceInventory(entity);
  const inArmyA = persistAndSyncReset(entity);
  if (refundExperience) {
    const adminRefund = Math.floor(result.refundXP * adminShare);
    creditPlayerExperience(adminRefund, { admin: true });
    creditPlayerExperience(result.refundXP - adminRefund);
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('entityProgressionCommitted', { detail: { entity, oldStats } }));
  if (typeof window !== 'undefined') {
    const detail = { source: 'entity-reset', entityId: entity.id, entite: entity, ...result };
    if (inArmyA) window.dispatchEvent(new CustomEvent('selectedArmyAUpdated', { detail }));
    window.dispatchEvent(new CustomEvent('entityProgressionReset', { detail }));
  }
  return result;
}

// Progression : experience, niveaux, previsions et confirmation.
export {
  CLASS_INDEX,
  DEFAULT_CYCLE,
  getArchetypeMilestones,
  getClassFromAttributs,
  getClassLabel,
  getCycleForKey,
  getCycleLenFor,
  resolveMutation,
};

export let playerExperience = getAvailablePlayerExperience();

export function setPlayerExperience(value) {
  const numericValue = Number(value);
  const next = Number.isFinite(numericValue) ? Math.max(0, Math.floor(numericValue)) : 0;
  const delta = next - getAvailablePlayerExperience();
  if (delta >= 0) creditPlayerExperience(delta);
  else spendPlayerExperience(-delta);
  playerExperience = getAvailablePlayerExperience();
  updateExperienceDisplay(playerExperience);
  return playerExperience;
}

for (const event of ['adminModeChanged', 'playerWalletChanged', 'playerExperienceUpdated']) {
  window.addEventListener(event, () => {
    playerExperience = getAvailablePlayerExperience();
    updateExperienceDisplay(playerExperience);
  });
}

export const attributS = [
  { label: "Force",         key: "strength",     short: "F" },
  { label: "Agilite",       key: "agility",      short: "A" },
  { label: "Intelligence",  key: "intelligence", short: "I" },
];
export const attribut_SHORT_TO_NAME = { F: 'force', A: 'agilite', I: 'intelligence' };
const KEY_TO_attributNAME    = { strength: 'force', agility: 'agilite', intelligence: 'intelligence' };
const whiteBarTimers = new Map();

function cloneLevelUpPlainData(value, fallback = null) {
  if (value === undefined) return fallback;

  const seen = new WeakSet();

  try {
    const json = JSON.stringify(value, (_key, val) => {
      if (typeof val === "function" || typeof val === "symbol") return undefined;

      if (val && typeof val === "object") {
        if (typeof Node !== "undefined" && val instanceof Node) return undefined;
        if (seen.has(val)) return undefined;
        seen.add(val);
      }

      return val;
    });

    return json == null ? fallback : JSON.parse(json);
  } catch (_) {
    // Certains objets vivants du jeu peuvent embarquer du DOM. Pour les
    // snapshots internes, on tente tout de même une copie native en repli.
  }

  try {
    return structuredClone(value);
  } catch (_) {
    return fallback;
  }
}

function getLevelUpEntityId(value) {
  const id = value && typeof value === "object" ? value.id : value;
  return id == null ? "" : String(id);
}

function isSameLevelUpEntityId(a, b) {
  const left = getLevelUpEntityId(a);
  const right = getLevelUpEntityId(b);
  return !!left && !!right && left === right;
}

function upsertLevelUpEntityById(list, entity) {
  if (!Array.isArray(list) || !entity) return -1;

  const entityId = getLevelUpEntityId(entity);
  if (!entityId) return -1;

  let targetIndex = list.findIndex(entry => isSameLevelUpEntityId(entry, entity));

  if (targetIndex === -1) {
    list.push(entity);
    targetIndex = list.length - 1;
  } else {
    list[targetIndex] = entity;
  }

  for (let i = list.length - 1; i >= 0; i--) {
    if (i === targetIndex || getLevelUpEntityId(list[i]) !== entityId) continue;
    list.splice(i, 1);
    if (i < targetIndex) targetIndex -= 1;
  }

  return targetIndex;
}

function syncLevelUpArrayInPlace(target, source) {
  if (!Array.isArray(target) || !Array.isArray(source)) return;
  target.splice(0, target.length, ...source.map(entry => cloneLevelUpPlainData(entry, entry)));
}

function syncLevelUpEntityObject(target, source) {
  if (!target || !source || target === source) return;

  Object.keys(target).forEach(key => {
    if (!(key in source)) delete target[key];
  });
  Object.assign(target, cloneLevelUpPlainData(source, source));
}

function syncLevelUpEntityInPool(pool, entity) {
  if (!Array.isArray(pool) || !entity) return false;

  const idx = pool.findIndex(entry => isSameLevelUpEntityId(entry, entity));
  if (idx === -1) return false;

  syncLevelUpEntityObject(pool[idx], entity);
  return true;
}

function persistConfirmedLevelUpEntity(entite) {
  if (!entite?.id) return;

  let selectedArmy = [];
  try {
    const rawArmy = JSON.parse(localStorage.getItem("selectedArmyA") || "[]");
    selectedArmy = Array.isArray(rawArmy) ? rawArmy : [];
  } catch (_) {
    selectedArmy = [];
  }

  const storedEntite = cloneLevelUpPlainData(entite, entite);
  if (storedEntite?.level && typeof storedEntite.level === "object") {
    storedEntite.level.current = getEntityLevelCurrent(entite);
  }
  upsertLevelUpEntityById(selectedArmy, storedEntite);

  saveToLocalStorage("selectedArmyA", selectedArmy);

  if (typeof window !== "undefined") {
    if (Array.isArray(window.selectedArmyA)) {
      syncLevelUpArrayInPlace(window.selectedArmyA, selectedArmy);
    } else {
      window.selectedArmyA = selectedArmy.map(entry => cloneLevelUpPlainData(entry, entry));
    }

    syncLevelUpEntityInPool(window.entites, storedEntite);
    syncLevelUpEntityInPool(window.selectedArmyB, storedEntite);

    window.dispatchEvent(new CustomEvent("selectedArmyAUpdated", {
      detail: {
        source: "level-up",
        entityId: storedEntite.id,
        entite: storedEntite
      }
    }));
  }

  syncLevelUpEntityInPool(entites, storedEntite);
}

function markConfirmedLevelUpMeta(entite, targetLevel) {
  if (!entite) return;

  entite.modifierStats ??= {};
  entite.modifierStats.durable ??= {};

  const durable = entite.modifierStats.durable;
  const previousMeta = durable.levelUpMeta || {};
  const reverseMeta = durable.archetypeMeta || {};
  const confirmedLevel =
    Number(targetLevel ?? getEntityLevelCurrent(entite)) ||
    getEntityLevelCurrent(entite);
  const reverseBaseLevel =
    Number(
      reverseMeta.level ??
      reverseMeta.requestedLevel ??
      previousMeta.reverseBaseLevel ??
      0
    ) || 0;

  durable.levelUpMeta = {
    ...previousMeta,
    source: "manualLevelUp",
    confirmedLevel,
    reverseBaseLevel,
  };
}

function setEntityLevelCurrent(entite, value) {
  if (!entite) return;
  ensureEntityLevelObject(entite);

  const max = entite.level.max;
  const clamped = Math.min(Math.max(1, value), max);

  entite.level.current = clamped;
  return clamped;
}

export function updateNickname(entite, newNickname, currentNickname) {
    newNickname = newNickname.trim();
    entite.nickname = newNickname;
    currentNickname.textContent = newNickname || 'Aucun surnom défini';
    console.log(`Le surnom de l'entité ID ${entite.id} a été modifié en : "${newNickname || 'Aucun'}"`);
}

// Achat direct de niveaux : cout, application et notification du solde.

function levelUpWithXP(entite, xpCost) {
    playerExperience = getAvailablePlayerExperience();
    if (playerExperience >= xpCost) {
        // Retrancher l'XP du joueur
        const payment = spendPlayerExperience(xpCost);
        if (!payment) return;
        entite.adminExperienceSpent = (Number(entite.adminExperienceSpent) || 0) + payment.admin;
        playerExperience = getAvailablePlayerExperience();

        // Ajouter l'XP à l'entité
        entite.experience += xpCost;

        let currentLevel = getEntityLevelCurrent(entite);
        const maxLevelForEntity = getEntityLevelMax(entite);

        let nextLevelData = levelDetails.find(level => level.level === currentLevel + 1);

        while (
          nextLevelData &&
          entite.experience >= nextLevelData.totalExperience &&
          currentLevel < maxLevelForEntity
        ) {
            currentLevel++;
            setEntityLevelCurrent(entite, currentLevel);
            nextLevelData = levelDetails.find(level => level.level === currentLevel + 1);

            console.log(`🎉 ${entite.name} est passé au niveau ${currentLevel} !`);

            const levelDisplay = document.querySelector(`#level-${entite.id}`);
            if (levelDisplay) {
                levelDisplay.textContent = `Niveau actuel : ${currentLevel}`;
            }
        }

        recordEntityProgression(entite, { experienceSpent: xpCost });
        // Sauvegarde dans selectedArmyA
        const enrichedArmyA = JSON.parse(localStorage.getItem('selectedArmyA')) || [];
        const index = enrichedArmyA.findIndex(e => e.id === entite.id);
        if (index !== -1) {
            enrichedArmyA[index] = entite;
            localStorage.setItem('selectedArmyA', JSON.stringify(enrichedArmyA));
        }

        // Sauvegarder l'XP joueur
        console.log(`Experience restante du joueur : ${playerExperience}`);

        updateExperienceDisplay(playerExperience);
    } else {
        console.warn("Pas assez d'Experience pour augmenter le niveau !");
    }
}

export function buildCostMap(levelDetails) {
  const map = new Map();
  for (const l of levelDetails) map.set(l.level, l.cost);
  return map;
}
export function costAt(costMap, level) { return costMap.get(level) ?? null; }

function determineNextSubStat(attributName, counters, subHistory, currentLevel = 1) {
  const { stratArchetype } = getArchetypeConfig();

  // 1️⃣ Archetype réel
  const realKey = String(
    getClassFromAttributs(
      counters.force,
      counters.agilite,
      counters.intelligence,
      currentLevel
    )
  ).trim().toLowerCase();

  // 2️⃣ Archetype verrouillé tant que pas éveillé
  const classKey = (currentLevel < stratArchetype)
    ? "egare"
    : realKey;

  // 3️⃣ Cycle (normal ou “égaré” forcé)
  const cycle = CLASS_INDEX[classKey]?.cycle ?? DEFAULT_CYCLE;

  // 4️⃣ Index du cycle selon historique
  const idx = (subHistory[attributName]?.length ?? 0) % cycle.length;

  // 5️⃣ Résolution mutation + nom final d’étape
  const rawCycleName = String(cycle[idx]).trim();
  const { finalName: cycleName, mutationLevel } = resolveMutation(
    rawCycleName,
    counters.force,
    counters.agilite,
    counters.intelligence
  );

  // 6️⃣ Sous-stat attribuée
  const key =
    STAT_INDEX.typeToKey[attributName]?.[cycleName] ||
    STAT_INDEX.byattribut[attributName]?.[0];

  // 7️⃣ Historique
  if (!subHistory[attributName]) subHistory[attributName] = [];
  subHistory[attributName].push(key);

  // 8️⃣ Logs
  console.log("🔹 Sous-stat attribuée :");
  console.log("   Attribut :", attributName);
  console.log("   Archetype actif :", classKey);
  console.log("   (Archetype réel :", realKey, ")");
  console.log("   Cycle :", cycle);
  console.log("   Index :", idx);
  console.log("   Étape brute :", rawCycleName);
  console.log("   Étape finale :", cycleName);
  console.log("   Mutation level :", mutationLevel);
  console.log("   Clé attribuée :", key);
  console.log("   Historique :", subHistory[attributName]);

  return { key, classKey, cycleName, mutationLevel };
}

export function initArchetypeProgress(entite) {
  const progress = {};

  if (!entite || !entite.Archetype) return progress;
  const arch = entite.Archetype;

  const register = (entry) => {
    if (!entry || !entry.key) return;
    const key   = String(entry.key).toLowerCase();
    const lvl   = entry.level ?? 1;
    const stage = entry.step ?? entry.stage ?? 0;
    const uid   = entry.uid || getArchetypeUID();
    const milestoneArr = Array.isArray(entry.milestone)
      ? [...entry.milestone]
      : [];

    const existing = progress[key];
    // On garde la version la plus “avancée”
    if (!existing ||
        lvl > existing.level ||
        (lvl === existing.level && stage > existing.stage)) {
      progress[key] = {
        level: lvl,
        stage,
        uid,
        milestones: milestoneArr.slice(0, stage)
      };
    }
  };

  if (arch.current) register(arch.current);
  if (Array.isArray(arch.inProgress)) arch.inProgress.forEach(register);

  // arch.achieve reste pour state.achievedArchetypes, pas dans progress

  return progress;
}

function removeOtherLevels(obj, archetypeName, keepLevel) {
  const base = String(archetypeName).toLowerCase() + ' ';
  const keepKey = buildArchetypeKey(archetypeName, keepLevel);
  for (const key of Object.keys(obj)) {
    if (key.startsWith(base) && key !== keepKey) {
      delete obj[key]; // on enlève les niveaux obsolètes (ex. "shinobi 1")
    }
  }
}

function applyModifiers(target, modSet) {
  if (!modSet?.statLeveled) return;

  for (const [k, v] of Object.entries(modSet.statLeveled)) {
    const key = normalizeStatKey(k);
    if (!key) continue;

    if (isObjStat(v)) {
      target[key] = addObj(target[key], v);      // ✅ HP current/max
    } else {
      target[key] = Number(target[key] ?? 0) + Number(v ?? 0);
    }
  }
}

function isEntityAwakened(entite) {
  return !!(
    entite?.Archetype?.current &&
    entite.Archetype.current.key &&
    entite.Archetype.current.key !== "egare"
  );
}

export function getLevelUpAttributes(entite, includePreview = false) {
  const source = includePreview ? entite : {
    ...entite,
    modifierStats: { ...entite.modifierStats, preview: null },
  };
  return Object.fromEntries(['strength', 'agility', 'intelligence']
    .map(key => [key, Number(getSafe(source, key, 0)) || 0]));
}

function applyCurrentPoolDelta(entite, key, delta) {
  const currentDelta = Number(delta?.current ?? 0) || 0;
  if (!currentDelta || !entite?.stats?.[key] || typeof entite.stats[key] !== "object") {
    return;
  }

  const pool = entite.stats[key];
  const max = Number(pool.max ?? 0) || 0;
  pool.current = Math.max(
    0,
    Math.min(max, (Number(pool.current ?? 0) || 0) + currentDelta)
  );
}

function applyConfirmedGeneratedPoolDeltas(entite, generated = {}) {
  grantEntityRobustnessArmor(entite, generated.armor?.current);
  applyCurrentPoolDelta(entite, "extraLife", generated.extraLife);
}
function getMaxHPValue(entite) {
  const hp = entite?.stats?.HP ?? entite?.baseStats?.HP;
  if (hp && typeof hp === "object") return Number(hp.max ?? 0) || 0;
  return Number(hp ?? 0) || 0;
}

function syncPreviewHPFromVitality(entite) {
  const preview = entite?.modifierStats?.preview;
  if (!preview?.statLeveled) return;
  if (!entite?.stats?.HP || typeof entite.stats.HP !== "object") return;

  const generated = ensurePreviewGenerated(entite);
  delete preview.statLeveled.HP;

  const baseVit = getConfirmedStatValue(entite, "vitality", 0);       // baseline (sans preview)
  const baseStrength = getConfirmedStatValue(entite, "strength", 0);
  const inputs = getStatSystemInputs(entite);
  const limit = globalThis.umbraProgression.getUmbraThreshold(entite);
  const deltaHP = calculateVitalityBonus(Number(inputs.vitality) || 0, Number(inputs.strength) || 0, limit)
    - calculateVitalityBonus(baseVit, baseStrength, limit);

  if (deltaHP === 0) {
    delete generated.HP;
    delete preview.meta?.derived?.hpFromVitality;
    return;
  }

  generated.HP = { current: deltaHP, max: deltaHP };
  preview.meta ??= {};
  preview.meta.derived ??= {};
  preview.meta.derived.hpFromVitality = true;
}
function syncPreviewArmorFromRobustness(entite) {
  const preview = entite?.modifierStats?.preview;
  if (!preview?.statLeveled) return;

  const generated = ensurePreviewGenerated(entite);
  delete preview.statLeveled.armor;

  // base = stats durables déjà calculées (comme pour HP)
  const baseRob = getConfirmedStatValue(entite, "robustness", 0);
  const dr = Number(preview.statLeveled.robustness ?? 0);
  const baseStrength = getConfirmedStatValue(entite, "strength", 0);
  const ds = Number(preview.statLeveled.strength ?? 0);

  const deltaArmor =
    calculateRobustnessBonus(baseRob + dr, baseStrength + ds, globalThis.umbraProgression.getUmbraThreshold(entite)) - calculateRobustnessBonus(baseRob, baseStrength, globalThis.umbraProgression.getUmbraThreshold(entite));

  if (deltaArmor === 0) {
    delete generated.armor;
    delete preview.meta?.derived?.armorFromRobustness;
    return;
  }

  generated.armor = { current: deltaArmor, max: deltaArmor };
  preview.meta ??= {};
  preview.meta.derived ??= {};
  preview.meta.derived.armorFromRobustness = true;
}
function syncPreviewSpeedFromVelocity(entite) {
  const preview = entite?.modifierStats?.preview;
  if (!preview?.statLeveled) return;

  const generated = ensurePreviewGenerated(entite);
  delete preview.statLeveled.speed;

  const dv = Number(preview.statLeveled.velocity ?? 0) || 0;

  preview.meta ??= {};
  preview.meta.derived ??= {};

  if (!dv) {
    delete generated.speed;
    delete preview.meta.derived.speedFromVelocity;
    return;
  }

  // baseSpeed = vitesse "de référence" avant réduction vel
  const baseSpeed = Number(entite?.baseStats?.speed ?? 1000) || 0;

  // vel permanente (déjà durable), sans preview
  const baseVel = getConfirmedStatValue(entite, "velocity", 0);

  // oldAdjusted = la speed actuelle (déjà réduite) => fiable et évite les dérives
  const oldAdjusted = getConfirmedStatValue(entite, "speed", baseSpeed) || baseSpeed;

  const newAdjusted =
    (baseSpeed > 0 && (baseVel + dv) > 0)
      ? calculateVelocityReduction(baseVel + dv, baseSpeed).adjustedSpeed
      : baseSpeed;

  const delta = newAdjusted - oldAdjusted; // négatif = mieux

  if (!delta) {
    delete generated.speed;
    delete preview.meta.derived.speedFromVelocity;
    return;
  }

  generated.speed = delta;                         // float ms OK
  preview.meta.derived.speedFromVelocity = true;   // marqueur dérivé
}

function syncPreviewExtraLifeFromTranscendence(entite) {
  const preview = entite?.modifierStats?.preview;
  if (!preview?.statLeveled) return;

  const generated = ensurePreviewGenerated(entite);
  delete preview.statLeveled.extraLife;

  const baseTr = Number(entite.stats?.transcendence ?? 0);
  const dtr    = Number(preview.statLeveled.transcendence ?? 0);

  const beforeMax = calculateTranscendenceExtraLife(baseTr, globalThis.umbraProgression.getUmbraThreshold(entite));
  const afterMax  = calculateTranscendenceExtraLife(baseTr + dtr, globalThis.umbraProgression.getUmbraThreshold(entite));

  const deltaMax = afterMax - beforeMax;

  // ✅ DELTA current selon paliers (1er point => +1 current, puis tous les N max)
  const deltaCurrent = giveCurrentExtraLife(beforeMax, afterMax, EXTRA_LIFE_GIVEN_EVERY_MAX);

  // Rien à faire → on nettoie
  if (!dtr || (deltaMax === 0 && deltaCurrent === 0)) {
    delete generated.extraLife;
    delete preview.meta?.derived?.extraLifeFromTranscendence;
    return;
  }

  generated.extraLife = {
    current: deltaCurrent,
    max: deltaMax
  };
  preview.meta ??= {};
  preview.meta.derived ??= {};
  preview.meta.derived.extraLifeFromTranscendence = true;
}

// Sauvegarde de la progression confirmee et de ses archetypes.
export function saveEntityLevelUP(entite, state, payment) {
  const completedBefore = countCompletedArchetypes(entite);
  const experienceSpent = Math.max(0, Number(state.xpBaseline ?? playerExperience) - (Number(state.tempXP) || 0));
  if (!payment) return false;
  entite.adminExperienceSpent = (Number(entite.adminExperienceSpent) || 0) + payment.admin;
  const hasManualArchetypeStep = (entry) => {
    if (!entry || !entry.key) return false;
    const step = Number(entry.step ?? entry.stage ?? 0) || 0;
    if (step > 0) return true;
    return Array.isArray(entry.milestone) && entry.milestone.some(Boolean);
  };

  const toStoredArchetypeEntry = (key, val) => {
    const step = Number(val.step ?? val.stage ?? 0) || 0;
    const milestonesArr = Array.isArray(val.milestone)
      ? val.milestone.slice(0, step)
      : Array.isArray(val.milestones)
        ? val.milestones.slice(0, step)
        : [];

    return {
      key: String(key ?? val.key ?? "").toLowerCase(),
      level: Number(val.level ?? 1) || 1,
      step,
      uid: val.uid || getArchetypeUID(),
      milestone: milestonesArr
    };
  };

  // 1️⃣ Appliquer les valeurs confirmées côté entité
  const maxLevelForEntity = getEntityLevelMax(entite);
  const targetLevel = Math.min(state.tempLevel, maxLevelForEntity);
  setEntityLevelCurrent(entite, targetLevel);
  entite.experience = Math.max(0, Number(entite.experience) || 0) +
    experienceSpent;
  playerExperience = getAvailablePlayerExperience();

  const confirmedStats = {
    strength: Number(state.stats?.strength ?? entite.stats?.strength ?? entite.baseStats?.strength ?? 0) || 0,
    agility: Number(state.stats?.agility ?? entite.stats?.agility ?? entite.baseStats?.agility ?? 0) || 0,
    intelligence: Number(state.stats?.intelligence ?? entite.stats?.intelligence ?? entite.baseStats?.intelligence ?? 0) || 0,
  };

  // 2️⃣ Classe réelle dérivée des attributs (en tenant compte de l'éveil)
  const currentLevel = getEntityLevelCurrent(entite);
  const realKey = String(
    getClassFromAttributs(
      confirmedStats.strength,
      confirmedStats.agility,
      confirmedStats.intelligence,
      currentLevel,
      !!state.awakened,
      entite
    )
  ).trim().toLowerCase();

  // 👉 Tant qu'on n’est PAS éveillé, l'archetype actif logique reste "egare"
  const activeName = state.awakened ? realKey : "egare";

  // Sécurité : s’assurer qu’il existe une entrée pour l’actif
  state.archetypeProgress ??= {};
  if (!state.archetypeProgress[activeName]) {
    state.archetypeProgress[activeName] = {
      level: 1,
      stage: 0,
      uid: getArchetypeUID(),
      milestones: []      // interne, pas stocké tel quel sur l’entité
    };
  }

  // 🔥 Ajout des uid / milestones manquants sur tous les archetypes en progression
  for (const [key, entry] of Object.entries(state.archetypeProgress)) {
    if (!entry.uid) entry.uid = getArchetypeUID();
    if (!Array.isArray(entry.milestones)) entry.milestones = [];
  }

  const ap = state.archetypeProgress[activeName];

  // 3️⃣ On part de ce qui existe éventuellement déjà sur l’entité
  const prevArch = entite.Archetype || {};
  let achieve = Array.isArray(prevArch.achieve) ? [...prevArch.achieve] : [];

  const mergeAchieve = (snap) => {
    if (!snap || !snap.key) return;

    const key   = String(snap.key).toLowerCase();
    const level = snap.level ?? 1;
    const step  = snap.step ?? snap.stage ?? 0;
    const uid   = snap.uid || getArchetypeUID();
    const milestoneArr = Array.isArray(snap.milestone) ? [...snap.milestone] : [];

    const storedSnap = { key, level, step, uid, milestone: milestoneArr };
    if (!hasManualArchetypeStep(storedSnap)) return;

    let existing = achieve.find(a => a.key === key && a.level === level);
    if (!existing) {
      achieve.push(storedSnap);
    } else {
      if (!existing.uid) existing.uid = uid;
      if ((step | 0) > (existing.step | 0)) {
        existing.step = step;
      }
      if (!Array.isArray(existing.milestone) || !existing.milestone.length) {
        existing.milestone = milestoneArr;
      }
    }
  };

  // 4️⃣ Hydrate depuis les snapshots de cycles terminés
  if (state.egareCycleSnapshot) {
    mergeAchieve(state.egareCycleSnapshot);
  }
  if (Array.isArray(state.achievedArchetypes)) {
    state.achievedArchetypes.forEach(mergeAchieve);
  }

  achieve = achieve
    .filter(hasManualArchetypeStep)
    .map(entry => toStoredArchetypeEntry(entry.key, entry));

  // 5️⃣ Construction d’inProgress : uniquement les archétypes ayant reçu
  // au moins un point manuel de level-up. Un basculement par stuff reste
  // visible en current, mais ne crée pas d'historique gratuit.
  let inProgress = Object.entries(state.archetypeProgress)
    .map(([key, val]) => toStoredArchetypeEntry(key, val))
    .filter(hasManualArchetypeStep);

  // current = archetype actif
  const current = toStoredArchetypeEntry(activeName, ap);

  // Si current a vraiment reçu un point, il appartient aussi à l'historique.
  // Sinon il reste un état effectif pur, typiquement obtenu par équipement.
  if (hasManualArchetypeStep(current)) {
    const idxCurrent = inProgress.findIndex(e =>
      e.key === current.key &&
      e.level === current.level
    );
    if (idxCurrent === -1) {
      inProgress.push({ ...current });
    } else {
      inProgress[idxCurrent] = { ...current };
    }
  }

  // 7️⃣ Affectation finale sur l’entité
  entite.Archetype = { current, inProgress, achieve };

  // 8️⃣ Nettoyage ancien format
  delete entite.archetype;
  delete entite.currentArchetype;
  delete entite.archetypeKey;

  // 9️⃣ Recalcul complet des stats définitives
  markConfirmedLevelUpMeta(entite, targetLevel);
  recomputeEntityStats(entite, { skipReverseArchetype: true });
  setEntityLevelCurrent(entite, targetLevel);
  markConfirmedLevelUpMeta(entite, getEntityLevelCurrent(entite));
  syncEntityLinkedEssenceInventory(entite);

  // 🔟 Sauvegarde locale + synchro des copies vivantes
  recordEntityProgression(entite, { experienceSpent, completedBefore });
  persistConfirmedLevelUpEntity(entite);

  // 1️⃣1️⃣ Réinitialisation de l’état temporaire
 if (state.touchedArchetypes?.clear) state.touchedArchetypes.clear();
  state.history    = [];
  state.investedXP = 0;
  state.tempLevel  = getEntityLevelCurrent(entite);

  state.awakened = entite.archetypeFrozen !== true && !!(
    entite.Archetype?.current &&
    entite.Archetype.current.key &&
    entite.Archetype.current.key !== "egare"
  );

  state.egareCycleSnapshot = null;

  if (entite.modifierStats?.preview) {
    entite.modifierStats.preview.statLeveled = {};
  }
}

// Etat temporaire de la montee de niveau et instantanes de sauvegarde.
export function createLevelUpDraft(entite, availableExperience = playerExperience) {
  const alreadyAwakened =
    !!(entite?.Archetype?.current &&
       entite.Archetype.current.key &&
       entite.Archetype.current.key !== "egare");

  const initialLevel = getEntityLevelCurrent(entite);

  const state = {
    currentEntity: entite,
    tempLevel: initialLevel,
    tempXP: availableExperience,
    investedXP: 0,
    history: [],
    archetypeProgress: initArchetypeProgress(entite),
    touchedArchetypes: new Set(),
    stats: getLevelUpAttributes(entite),
    investmentCounters: { force: 0, agilite: 0, intelligence: 0 },
    subHistory: { force: [], agilite: [], intelligence: [] },
    xpBaseline: availableExperience,
    awakened: alreadyAwakened,
    egareCycleSnapshot: null,
    achievedArchetypes: []
  };

  // 🔁 Hydrate les cycles déjà achevés depuis l'entité
  if (entite.Archetype && Array.isArray(entite.Archetype.achieve)) {
    state.achievedArchetypes = entite.Archetype.achieve.map(a => ({
      key: String(a.key || "").toLowerCase(),
      level: a.level ?? 1,
      step: a.step ?? a.stage ?? 0,
      uid: a.uid || getArchetypeUID(),
      milestone: Array.isArray(a.milestone) ? [...a.milestone] : []
    }));
  }

  state.currentEntity = entite;
  return state;
}

function cloneLevelUpArray(array) {
  return Array.isArray(array)
    ? array.map(entry => cloneLevelUpPlainData(entry, entry)).filter(Boolean)
    : [];
}

export function snapshotLevelUpSaveState(state) {
  const touchedArchetypes = state?.touchedArchetypes instanceof Set
    ? new Set(Array.from(state.touchedArchetypes))
    : new Set();

  return {
    tempLevel: Number(state?.tempLevel ?? 1) || 1,
    xpBaseline: Number(state?.xpBaseline ?? playerExperience) || 0,
    tempXP: Number(state?.tempXP ?? playerExperience) || 0,
    investedXP: Number(state?.investedXP ?? 0) || 0,
    stats: cloneLevelUpPlainData(state?.stats, {}),
    archetypeProgress: cloneLevelUpPlainData(state?.archetypeProgress, {}),
    touchedArchetypes,
    awakened: !!state?.awakened,
    egareCycleSnapshot: cloneLevelUpPlainData(state?.egareCycleSnapshot, null),
    achievedArchetypes: cloneLevelUpArray(state?.achievedArchetypes),
    history: cloneLevelUpArray(state?.history),
    investmentCounters: cloneLevelUpPlainData(state?.investmentCounters, {
      force: 0,
      agilite: 0,
      intelligence: 0
    }),
    subHistory: cloneLevelUpPlainData(state?.subHistory, {
      force: [],
      agilite: [],
      intelligence: []
    })
  };
}

export function refreshLevelUpStateAfterSave(state, entite) {
  if (!state || !entite) return;

  state.archetypeProgress = initArchetypeProgress(entite);
  state.achievedArchetypes = Array.isArray(entite.Archetype?.achieve)
    ? entite.Archetype.achieve.map(a => ({
        key: String(a.key || "").toLowerCase(),
        level: a.level ?? 1,
        step: a.step ?? a.stage ?? 0,
        uid: a.uid || getArchetypeUID(),
        milestone: Array.isArray(a.milestone) ? [...a.milestone] : []
      }))
    : [];

  state.history = [];
  state.investedXP = 0;
  state.tempXP = playerExperience;
  state.xpBaseline = playerExperience;
  state.tempLevel = getEntityLevelCurrent(entite);
  state.stats = getLevelUpAttributes(entite);
  state.investmentCounters = { force: 0, agilite: 0, intelligence: 0 };
  state.subHistory = { force: [], agilite: [], intelligence: [] };
  state.egareCycleSnapshot = null;
  state.awakened = entite.archetypeFrozen !== true && !!(
    entite.Archetype?.current &&
    entite.Archetype.current.key &&
    entite.Archetype.current.key !== "egare"
  );

  if (state.touchedArchetypes?.clear) state.touchedArchetypes.clear();
}

// Investissement et annulation : couts, points et preconditions.
export function prepareLevelUpInvestment(state, costMap) {
  const entite = state.currentEntity;
  if (!entite) return;

  if (state.lockArchetype) {
    console.warn("[invest] Transition d'archétype en cours — investissement ignoré.");
    return;
  }

  const entityMaxLevel = getEntityLevelMax(entite);
  const baseLevel = getEntityLevelCurrent(entite);

  if (state.tempLevel >= entityMaxLevel || baseLevel >= entityMaxLevel) {
    console.warn(`[invest] Niveau maximum (${entityMaxLevel}) atteint — montée impossible.`);
    return;
  }

  // archetype AVANT l’investissement
  const prevKey = getActiveLevelUpArchetypeKey(state, entite);

  const nextLevel = state.tempLevel + 1;
  if (nextLevel > entityMaxLevel) {
    console.warn(`[invest] Tentative de dépasser le niveau max (${entityMaxLevel}).`);
    return;
  }

  const c = costAt(costMap, nextLevel);
  if (c == null || state.tempXP < c) return;

  // 🧮 on regarde si on est sur le DERNIER step d’Égaré avant éveil
  const egareCycleLen = getCycleLenFor('egare', entite);
  const egareProg = state.archetypeProgress['egare'] || { level: 1, stage: 0 };
  const willFinishEgareCycle =
    entite.archetypeFrozen !== true &&
    !state.awakened &&
    egareCycleLen > 0 &&
    egareProg.stage + 1 === egareCycleLen;

  return { entite, prevKey, nextLevel, cost: c, willFinishEgareCycle };
}

export function applyLevelUpInvestmentCost(state, c, nextLevel) {
  state.tempXP     -= c;
  state.investedXP += c;
  state.tempLevel   = nextLevel;
}

export function addLevelUpPreviewStat(entite, statKey, amount = 1) {
  statKey = normalizeStatKey(statKey);
  if (!entite || !statKey) return;

  entite.modifierStats ??= {};
  entite.modifierStats.preview ??= {
    statLeveled: {}
  };
  entite.modifierStats.preview.statLeveled ??= {};

  const currentValue =
    Number(
      entite.modifierStats.preview.statLeveled[statKey]
    ) || 0;

  const nextValue =
    currentValue +
    (Number(amount) || 0);

  if (nextValue !== 0) {
    entite.modifierStats.preview.statLeveled[statKey] =
      nextValue;
  } else {
    delete entite.modifierStats.preview.statLeveled[statKey];
  }

  return statKey;
}

export function removeLevelUpPreviewStat(entite, statKey, amount = 1) {
  statKey = normalizeStatKey(statKey);
  if (!entite || !statKey) return;

  const statLeveled =
    entite?.modifierStats?.preview?.statLeveled;

  if (!statLeveled) return;

  const currentValue =
    Number(statLeveled[statKey]) || 0;

  const nextValue =
    currentValue -
    Math.max(0, Number(amount) || 0);

  if (nextValue > 0) {
    statLeveled[statKey] = nextValue;
  } else {
    delete statLeveled[statKey];
  }

  return statKey;
}

export function refundLevelUpInvestmentCost(state, c) {
  state.tempLevel  -= 1;
  state.tempXP     += c;
  state.investedXP -= c;
}

// Progression des archetypes et attribution des recompenses.
export function getActiveLevelUpArchetypeKey(state, entite, levelOverride = null, statsOverride = null) {
  const s = statsOverride || state.stats;
  const fallbackLevel = getEntityLevelCurrent(entite);
  const lvl = levelOverride ?? (state.tempLevel ?? fallbackLevel);

  return String(
    getClassFromAttributs(
      s.strength,
      s.agility,
      s.intelligence,
      lvl,
      state.awakened,
      entite
    ) || ""
  ).trim().toLowerCase();
}

export function getSkippedLevelUpArchetypeStage(state, classKey, entite, reason = "skipped") {
  const name = String(classKey || "").toLowerCase();
  const current = state.archetypeProgress[name] || { level: 1, stage: 0 };
  const level = Number(current.level ?? 1) || 1;
  const stage = Number(current.stage ?? 0) || 0;

  return {
    classKey: name,
    level,
    stage,
    cycleName: null,
    appliedStage: 0,
    cycleLen: getCycleLenFor(name, entite) || 0,
    prevLevel: level,
    prevStage: stage,
    skipped: true,
    reason
  };
}

export function advanceLevelUpArchetypeStage(state, classKey, entite) {
  const name  = String(classKey || "").toLowerCase();
  const cycle = getCycleForKey(name, entite);

  if (state.lockArchetype) {
    return getSkippedLevelUpArchetypeStage(state, name, entite, "locked");
  }

  // 🛑 Aucun cycle : on ne fait rien
  if (!cycle) {
    return getSkippedLevelUpArchetypeStage(state, name, entite, "no-cycle");
  }

  const cycleLen = cycle.length;

  // Progression actuelle
  const cur = state.archetypeProgress[name] || {
    level: 1,
    stage: 0,
    uid: getArchetypeUID(),
    milestones: []
  };

  if (!Array.isArray(cur.milestones)) cur.milestones = [];
  if (!cur.uid) cur.uid = getArchetypeUID();

  const prevLevel = cur.level || 1;
  const prevStage = cur.stage || 0;

  const appliedStage = prevStage + 1;
  const isLastStep   = appliedStage === cycleLen;

  let cycleName = cycle[Math.min(appliedStage, cycleLen) - 1];

  if (!isLastStep) {
    // simple avancée
    cur.level = prevLevel;
    cur.stage = appliedStage;
    state.archetypeProgress[name] = cur;
    state.touchedArchetypes.add(name);

    return {
      classKey: name,
      level: prevLevel,
      stage: appliedStage,
      cycleName,
      appliedStage,
      cycleLen,
      prevLevel,
      prevStage,
      skipped: false
    };
  }

  // 🔚 Dernier step du cycle
  state.lockArchetype = true;
  cur.level = prevLevel;
  cur.stage = cycleLen;
  state.archetypeProgress[name] = cur;
  state.touchedArchetypes.add(name);

  return {
    completed: true,
    classKey: name,
    level: prevLevel,
    stage: cycleLen,
    cycleName,
    appliedStage,
    cycleLen,
    prevLevel,
    prevStage,
    skipped: false
  };
}

export function resolveLevelUpReward(state, short, nextKey, info) {
  const entite = state.currentEntity;
  let { level, stage, cycleName, appliedStage, cycleLen: cycleLenAfter, skipped } = info;
  // 🧿 Mémorise l'attribut investi pour ce step dans la progression d'archetype
  if (!skipped && appliedStage > 0) {
    const attrName = attribut_SHORT_TO_NAME[short]; // "force" | "agilite" | "intelligence"
    if (attrName) {
      const prog = state.archetypeProgress[nextKey] || {
        level: level || 1,
        stage,
        uid: getArchetypeUID(),
        milestones: []
      };
      if (!Array.isArray(prog.milestones)) prog.milestones = [];
      // index = step - 1
      prog.milestones[appliedStage - 1] = attrName;
      state.archetypeProgress[nextKey] = prog;
    }
  }

  if (cycleName && cycleName.startsWith("mutation")) {
    cycleName = resolveMutation(
      cycleName,
      state.stats.strength,
      state.stats.agility,
      state.stats.intelligence
    ).finalName;
  }

  if (!skipped) {
    console.log(
      `→ ${nextKey}: étape ${appliedStage}/${cycleLenAfter}, type=${cycleName}, level=${level}, stageAfter=${stage}`
    );
  }

  // 🎯 Sous-stat selon archetype + stage
  let pickKey = null;

  if (!skipped) {
    const attributName = attribut_SHORT_TO_NAME[short];
    const archetypeCycle = getCycleForKey(nextKey, entite);
    let currentStageIndex;

    if (appliedStage <= cycleLenAfter) {
      currentStageIndex = appliedStage - 1;
    } else {
      currentStageIndex = cycleLenAfter - 1;
    }
    currentStageIndex = Math.max(0, Math.min(currentStageIndex, cycleLenAfter - 1));

    const stageName = archetypeCycle?.[currentStageIndex];

    pickKey =
      STAT_INDEX.typeToKey?.[nextKey]?.[stageName] ||
      STAT_INDEX.typeToKey?.[attributName]?.[stageName] ||
      null;

    return { pickKey, attributName, stageName };
  }
  return { pickKey, attributName: null, stageName: null };
}

export function restoreLevelUpArchetypeStage(state, last) {
  if (state.milestoneAttributes &&
      state.milestoneAttributes[last.archetypeKey]) {
    delete state.milestoneAttributes[last.archetypeKey][last.stage];
  }
  if (last.archetypeKey) {
    const prog = state.archetypeProgress[last.archetypeKey] || {
      level: last.prevLevel,
      stage: last.stage,
      uid: getArchetypeUID(),
      milestones: []
    };
    if (!Array.isArray(prog.milestones)) prog.milestones = [];

    // On efface l'attribut du step annulé
    if (last.stage != null && last.stage > 0 && last.stage <= prog.milestones.length) {
      prog.milestones[last.stage - 1] = null;
    }

    // On peut optionnellement couper la longueur au nouveau stage
    prog.milestones = prog.milestones.slice(0, last.prevStage);

    prog.level = last.prevLevel;
    prog.stage = last.prevStage;
    state.archetypeProgress[last.archetypeKey] = prog;
    state.touchedArchetypes.add(last.archetypeKey);
  }

}

// Application de l'eveil et confirmation des choix avant leur sauvegarde.
function applyAwakeningToEntity(entite, state, finalKey) {
  if (!entite || !finalKey) return;

  const awakeKey = String(finalKey).trim().toLowerCase();
  if (!awakeKey) return;

  // Sécurise la structure
  entite.Archetype ??= {
    current: null,
    inProgress: [],
    achieve: []
  };

  const arch = entite.Archetype;
  const prevCurrent = arch.current;

  // Le cycle complet, dernier attribut inclus, sera sauvegarde depuis state.

  // 2️⃣ Nouveau current = archetype éveillé, step 0 (cas exceptionnel)
  const newUid = getArchetypeUID();
  const newLevel = prevCurrent?.level || 1;

  const newCurrent = {
    key: awakeKey,
    level: newLevel,
    step: 0,        // 👈 tu voulais absolument step 0 juste après l’éveil
    uid: newUid
  };

  arch.current = newCurrent;

  // 3️⃣ inProgress vidé (comme dans ton exemple cible)
  arch.inProgress = [];

  // 4️⃣ Synchronise un minimum le state interne
  state.awakened = true;
  state.archetypeProgress ??= {};
  state.archetypeProgress[awakeKey] = {
    level: newLevel,
    stage: 0,
    uid: newUid
  };
  delete state.archetypeProgress.egare;

  // confirmLevelUp persiste ensemble niveaux, XP, statistiques et archetype.
}

export function completeLevelUpArchetypeCycle(state, entite, name, cycleLen, prevLevel, isAwakeningScenario) {
  if (entite.archetypeFrozen === true && name === 'egare') {
    state.awakened = false;
    state.archetypeProgress.egare = { level: prevLevel + 1, stage: 0, uid: getArchetypeUID(), milestones: [] };
    return;
  }

  const keyLower = String(name || "").toLowerCase();
  const curProg = state.archetypeProgress[keyLower] || {
    level: prevLevel,
    stage: cycleLen,
    uid: getArchetypeUID(),
    milestones: []
  };
  if (!Array.isArray(curProg.milestones)) curProg.milestones = [];

  const fullMilestoneArr = curProg.milestones.slice(0, cycleLen);

  let finalName = name;

  state.achievedArchetypes ??= [];

  if (isAwakeningScenario) {
    // 🌌 SCÉNARIO ÉVEIL (Égaré → X)
    const egSnapshot = {
      key: "egare",
      level: prevLevel,
      step: cycleLen,
      uid: curProg.uid || getArchetypeUID(),
      milestone: fullMilestoneArr
    };

    state.egareCycleSnapshot = egSnapshot;
    state.achievedArchetypes.push(egSnapshot);

    finalName = getClassFromAttributs(
      state.stats.strength,
      state.stats.agility,
      state.stats.intelligence,
      state.tempLevel,
      true,
      entite
    );

    if (!finalName || typeof finalName !== "string") {
      console.warn("⚠️ [Égaré] Archetype invalide → fallback oracle");
      finalName = "oracle";
    }
    finalName = finalName.trim().toLowerCase();
    console.log(`🔄 Égaré s’est transformé automatiquement en : ${finalName}`);

    delete state.archetypeProgress["egare"];

    state.archetypeProgress[finalName] = {
      level: prevLevel,
      stage: 0,
      uid: getArchetypeUID(),
      milestones: []
    };

    state.awakened = true;
    applyAwakeningToEntity(entite, state, finalName);

  } else {
    // 🟢 SCÉNARIO NORMAL : le cycle du niveau prevLevel est terminé
    const snapshot = {
      key: keyLower,
      level: prevLevel,
      step: cycleLen,
      uid: curProg.uid || getArchetypeUID(),
      milestone: fullMilestoneArr
    };
    state.achievedArchetypes.push(snapshot);

    // passage au niveau suivant pour cet archetype
    state.archetypeProgress[keyLower] = {
      level: prevLevel + 1,
      stage: 0,
      uid: curProg.uid || getArchetypeUID(),
      milestones: []
    };
  }

  return finalName;
}

export function applyLevelUpPreview(entite, state) {
  if (!entite) return console.warn('⚠️ [confirmLevelUp] Entité manquante');

  const previewStats = entite.modifierStats?.preview?.statLeveled;
  normalizeStatModifierMapInPlace(previewStats);
  if (!previewStats || Object.keys(previewStats).length === 0) {
    console.log(`ℹ️ [confirmLevelUp] Aucune preview à confirmer pour ${entite.name}`);
    return;
  }

  const experienceSpent = Math.max(0, Number(state.xpBaseline) - Number(state.tempXP));
  const payment = spendPlayerExperience(experienceSpent);
  if (!payment) {
    return { error: 'insufficient-xp' };
  }

  entite.modifierStats ??= {};
  entite.modifierStats.durable ??= { statLeveled: {} };
  entite.modifierStats.durable.statLeveled ??= {};

  ComputeStatPreview(entite);
  const confirmedGenerated = structuredClone(
    entite.modifierStats?.preview?.generated || {}
  );
  const statsBeforeConfirm = structuredClone(entite.stats || {});
  removeGeneratedStatsFromPreviewLeveled(entite);

  for (const [key, val] of Object.entries(previewStats)) {
    if (PREVIEW_GENERATED_ONLY_KEYS.has(key) && !STAT_SYSTEM_ORIGINS[key]) continue;
    if (isZeroPreviewDelta(val)) continue;

    if (isObjStat(val)) {
      entite.modifierStats.durable.statLeveled[key] =
        addObj(entite.modifierStats.durable.statLeveled[key], val);
      continue;
    }

    entite.modifierStats.durable.statLeveled[key] =
      (Number(entite.modifierStats.durable.statLeveled[key] ?? 0) || 0) +
      Number(val ?? 0);
  }

  // 🧱 Incrément du niveau (respecte level.max propre à l’entité)
  const baseLevel = getEntityLevelCurrent(entite);
  const maxLevelForEntity = getEntityLevelMax(entite);
  const targetTempLevel = Math.min(state.tempLevel, maxLevelForEntity);
  const gainedLevels = targetTempLevel - baseLevel;

  if (gainedLevels > 0) {
    setEntityLevelCurrent(entite, baseLevel + gainedLevels);
    console.log(`⬆️ ${entite.name} gagne ${gainedLevels} niveau(x) → Niveau ${getEntityLevelCurrent(entite)}`);
  }

  markConfirmedLevelUpMeta(entite, getEntityLevelCurrent(entite));
  recomputeEntityStats(entite, { skipReverseArchetype: true });
  setEntityLevelCurrent(entite, targetTempLevel);
  markConfirmedLevelUpMeta(entite, getEntityLevelCurrent(entite));
  applyConfirmedGeneratedPoolDeltas(entite, confirmedGenerated);
  syncEntityLinkedEssenceInventory(entite);

  return { payment, statsBeforeConfirm };
}

export { isObjStat, getConfirmedStatValue, EXTRA_LIFE_GIVEN_EVERY_MAX, giveCurrentExtraLife, ComputeStatPreview } from './statPreview.js';

export { ensureEntityLevelObject, getEntityLevelCurrent, getEntityLevelMax, getPermStats, getPreviewStats } from './progressionState.js';

export { createNicknameForm } from '../ui/nickname.js';
