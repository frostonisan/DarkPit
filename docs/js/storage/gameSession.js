import { getAdminSettings } from './playerState.js';
import { normalizeEquippedItems, saveToLocalStorage, loadFromLocalStorage } from './valueStorage.js';
import { purgeStatPreview } from './valueStorage.js';
// Game and level identity, session snapshots and persisted view preferences.
import { gameStorage as localStorage } from './sessionStorage.js';
import { generateUniqueID } from './identifiers.js';
import { createFormation, validReinforcements } from '../board/composition.js';

export function getOrCreateGameID() {
    let currentGameID = localStorage.getItem('currentGameID');

    if (!currentGameID) {
        const newGameID = generateUniqueID(); // utilise déjà ta logique d'unicité
        currentGameID = `Game_${newGameID}`;
        localStorage.setItem('currentGameID', currentGameID);
    }

    return currentGameID;
}

// Only owned instances count. Shop templates, satchel slots and duplicate IDs do not.
export function reinforcementCapacity() {
    const inventory = loadFromLocalStorage('PlayerSave', {})?.Playerinventory;
    if (!Array.isArray(inventory)) return 0;
    const horns = new Set();
    for (const item of inventory) {
        if (item?.itemId && item.reinforcementSlotBonus > 0 && item.itemType?.includes('relic')) horns.add(item.itemId);
    }
    return horns.size;
}

function readFormations() {
    try {
        const saved = loadFromLocalStorage('armyComposition', null);
        if (saved?.gameId === localStorage.getItem('currentGameID') && Array.isArray(saved?.formations)
            && saved.formations[saved.active] && saved.formations.every(item =>
                item?.name && item.roles && item.positions && item.positions[item.lordId])) {
            const capacity = saved.formations.some(item => Object.keys(item.reinforcements || {}).length)
                ? reinforcementCapacity() : 0;
            for (const formation of saved.formations) {
                formation.reinforcements = validReinforcements(formation, capacity);
            }
            return saved;
        }
    } catch (error) {
        console.warn('Composition illisible, déploiement automatique.', error);
    }
    return { active: 0, formations: [] };
}

function writeFormations(book) {
    book.gameId = getOrCreateGameID();
    saveToLocalStorage('armyComposition', book);
    return book;
}

export function loadArmyFormations(army) {
    const book = readFormations();
    if (!book.formations.length && army.length) {
        const first = createFormation(null, army);
        if (first.lordId != null) {
            book.formations.push(first);
            writeFormations(book);
        }
    }
    return book;
}

export function loadArmyComposition() {
    const { formations, active } = readFormations();
    return formations[active] ?? null;
}

export function selectArmyFormation(index) {
    const book = readFormations();
    if (!book.formations[index]) throw new Error('Formation introuvable.');
    book.active = index;
    return writeFormations(book);
}

export function saveArmyComposition({ name, lordId, roles, positions, reinforcements }) {
    const label = name.trim();
    if (!label || lordId == null || !positions[lordId]) throw new Error('Formation incomplète.');
    const book = readFormations();
    const index = book.formations.findIndex(item => item.name.toLocaleLowerCase('fr') === label.toLocaleLowerCase('fr'));
    book.active = index < 0 ? book.formations.length : index;
    book.formations[book.active] = { name: label, lordId, roles, positions,
        reinforcements: validReinforcements({ lordId, positions, reinforcements }, reinforcementCapacity()) };
    return writeFormations(book);
}

export function setCurrentLevel(id) {
    localStorage.setItem('currentLevel', String(id));
    console.log(`📌 currentLevel défini sur : ${id}`);
}

export function getCurrentLevel() {
    return localStorage.getItem('currentLevel') || null;
}

export function resetCurrentLevel() {
    localStorage.removeItem('currentLevel');
    console.log(`🧹 currentLevel supprimé.`);
}

function detectPageReload() {
    let isTrueReload = false;

    const navigation = performance.getEntriesByType('navigation')[0];

    // 🔄 Cas 1 : F5, Ctrl+R, bouton de rechargement
    if (navigation && navigation.type === 'reload') {
        isTrueReload = true;
    } else if (performance.navigation && performance.navigation.type === 1) {
        isTrueReload = true; // Fallback anciens navigateurs
    }

    // 🔄 Cas 2 : Nouvelle session = nouvel onglet ou après fermeture complète
    if (!sessionStorage.getItem('hasSession')) {
        isTrueReload = true;
        sessionStorage.setItem('hasSession', 'true');
    }

    // 🔄 Cas 3 : Changement d’URL
    const currentUrl = window.location.href;
    const storedUrl = sessionStorage.getItem('loadedUrl');

    if (storedUrl && storedUrl !== currentUrl) {
        console.log(`📍 URL changée :\n- Avant : ${storedUrl}\n- Maintenant : ${currentUrl}`);
        isTrueReload = true;
    }

    // 🧠 Mémorise toujours la dernière URL
    sessionStorage.setItem('loadedUrl', currentUrl);

    if (isTrueReload) {
        console.log('🔄 Détection : RELOAD / ONGLET FERMÉ / CHANGEMENT D’URL / NOUVEL ONGLET');
        // 🧹 Appel automatique de purgeStatPreview sur toutes les entités
        purgeStatPreview();
    } else {
        console.log('✅ Navigation fluide (SPA ou retour standard)');
    }

    return isTrueReload;
}

function markPageLoaded() {
    sessionStorage.setItem('pageAlreadyLoaded', 'true');
}

function getOrCreateWorldMapID() {
    let worldMapID = localStorage.getItem('worldmap_id');

    // Si la worldmapID n’existe pas encore, on la génère
    if (!worldMapID) {
        worldMapID = generateUniqueID(); // générera un ID unique numérique
        localStorage.setItem('worldmap_id', worldMapID);
        console.log(`🗺️ Nouvelle worldmap_id générée : ${worldMapID}`);
    } else {
        console.log(`🗺️ worldmap_id existante : ${worldMapID}`);
    }

    // ✅ Correction ici : utiliser bien worldMapID (et pas worldmapID)
    if (!window.levelRunning || window.levelRunning === 'worldmap') {
        setCurrentLevel(worldMapID);
    }

    return parseInt(worldMapID, 10);
}

export { detectPageReload, markPageLoaded, getOrCreateWorldMapID };

export function clearAllGameData() {
  const keysToRemove = [
        'currentGameID',
        'worldmap_id',
        'selectedArmyA',
        'armyComposition',
        'armyAConfig',
        'playerExperience',
        'GameStages',
        'ArmyB',
        'gameData',
        'playerInfo.json',
        'PlayerSave',
        'Playerinventory',
        'equippedItems',
		'IngameItems',
        'ChestLoot',
        'EntityLoot',
		'CodexMenuIndex',
		'CodexSubmenuIndex',
		'CodexFocusedAttacks'
    ];

    keysToRemove.forEach(key => {
        localStorage.removeItem(key);
    });

    console.log("🧹 Toutes les données du joueur ont été nettoyées (clearAllGameData).");
}

export function getVisibleHexes() {
    const currentGameID = getOrCreateGameID();
    const gameObject = loadFromLocalStorage(currentGameID, {});

    if (typeof gameObject?.visibleHexes === 'boolean') {
        return gameObject.visibleHexes;
    }

    const playerSave = loadFromLocalStorage('PlayerSave', {});
    if (typeof playerSave?.visibleHexes === 'boolean') {
        return setVisibleHexes(playerSave.visibleHexes);
    }

    const gameData = loadFromLocalStorage('gameData', {});
    if (typeof gameData?.visibleHexes === 'boolean') {
        return setVisibleHexes(gameData.visibleHexes);
    }

    // Migration automatique des anciennes sauvegardes : la propriété est
    // réellement ajoutée au JSON dès le premier chargement d'un stage.
    return setVisibleHexes(false);
}

export function setVisibleHexes(value) {
    const visibleHexes = value === true;
    const currentGameID = getOrCreateGameID();
    const now = new Date().toISOString();

    const gameObject = loadFromLocalStorage(currentGameID, {});
    saveToLocalStorage(currentGameID, {
        ...gameObject,
        game_id: currentGameID,
        visibleHexes,
        lastUpdated: now,
    });

    const playerSave = loadFromLocalStorage('PlayerSave', {});
    saveToLocalStorage('PlayerSave', {
        ...playerSave,
        game_id: currentGameID,
        visibleHexes,
        lastUpdated: now,
    });

    const gameData = loadFromLocalStorage('gameData', {
        gameIDs: [],
        scriptedLevels: [],
        randomLevels: [],
    });
    saveToLocalStorage('gameData', {
        ...gameData,
        visibleHexes,
        lastUpdated: now,
    });

    window.dispatchEvent(new CustomEvent('visibleHexesChanged', {
        detail: { visibleHexes },
    }));

    return visibleHexes;
}

export function saveCurrentGameData() {
    const currentGameID = getOrCreateGameID();
    const worldMapID = getOrCreateWorldMapID();

    const playerID = parseInt(
        String(currentGameID).split('_')[1],
        10
    );

    if (Number.isNaN(playerID)) {
        console.error(
            `❌ Impossible d'extraire le playerID depuis "${currentGameID}".`
        );
        return;
    }

    /*
     * Chargement des données globales du jeu.
     */
    const parsed = loadFromLocalStorage("gameData", {
        gameIDs: [],
        scriptedLevels: [],
        randomLevels: [],
    });

    /*
     * Sécurisation des tableaux.
     */
    parsed.gameIDs = Array.isArray(parsed.gameIDs)
        ? parsed.gameIDs
        : [];

    parsed.scriptedLevels = Array.isArray(parsed.scriptedLevels)
        ? parsed.scriptedLevels
        : [];

    parsed.randomLevels = Array.isArray(parsed.randomLevels)
        ? parsed.randomLevels
        : [];

    /*
     * Chargement des données courantes.
     */
const experienceData = loadFromLocalStorage(
    'playerExperience',
    0
);

const playerXP =
    typeof experienceData === 'object'
        ? Number(experienceData?.experience) || 0
        : Number(experienceData) || 0;
    const currentLevel = getCurrentLevel();

    const storedGameDay = parseInt(
        localStorage.getItem("gameDay"),
        10
    );

    const gameDay = Number.isNaN(storedGameDay)
        ? 1
        : storedGameDay;

    const codexMenuIdx =
        typeof getCodexMenuIndex === "function"
            ? getCodexMenuIndex()
            : loadFromLocalStorage("CodexMenuIndex", 1);

    const codexSubIdx =
        typeof getCodexSubmenuIndex === "function"
            ? getCodexSubmenuIndex()
            : loadFromLocalStorage("CodexSubmenuIndex", 1);

    const now = new Date().toISOString();

    /*
     * Ajout des identifiants connus.
     */
    if (!parsed.gameIDs.includes(playerID)) {
        parsed.gameIDs.push(playerID);

        console.log(
            `📌 Ajout de l’ID joueur ${playerID} à la liste des parties connues.`
        );
    }

    /*
     * worldMapID peut être une chaîne structurée.
     * On évite d'ajouter NaN dans gameIDs.
     */
    const numericWorldMapID = parseInt(worldMapID, 10);

    if (
        !Number.isNaN(numericWorldMapID) &&
        !parsed.gameIDs.includes(numericWorldMapID)
    ) {
        parsed.gameIDs.push(numericWorldMapID);

        console.log(
            `🌍 Ajout du worldmap_id ${numericWorldMapID} à la liste des parties connues.`
        );
    }

    parsed.experience = playerXP;
    parsed.adminSettings = getAdminSettings();
    parsed.visibleHexes = getVisibleHexes();
    parsed.lastUpdated = now;

    /*
     * Sauvegarde spécifique à la partie Game_XXXX.
     */
    const previousGameObject = loadFromLocalStorage(
        currentGameID,
        {}
    );

    const gameObject = {
        ...previousGameObject,

        player_id: playerID,
        game_id: currentGameID,
        adminSettings: parsed.adminSettings,
        lastUpdated: now,

        gameIDs: [...parsed.gameIDs],
        scriptedLevels: [...parsed.scriptedLevels],
        randomLevels: [...parsed.randomLevels],

        worldmap_id: worldMapID,
        gameDay,
        currentLevel,
        visibleHexes: parsed.visibleHexes,

        codexMenu: [Number(codexMenuIdx) || 1],
        codexSubMenu: [Number(codexSubIdx) || 1],
    };

    saveToLocalStorage(currentGameID, gameObject);

    console.log(
        `✅ Données sauvegardées dans ${currentGameID} ` +
        `(gameDay = ${gameDay}).`
    );

    /*
     * Sauvegarde globale gameData.
     */
    saveToLocalStorage("gameData", parsed);

    console.log("✅ gameData global mis à jour.");

    /*
     * IMPORTANT :
     * On récupère le PlayerSave existant avant la sauvegarde.
     *
     * Cela empêche la disparition de :
     * - Playerinventory
     * - equippedItems
     * - items
     * - statistiques
     * - quêtes
     * - données ajoutées par d'autres systèmes
     */
    const previousPlayerSave = loadFromLocalStorage(
        "PlayerSave",
        {}
    );

    const existingInventory = Array.isArray(
        previousPlayerSave.Playerinventory
    )
        ? previousPlayerSave.Playerinventory
        : [];

    const existingEquippedItems = normalizeEquippedItems(
        previousPlayerSave.equippedItems
    );

    const existingItems = Array.isArray(
        previousPlayerSave.items
    )
        ? previousPlayerSave.items
        : [];

    /*
     * Sauvegarde complète PlayerSave.
     *
     * Le spread doit être placé en premier :
     * les valeurs courantes remplacent ensuite uniquement
     * les propriétés qui doivent réellement être actualisées.
     */
    const fullSave = {
        ...previousPlayerSave,

        game_id: currentGameID,
        player_id: playerID,
        experience: playerXP,
        adminSettings: parsed.adminSettings,
        lastUpdated: now,

        worldmap_id: worldMapID,
        gameDay,
        currentLevel,
        visibleHexes: parsed.visibleHexes,

        gameIDs: [...parsed.gameIDs],
        scriptedLevels: [...parsed.scriptedLevels],
        randomLevels: [...parsed.randomLevels],

        codexMenu: [Number(codexMenuIdx) || 1],
        codexSubMenu: [Number(codexSubIdx) || 1],

        Playerinventory: existingInventory,
        equippedItems: existingEquippedItems,
        items: existingItems,
    };

    saveToLocalStorage("PlayerSave", fullSave);

    console.log(
        `💾 Sauvegarde complète enregistrée dans PlayerSave ` +
        `(gameDay = ${gameDay}, ` +
        `inventaire = ${existingInventory.length}, ` +
        `équipés = ${existingEquippedItems.length}).`
    );

    /*
     * Retour utile pour les appels qui souhaitent contrôler
     * ou exploiter le résultat de la sauvegarde.
     */
    return fullSave;
}

export function saveItemsData() {
    const ingameItems = loadFromLocalStorage('IngameItems', []);

    const playerSave = loadFromLocalStorage('PlayerSave', {
        Playerinventory: [],
        equippedItems: []
    });

    const playerInventory = Array.isArray(playerSave.Playerinventory)
        ? playerSave.Playerinventory
        : [];

    const equippedItems = normalizeEquippedItems(playerSave.equippedItems);

    const itemsSave = {
        ItemsIDs: ingameItems.map(item => item.itemId),
        Playerinventory: playerInventory,
        equippedItems: equippedItems,
        battleSlots: playerSave.battleSlots || [],
        battleGroundItems: playerSave.battleGroundItems || [],
        items: ingameItems
    };

    saveToLocalStorage('IngameItemsData', itemsSave);

    console.log(
        '💾 Données objets sauvegardées dans IngameItemsData.'
    );
}

export function loadItemsData({ importSnapshot = false } = {}) {
    // Runtime locations belong to PlayerSave; IngameItemsData is an export projection.
    if (!importSnapshot) {
        saveItemsData();
        return;
    }
    const data = loadFromLocalStorage('IngameItemsData', null);

    if (!data) {
        console.warn(
            '❌ Aucune donnée IngameItemsData trouvée.'
        );

        return;
    }

    saveToLocalStorage(
        'IngameItems',
        Array.isArray(data.items) ? data.items : []
    );

    const playerSave = loadFromLocalStorage('PlayerSave', {
        Playerinventory: [],
        equippedItems: []
    });

    playerSave.Playerinventory = Array.isArray(data.Playerinventory)
        ? data.Playerinventory
        : [];

    playerSave.equippedItems = normalizeEquippedItems(data.equippedItems);
    playerSave.battleSlots = Array.isArray(data.battleSlots) ? data.battleSlots : [];
    playerSave.battleGroundItems = Array.isArray(data.battleGroundItems) ? data.battleGroundItems : [];

    saveToLocalStorage('PlayerSave', playerSave);

    console.log(
        '📦 Données objets restaurées depuis IngameItemsData vers PlayerSave.'
    );
}

function isInLevelType(t) {
  return t === 'scripted' || t === 'randomized' || t === 'admin';
}

function getStageTypeById(stageId) {
  const stages = JSON.parse(localStorage.getItem('GameStages'))?.stages || [];
  const s = stages.find(x => String(x.id) === String(stageId));
  return s?.level_type || null;
}

export function loadCurrentGameData() {
  const currentGameID = localStorage.getItem('currentGameID');
  if (!currentGameID) return null;

  const gameDataRaw = localStorage.getItem(currentGameID);
  if (!gameDataRaw) return null;

  let gameData;
  try {
    gameData = JSON.parse(gameDataRaw);
  } catch (e) {
    console.error("❌ Erreur lors du parsing de la sauvegarde.");
    return null;
  }

  const worldmap_id = gameData.worldmap_id;
  const existingCurrentLevel = getCurrentLevel(); // string ou null

  // ✅ Déterminer si on est déjà "dans un niveau" (y compris admin)
  const existingType = existingCurrentLevel ? getStageTypeById(existingCurrentLevel) : null;

  // Priorité: window.levelRunning si déjà défini, sinon type du stage courant
  const runningType = window.levelRunning || existingType || null;

  const inLevelNow = isInLevelType(runningType);

  // ✅ Si on est dans un niveau en cours => on ne touche à rien (et donc on ne “perd” pas l’admin UI)
  if (inLevelNow) {
    // (optionnel mais utile) recoller le levelRunning si absent
    if (!window.levelRunning && existingType) window.levelRunning = existingType;

    console.log(`🧷 Niveau en cours détecté (${runningType}) -> currentLevel conservé : ${existingCurrentLevel}`);
    return gameData;
  }

  // ─────────────────────────────────────────────
  // Ici seulement, on autorise la bascule vers la worldmap
  // ─────────────────────────────────────────────
  if (worldmap_id) {
    if (detectPageReload()) {
      console.log("🔄 Détection : RELOAD de la page.");
      if (!existingCurrentLevel || String(existingCurrentLevel) === String(worldmap_id)) {
        setCurrentLevel(worldmap_id);
        console.log(`📌 currentLevel défini (reload) : ${worldmap_id}`);
      } else {
        console.log(`⛔ Reload détecté - Conservation de l'ancien currentLevel : ${existingCurrentLevel}`);
      }
    } else {
      console.log("✅ Détection : navigation normale.");
      setCurrentLevel(worldmap_id);
      console.log(`📌 currentLevel défini (navigation) : ${worldmap_id}`);
    }
  }

  const currentLevel = getCurrentLevel();
  if (currentLevel) console.log(`🔁 Reprise du level/worldmap ID : ${currentLevel}`);

  // (optionnel) si on vient de forcer la worldmap :
  window.levelRunning = 'worldmap';

  return gameData;
}

export function getOrCreateGameData() {
    const storedData = localStorage.getItem("gameData");
    let gameData;

    if (storedData) {
        try {
            gameData = JSON.parse(storedData);
            // Initialise les tableaux si absents
            gameData.scriptedLevels = gameData.scriptedLevels || [];
            gameData.randomLevels = gameData.randomLevels || [];
            gameData.gameIDs = gameData.gameIDs || [];
        } catch (e) {
            console.error("❌ Erreur parsing gameData, réinitialisation.");
            gameData = {
                lastUpdated: new Date().toISOString(),
                gameIDs: [],
                scriptedLevels: [],
                randomLevels: []
            };
        }
    } else {
        gameData = {
            experience: 0,
            lastUpdated: new Date().toISOString(),
            gameIDs: [],
            scriptedLevels: [],
            randomLevels: []
        };
    }

    localStorage.setItem("gameData", JSON.stringify(gameData));
    return gameData;
}

export function saveStageConfig(biomeId, difficulty, storageId, selectedEntitiesB, levelType, collection) {
    if (!storageId) {
        console.error("Aucun storageId fourni !");
        return null;
    }

    // Charger les GameStages existants
    const existingStages = collection ?? loadFromLocalStorage('GameStages', { stages: [] });

    // Vérifier si le stage existe déjà
    const existingIndex = existingStages.stages.findIndex(stage => String(stage.id) === String(storageId));

    // Récupérer l'ancien statut si dispo
    const existingStatut = existingStages.stages[existingIndex]?.statut ?? 'unknown';

    // Configuration du stage avec statut garanti
    const previousStage = existingIndex !== -1 ? existingStages.stages[existingIndex] : {};
    const stageConfig = {
        ...previousStage,
        id: String(storageId),
        biome_serial: biomeId,
        statut: previousStage.victory ? 'finished' : existingStatut,
        difficulty: difficulty,
        ArmyB_id: previousStage.ArmyB_id || `ArmyB_${storageId}`,
        level_type: levelType,
    };

    if (existingIndex !== -1) {
        // Mettre à jour l'entrée existante
        existingStages.stages[existingIndex] = stageConfig;
        // console.log("Stage mis à jour :", stageConfig);
    } else {
        // Ajouter le nouveau stage avec statut: 'unknown'
        existingStages.stages.push(stageConfig);
        console.log("Nouveau stage ajouté :", stageConfig);
    }

    // Pour une carte complète, le propriétaire enregistre la collection en une seule fois.
    if (!collection) saveToLocalStorage('GameStages', existingStages);

    return storageId;
}
