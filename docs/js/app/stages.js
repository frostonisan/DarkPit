import { configureReinforcements } from './reinforcements.js';
import { configureTurnControls } from "../combat/loop.js";
import { isEntiteAlive } from '../entities/identity.js';
import {
  updateEntiteClasses, logPositionsAndAnalyze, observeRoleChanges, updateCombatantRoleIndex,
  updateCombatantTargetZones,
} from '../board/deployment.js';
import { updateBonusLifeCounters } from "../rendering/vitalFeedback.js";
import { updateDayValue } from "../rendering/playerCounters.js";
import { setTimeout, clearTimeout, requestAnimationFrame, clockNow } from "../combat/clock.js";
import { gameStorage as localStorage, beginAdminSession, isAdminSessionActive,
    restorePersistentSession, endAdminSession } from "../storage/sessionStorage.js";
import { injectSavedEntities } from '../entities/runtime.js';
import { entites } from '../entities/battleRoster.js';
import { entiteCamp, initFightEntites } from "../combat/loop.js";
import {
  getStyleProperties, calculerPointsHexagone, genererSvgHexagone, setupBoard, StageLoading,
} from "../board/controller.js";
import { createEntiteInDOM, getEntitySpriteSource } from "../rendering/entities.js";
import {
  HideGenerateLevelButton, toggleScanEntityListener, HexButtonVisibility, parallaxEffect, loadStageAnimation,
  helperDisplay,
} from '../ui/display.js';
import { toNonNegInt } from '../entities/lifeReserve.js';
import { balanceData } from '../data/balanceData.js';
import {
  screenLoadOptions,
  collectLevelResources,
  prepareLevelResources,
  resourceKey,
} from "../data/loaderList.js";
import { saveCurrentGameData, getVisibleHexes, loadArmyComposition } from '../storage/gameSession.js';
import { setCurrentLevel, getCurrentLevel } from '../storage/gameSession.js';
import { isAdminMode } from '../storage/playerState.js';
import { loadFromLocalStorage, saveToLocalStorage, purgeStatPreview } from '../storage/valueStorage.js';
import {
  BATTLE_ACTION_MODE, resetBattleResolution, configureBattleActionManager, isBattleDialogueVisible,
  manageBattleActions, startGame, StopGame, triggerAdminStageGameOver, triggerAdminStageVictory,
} from './state.js';
import { setStageInterfaceLoading, hasSideBThreat, isStagePassive, isAdminReplay } from './stageAccess.js';
import { gameStarted, isBattleFinished, setOrderSide } from '../combat/battleState.js';
import { launchOrderCycleForSide, getPlayerOrderType } from "../combat/orders.js";
import { fledEntities } from "../combat/orderState.js";
import { getOriginalCombatSide } from "../combat/control.js";
import { advanceLifeRegen } from "../items/resourceStocks.js";
import {
  resetStoredArmorCurrentToMax, resetStoredShiftCurrentToStartingCharges, persistEquippedResourceStocks,
} from '../storage/entityStorage.js';
import { recordEntityCombatAmount, recordEntityDays } from '../storage/combatLedger.js';
import {
  clearBattleTargetDisplays, resetLevelBattleStats,
} from "../rendering/hud.js";
import { battleLogs, getBattleLogsIndex, loadBattleLogByKey } from "../combat/journal.js";
import { attackSurprise, configureEventRuntime, initializeEvents, resetActiveEventsImmediately } from "../events/runtime.js";
import { getSafe } from '../entities/statAccess.js';
import { restoreBattleGroundItems, clearBattleGroundItems } from "../items/itemManager.js";

let activeLevelLoad = null;

let selectedBiome = null;
let selectedDifficulty = null;
let selectedSurpriseAttack = null;
const REPEAT_SURPRISE_CHANCE = 0.30;
let preparedEncounter = null;
let surpriseFleeLocked = false;
let autoStartTimer = null;
let battleSystemsConfigured = false;

function isAdminLevel() {
    return isAdminMode() && window.levelRunning === 'admin';
}

function isPlayerSurprised(side = selectedSurpriseAttack) {
    if (typeof side !== 'string') return false;
    const normalizedSide = side.trim().toLowerCase();
    return normalizedSide === 'sideb' || normalizedSide === 'b';
}

function rollStageSurprise(stage, side = stage?.surpriseAttack) {
    const normalized = typeof side === 'string' ? side.trim().toLowerCase() : '';
    if (normalized !== 'sidea' && normalized !== 'sideb') return null;
    if (stage?.surpriseEncountered && Math.random() >= REPEAT_SURPRISE_CHANCE) return null;
    return normalized === 'sidea' ? 'sideA' : 'sideB';
}

const battleVerdicts = new Set(['battle_escape', 'battle_defeat', 'battle_draw', 'battle_victory']);

function isReturnAfterEscape(stage) {
    if (!['scripted', 'randomized'].includes(stage?.level_type) || window.__combatSimulation) return false;
    // Seul le verdict de l'armée A confirme la fuite. Un rechargement
    // peut intercaler un rapport sans verdict.
    const logs = getBattleLogsIndex()?.logs;
    if (!Array.isArray(logs)) return false;
    const stageId = String(stage.id);
    for (let i = logs.length - 1; i >= 0; i--) {
        const log = logs[i];
        if (!log?.key || String(log.stageId) !== stageId) continue;
        const entries = loadBattleLogByKey(log.key)?.entries;
        if (!Array.isArray(entries)) continue;
        const verdict = entries.findLast(entry => battleVerdicts.has(entry?.type));
        if (verdict) return verdict.type === 'battle_escape';
    }
    return false;
}

function bothArmiesPresent() {
    return ['A', 'B'].every(side => entites.some(entity => entity.side === side
        && !entity.hasFled && !entity.isDEAD && !entity.statut?.includes('dead')
        && Number(entity.stats?.HP?.current) > 0));
}

function clearPreparedEncounter() {
    if (autoStartTimer !== null) clearTimeout(autoStartTimer);
    autoStartTimer = null;
    preparedEncounter = null;
}

function beginStageSurpriseEncounter() {
    if (window.__combatSimulation || !gameStarted) return;
    const stageId = String(getCurrentLevel());
    const prepared = preparedEncounter?.stageId === stageId ? preparedEncounter : null;
    clearPreparedEncounter();
    const stages = loadFromLocalStorage('GameStages', { stages: [] });
    const stage = stages.stages.find(entry => String(entry.id) === stageId);
    if (!stage || !bothArmiesPresent()) return;

    const configuredSide = prepared ? prepared.side : stage.surpriseAttack;
    if (!configuredSide) return; // Event-triggered ambushes keep their own rules.
    if (!prepared) {
        // A restart on the same board also gets one new roll. A loaded stage
        // already made its roll before displaying its announcement and sprites.
        selectedSurpriseAttack = rollStageSurprise(stage, configuredSide);
        surpriseFleeLocked = isPlayerSurprised();
        attackSurprise(selectedSurpriseAttack);
        document.querySelector('.IngameAlert.surpriseAttack')?.remove();
        showSurpriseAttackAnnouncement(selectedSurpriseAttack);
    }
    if (!stage.surpriseEncountered) {
        stage.surpriseEncountered = true;
        saveToLocalStorage('GameStages', stages);
    }
}

function unlockFleeAfterFirstCompletedTurn(event) {
    if (!surpriseFleeLocked || !isPlayerSurprised()) return;

    surpriseFleeLocked = false;
    console.log('Une entité a terminé son premier tour : la fuite est maintenant disponible.', event?.detail);

    if (gameStarted) {
        manageBattleActions({
            mode: BATTLE_ACTION_MODE.FLEE,
            entityList: entites
        });
    }
}

export function configureBattleSystemsOnce() {
    if (battleSystemsConfigured) return;
    configureReinforcements();

    configureEventRuntime({
        quitLevel: () => QuitCurrentLevel(),
        stageVictory: () => triggerAdminStageVictory(),
        stageGameOverPreview: payload => triggerAdminStageGameOver({
            source: payload?.eventKey || 'admin-event'
        }),
        restoreLevelInterface: () => {
            const result = initializeBattleActionsForLoadedStage();
            reconcileLoadedStageBattleActions();
            return result;
        }
    });

    configureTurnControls({ createOrderButton, createQuitButton });
    configureBattleActionManager({
        createStartButton: createStartCombatButton,
        createFleeButton: createFleeCombatButton,
        createQuitButton,
        isFleeLocked: () => surpriseFleeLocked
    });

    document.addEventListener('entityTurnCompleted', unlockFleeAfterFirstCompletedTurn);
    window.addEventListener('battleStarted', beginStageSurpriseEncounter);
    window.addEventListener('battleActionContextChanged', event => {
        if (preparedEncounter?.autoStart && event.detail?.dialogueActive === false) {
            initializeBattleActionsForLoadedStage();
        }
    });

    battleSystemsConfigured = true;
}

// ✅ Chargement du jeu 
export async function launchLevel({ biome, difficulty, levelId, surpriseAttack = null }) {
    if (activeLevelLoad) return activeLevelLoad;
    const stageId = levelId ?? window.currentStageId ?? getCurrentLevel();
    const stage = loadFromLocalStorage('GameStages', { stages: [] }).stages
        .find(entry => String(entry.id) === String(stageId));
    if ((stage?.level_type || window.levelRunning) === 'admin') {
        if (!isAdminMode()) return false;
        beginAdminSession();
    }
    if (stageId != null) {
        window.currentStageId = String(stageId);
        localStorage.setItem('currentStageId', String(stageId));
        setCurrentLevel(stageId);
    }
    if (stage) window.levelRunning = stage.level_type;

    updateSelectedBiome(stage?.biome_serial ?? biome);
    updateSelectedDifficulty(difficulty ?? stage?.difficulty ?? {});
    clearPreparedEncounter();
    const finished = stage?.victory || stage?.statut === 'finished';
    const configuredSurprise = finished ? null : surpriseAttack ?? stage?.surpriseAttack ?? null;
    selectedSurpriseAttack = rollStageSurprise(stage, configuredSurprise);
    surpriseFleeLocked = isPlayerSurprised();
    preparedEncounter = {
        stageId: String(stageId),
        side: configuredSurprise,
        autoStart: surpriseFleeLocked || (!finished && isReturnAfterEscape(stage))
    };
    activeLevelLoad = loadGame();
    try {
        const loaded = await activeLevelLoad;
        if (!loaded) clearPreparedEncounter();
        return loaded;
    }
    finally { activeLevelLoad = null; }
}
function updateSelectedBiome(biome) {
    selectedBiome = biome;
    document.dispatchEvent(new CustomEvent('biomeUpdated', { detail: selectedBiome }));
}

function updateSelectedDifficulty(difficulty) {
    const gameStages = loadFromLocalStorage('GameStages', { stages: [] });
    const stageIndex = gameStages.stages.findIndex(stage => String(stage.id) === String(getCurrentLevel()));
    selectedDifficulty = difficulty;
    if (stageIndex !== -1) {
        gameStages.stages[stageIndex].difficulty = difficulty;
        saveToLocalStorage('GameStages', gameStages);
    }
}

function getRandomScreenLoad() {
    return screenLoadOptions[Math.floor(Math.random() * screenLoadOptions.length)];
}

function LoadingScreen() {
    const screen = getRandomScreenLoad();
	    // ✅ Vérifie si #game-windows existe
    let gameWindows = document.getElementById('game-windows');
    if (!gameWindows) {
        console.warn("⚠️ #game-windows introuvable, création automatique...");
        gameWindows = document.createElement('div');
        gameWindows.id = 'game-windows';
        document.body.appendChild(gameWindows);
    }

    const loadingScreen = document.createElement('div');
    loadingScreen.id = 'loadingScreen';
    loadingScreen.className = 'loading-screen';
    loadingScreen.style.backgroundColor = screen.backgroundColor;

    const hud = document.createElement('div');
    hud.className = 'loading-bar-hud';

    const desc = document.createElement('div');
    desc.className = 'loadingDescritpion';
    desc.innerHTML = `<h2 class="loadingTitle">${screen.titleContent}</h2><p class="loadingText">${screen.textContent}</p>`;

    const progressBarContainer = document.createElement('div');
    progressBarContainer.className = 'loading-bar-container';

    const progressBar = document.createElement('div');
    progressBar.id = 'loadingProgressBar';
    progressBar.className = 'loading-bar';
    progressBar.style.width = '0%';

    const percentText = document.createElement('span');
    percentText.className = 'pourcent-progressbar';
    percentText.textContent = '0%';

    progressBar.appendChild(percentText);
    progressBarContainer.appendChild(progressBar);

    const startMessage = document.createElement('h2');
    startMessage.className = 'loading-h2';
    startMessage.textContent = 'Chargement en cours';

    hud.append(desc, progressBarContainer, startMessage);
    loadingScreen.appendChild(hud);

    if (screen.imageSrc) {
        const img = new Image();
        img.className = 'loading-pic';
        img.onload = () => loadingScreen.appendChild(img);
        loadingScreen.dataset.imageSrc = screen.imageSrc;
        img.src = screen.imageSrc;
    }

    document.getElementById('game-windows').appendChild(loadingScreen);

    return { progressBar, percentText, startMessage, loadingScreen };
}

function updateProgressBar(progress) {
    const bar = document.getElementById('loadingProgressBar');
    const text = document.querySelector('.pourcent-progressbar');
    if (bar) bar.style.width = `${progress}%`;
    if (text) text.textContent = `${progress}%`;
}
function isDialogueActive() {
    return isBattleDialogueVisible();
}

/**
 * Vérification obligatoire à chaque chargement du stage, premier lancement
 * comme rechargement F5. À cet instant, les entités sauvegardées, leurs camps,
 * le DOM du plateau et les événements ont déjà été restaurés.
 */
function initializeBattleActionsForLoadedStage() {
    const sideBThreat = hasSideBThreat(entites);
    const dialogueActive = isDialogueActive();

    const surpriseActionLock = isPlayerSurprised() && surpriseFleeLocked;
    const autoStart = preparedEncounter?.autoStart && sideBThreat && !gameStarted && !isBattleFinished();
    if (autoStart && !dialogueActive) scheduleStageCombatStart();
    const requestedMode = dialogueActive || surpriseActionLock || autoStart
        ? BATTLE_ACTION_MODE.HIDDEN
        : isAdminLevel()
            // Un niveau admin doit pouvoir être lancé même avant que son
            // armée B soit composée depuis le panneau de génération.
            ? (gameStarted ? BATTLE_ACTION_MODE.FLEE : BATTLE_ACTION_MODE.START)
            : BATTLE_ACTION_MODE.AUTO;
    const managedResult = manageBattleActions({
        // AUTO tient aussi compte d'un clic éventuel survenu pendant les
        // tentatives : il ne recréera jamais START si le combat a commencé.
        mode: requestedMode,
        dialogueActive,
        entityList: entites
    });

    let result = managedResult;
    if (isAdminLevel() && requestedMode !== BATTLE_ACTION_MODE.HIDDEN) {
        const container = managedResult.container
            || document.querySelector('.Game-UI > .battle-actions');

        if (container) {
            if (requestedMode === BATTLE_ACTION_MODE.START) {
                createStartCombatButton(container);
            } else if (requestedMode === BATTLE_ACTION_MODE.FLEE) {
                createFleeCombatButton(container);
            }
            createQuitButton(container);
        }

        // La réconciliation doit contrôler l'action imposée par le niveau
        // admin, pas le fallback choisi selon la présence initiale d'ennemis.
        result = { ...managedResult, mode: requestedMode, container };
    }

    // Reveal the satchel in the same render as the stage controls, including ambushes.
    window.dispatchEvent(new Event('stageBattleControlsReady'));
    console.log('[BattleActions] État initial du stage :', {
        sideBThreat,
        dialogueActive,
        surpriseActionLock,
        requestedMode,
        selectedMode: result.mode,
        sideBEntities: entites
            .filter(entity => entity?.side === 'B')
            .map(entity => ({
                id: entity.id,
                name: entity.name,
                statut: entity.statut,
                isDEAD: entity.isDEAD,
                hasFled: entity.hasFled,
                hp: entity?.stats?.HP?.current
            }))
    });

    return result;
}

let battleActionReconcileToken = 0;

/**
 * Réconciliation finale après les animations/reconstructions de l'interface.
 * Une décision n'est validée que si le bouton attendu existe encore dans le
 * DOM et est bien rattaché à `.Game-UI`.
 */
function reconcileLoadedStageBattleActions() {
    const token = ++battleActionReconcileToken;
    const retryDelays = [0, 50, 150, 300, 600, 1000, 1600];

    const reconcile = () => {
        if (token !== battleActionReconcileToken) return;

        const result = initializeBattleActionsForLoadedStage();
        const expectedSelector = {
            [BATTLE_ACTION_MODE.START]: '#startButton, .launch-combat-button',
            [BATTLE_ACTION_MODE.FLEE]: [
                '#admin-stop-combat',
                '.flee-button',
                '.escape-button',
                '.runaway-button',
                '[data-order="flee"]',
                '[data-order="escape"]',
                '[data-order="runaway"]'
            ].join(','),
            [BATTLE_ACTION_MODE.QUIT]: '.quit-level-button'
        }[result.mode];

        if (!expectedSelector) return;

        const actionElement = document.querySelector(expectedSelector);
        const correctlyMounted = Boolean(
            actionElement?.isConnected &&
            actionElement.closest('.Game-UI > .battle-actions')
        );

        if (!correctlyMounted) {
            console.warn('[BattleActions] Action absente après rendu, nouvelle tentative.', {
                mode: result.mode,
                expectedSelector
            });
        }
    };

    retryDelays.forEach(delay => setTimeout(reconcile, delay));
}

function createStartCombatButton(battleActions = null) {
    if (isPlayerSurprised()) {
        document.querySelectorAll('#startButton, .launch-combat-button')
            .forEach(element => element.remove());
        return null;
    }

    // En admin, Quitter reste disponible avant le lancement du combat.
    const controlsToRemove = [
        '.flee-button',
        '.escape-button',
        '.runaway-button',
        '.run-away-button',
        '.cancelrunaway-button',
        '[data-action="flee"]',
        '[data-order="flee"]',
        '[data-order="escape"]',
        '[data-order="runaway"]',
        '[data-order="cancelrunaway"]'
    ];
    if (!isAdminLevel()) controlsToRemove.push('.quit-level-button');
    document.querySelectorAll(controlsToRemove.join(',')).forEach(element => element.remove());

    // Empêche les doublons
    const existing = document.querySelector(
        '#startButton, .launch-combat-button'
    );

    if (existing) {
        if (isAdminLevel() && battleActions) createQuitButton(battleActions);
        return existing;
    }

    if (!battleActions) {
        console.warn('[BattleActions] Conteneur directeur introuvable.');
        return null;
    }

    const startButton = document.createElement('div');
    startButton.id = 'startButton';
    startButton.className = 'launch-combat-button';
    startButton.textContent = isAdminReplay() ? 'Relancer le combat' : 'Lancer les combats';

    startButton.style.opacity = '0';
    startButton.style.transition = 'opacity 2s ease';

    startButton.addEventListener('click', () => {
        startStageCombat();
        startButton.remove();
    });

    battleActions.appendChild(startButton);

    if (isAdminLevel()) {
        createQuitButton(battleActions);
    }

    requestAnimationFrame(() => {
        startButton.style.opacity = '1';
    });

    return startButton;
}

/** Affiche l'annonce uniquement pour un niveau possédant surpriseAttack. */
export function showSurpriseAttackAnnouncement(side) {
    const normalizedSide = typeof side === 'string' ? side.trim().toLowerCase() : '';
    if (normalizedSide !== 'sidea' && normalizedSide !== 'sideb') return null;

    const gameUI = document.querySelector('.Game-UI');
    if (!gameUI) {
        console.warn("Annonce d'attaque surprise impossible : .Game-UI introuvable.");
        return null;
    }

    gameUI.querySelector('.IngameAlert.surpriseAttack')?.remove();

    const announcement = document.createElement('span');
    announcement.className = 'IngameAlert surpriseAttack';
    announcement.textContent = normalizedSide === 'sideb'
        ? 'Vous subissez une attaque surprise !'
        : 'Vous réalisez une attaque surprise !';
    announcement.setAttribute('role', 'status');
    announcement.setAttribute('aria-live', 'polite');
    gameUI.appendChild(announcement);

    announcement.addEventListener('animationend', () => announcement.remove(), { once: true });
    setTimeout(() => announcement.remove(), 4500);
    return announcement;
}

function startStageCombat() {
    if (gameStarted) return;
    saveCurrentGameData();
    battleLogs('battle_start');
    startGame();
}

function scheduleStageCombatStart() {
    if (autoStartTimer !== null || document.getElementById('loadingScreen')) return;
    autoStartTimer = setTimeout(() => {
        autoStartTimer = null;
        if (preparedEncounter?.stageId !== String(getCurrentLevel()) || isBattleFinished()
            || !isStagePassive() || isDialogueActive() || !bothArmiesPresent()) return;
        startStageCombat();
    }, 3000);
}

function displayStartMessage(startMessage, loadingScreen, portraitUsed) {
    setTimeout(() => {
        const notice = portraitUsed ? 'Portrait de secours affiché. ' : '';
        startMessage.textContent = notice + "Cliquer sur l'écran pour continuer";

        startMessage.classList.add('loaded');

        loadingScreen.addEventListener('click', () => {
            loadingScreen.style.transition =
                'opacity 0.5s ease';

            loadingScreen.style.opacity = '0';

            loadStageAnimation();

            setTimeout(() => {
                loadingScreen.remove();

                // Le niveau est désormais visible : l'annonce traverse .Game-UI.
                showSurpriseAttackAnnouncement(selectedSurpriseAttack);

                /*
                 * SÉCURITÉ 1 :
                 * un dialogue d'événement est actuellement affiché.
                 * Aucun bouton d'action ne doit exister.
                 */
                // L'animation de stage peut encore reconstruire `.Game-UI`.
                // On réconcilie donc l'action plusieurs fois après sa fin.
                reconcileLoadedStageBattleActions();
            }, 500);
        }, { once: true });
    }, 1000);
}
function recordLoadedEntityOriginalPositions() {
    entites.forEach(entity => {
        if (!entity) return;
        entity.originalPosition = entity.position ?? null;
    });
}

async function loadGame() {
    const loadStartedAt = clockNow();
    resetBattleResolution();
    setStageInterfaceLoading(true);
    let loader;
    try {
		// Les modules ES sont maintenant complètement initialisés : on peut
		// enregistrer les factories sans déclencher de dépendance circulaire.
		configureBattleSystemsOnce();

        const { startMessage, loadingScreen } = LoadingScreen();
        loader = { startMessage, loadingScreen };
        const stage = loadFromLocalStorage('GameStages', { stages: [] }).stages
            .find(entry => String(entry.id) === String(getCurrentLevel())) || {};
        console.info('[LevelLoader] Stage', {
            stageId: getCurrentLevel(), type: window.levelRunning, biome: selectedBiome,
            scriptedEntities: stage.scripted_entites,
        });
        document.dispatchEvent(new CustomEvent('difficultyUpdated', { detail: selectedDifficulty }));
        if (window.levelRunning !== 'admin') {
            const army = loadFromLocalStorage('ArmyB', { armies: {} }).armies[`ArmyB_${getCurrentLevel()}`];
            if (!Array.isArray(army?.entities) || !army.entities.every(entity =>
                entites.some(runtime => runtime.side === 'B' && runtime.id === entity.id))) {
                throw new Error(`Armée B du stage ${getCurrentLevel()} absente ou incomplète.`);
            }
        }
		injectSavedEntities();
        initFightEntites();
        resetLevelBattleStats(entites);
        clearBattleTargetDisplays(entites);
        recordLoadedEntityOriginalPositions();

		console.log("🔍 Vérif entites avant tout :");
entites.forEach(ent => {
    console.log(`   ${ent.name} - nickname: ${ent.nickname} - stuff:`, ent.stuff);
});

        // Réinitialise toujours l'état entre deux niveaux, y compris lorsque
        // le nouveau niveau n'a pas d'attaque surprise.
        attackSurprise(null);
		purgeStatPreview();
        updateEntiteClasses();
        entiteCamp(entites);
	
		setOrderSide(false);
        const sources = collectLevelResources({ entities: entites, biome: selectedBiome, stage,
            inventory: [loadFromLocalStorage('IngameItems', []), loadFromLocalStorage('equippedItems', [])] });
        if (loadingScreen.dataset.imageSrc) sources.add(loadingScreen.dataset.imageSrc);
        const prepare = async (start, end, exclude = new Set()) => {
            const errors = await prepareLevelResources(sources, {
                allowFailures: true,
                exclude,
                onProgress: ({ completed, total }) => {
                    updateProgressBar(Math.min(end - 1, start + Math.floor((end - start) * completed / Math.max(1, total))));
                }
            });
            updateProgressBar(end);
            return errors;
        };
        const initialFailures = await prepare(0, 85);
        const deferredResources = new Set(initialFailures.map(error => error.resourceKey).filter(Boolean));
        StageLoading();

// Marque les entités vivantes avant leur création DOM. createEntiteInDOM()
// peut ainsi ajouter .surprised directement à leur propre img-container.
attackSurprise(selectedSurpriseAttack);

const commanderId = loadArmyComposition()?.lordId ?? null;
const spriteDraws = entites.map(entite => {
  try {
    return createEntiteInDOM(entite, { loadingLevel: true, commanderId }).spriteReady;
  } catch (err) {
    console.error(
      `Erreur createEntiteInDOM pour ${entite?.name ?? entite?.id}:`,
      err
    );
    console.error(err?.stack);
    throw err;
  }
});
const drawnSprites = await Promise.all(spriteDraws);
const missing = drawnSprites.findIndex(result => !result?.loaded);
if (missing !== -1) {
    // Ces vues ne sont pas encore sur le plateau. Ne pas laisser leurs
    // jauges et zones tactiles flotter sur les commandes de secours.
    for (const result of drawnSprites) result?.canvas.closest('.entite-box')?.remove();
    const name = entites[missing].name || entites[missing].class;
    throw new Error(`${name} — ${drawnSprites[missing]?.error || 'Image indisponible'}`);
}
const portraitUsed = drawnSprites.some(result => result.portrait);
logPositionsAndAnalyze();
observeRoleChanges();
updateCombatantRoleIndex();
updateCombatantTargetZones();

        const entityCount = entites.length;
        getStyleProperties();
        calculerPointsHexagone();
        genererSvgHexagone();
        setupBoard(entityCount);

        // Le plateau existe maintenant : appliquer la préférence du joueur à
        // chaque génération de stage sans modifier sa valeur sauvegardée.
        HexButtonVisibility(getVisibleHexes());

        parallaxEffect();
        HideGenerateLevelButton();
        toggleScanEntityListener();
        helperDisplay();

        // Le plateau et #game-windows sont prêts : restaurer d'abord une quête
        // en cours, sinon seulement vérifier les nouveaux déclencheurs.
       await initializeEvents({
    levelId: getCurrentLevel()
});

// La vérification effective est faite après la disparition de l'écran de
// chargement, car loadStageAnimation() peut reconstruire `.Game-UI`.

const lateFailures = await prepare(85, 99, deferredResources);
lateFailures.forEach(error => {
    if (error.resourceKey) deferredResources.add(error.resourceKey);
});
// Les sprites en échec ont déjà eu leur seconde tentative avant le placement.
if (deferredResources.size) {
    for (const entity of entites) {
        const source = getEntitySpriteSource(entity);
        if (source) deferredResources.delete(resourceKey(source));
    }
}
if (deferredResources.size) {
    const finalFailures = await prepareLevelResources(deferredResources, { allowFailures: true, retryOnly: true });
    if (finalFailures.length) {
        console.warn('[LevelLoader] Ressources ignorées après la dernière tentative :',
            finalFailures.map(error => error.message));
    }
}
await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
updateProgressBar(100);
console.info('[LevelLoader] Ready', {
    stageId: getCurrentLevel(), type: window.levelRunning,
    durationMs: Math.round(clockNow() - loadStartedAt),
    sideA: entites.filter(entity => entity.side === 'A').length,
    sideB: entites.filter(entity => entity.side === 'B').length,
});
setStageInterfaceLoading(false);
restoreBattleGroundItems();

// On attend que les 3 états soient connus avant d'afficher l'action.
displayStartMessage(startMessage, loadingScreen, portraitUsed);
return true;
    } catch (err) {
        console.error("Erreur lors du chargement :", err);
        setStageInterfaceLoading(false, { failed: true });
        if (loader) loader.startMessage.textContent = `Chargement interrompu : ${err.message}`;
        return false;
    }
}
export function createQuitButton(battleActions = null) {
    // Conserve la compatibilité avec les anciens appels directs tout en
    // faisant obligatoirement passer la décision par app/state.js.
    if (!battleActions) {
        manageBattleActions({ mode: BATTLE_ACTION_MODE.QUIT });
        return document.querySelector('.quit-level-button');
    }

    // Hors admin, Quitter reste une action exclusive. En admin, il demeure
    // visible aux côtés de Lancer avant combat, puis de Stopper après lancement.
    if (!isAdminLevel()) document.querySelectorAll([
        '#startButton',
        '.launch-combat-button',
        '.flee-button',
        '.escape-button',
        '.runaway-button',
        '.run-away-button',
        '.cancelrunaway-button',
        '[data-action="flee"]',
        '[data-order="flee"]',
        '[data-order="escape"]',
        '[data-order="runaway"]',
        '[data-order="cancelrunaway"]'
    ].join(',')).forEach(element => element.remove());

    const existing = document.querySelector('.quit-level-button');

    if (existing) {
        return existing;
    }

    const btn = document.createElement('div');
    btn.className = 'quit-level-button';
    btn.textContent = 'Quitter le niveau';
    btn.addEventListener('click', QuitCurrentLevel);

    if (!battleActions) {
        console.warn('[BattleActions] Conteneur directeur introuvable.');
        return null;
    }

    battleActions.appendChild(btn);

    return btn;
}
function appendOrderButton(
    orderType,
    buttonText,
    buttonClass,
    battleActions
) {
    if (!battleActions) return null;

    const fleeOrders = [
        'flee',
        'escape',
        'runaway',
        'cancelrunaway'
    ];

    const isFleeButton = fleeOrders.includes(orderType);

    if (isFleeButton && surpriseFleeLocked) {
        return null;
    }

    if (isFleeButton) {
        // Fuir remplace Lancer. Quitter reste présent uniquement en admin.
        const controlsToRemove = ['#startButton', '.launch-combat-button'];
        if (!isAdminLevel()) controlsToRemove.push('.quit-level-button');
        document.querySelectorAll(controlsToRemove.join(',')).forEach(element => element.remove());
    }

    const existing = battleActions.querySelector(
        `[data-order="${CSS.escape(String(orderType))}"]`
    );
    if (existing) {
        if (isFleeButton && isAdminLevel()) createQuitButton(battleActions);
        return existing;
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = buttonClass;
    btn.dataset.order = orderType;
    btn.textContent = buttonText;

    btn.addEventListener('click', () => {
        const selectedOrder = btn.dataset.order;
        console.warn(
            `⚡ Ordre "${selectedOrder}" déclenché pour le camp A !`
        );

        void launchOrderCycleForSide('A', selectedOrder);
    });

    battleActions.appendChild(btn);

    if (isFleeButton && isAdminLevel()) {
        createQuitButton(battleActions);
    }

    return btn;
}

function createAdminStopCombatButton(battleActions) {
    if (!battleActions || !isAdminLevel() || !gameStarted) return null;
    const existing = battleActions.querySelector('#admin-stop-combat');
    if (existing) return existing;
    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'admin-stop-combat';
    button.className = 'launch-combat-button';
    button.textContent = 'Stopper le combat';
    button.title = 'Arrêter immédiatement les attaques et les animations en cours';
    button.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        const stage = loadFromLocalStorage('GameStages', { stages: [] }).stages
            .find(entry => String(entry.id) === String(window.currentStageId));
        if (!isAdminLevel() || stage?.level_type !== 'admin' || !gameStarted || button.disabled) return;
        button.disabled = true;
        try {
            StopGame({ preserveScene: true });
            setOrderSide(null);
            attackSurprise(null);
            resetActiveEventsImmediately({ resetSource: 'admin-stop-combat' });
            manageBattleActions({ mode: BATTLE_ACTION_MODE.START, dialogueActive: false, entityList: entites });
        } finally {
            button.disabled = false;
        }
    });
    battleActions.appendChild(button);
    createQuitButton(battleActions);
    return button;
}

function createFleeCombatButton(battleActions) {
    if (isAdminLevel()) return createAdminStopCombatButton(battleActions);
    if (surpriseFleeLocked) return null;

    const current = getPlayerOrderType();
    const type = current ? 'cancelrunaway' : 'runaway';
    const button = battleActions?.querySelector('[data-order="runaway"], [data-order="cancelrunaway"]')
        || appendOrderButton(type, '', 'runaway-button', battleActions);
    if (button) {
        button.dataset.order = type;
        button.disabled = current === 'cancelrunaway';
        button.textContent = current ? 'Annuler la fuite' : 'Fuyez pauvres fous !';
    }
    return button;
}

export function createOrderButton(
    orderType,
    buttonText,
    buttonClass = 'order-button'
) {
    const fleeOrders = ['flee', 'escape', 'runaway', 'cancelrunaway'];
    const directedActions = manageBattleActions({
        mode: fleeOrders.includes(orderType)
            ? BATTLE_ACTION_MODE.FLEE
            : BATTLE_ACTION_MODE.ORDERS
    });

    if (fleeOrders.includes(orderType)) return directedActions.actionElement;

    return appendOrderButton(
        orderType,
        buttonText,
        buttonClass,
        directedActions.container
    );
}
function getGameDay() {
  const raw = localStorage.getItem('gameDay');
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

function setGameDay(day) {
  localStorage.setItem('gameDay', String(day));
}

export function nextDay(increment = 1, { animate = true, healingDays = increment, deployedIds = null } = {}) {
  const previousDay = getGameDay();
  const deltaDays = Math.max(0, Math.floor(Number(increment) || 0));
  const newDay = previousDay + deltaDays;

  setGameDay(newDay);
  console.log(`📅 Nouveau jour : ${newDay} (ajout de ${deltaDays} jour(s))`);

  // ✅ tick regen (localStorage)
  if (deltaDays > 0) {
    for (const stored of loadFromLocalStorage('selectedArmyA', [])) {
      const entity = entites.find(candidate => String(candidate.id) === String(stored.id)) || stored;
      recordEntityDays(entity, previousDay, newDay);
    }
    // Seules les recharges de l'armée du joueur dépendent du brouillard.
    const allyDays = Math.min(deltaDays, toNonNegInt(healingDays));
    resetStoredArmorCurrentToMax({ recoverAllies: allyDays > 0 });
    resetStoredShiftCurrentToStartingCharges({ recoverAllies: allyDays > 0 });
    bumpExtraLifeRegenInStorage(deltaDays, newDay, allyDays);
    bumpEternalLifeRegenInStorage(deltaDays, newDay, allyDays);
    bumpDayHpRegenInStorage(deltaDays, { allyDays, deployedIds });
    // Les menus de la carte peuvent réenregistrer toute l’armée depuis cette copie.
    window.selectedArmyA = loadFromLocalStorage('selectedArmyA', []);
  }

  if (animate) updateDayDisplayAnimated(newDay, previousDay);

  return { previousDay, newDay, deltaDays };
}

let dayAnimTimeoutA = null;
let dayAnimTimeoutB = null;

export function updateDayDisplayAnimated(newDay, previousDay) {
  const dayDiv = document.querySelector(".day-counter");
  if (!dayDiv) return;

  const dayValue = dayDiv.querySelector(".day-value");
  if (!dayValue) {
    // IMPORTANT : ne surtout pas faire dayDiv.textContent ici (ça détruit la structure)
    console.warn("⚠️ .day-counter trouvé mais .day-value absent -> aucune mise à jour.");
    return;
  }

  // Stopper une animation en cours (évite les chevauchements)
  if (dayAnimTimeoutA) clearTimeout(dayAnimTimeoutA);
  if (dayAnimTimeoutB) clearTimeout(dayAnimTimeoutB);
  dayAnimTimeoutA = null;
  dayAnimTimeoutB = null;

  // État initial : afficher le jour précédent uniquement via .day-value
  dayDiv.style.transition = "none";
  dayDiv.style.opacity = "1";
  dayDiv.style.transform = "scale(1)";
  updateDayValue(dayValue, previousDay);

  // Reflow pour appliquer les styles avant transition
  dayDiv.offsetHeight;

  // Même logique d’animation que ton ancienne version
  dayAnimTimeoutA = setTimeout(() => {
    dayDiv.style.transition = "opacity 0.8s, transform 0.8s";
    dayDiv.style.opacity = "0";
    dayDiv.style.transform = "scale(0.8)";

    dayAnimTimeoutB = setTimeout(() => {
      dayDiv.style.transition = "none";
      updateDayValue(dayValue, newDay);
      dayDiv.style.opacity = "1";
      dayDiv.style.transform = "scale(1)";

      dayDiv.offsetHeight; // reflow (optionnel)
      dayDiv.style.transition = "opacity 0.8s, transform 0.8s";
    }, 800);
  }, 2000);
}

function bumpLifeRegenOnEntity(entite, key, deltaDays, dayNow) {
  const changed = advanceLifeRegen(entite, key, deltaDays, dayNow, isEntiteAlive(entite));
  if (changed) persistEquippedResourceStocks(entite);
  return changed;
}

function syncLiveLifeCopies(armyA, armyB, key) {
  const stored = new Map([...armyA, ...Object.values(armyB?.armies || {}).flatMap(army => army.entities || [])]
    .map(entity => [String(entity.id), entity]));
  const copies = new Set([entites, window.selectedArmyA, window.selectedArmyB].flatMap(list => Array.isArray(list) ? list : []));
  for (const entity of copies) {
    const source = stored.get(String(entity?.id));
    if (!source || source === entity) continue;
    entity.stats ??= {};
    if (source.stats?.[key]) entity.stats[key] = structuredClone(source.stats[key]);
    else delete entity.stats[key];
    if (source[`${key}Regen`]) entity[`${key}Regen`] = structuredClone(source[`${key}Regen`]);
    else delete entity[`${key}Regen`];
    if (source.resourceStocks?.[key]) {
      entity.resourceStocks ??= {};
      entity.resourceStocks[key] = structuredClone(source.resourceStocks[key]);
    }
    updateBonusLifeCounters(entity);
  }
  for (const entity of stored.values()) {
    if (![...copies].some(copy => String(copy?.id) === String(entity.id))) updateBonusLifeCounters(entity);
  }
}

function bumpLifeRegenInStorage(key, deltaDays, dayNow, allyDays) {
  const d = toNonNegInt(deltaDays);
  if (d <= 0) return { changedA: false, changedB: false };

  // --- Army A ---
  const selectedArmyA = loadFromLocalStorage("selectedArmyA", []);
  let changedA = false;

  if (Array.isArray(selectedArmyA)) {
    for (const e of selectedArmyA) {
      // Même à zéro jour de recharge, avancer la date pour éviter tout rattrapage.
      if (bumpLifeRegenOnEntity(e, key, allyDays, dayNow)) changedA = true;
    }
    if (changedA) saveToLocalStorage("selectedArmyA", selectedArmyA);
  }

  // --- Army B ---
  const armyBData = loadFromLocalStorage("ArmyB", { armies: {} });
  let changedB = false;

  if (armyBData && typeof armyBData === "object" && armyBData.armies && typeof armyBData.armies === "object") {
    for (const armyKey of Object.keys(armyBData.armies)) {
      const army = armyBData.armies[armyKey];
      const entities = army?.entities;
      if (!Array.isArray(entities)) continue;

      for (const e of entities) {
        if (bumpLifeRegenOnEntity(e, key, d, dayNow)) changedB = true;
      }
    }
    if (changedB) saveToLocalStorage("ArmyB", armyBData);
  }

  syncLiveLifeCopies(selectedArmyA, armyBData, key);
  if (changedA || changedB) {
    saveCurrentGameData();
  }

  return { changedA, changedB };
}

export function bumpExtraLifeRegenInStorage(deltaDays = 1, dayNow = 1, allyDays = deltaDays) {
  return bumpLifeRegenInStorage('extraLife', deltaDays, dayNow, allyDays);
}

export function bumpEternalLifeRegenInStorage(deltaDays = 1, dayNow = 1, allyDays = deltaDays) {
  return bumpLifeRegenInStorage('eternalLife', deltaDays, dayNow, allyDays);
}

function bumpDayHpRegenOnEntity(entite, deltaDays = 1, multiplier = 1) {
  const d = toNonNegInt(deltaDays);
  if (!d || !entite?.stats || entite.isDEAD || !isEntiteAlive(entite)) return false;

  const hpObj = entite.stats.HP;
  if (!hpObj || typeof hpObj !== "object") return false;

  const maxHP = toNonNegInt(hpObj.max);
  const curHP = toNonNegInt(hpObj.current);

  if (maxHP <= 0) return false;

  const perDay = toNonNegInt(getSafe(entite, "dayHpRegen", 0));
  if (perDay <= 0) return false;

  const heal = perDay * d * multiplier;
  const nextHP = Math.min(maxHP, curHP + heal);

  if (nextHP !== curHP) {
    entite.stats.HP.current = nextHP;
    recordEntityCombatAmount(entite, 'dailyHpRecovered', nextHP - curHP, { persist: false });
    entite.combatDetails.healingReceived += nextHP - curHP;
    return true;
  }

  return false;
}

export function bumpDayHpRegenInStorage(deltaDays = 1, { allyDays = deltaDays, deployedIds = null } = {}) {
  const d = Math.max(0, toNonNegInt(deltaDays));
  if (d <= 0) return { changedA: false, changedB: false };
  const liveEntities = new Map(entites.map(entity => [String(entity.id), entity]));
  const updateEntity = (stored, days, multiplier = 1) => {
    const entity = liveEntities.get(String(stored.id)) || stored;
    liveEntities.delete(String(stored.id));
    const changed = bumpDayHpRegenOnEntity(entity, days, multiplier);
    if (entity !== stored && changed) {
      stored.stats.HP.current = entity.stats.HP.current;
      stored.combatDetails = structuredClone(entity.combatDetails);
    }
    return changed;
  };

  // --- Army A ---
  const selectedArmyA = loadFromLocalStorage("selectedArmyA", []);
  let changedA = false;

  if (Array.isArray(selectedArmyA)) {
    for (const e of selectedArmyA) {
      const resting = deployedIds !== null && !deployedIds.has(String(e.id));
      if (updateEntity(e, allyDays, resting ? balanceData.regeneration.restHpMultiplier : 1)) changedA = true;
    }
    if (changedA) saveToLocalStorage("selectedArmyA", selectedArmyA);
  }

  // --- Army B ---
  const armyBData = loadFromLocalStorage("ArmyB", { armies: {} });
  let changedB = false;

  if (armyBData && typeof armyBData === "object" && armyBData.armies && typeof armyBData.armies === "object") {
    for (const armyKey of Object.keys(armyBData.armies)) {
      const army = armyBData.armies[armyKey];
      const entities = army?.entities;
      if (!Array.isArray(entities)) continue;

      for (const e of entities) {
        if (updateEntity(e, d)) changedB = true;
      }
    }
    if (changedB) saveToLocalStorage("ArmyB", armyBData);
  }

  for (const entity of liveEntities.values()) {
    bumpDayHpRegenOnEntity(entity, getOriginalCombatSide(entity) === 'A' ? allyDays : d);
  }

  if (changedA || changedB) saveCurrentGameData();

  return { changedA, changedB };
}

export function QuitCurrentLevel() {
    const wasAdmin = isAdminSessionActive();
    clearPreparedEncounter();
    clearBattleGroundItems();
    window.dispatchEvent(new Event('stageInterfaceClosing'));
  // ⛔ Anti double-clic / double event
  if (window.__QUIT_LEVEL_LOCK__) return;
  window.__QUIT_LEVEL_LOCK__ = true;

  surpriseFleeLocked = false;

  try {
    console.log("🚪 Le joueur quitte le niveau...");
    // La formation peut changer après la victoire. Se fier au détachement
    // du plateau, y compris les fuyards que StopGame va retirer.
    const fought = gameStarted || isBattleFinished();
    const deployedIds = new Set([...entites, ...fledEntities]
      .filter(e => getOriginalCombatSide(e) === 'A').map(e => String(e.id)));
    StopGame();
    if (wasAdmin) {
        restorePersistentSession();
        window.selectedArmyA = loadFromLocalStorage('selectedArmyA', []);
        window.selectedArmyB = [];
        window.ArmyB_id = null;
        window.currentStageId = localStorage.getItem('currentStageId');
        entites.splice(0, entites.length, ...window.selectedArmyA);
        setOrderSide(null);
        attackSurprise(null);
    }

    // ─────────────────────────────────────────────
    // 1) SAUVEGARDES
    // ─────────────────────────────────────────────

    // 🔒 Sauvegarde Armée A
    if (!window.selectedArmyA || window.selectedArmyA.length === 0) {
      const restored = loadFromLocalStorage("selectedArmyA");
      if (restored?.length) {
        window.selectedArmyA = restored;
        console.log("🔁 Armée A restaurée depuis le localStorage avant sauvegarde.");
      }
    }
    const updatedArmyA = loadFromLocalStorage("selectedArmyA", []);
    saveToLocalStorage("selectedArmyA", updatedArmyA);
    window.selectedArmyA = updatedArmyA;

    // 🔒 Sauvegarde Armée B
    if (window.selectedArmyB && window.ArmyB_id) {
      saveToLocalStorage(`ArmyB-${window.ArmyB_id}`, window.selectedArmyB);
      console.log(`📦 Armée B (ArmyB-${window.ArmyB_id}) sauvegardée.`);
    } else {
      console.warn("⚠️ Aucune armée B trouvée à sauvegarder.");
    }

    // ─────────────────────────────────────────────
    // 2) PURGE TOTALE DU BODY (SAUF #game-windows)
    // ─────────────────────────────────────────────
    purgeBodyExceptGameWindows();

    // ─────────────────────────────────────────────
    // 3) RESET STRICT DE #game-windows
    // ─────────────────────────────────────────────
    const gameWindows = document.getElementById("game-windows");
    if (!gameWindows) {
      console.warn("⚠️ game-windows introuvable...");
      return;
    }

    const shell = gameWindows.closest('#game-shell');
    if (shell) [...shell.children].forEach(node => {
      if (node === gameWindows || node.id === 'game-version') return;
      if (node.classList.contains('master-menu')) {
        // Garder la roue pendant la reconstruction. Le menu sonore, lui,
        // doit repartir avec les réglages de la carte après un niveau admin.
        node.querySelector('.biome-sound')?.pause();
        node.querySelectorAll(':scope > :not(.settings-icon)').forEach(child => child.remove());
      } else node.remove();
    });
    // Reset complet.
    // Ne jamais conserver #game-id-display séparément :
    // AdminButtons() le recrée ensuite dans .admin-commands.
    gameWindows.innerHTML = "";

    // Recrée un container clean
    const container = document.createElement("div");
    container.id = "game-container";
    gameWindows.appendChild(container);

    // ─────────────────────────────────────────────
    // 4) GESTION DU JOUR + RETOUR WORLDMAP
    // ─────────────────────────────────────────────
    let previousDay = parseInt(localStorage.getItem("gameDay"), 10) || 1;
    let newDay = previousDay;

    const worldmap_id = localStorage.getItem("worldmap_id");
    if (worldmap_id) {
      setCurrentLevel(worldmap_id);
      // Capture AVANT incrément
      previousDay = parseInt(localStorage.getItem("gameDay"), 10) || 1;

      if (!wasAdmin) {
        const day = resolveMapArrival?.(window.currentStageId, fought);
        if (day) nextDay(1, { animate: false, healingDays: day.healingDays, deployedIds });
        purgeStatPreview();
      }

      // Nouveau jour
      newDay = parseInt(localStorage.getItem("gameDay"), 10) || 1;

      window.levelRunning = "worldmap";
      console.log(`🌍 Retour à la World Map (currentLevel = ${worldmap_id})`);
    } else {
      console.error("❌ worldmap_id manquant, impossible de revenir sur la carte !");
    }
    window.levelRunning = "worldmap";
    setStageInterfaceLoading(false);

    // ─────────────────────────────────────────────
    // 5) REBUILD UI WORLDMAP (UNE SEULE FOIS)
    // ─────────────────────────────────────────────
Promise.all([
  import("../debug/admin.js"),
  import("../ui/application.js"),
  import("../ui/codex/index.js"),
  Promise.resolve({ rebuildWorldMapLevelButtons })
])
.then(([admin, menus, codex, newgame]) => {
  console.log("🔄 Carte relancée !");

  admin.cleanupAdminLevel?.();

  // 1) Toujours d’abord : structure DOM (helper + game-windows + container)
  menus.createGameContainer();

  // 2) Ensuite seulement : UI qui dépend du container
  menus.GameUi();
  menus.initializeArmyConfig();
  codex.PlayerArmyCodex();

  // 3) Admin + boutons + tooltips ensuite
  admin.AdminButtons();

  newgame.rebuildWorldMapLevelButtons();

  if (newDay !== previousDay) updateDayDisplayAnimated(newDay, previousDay);
})
.catch(err => {
  console.error("❌ Erreur lors du rebuild World Map :", err);
}).finally(() => {
      if (wasAdmin) endAdminSession();
      window.__QUIT_LEVEL_LOCK__ = false;
    });

  } catch (e) {
    console.error("❌ QuitCurrentLevel a crash :", e);
    if (wasAdmin) endAdminSession();
    window.__QUIT_LEVEL_LOCK__ = false;
  }
}

// ─────────────────────────────────────────────
// PURGE : conserve uniquement #game-windows dans <body>
// ─────────────────────────────────────────────
function purgeBodyExceptGameWindows() {
  const gw = document.getElementById("game-windows");
  if (!gw) return;

  [...document.body.children].forEach(node => {
    if (node !== (gw.closest('#game-shell') || gw)) node.remove();
  });
}

import "../board/interaction.js";

export { isEntiteAlive } from '../entities/identity.js';

// Wire controls when this composition module loads, also for the simulator.
configureTurnControls({ createOrderButton, createQuitButton });
configureBattleActionManager({ exitStage: QuitCurrentLevel });

let rebuildWorldMapLevelButtons, resolveMapArrival;
export function configureStageNavigation(rebuild, resolveArrival) {
  if (typeof rebuild !== 'function') throw new TypeError('Missing world map navigation.');
  rebuildWorldMapLevelButtons = rebuild;
  resolveMapArrival = resolveArrival;
}
