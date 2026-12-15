import { assignUniqueIDToEntities } from './model.js';
import { migrateEntityAcquisitions } from './acquisitions.js';
import { entitesNestUp } from './catalog.js';
import {
  ensureEntityLevelObject, GENERATED_UMBRA_TARGET_KEYS, recomputeEntityStats, enrichEntityStats,
  assignExperienceFromLevel,
} from './model.js';
import { entites, replaceBattleRoster } from './battleRoster.js';
import { maxLevel, levelDetails } from './levelRules.js';

import { gameStorage as localStorage } from "../storage/sessionStorage.js";

import { saveCurrentGameData, loadArmyFormations } from '../storage/gameSession.js';
import { createFormation } from '../board/composition.js';
import { armyAConfig } from '../storage/armyConfig.js';
import { isAdminMode } from '../storage/playerState.js';

import { loadFromLocalStorage, saveToLocalStorage } from '../storage/valueStorage.js';
import { isEntityAvailableInMode } from '../data/entityNest.js';
import { selectRandomEntitiesForSideB, selectScriptedEntitiesForSideB } from "./armies.js";
import { selectAdminEntitiesForSideB } from "../debug/admin.js";
import { generateArmyA, formationArmy } from "./armies.js";

import { hasReverseArchetypeConfig } from './archetypes.js';

export { calculateRobustnessBonus, calculateRobustnessArmorDetails } from "../items/armor.js";
export {
  calculateResistanceReductionPercent,
  calculateResistances,
  calculatePhysicalPenPercent,
  calculateMagicalPenPercent,
  calculatePenetrationPercent,
} from "./rules.js";

// 📦 Données
          // ✅ export live-binding (tu peux le réassigner)
 // ✅ idem
let matchingDifficulty = null;

export const ENTITY_ACQUISITION_SOURCES = Object.freeze([
  'initial',
  'loot',
  'shop',
  'quest',
  'event',
  'admin',
  'legacy',
  'unknown'
]);

/**
 * Marque une instance au moment où elle rejoint l'armée A.
 * Une acquisition déjà enregistrée est normalisée mais jamais remplacée.
 */

/**
 * Migration idempotente des anciennes sauvegardes.
 * Les entités sans historique suivent l'ordre actuel de selectedArmyA.
 */

// 🧱 Helpers de niveau (format { current, max })

function setEntityCurrentLevel(entity, newLevel) {
  ensureEntityLevelObject(entity);

  const maxForEntity = entity.level?.max ?? maxLevel;
  const safeLevel = Math.max(1, Math.min(maxForEntity, newLevel || 1));

  entity.level.current = safeLevel;
  return entity;
}

const GENERATED_STAT_KEYS = new Set([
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

// Read-only input for helpers: reuse the modifier pipeline before generated stats.

// Levels/archetypes are natural; equipment/admin/buffs are external;
// permanent crystals retain their own full-strength source. Stored gains stay raw.

// Returned inputs are a read-only projection, never an editable entity reserve.
// Compare the actual source values, including in-place edits and balance settings.

export function calculateResiliencePercent(resiValue) {
  return globalThis.umbraProgression.resilienceDetails('criticalResistance', resiValue).value;
}

export function calculateCritChancePercent(critValue) {
  return globalThis.umbraProgression.criticalChanceDetails(critValue).value;
}

// 📈 Courbe XP par niveau

// 🧠 Attribution niveaux/XP
function assignLevelFromExperience(entity) {
  ensureEntityLevelObject(entity);

  let level = 1;
  const exp = entity.experience || 0;

  for (let i = 0; i < levelDetails.length; i++) {
    if (exp >= levelDetails[i].totalExperience) {
      level = levelDetails[i].level;
    } else {
      break;
    }
  }

  setEntityCurrentLevel(entity, level);
  return entity;
}

function enrichEntityLevels(entities) {
  entities.forEach(e => {
    ensureEntityLevelObject(e);

    if (e.experience) {
      // XP non nulle → on déduit le niveau
      assignLevelFromExperience(e);
    } else {
      // Pas d’XP (0, null, undefined) → on déduit l’XP du niveau courant
      assignExperienceFromLevel(e);
    }
  });
}

// 📦 Génération des entités A
function EntitiesA() {
    console.groupCollapsed('📦 Chargement des entités A');

    let selected = loadFromLocalStorage('selectedArmyA', []);
    const fromStorage = selected.length > 0;
    let refreshedReverseArchetypes = 0;

    if (!fromStorage) {
        console.log('📁 Aucun selectedArmyA trouvé dans le localStorage. Génération de l\'armée A à partir de armyAConfig.');
        const config = loadFromLocalStorage('armyAConfig', armyAConfig);
        selected = generateArmyA(config, entitesNestUp);

        enrichEntityLevels(selected);

        selected.forEach(ent => {
            enrichEntityStats(ent);
            console.log(`✨ Entité "${ent.name}" enrichie (génération neuve).`);
        });

        saveToLocalStorage('selectedArmyA', selected);
        console.log('💾 selectedArmyA sauvegardé avec les entités enrichies.');
    } else {
        console.log(`📁 ${selected.length} entité(s) chargée(s) depuis le localStorage.`);

        enrichEntityLevels(selected); // mise à jour XP/level

        selected.forEach(ent => {
            const alreadyEnriched = ent?.stats?.HP?.max && ent?.stuff && typeof ent.stuff === 'object';
            const shouldRefreshReverseArchetype = hasReverseArchetypeConfig(ent);
            if (!alreadyEnriched || shouldRefreshReverseArchetype) {
                enrichEntityStats(ent);
                if (shouldRefreshReverseArchetype) refreshedReverseArchetypes += 1;
                console.warn(
                    shouldRefreshReverseArchetype
                        ? `🔁 Entité "${ent.name}" recalculée depuis reverseArchetype.`
                        : `⚠️ Entité "${ent.name}" n'était pas enrichie → enrichie à la volée.`
                );
            } else {
                console.log(`✅ Entité "${ent.name}" déjà enrichie → aucun écrasement effectué.`);
            }
        });
    }

    const migratedAcquisitions = migrateEntityAcquisitions(selected, {
        source: fromStorage ? 'legacy' : 'initial'
    });
    if (migratedAcquisitions > 0 || refreshedReverseArchetypes > 0) {
        saveToLocalStorage('selectedArmyA', selected);

        if (refreshedReverseArchetypes > 0) {
            console.log(`💾 ${refreshedReverseArchetypes} entité(s) reverseArchetype resauvegardée(s).`);
        }

        if (migratedAcquisitions > 0) {
            console.log(
                '🧾 ' + migratedAcquisitions
                + " acquisition(s) d'entité enregistrée(s)."
            );
        }
    }

    console.groupEnd();
    return selected.filter(entity => isEntityAvailableInMode(entity, isAdminMode()));
}

// 📦 Génération des entités B
function EntitiesB(totalPoints, moyennePower, maxUtilisation, variation, difficulte, lordcount) {
    let currentStageId = window.currentStageId || localStorage.getItem('currentLevel');
    if (!currentStageId) {
        console.error("❌ Aucun ID de stage défini.");
        return [];
    }

    window.currentStageId = currentStageId;

    const armyBData = loadFromLocalStorage('ArmyB', { armies: {} });
    const key = `ArmyB_${currentStageId}`;
    const existingArmyB = armyBData.armies[key];

    // Si déjà sauvegardée, on renvoie direct
    if (existingArmyB?.entities?.length) return existingArmyB.entities.filter(entity => isEntityAvailableInMode(entity, isAdminMode()));

    // Sinon, on agit selon le mode
    switch (window.levelRunning) {
        case 'randomized': {
            const selected = selectRandomEntitiesForSideB(entitesNestUp, totalPoints, moyennePower, maxUtilisation, variation, difficulte, lordcount);
            assignUniqueIDToEntities(selected);
            armyBData.armies[key] = { ArmyB_id: key, entities: selected };
            saveToLocalStorage('ArmyB', armyBData);
            return selected;
        }

        case 'scripted': {
            const selected = selectScriptedEntitiesForSideB(entitesNestUp);
            assignUniqueIDToEntities(selected);
            armyBData.armies[key] = { ArmyB_id: key, entities: selected };
            saveToLocalStorage('ArmyB', armyBData);
            return selected;
        }

        case 'admin': {
            // ✅ Ouvre l'UI admin (spawn interactif) mais NE sauvegarde PAS ici
            selectAdminEntitiesForSideB(entitesNestUp);
            return []; // l'armée sera persistantée par l'UI admin
        }

        default:
            console.warn(`⚠️ Niveau non reconnu : ${window.levelRunning}`);
            return [];
    }
}

function deployedArmy(army) {
    if (!army.length || !window.levelRunning || ['admin', 'worldmap'].includes(window.levelRunning)) return army;
    const { formations, active } = loadArmyFormations(army);
    return formationArmy(army, createFormation(formations[active], army));
}

// 🎮 Génération finale
function generateEntities(totalPoints, moyennePower, maxUtilisation, variation, difficulte, lordcount) {
  if (!matchingDifficulty) return;

  const selectedEntitiesA = deployedArmy(EntitiesA());
  const selectedEntitiesB = EntitiesB(totalPoints, moyennePower, maxUtilisation, variation, difficulte, lordcount);

  enrichEntityLevels(selectedEntitiesB);

  // ✅ Recompose les stats des B (HP, speed via velocity, etc.)
  selectedEntitiesB.forEach(recomputeEntityStats);

  assignUniqueIDToEntities([...selectedEntitiesA, ...selectedEntitiesB]);

  replaceBattleRoster([...selectedEntitiesA, ...selectedEntitiesB]);
  saveCurrentGameData();
}

// 🔄 Listener sur la difficulté
document.addEventListener('difficultyUpdated', (event) => {
    const diff = event.detail;
    matchingDifficulty = diff;

    generateEntities(
        +diff.totalpoints,
        +diff.moyennepower,
        +diff.maxutilisation,
        +diff.variation,
        +diff.difficulte,
        +diff.lord
    );
});

export function injectSavedEntities() {
    const saved = deployedArmy(loadFromLocalStorage('selectedArmyA', []).filter(entity => isEntityAvailableInMode(entity, isAdminMode())));
    console.groupCollapsed("inject 🔁 Injection des entités sauvegardées dans `entites`");

    if (!saved || !saved.length) {
        console.warn("inject ⚠️ Aucun élément trouvé dans selectedArmyA.");
        console.groupEnd();
        return;
    }

    saved.forEach(savedEnt => {
        const idx = entites.findIndex(e => e.id === savedEnt.id);

        // Injection ou ajout
        if (idx !== -1) {
            console.log(`inject 🔄 Remplacement de l'entité "${savedEnt.name}" (ID ${savedEnt.id})`);
            entites[idx] = savedEnt;
        } else {
            console.log(`inject ➕ Nouvelle entité ajoutée : "${savedEnt.name}" (ID ${savedEnt.id})`);
            entites.push(savedEnt);
        }

        // Vérification stuff
        const stuff = savedEnt.stuff || {};
        const hasStuff =
            Object.values(stuff).some(slot => Array.isArray(slot) && slot.length > 0);

        // Résumé état
               console.log(` inject  → Surnom : ${savedEnt.nickname || 'Aucun'}`);

        // Normalisation du niveau pour l'affichage (current/max)
        ensureEntityLevelObject(savedEnt);
        const displayLevel = savedEnt.level?.current ?? savedEnt.level ?? 1;
        console.log(` inject  → Niveau : ${displayLevel}`);

        console.log(` inject  → Stuff :`, hasStuff ? stuff : 'Aucun équipement assigné');

        // 🔁 Activation du watcher
        if (savedEnt.stuff) {
            watchStuff(savedEnt);
        }
    });

    console.groupEnd();
}

function watchStuff(entite) {
  Object.keys(entite.stuff).forEach(slot => {
    const descriptor = Object.getOwnPropertyDescriptor(entite.stuff, slot);
    if (descriptor && descriptor.get) return; // déjà défini

    let original = entite.stuff[slot];
    Object.defineProperty(entite.stuff, slot, {
      configurable: true,
      enumerable: true,
      set(value) {
        console.trace(`watch stuff ⚠️ Slot ${slot} écrasé avec :`, value);
        original = value;
      },
      get() {
        return original;
      }
    });
  });
}

export {
  calculateTranscendenceExtraLife, calculateDodgePercent, calculatePrecisionPercent,
  calculateIndestructibilityPercent, calculateHastePercent, calculateAstralityPercent,
} from './statMath.js';

export { generateUniqueID } from '../storage/identifiers.js';

export {
  isBeneficialStuffNumber, calculateWeaponOrfevreActivePercentFromStats, buildWeaponOrfevreStuffModifier,
  buildWeaponOrfevreStuffModifiersById, getWeaponOrfevreStuffActivePercent,
  getWeaponOrfevrePreviewActivePercent, getWeaponOrfevreStuffPreviewDelta, getStatSystemInputs,
} from './statInputs.js';

export { BASE_MAX_LEVEL, WILL_MAX_BONUS, maxLevel, levelDetails, calculateLvlMaxBonus } from './levelRules.js';

export { entites, removedEntities } from './battleRoster.js';

export {
  ensureExtraLifeRegen, ensureEternalLifeRegen, updateExtraLifeRegenOrders, syncExtraLifeCurrentFromRegen,
  updateEternalLifeRegenOrders, syncEternalLifeCurrentFromRegen, resolveEffectiveArchetypeKey,
  syncEffectiveArchetypeCurrent, buildStuffModifierDelta, syncEntityStuffModifiers, rescaleHPCurrent,
  projectEntityForPower, recomputeEntityStats, enrichEntityStats, getEquipmentSlotKeys, normalizeStuffSlots,
  getMovementWeightConfig, calculateGeneratedWeight, calculateVelocityReduction, calculateWeaponMasteryCharge,
} from './model.js';

export {
  BaseDayHpRegen, getStatBeforeGeneration, getStatMalusSources, getMovementWeightMalus, calculateVitalityBonus,
  getBloodThirstyPercent, calculateEsoterismPercent,
} from './statSummary.js';

export { entitesNestUp } from './catalog.js';

export { ENTITY_ACQUISITION_COUNTER_KEY, registerEntityAcquisition, migrateEntityAcquisitions } from './acquisitions.js';

export { RemoveEntite } from './lifecycle.js';

export {
  getStuffWeaponOrfevreBoostDetails, setLevelModifier, setArchetypeModifier, upsertStuffModifier,
  removeStuffModifier, assignUniqueIDToEntities,
} from './model.js';
