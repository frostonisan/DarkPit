import {
  battleRoleSessions, manualMovementVersions, endEntityBattleRole, recordEntityHealingReceived,
  recordEntityCombatAmount,
} from './combatLedger.js';
import { updateMovementDisplay } from '../rendering/movementCounter.js';
import { updateHealthBar } from "../rendering/vitalFeedback.js";
import { notifyCombatAction } from '../combat/clock.js';

import { saveCurrentGameData } from './gameSession.js';
import {
  saveToLocalStorage, loadFromLocalStorage, loadEquippedItems, loadCombatArmyForUpdate, saveCombatArmyUpdate,
} from './valueStorage.js';
import { showHealingFeedback } from '../rendering/effectFeedback.js';

import { calculateHpBattleRegenAmount } from '../combat/statCalculations.js';
import { calculateShiftDailyStartingCharges } from '../entities/movementRules.js';
import { attemptBattleRegen } from "../rendering/damageFeedback.js";
import { battleLogs } from "../combat/journal.js";
import { syncEntityAuras } from "../rendering/auras.js";
import { getSafe } from '../entities/statAccess.js';

import { entites } from '../entities/battleRoster.js';
import { isEntiteAlive } from '../entities/identity.js';
import { getOriginalCombatSide } from '../combat/control.js';
import {
  applyArmorLayersToEquippedItems,
  resetEntityRegenerableArmor,
} from "../items/armor.js";
import {
  applyResourceStocksToEquippedItems, syncEntityResourceStocks, resetDailyMovement,
} from "../items/resourceStocks.js";

function cloneArmorLayers(entite) {
  if (!entite?.armorLayers || typeof entite.armorLayers !== 'object') return null;
  if (typeof structuredClone === 'function') return structuredClone(entite.armorLayers);
  return JSON.parse(JSON.stringify(entite.armorLayers));
}

export function persistEquippedArmorReserves(entite) {
  if (!entite?.armorLayers?.stuff) return;

  const equippedItems = loadFromLocalStorage('equippedItems', []);
  const updatedItems = applyArmorLayersToEquippedItems(entite, equippedItems);
  const changed = JSON.stringify(updatedItems) !== JSON.stringify(equippedItems);
  if (changed) saveToLocalStorage('equippedItems', updatedItems);

  const playerSave = loadFromLocalStorage('PlayerSave', {});
  if (playerSave && typeof playerSave === 'object' && Array.isArray(playerSave.equippedItems)) {
    const updated = applyArmorLayersToEquippedItems(entite, playerSave.equippedItems);
    if (JSON.stringify(updated) !== JSON.stringify(playerSave.equippedItems)) {
      playerSave.equippedItems = updated;
      saveToLocalStorage('PlayerSave', playerSave);
    }
  }

  const itemData = loadFromLocalStorage('IngameItemsData', {});
  if (itemData && typeof itemData === 'object' && Array.isArray(itemData.equippedItems)) {
    const updated = applyArmorLayersToEquippedItems(entite, itemData.equippedItems);
    if (JSON.stringify(updated) !== JSON.stringify(itemData.equippedItems)) {
      itemData.equippedItems = updated;
      saveToLocalStorage('IngameItemsData', itemData);
    }
  }
  if (changed) {
    window.dispatchEvent(new CustomEvent('equippedItemsUpdated', {
      detail: { action: 'reserves', entity: entite },
    }));
  }
}

function copyResourceStock(target, source, key) {
  if (!source.resourceStocks?.[key]) return;
  target.resourceStocks ??= {};
  target.resourceStocks[key] = structuredClone(source.resourceStocks[key]);
}

export function persistEquippedResourceStocks(entity) {
  if (!entity.resourceStocks) return;
  const equipped = loadFromLocalStorage('equippedItems', []);
  const updated = applyResourceStocksToEquippedItems(entity, equipped);
  const changed = JSON.stringify(updated) !== JSON.stringify(equipped);
  if (changed) saveToLocalStorage('equippedItems', updated);
  for (const key of ['PlayerSave', 'IngameItemsData']) {
    const bucket = loadFromLocalStorage(key, {});
    if (!Array.isArray(bucket.equippedItems)) continue;
    const updatedBucket = applyResourceStocksToEquippedItems(entity, bucket.equippedItems);
    if (JSON.stringify(updatedBucket) !== JSON.stringify(bucket.equippedItems)) {
      bucket.equippedItems = updatedBucket;
      saveToLocalStorage(key, bucket);
    }
  }
  if (changed) {
    window.dispatchEvent(new CustomEvent('equippedItemsUpdated', {
      detail: { action: 'reserves', entity },
    }));
  }
}

function stopCombatRoleSessions() {
    for (const session of [...battleRoleSessions.values()]) endEntityBattleRole(session.entity);
    manualMovementVersions.clear();
}
if (typeof window !== 'undefined') {
    for (const event of ['battleResolved', 'battleStopped', 'stageInterfaceClosing']) {
        window.addEventListener(event, stopCombatRoleSessions);
    }
}

export function saveEntityAttackSelection(entity) {
    const config = structuredClone(entity.attackSelection);
    const army = loadFromLocalStorage('selectedArmyA', []);
    const stored = army.find(candidate => String(candidate.id) === String(entity.id));
    if (stored) {
        stored.attackSelection = config;
        saveToLocalStorage('selectedArmyA', army);
    }
    const visible = window.selectedArmyA?.find(candidate => String(candidate.id) === String(entity.id));
    if (visible) visible.attackSelection = structuredClone(config);
    notifyCombatAction();
}

export function saveEntityAttackProgression(entity) {
    const fields = ['attackDetails', 'attacks', 'attackEssenceInventory', 'nativeAttacks', 'attackSelection'];
    const patch = Object.fromEntries(fields.filter(key => entity[key] !== undefined)
      .map(key => [key, structuredClone(entity[key])]));
    // The prepared patch already owns independent copies of every field. Give
    // it to the first destination instead of cloning it a second time there.
    // Further destinations still need their own copy, never the live entity's.
    let availablePatch = patch;
    const update = candidate => {
        if (!candidate || String(candidate.id) !== String(entity.id)) return false;
        if (candidate !== entity) {
            const copy = availablePatch || structuredClone(patch);
            availablePatch = null;
            Object.assign(candidate, copy);
        }
        return true;
    };
    const army = loadCombatArmyForUpdate('selectedArmyA', []);
    const ally = army.find(candidate => candidate && String(candidate.id) === String(entity.id));
    if (ally && update(ally)) saveCombatArmyUpdate('selectedArmyA', army, [ally], fields);
    const armies = loadCombatArmyForUpdate('ArmyB', { armies: {} });
    const changed = [];
    for (const armyB of Object.values(armies?.armies || {})) {
        const enemy = armyB.entities?.find(candidate => candidate && String(candidate.id) === String(entity.id));
        if (enemy && update(enemy)) changed.push(enemy);
    }
    if (changed.length) saveCombatArmyUpdate('ArmyB', armies, changed, fields);
    if (typeof window !== 'undefined') window.selectedArmyA?.forEach(update);
}

if (typeof window !== 'undefined') {
    window.addEventListener('attackMasteryChanged', event => saveEntityAttackProgression(event.detail.entity));
}

export function getCorrectedArmyB(armyBId) {
    const allArmyB = loadFromLocalStorage('ArmyB', { armies: {} });
    let armyBContainer = allArmyB.armies?.[armyBId];

    if (!armyBContainer) {
        console.warn(`⚠️ Aucune armée trouvée pour ${armyBId}.`);
        return { armyB: [], allArmyB };
    }

    // Si on a un objet avec .entities => OK
    if (Array.isArray(armyBContainer.entities)) {
        return { armyB: armyBContainer.entities, allArmyB };
    }

    // Si c’est un tableau brut (erreur historique) => conversion
    if (Array.isArray(armyBContainer)) {
        console.log(`♻️ Correction: ArmyB ${armyBId} est un tableau brut, conversion...`);
        allArmyB.armies[armyBId] = {
            ArmyB_id: armyBId,
            entities: armyBContainer
        };
        saveToLocalStorage('ArmyB', allArmyB);
        return { armyB: armyBContainer, allArmyB };
    }

    console.warn(`⚠️ Structure inconnue pour ${armyBId}, retour d’un tableau vide.`);
    allArmyB.armies[armyBId] = {
        ArmyB_id: armyBId,
        entities: []
    };
    saveToLocalStorage('ArmyB', allArmyB);
    return { armyB: [], allArmyB };
}

export function updateEntityStatusInStorage(entite) {
    const armyBId = window.currentStageId ? `ArmyB_${window.currentStageId}` : null;
    if (!armyBId) {
        console.warn(`⚠️ currentStageId non défini, impossible de trouver ArmyB.`);
        return;
    }

    const { armyB, allArmyB } = getCorrectedArmyB(armyBId);
    const entityInArmyB = armyB.find(e => e.id === entite.id);

    if (entityInArmyB) {
        entityInArmyB.statut = entite.statut;
        allArmyB.armies[armyBId].entities = armyB;
        saveToLocalStorage('ArmyB', allArmyB);
        console.log(`📌 Statut mis à jour pour ${entite.name} (Side B): ${entite.statut}`);
        return;
    }

    // Fallback côté A
    const selectedArmy = loadFromLocalStorage('selectedArmyA', []);
    const entityInSelectedArmy = selectedArmy.find(e => e.id === entite.id);

    if (entityInSelectedArmy) {
        entityInSelectedArmy.statut = entite.statut;
        saveToLocalStorage('selectedArmyA', selectedArmy);
        console.log(`📌 Statut mis à jour pour ${entite.name} (Side A): ${entite.statut}`);
        return;
    }

    console.warn(`⚠️ Entité ${entite.name} non trouvée dans ArmyB ni ArmyA.`);
}

export function applyItemHPChange(target, variation) {
    if (!target || !target.stats.HP) return;
    if (target.stats.HP.current <= 0) return;

    target.stats.HP.current = Math.max(0, Math.min(target.stats.HP.current + variation, target.stats.HP.max));

    itemSaveEntityHPToStorage(target);

   updateHealthBar(target.stats.HP.current, target.stats.HP.max, target.stats.armor?.current || 0, target.stats.armor?.max || 0, target.id, target.stats.HP.uncorruptedMax || 0);

}

export function itemSaveEntityHPToStorage(entite) {
    let saved = false;

    // Recherche dans toutes les armées B
    const allArmyB = loadFromLocalStorage('ArmyB');
    if (allArmyB?.armies) {
        for (const [armyId, armyData] of Object.entries(allArmyB.armies)) {
            const entityInArmy = armyData.entities?.find(e => e.id === entite.id);
            if (entityInArmy) {
                entityInArmy.stats.HP = { current: entite.stats.HP.current, max: entite.stats.HP.max };
                saveToLocalStorage('ArmyB', allArmyB);
                console.log(`🩸 HP (objet) mis à jour pour ${entite.name} dans ArmyB (${armyId})`);
                saved = true;
                break;
            }
        }
    }

    // Fallback : recherche dans Army A
    if (!saved) {
        const selectedArmyA = loadFromLocalStorage('selectedArmyA', []);
        const entityInArmyA = selectedArmyA.find(e => e.id === entite.id);
        if (entityInArmyA) {
            entityInArmyA.stats.HP = { current: entite.stats.HP.current, max: entite.stats.HP.max };
            saveToLocalStorage('selectedArmyA', selectedArmyA);
            console.log(`🩸 HP (objet) mis à jour pour ${entite.name} dans ArmyA`);
            saved = true;
        }
    }

    // Rien trouvé nulle part
    if (!saved) {
        console.warn(`⚠️ HP non sauvegardés : ${entite.name} non trouvé dans ArmyA ni ArmyB.`);
    }
}

function loadCombatArmyB(armyBId) {
    const allArmyB = loadCombatArmyForUpdate('ArmyB', { armies: {} });
    const armyB = allArmyB?.armies?.[armyBId]?.entities;
    if (Array.isArray(armyB)) return { armyB, allArmyB };
    return getCorrectedArmyB(armyBId);
}

export function saveEntityHPToStorage(entite) {
    const armyBId = window.currentStageId ? `ArmyB_${window.currentStageId}` : null;
    if (!armyBId) {
        console.warn(`⚠️ currentStageId non défini, impossible de trouver ArmyB.`);
        return;
    }

    const { armyB, allArmyB } = loadCombatArmyB(armyBId);
    const entityInArmyB = armyB.find(e => e.id === entite.id);

    if (entityInArmyB) {
        entityInArmyB.stats.HP = { ...entite.stats.HP };
        allArmyB.armies[armyBId].entities = armyB;
        saveCombatArmyUpdate('ArmyB', allArmyB, [entityInArmyB], ['stats']);
        console.log(`🩸 HP mis à jour pour ${entite.name} (Side B) : ${entite.stats.HP.current}/${entite.stats.HP.max}`);
        return;
    }

    // Fallback côté A
    const selectedArmy = loadCombatArmyForUpdate('selectedArmyA', []);
    const entityInSelectedArmy = selectedArmy.find(e => e.id === entite.id);

    if (entityInSelectedArmy) {
        entityInSelectedArmy.stats.HP = { ...entite.stats.HP };
        saveCombatArmyUpdate('selectedArmyA', selectedArmy, [entityInSelectedArmy], ['stats']);
        console.log(`🩸 HP mis à jour pour ${entite.name} (Side A) : ${entite.stats.HP.current}/${entite.stats.HP.max}`);
        return;
    }

    console.warn(`⚠️ Entité ${entite.name} non trouvée dans ArmyB ni ArmyA.`);
}

function setLifePoolOnEntity(entityObj, entite, key) {
  if (!entityObj.stats) entityObj.stats = {};
  copyResourceStock(entityObj, entite, key);
  // ✅ fadedLife = nombre (pas d'objet, pas de max)
  if (key === "fadedLife") {
    copyResourceStock(entityObj, entite, key);
    const v = Math.max(0, Number(entite?.stats?.fadedLife ?? 0) || 0);

    if (v > 0) entityObj.stats.fadedLife = v;
    else delete entityObj.stats.fadedLife;

    return;
  }

  // ✅ extraLife = {current,max} avec sécurité current<=max, et suppression si max=0
  const src = entite?.stats?.[key];
  const max = Math.max(0, Number(src?.max ?? 0) || 0);
  const cur = Math.max(0, Math.min(Number(src?.current ?? 0) || 0, max));

  if (max <= 0) {
    delete entityObj.stats[key];
  } else {
    entityObj.stats[key] = { current: cur, max };
  }
}

export function saveEntityLifePoolToStorage(entite, key) {
  persistEquippedResourceStocks(entite);
  const armyBId = window.currentStageId ? `ArmyB_${window.currentStageId}` : null;

  // 1) Tentative Side B si possible
  if (armyBId) {
    const { armyB, allArmyB } = getCorrectedArmyB(armyBId);
    const entityInArmyB = armyB.find(e => e.id === entite.id);

    if (entityInArmyB) {
      setLifePoolOnEntity(entityInArmyB, entite, key);
      allArmyB.armies[armyBId].entities = armyB;
      saveToLocalStorage('ArmyB', allArmyB);
      return;
    }
  } else {
    console.warn(`⚠️ currentStageId non défini, skip Side B pour ${key}.`);
  }

  // 2) Fallback Side A
  const selectedArmy = loadFromLocalStorage('selectedArmyA', []);
  const entityInSelectedArmy = selectedArmy.find(e => e.id === entite.id);

  if (entityInSelectedArmy) {
    setLifePoolOnEntity(entityInSelectedArmy, entite, key);
    saveToLocalStorage('selectedArmyA', selectedArmy);
    return;
  }

  console.warn(`⚠️ Entité ${entite.name} non trouvée dans ArmyB ni ArmyA (${key}).`);
}
export function saveEntityExtraLifeRegenToStorage(entite) {
  if (!entite?.id) return false;

  let changed = false;

  // --- Army A ---
  const selectedArmyA = loadFromLocalStorage("selectedArmyA", []);
  if (Array.isArray(selectedArmyA)) {
    const idx = selectedArmyA.findIndex(e => e?.id === entite.id);
    if (idx !== -1) {
      selectedArmyA[idx].extraLifeRegen = entite.extraLifeRegen;
      saveToLocalStorage("selectedArmyA", selectedArmyA);
      changed = true;
    }
  }

  // --- Army B (stockées dans ArmyB.armies.*.entities) ---
  const armyBData = loadFromLocalStorage("ArmyB", { armies: {} });
  if (armyBData?.armies && typeof armyBData.armies === "object") {
    let touchedB = false;

    for (const armyKey of Object.keys(armyBData.armies)) {
      const entities = armyBData.armies[armyKey]?.entities;
      if (!Array.isArray(entities)) continue;

      const idx = entities.findIndex(e => e?.id === entite.id);
      if (idx !== -1) {
        entities[idx].extraLifeRegen = entite.extraLifeRegen;
        touchedB = true;
      }
    }

    if (touchedB) {
      saveToLocalStorage("ArmyB", armyBData);
      changed = true;
    }
  }

  if (changed) saveCurrentGameData();
  return changed;
}
export function saveEntityextraLifeToStorage(entite) {
  return saveEntityLifePoolToStorage(entite, 'extraLife');
}
export function saveEntityfadedLifeToStorage(entite) {
  return saveEntityLifePoolToStorage(entite, 'fadedLife');
}
export function saveEntityEternalLifeToStorage(entite) {
  return saveEntityLifePoolToStorage(entite, 'eternalLife');
}
export function saveEntityEternalLifeRegenToStorage(entite) {
  if (!entite?.id) return false;

  let changed = false;

  // --- Army A ---
  const selectedArmyA = loadFromLocalStorage("selectedArmyA", []);
  if (Array.isArray(selectedArmyA)) {
    const idx = selectedArmyA.findIndex(e => e?.id === entite.id);
    if (idx !== -1) {
      selectedArmyA[idx].eternalLifeRegen = entite.eternalLifeRegen;
      saveToLocalStorage("selectedArmyA", selectedArmyA);
      changed = true;
    }
  }

  // --- Army B ---
  const armyBData = loadFromLocalStorage("ArmyB", { armies: {} });
  if (armyBData?.armies && typeof armyBData.armies === "object") {
    let touchedB = false;

    for (const armyKey of Object.keys(armyBData.armies)) {
      const entities = armyBData.armies[armyKey]?.entities;
      if (!Array.isArray(entities)) continue;

      const idx = entities.findIndex(e => e?.id === entite.id);
      if (idx !== -1) {
        entities[idx].eternalLifeRegen = entite.eternalLifeRegen;
        touchedB = true;
      }
    }

    if (touchedB) {
      saveToLocalStorage("ArmyB", armyBData);
      changed = true;
    }
  }

  if (changed) saveCurrentGameData();
  return changed;
}

export function saveEntireEntityToStorage(entite) {
    let saved = false;
    // Live auras and combat callbacks belong to the renderer, not to the saved entity.
    const ancestors = [];
    const snapshot = JSON.parse(JSON.stringify(entite, function (key, value) {
        if (typeof value === 'function' || typeof value === 'symbol'
            || typeof Node !== 'undefined' && value instanceof Node
            || typeof Window !== 'undefined' && value instanceof Window) return undefined;
        if (value && typeof value === 'object') {
            while (ancestors.length && ancestors[ancestors.length - 1] !== this) ancestors.pop();
            if (ancestors.includes(value)) return undefined;
            ancestors.push(value);
        }
        return value;
    }));

    // 1. Sauvegarde côté ArmyB
    const allArmyB = loadFromLocalStorage('ArmyB');
    if (allArmyB?.armies) {
        for (const [armyId, armyData] of Object.entries(allArmyB.armies)) {
            const entityInArmy = armyData.entities?.find(e => e.id === entite.id);
            if (entityInArmy) {
                allArmyB.armies[armyId].entities = armyData.entities.map(e =>
                    e.id === entite.id ? snapshot : e
                );
                saveToLocalStorage('ArmyB', allArmyB);
                console.log(`💾 Entité ${entite.name} mise à jour entièrement dans ArmyB (${armyId})`);
                saved = true;
                break;
            }
        }
    }

    // 2. Fallback côté ArmyA
    if (!saved) {
        const selectedArmyA = loadFromLocalStorage('selectedArmyA', []);
        const index = selectedArmyA.findIndex(e => e.id === entite.id);
        if (index !== -1) {
            // The Lord rank belongs to the deployed formation, not the catalogue identity.
            snapshot.type = selectedArmyA[index].type;
            selectedArmyA[index] = snapshot;
            saveToLocalStorage('selectedArmyA', selectedArmyA);
            console.log(`💾 Entité ${entite.name} mise à jour entièrement dans ArmyA`);
            saved = true;
        }
    }

    if (!saved) {
        console.warn(`⚠️ Entité ${entite.name} non trouvée dans ArmyA ni ArmyB.`);
    }
}

export function EquipedEntityItems(entiteId, equippedItemId) {
    const armyA = loadFromLocalStorage('selectedArmyA', []);
    const index = armyA.findIndex(e => e.id === entiteId);

    if (index === -1) {
        console.warn(`❌ Entité avec ID ${entiteId} introuvable dans ArmyA`);
        return;
    }

    const targetEntity = armyA[index];

    if (!targetEntity.stuff) {
        targetEntity.stuff = {};
    }

    // Initialisation correcte des slots si absent
    const charge = Math.max(0, Math.round(Number(getSafe(targetEntity, "charge", 0)) || 0));
    for (let i = 1; i <= charge; i++) {
        const key = `slot${i}`;
        if (!targetEntity.stuff[key]) {
            targetEntity.stuff[key] = [];
        }
    }

    // Vérifie que l'item n'est pas déjà équipé dans n'importe quel slot
    const allItemsEquipped = Object.values(targetEntity.stuff).flat();
    if (allItemsEquipped.includes(equippedItemId)) {
        console.warn(`⛔ L’objet ${equippedItemId} est déjà présent dans le stuff de ${targetEntity.name}`);
        return;
    }

    // Trouve le premier slot avec de la place (ex : vide ou selon une limite définie)
    let selectedSlot = null;
    for (let i = 1; i <= charge; i++) {
        const key = `slot${i}`;
        if (targetEntity.stuff[key].length === 0) {
            selectedSlot = key;
            break;
        }
    }

    if (!selectedSlot) {
        console.warn("⛔ Aucun slot libre pour ajouter l'objet");
        return;
    }

    // Ajout de l’objet dans le slot sélectionné
    targetEntity.stuff[selectedSlot].push(equippedItemId);

    // Mise à jour et sauvegarde
    armyA[index] = targetEntity;
    saveToLocalStorage('selectedArmyA', armyA);

    console.log(`🧷 Objet ${equippedItemId} ajouté au ${selectedSlot} de ${targetEntity.name} (ID ${targetEntity.id})`);
}

export function saveEntityArmorState(entite) {
  if (!entite?.id || !entite?.stats?.armor) {
    return;
  }

  const armorStats = entite.stats.armor || {};
  const armorSave = {
    ...armorStats,
    current: Math.max(
      0,
      Math.round(
        Number(armorStats.current) || 0
      )
    ),

    max: Math.max(
      0,
      Math.round(
        Number(armorStats.max) || 0
      )
    ),
  };

  entite.stats.armor = {
    ...armorSave
  };

  syncEntityAuras(entite, "battle");
  persistEquippedArmorReserves(entite);
  const armorLayersSave = cloneArmorLayers(entite);

  const armyBId = window.currentStageId
    ? `ArmyB_${window.currentStageId}`
    : null;

  // 1. Tentative Side B
  if (armyBId) {
    const { armyB, allArmyB } =
      loadCombatArmyB(armyBId);

    const entityInArmyB = armyB.find(
      entity =>
        Number(entity.id) === Number(entite.id)
    );

    if (entityInArmyB) {
      entityInArmyB.stats =
        entityInArmyB.stats || {};

      entityInArmyB.stats.armor = {
        ...armorSave
      };
      if (armorLayersSave) entityInArmyB.armorLayers = armorLayersSave;
      else delete entityInArmyB.armorLayers;

      allArmyB.armies[armyBId].entities = armyB;

      saveCombatArmyUpdate(
        "ArmyB",
        allArmyB, [entityInArmyB], ['stats', 'armorLayers']
      );

      console.log(
        `🛡️ Armor sauvegardée pour ${entite.name} Side B : ` +
        `${armorSave.current}/${armorSave.max}`
      );

      return;
    }
  }

  // 2. Fallback Side A
  const selectedArmyA = loadCombatArmyForUpdate(
    "selectedArmyA",
    []
  );

  const entityInArmyA = selectedArmyA.find(
    entity =>
      Number(entity.id) === Number(entite.id)
  );

  if (entityInArmyA) {
    entityInArmyA.stats =
      entityInArmyA.stats || {};

    entityInArmyA.stats.armor = {
      ...armorSave
    };
    if (armorLayersSave) entityInArmyA.armorLayers = armorLayersSave;
    else delete entityInArmyA.armorLayers;

    saveCombatArmyUpdate(
      "selectedArmyA",
      selectedArmyA, [entityInArmyA], ['stats', 'armorLayers']
    );

    console.log(
      `🛡️ Armor sauvegardée pour ${entite.name} Side A : ` +
      `${armorSave.current}/${armorSave.max}`
    );

    return;
  }

  console.warn(
    `⚠️ Armor non sauvegardée : ${entite.name} ` +
    `non trouvé dans ArmyA ni ArmyB.`
  );
}

export function resetStoredArmorCurrentToMax({ recoverAllies = true } = {}) {
  const restoreArmor = entite => {
    if (!entite?.stats?.armor || !(Number(entite.stats.HP?.current) > 0)) return;
    if (entite.isDEAD !== true && isEntiteAlive(entite)) resetEntityRegenerableArmor(entite);
  };
  if (recoverAllies) {
    const selectedArmyA = loadFromLocalStorage("selectedArmyA", []);
    selectedArmyA.forEach(restoreArmor);
    saveToLocalStorage("selectedArmyA", selectedArmyA);
  }

  const armyBData = loadFromLocalStorage("ArmyB", { armies: {} });

  Object.values(armyBData.armies || {}).forEach(armyContainer => {
    const entities = armyContainer?.entities;
    if (!Array.isArray(entities)) return;

    entities.forEach(restoreArmor);
  });

  saveToLocalStorage("ArmyB", armyBData);

  console.log("Armure restauree au debut du jour pour les entites vivantes.");
}
export function applyHpBattleRegenAtTurnStart(entite) {
  if (!entite?.stats?.HP) return 0;
  const currentHP = Math.max(0, Number(entite.stats.HP.current) || 0);
  const maxHP = Math.max(0, Number(entite.stats.HP.max) || 0);
  if (maxHP <= 0 || currentHP <= 0 || currentHP >= maxHP) return 0;
  const regenAmount = Math.max(0, Number(calculateHpBattleRegenAmount(entite)) || 0);
  if (regenAmount <= 0) return 0;
  const newHP = Math.min(maxHP, currentHP + regenAmount);
  const hpRestored = Math.max(0, newHP - currentHP);
  if (hpRestored <= 0) return 0;
  entite.stats.HP.current = newHP;
  saveEntityHPToStorage(entite, newHP);
  recordEntityHealingReceived(entite, hpRestored);
  recordEntityCombatAmount(entite, 'battleHpRegenerated', hpRestored);
  updateHealthBar(newHP, maxHP, entite.stats?.armor?.current || 0, entite.stats?.armor?.max || 0, entite.id);
  showHealingFeedback(entite, hpRestored);
  battleLogs("entity_battle_regen", { entity: entite, hpRestored });
  attemptBattleRegen(entite, hpRestored);

  return hpRestored;
}
export function saveEntityMovementState(entite) {
  if (!entite?.id || !entite?.stats?.shift) return;
  persistEquippedResourceStocks(entite);

  const shiftSave = {
    current: Math.round(Number(entite.stats.shift.current) || 0),
    max: Math.max(0, Math.round(Number(entite.stats.shift.max) || 0)),
    ...(entite.stats.shift.baseDefault ? { baseDefault: true } : {}),
  };

  const selectedArmyA = loadCombatArmyForUpdate("selectedArmyA", []);
  const indexA = selectedArmyA.findIndex(e => Number(e.id) === Number(entite.id));

  if (indexA !== -1) {
    selectedArmyA[indexA].stats = selectedArmyA[indexA].stats || {};
    selectedArmyA[indexA].stats.shift = shiftSave;
    copyResourceStock(selectedArmyA[indexA], entite, 'shift');
    saveCombatArmyUpdate("selectedArmyA", selectedArmyA, [selectedArmyA[indexA]], ['stats', 'resourceStocks']);
    return;
  }

  const armyBData = loadCombatArmyForUpdate('ArmyB', { armies: {} });
  const changed = [];
  for (const army of Object.values(armyBData.armies || {})) {
    const stored = army.entities?.find(entity => String(entity.id) === String(entite.id));
    if (!stored) continue;
    stored.stats ??= {};
    stored.stats.shift = { ...shiftSave };
    copyResourceStock(stored, entite, 'shift');
    changed.push(stored);
  }
  if (changed.length) saveCombatArmyUpdate('ArmyB', armyBData, changed, ['stats', 'resourceStocks']);
}
export function resetStoredShiftCurrentToStartingCharges({ recoverAllies = true } = {}) {
  const equipped = loadEquippedItems();
  const resetShift = entite => {
    if (!entite?.stats?.shift) return;
    syncEntityResourceStocks(entite, equipped);
    resetDailyMovement(entite, calculateShiftDailyStartingCharges(entite));
  };

  if (recoverAllies) {
    const selectedArmyA = loadFromLocalStorage("selectedArmyA", []);
    if (Array.isArray(selectedArmyA)) {
      selectedArmyA.forEach(resetShift);
      saveToLocalStorage("selectedArmyA", selectedArmyA);
    }
  }

  const armyBData = loadFromLocalStorage("ArmyB", { armies: {} });

  Object.values(armyBData.armies || {}).forEach(armyContainer => {
    const entities = armyContainer?.entities;
    if (!Array.isArray(entities)) return;

    entities.forEach(resetShift);
  });

  saveToLocalStorage("ArmyB", armyBData);
  const liveCopies = new Set([entites, window.selectedArmyA, window.selectedArmyB]
    .flatMap(list => Array.isArray(list) ? list : []));
  for (const entity of liveCopies) {
    if (!recoverAllies && getOriginalCombatSide(entity) === 'A') continue;
    resetShift(entity);
    updateMovementDisplay(entity);
  }
}
function writeEntityPlacement(saved, entity) {
  saved.position = entity.position || "";
  const footprint = entity._gigantismBaseFootprint ?? entity.footprint;
  saved.sizeInCells = footprint?.length ?? entity._gigantismBaseSize ?? entity.sizeInCells ?? 1;
  if (footprint) saved.footprint = footprint.map(pair => [...pair]);
  else delete saved.footprint;
}

export function saveEntityPositionState(entite) {
  if (!entite?.id) return;

  // Army A
  const selectedArmyA = loadFromLocalStorage("selectedArmyA", []);
  const indexA = selectedArmyA.findIndex(e => Number(e.id) === Number(entite.id));

  if (indexA !== -1) {
    writeEntityPlacement(selectedArmyA[indexA], entite);
    saveToLocalStorage("selectedArmyA", selectedArmyA);
    console.log(`📍 Position sauvegardée Side A : ${entite.name} -> ${entite.position}`);
    return;
  }

  // Army B
  const armyBData = loadFromLocalStorage("ArmyB", { armies: {} });

  for (const [armyBId, armyContainer] of Object.entries(armyBData.armies || {})) {
    const entities = armyContainer?.entities;
    if (!Array.isArray(entities)) continue;

    const indexB = entities.findIndex(e => Number(e.id) === Number(entite.id));

    if (indexB !== -1) {
      writeEntityPlacement(entities[indexB], entite);
      armyBData.armies[armyBId].entities = entities;
      saveToLocalStorage("ArmyB", armyBData);

      console.log(`📍 Position sauvegardée Side B : ${entite.name} -> ${entite.position}`);
      return;
    }
  }

  console.warn(`⚠️ Position non sauvegardée : ${entite.name} introuvable ArmyA/ArmyB.`);
}

export function saveAllEntityPositionsState(entityList = []) {
  if (!Array.isArray(entityList)) return;

  entityList.forEach(entite => {
    saveEntityPositionState(entite);
  });
}

export {
  COMBAT_ROLES, recordSummonOutcome, recordSummonCreated, recordEntityKill, recordInertResistance,
  beginEntityBattleRole, endEntityBattleRole, getEntityCombatDetails, recordEntityDamageDetails,
  recordEntityLifeSteal, recordEntityHealingDone, recordEntityDamageReceived, recordEntityHealingReceived,
  recordEntityCombatMovement, getEntityManualMovementVersion, countCompletedArchetypes,
  recordEntityProgression, recordEntityDays, recordEntityConsumable, recordEntityCombatProc,
  recordEntityCombatAmount, recordEntityDefenseHp, recordEntityLifeUsed, saveEntityCombatTotals,
  recordEntityCombatStat,
} from './combatLedger.js';
