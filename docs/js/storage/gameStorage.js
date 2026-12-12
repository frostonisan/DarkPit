import { saveCurrentGameData } from './gameSession.js';

import { getNormalPlayerExperience, creditPlayerExperience } from './playerState.js';

import { updateExperienceDisplay } from '../rendering/playerCounters.js';

export function gainExperience(amount) {
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
        console.warn(`❌ XP invalide : ${amount}`);
        return;
    }

    creditPlayerExperience(amount);
    const currentXP = getNormalPlayerExperience();
    console.log(`✨ Gagné ${amount} XP ! Total : ${currentXP}`);

    updateExperienceDisplay();
    saveCurrentGameData();
}

// Compatibility entry point. Storage implementations belong to the modules below.

export {
  normalizeEquippedItems, loadEquippedItems, getEquippedItemsById, getEquippedItemById, localStorageEnabled,
  saveUpgradedEntity, purgeStatPreview, saveToLocalStorage, loadCombatArmyForUpdate, saveCombatArmyUpdate,
  loadFromLocalStorage,
} from './valueStorage.js';

export { addToEquippedItemsStorage, removeFromEquippedItemsStorage } from './equipmentStorage.js';

export {
  getAdminSettings, isAdminMode, setAdminMode, getNormalPlayerExperience, getAvailablePlayerExperience,
  spendPlayerExperience, creditPlayerExperience,
} from './playerState.js';

export { armyAConfig } from './armyConfig.js';

export { soundSettings } from '../data/soundSettings.js';

export { getOrCreateGameID, setCurrentLevel, getCurrentLevel, resetCurrentLevel } from './gameSession.js';

export {
  clearAllGameData, getVisibleHexes, setVisibleHexes, saveCurrentGameData, saveItemsData, loadItemsData,
  loadCurrentGameData, getOrCreateGameData, saveStageConfig,
} from './gameSession.js';

export {
  CHESTS_STORAGE_KEY, ENTITY_LOOT_STORAGE_KEY, getEntityLootStorage, getEntityLoot, getChestStorage,
  getStageChests, stageHasRewardChest, getOrCreateStageChest, createStageVictoryChest, registerStageVictory,
  openChest, inspectChestLoot, collectChestLoot, restoreCollectedChestLoot,
} from './lootStorage.js';

export {
  PLAYER_INFO_STORAGE_KEY, normalizeQuestState, loadPlayerInfo, savePlayerInfo, loadQuestState,
  updateQuestState,
} from './playerState.js';
