// Game startup. UI construction lives in the themed modules below.
import "../debug/logger.js";
import { gameStorage as localStorage } from "../storage/sessionStorage.js";
import { loadCurrentGameData, saveCurrentGameData } from '../storage/gameSession.js';
import { getOrCreateGameID, setCurrentLevel } from '../storage/gameSession.js';
import { loadFromLocalStorage, saveToLocalStorage } from '../storage/valueStorage.js';
import { migrateEntityAcquisitions } from '../entities/acquisitions.js';
import { AdminButtons } from "../debug/admin.js";
import { launchCurrentLevelFromStorage, initializeWorldMapInterface } from "../worldmap/game.js";
import { takeStartingMap } from "../worldmap/prepareMap.js";
import { sanitizeItemId } from "../items/itemManager.js";
import { createGameContainer, GameUi, triggerAnimation, initializePlayerMenus } from '../ui/application.js';
import { initializeArmyConfig } from '../ui/armySetup.js';
import { detectPageReload, markPageLoaded, getOrCreateWorldMapID } from '../storage/gameSession.js';

import { initializeAttackInterface } from "../ui/attacks.js";
import { initializeCodex } from "../ui/codex/index.js";
import { initializeCodexProfile, initializeEquipment } from "../ui/codex/profile.js";
import { initializeCodexStats } from "../ui/codex/stats.js";
import { initializeInventory } from "../ui/inventory.js";
import { initializePowerViews } from "../ui/statistics/components.js";
import { initializeStatHelpers } from "../ui/statistics/helpers.js";

initializeAttackInterface();
initializeCodex();
initializeCodexProfile();
initializeCodexStats();
initializeEquipment();
initializeInventory();
initializePlayerMenus();
initializePowerViews();
initializeStatHelpers();

const currentGameID = getOrCreateGameID();

console.log(`Partie en cours trouvée : ${currentGameID}`);

const currentGameData = loadCurrentGameData();

if (!currentGameData) {
    console.warn("Aucune donnée de partie trouvée, initialisation avec saveCurrentGameData()");
    saveCurrentGameData();
} else {
    console.log(`${currentGameID} chargée avec succès`);
}

const loadedArmyA = loadFromLocalStorage('selectedArmyA', []);

const migratedAcquisitions = migrateEntityAcquisitions(loadedArmyA, { source: 'legacy' });

if (migratedAcquisitions > 0) {
  saveToLocalStorage('selectedArmyA', loadedArmyA);
}

window.selectedArmyA = loadedArmyA;

console.log('selectedArmyA rechargé depuis le localStorage :', window.selectedArmyA);

function initializeGameOnLoad() {
    console.log("📥 Document chargé. Initialisation du jeu...");

    const currentLevel = localStorage.getItem('currentLevel');
    const worldMapID = localStorage.getItem('worldmap_id');
    let startingMapId;

    if (!currentLevel || String(currentLevel) === String(worldMapID)) {
        // Cas 1 : Le joueur est sur la worldmap
        const generatedWorldMapID = getOrCreateWorldMapID();
        if (!window.selectedArmyA.length) startingMapId = String(generatedWorldMapID);
        setCurrentLevel(generatedWorldMapID);
        console.log(`🌍 Reload détecté : joueur sur la World Map => currentLevel = ${generatedWorldMapID}`);
    } else {
        // Cas 2 : Le joueur est dans un niveau
        console.log(`🧭 Reload détecté : joueur sur un niveau => currentLevel = ${currentLevel}`);
		launchCurrentLevelFromStorage()
    }

    createGameContainer();
    GameUi();
    AdminButtons();
    initializeArmyConfig();
	sanitizeItemId();
	// sanitizeEquippedItems();
	// sanitizeGlobalEquipement();

    const animationType = localStorage.getItem('loadingAnimation');
    if (animationType) {
        localStorage.removeItem('loadingAnimation');
        triggerAnimation(animationType);
    }

    const gameWindows = document.getElementById('game-windows');
    if (gameWindows) {
        gameWindows.style.opacity = 0;
        gameWindows.style.transition = 'opacity 3s ease';
        requestAnimationFrame(() => {
            gameWindows.style.opacity = 1;
            gameWindows.classList.add('fade-in');
        });
    } else {
        console.warn("⚠️ #game-windows introuvable dans le DOM.");
    }
    return takeStartingMap(startingMapId);
}

document.addEventListener('DOMContentLoaded', async () => {
    if (await (await import("../combat/pause.js")).restorePausedCombat()) {
        takeStartingMap();
        return;
    }
    const reloaded = detectPageReload(); // ❗ On détecte vraiment le reload cette fois
    console.log(`✅ Page Reload détecté ? ${reloaded}`);
    const preparation = initializeGameOnLoad();
    markPageLoaded();
    // Async pause restoration can finish after window.load. In both cases the
    // map is initialized only after its container, never by a competing handler.
    if (preparation || document.readyState === 'complete') initializeWorldMapInterface(preparation);
    else window.addEventListener('load', () => initializeWorldMapInterface(), { once: true });
});
