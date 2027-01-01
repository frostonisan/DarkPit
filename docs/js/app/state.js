import { clearAllGameData } from '../storage/gameSession.js';
import { getOrCreateGameID, getOrCreateWorldMapID, resetCurrentLevel, setCurrentLevel } from '../storage/gameSession.js';
import { initializeArmyConfig, ResetGameStages, ResetEntitesB, ResetXp, ResetGameDay } from '../ui/armySetup.js';
import { configureBattleResolution } from "../combat/battleState.js";
import { getStageAccess, refreshStageAccess, hasSideBThreat, isAdminReplay } from './stageAccess.js';
import { updateBattleState } from '../combat/battleState.js';
import { setOrderSide, gameStarted, stopAllIntervals, battleOutcome, isBattleFinished } from '../combat/battleState.js';
import { setPowerCombatActive } from '../procedural/proc-bareme.js';
import { ensureGameShell } from '../ui/viewport.js';
import { updateExperienceDisplay } from '../rendering/playerCounters.js';
import { clearCombatClock, setTimeout } from '../combat/clock.js';
import { isResolvingCombatImpacts } from "../combat/timeline.js";
import { gameStorage as localStorage, hasBlockedWrites, isAdminSessionActive } from "../storage/sessionStorage.js";
import { RemoveEntite } from '../entities/lifecycle.js';

import { entites, removedEntities } from '../entities/battleRoster.js';
import { redeployAfterVictory } from '../board/compositionDeployment.js';
import { isAdminEntity } from '../data/entityNest.js';
import { entiteCamp, initFightEntites } from "../combat/loop.js";
import { registerStageVictory } from '../storage/lootStorage.js';
import { armyAConfig } from '../storage/armyConfig.js';
import { isAdminMode } from '../storage/playerState.js';
import { saveToLocalStorage, loadFromLocalStorage } from '../storage/valueStorage.js';
import { resetAttackSelectionRuntime } from "../combat/attackResolution.js";

import { tryEnemyRunaway } from '../combat/orders.js';
import { fledEntities } from '../combat/orderState.js';
import { battleLogs } from "../combat/journal.js";
import { clearProjectileEffects, playRunawaySuccessAnimation } from "../rendering/animations.js";

import { recordEntityCombatStat, beginEntityBattleRole } from '../storage/combatLedger.js';

window.addEventListener('adminModeChanged', refreshStageAccess);
// Mode changes are rare: remove test actors once, never during the combat loop.
// Stored profiles remain available when admin mode is enabled again.
window.addEventListener('adminModeChanged', ({ detail }) => {
    if (detail.enabled) return;
    const testActors = entites.filter(isAdminEntity);
    if (testActors.length) {
        StopGame({ preserveScene: true });
        for (const entity of testActors) {
            RemoveEntite(entity);
            for (const prefix of ['headsup-container_', 'ScanEntity_', 'TargetInfos_']) {
                document.getElementById(`${prefix}${entity.id}`)?.remove();
            }
        }
        for (let index = removedEntities.length - 1; index >= 0; index--) {
            if (isAdminEntity(removedEntities[index])) removedEntities.splice(index, 1);
        }
    }
    for (const key of ['selectedArmyA', 'selectedArmyB']) {
        if (Array.isArray(window[key])) window[key] = window[key].filter(entity => !isAdminEntity(entity));
    }
    refreshStageAccess();
});

function normalizeStoredExperience(value) {
    if (value && typeof value === 'object') {
        return Math.max(0, Number.parseInt(value.experience, 10) || 0);
    }
    return Math.max(0, Number.parseInt(value, 10) || 0);
}

export function addPlayerExperience(amount, options = {}) {
    const gain = Math.max(0, Math.floor(Number(amount) || 0));
    if (gain <= 0) return 0;

    const hasDedicatedExperience = localStorage.getItem('playerExperience') !== null;
    const storedExperience = loadFromLocalStorage('playerExperience', { experience: 0 });
    const currentGameData = loadFromLocalStorage('currentGameData', {});
    const playerInfo = loadFromLocalStorage('playerInfo.json', {});
    const currentExperience = hasDedicatedExperience
        ? normalizeStoredExperience(storedExperience)
        : Math.max(
            normalizeStoredExperience(currentGameData?.experience),
            normalizeStoredExperience(playerInfo?.experience),
            normalizeStoredExperience(armyAConfig?.experience)
        );
    const nextExperience = currentExperience + gain;

    saveToLocalStorage('playerExperience', { experience: nextExperience });

    if (currentGameData && typeof currentGameData === 'object' && !Array.isArray(currentGameData)) {
        currentGameData.experience = nextExperience;
        currentGameData.lastUpdated = new Date().toISOString();
        saveToLocalStorage('currentGameData', currentGameData);
    }

    if (playerInfo && typeof playerInfo === 'object' && !Array.isArray(playerInfo)) {
        playerInfo.experience = nextExperience;
        playerInfo.lastUpdated = new Date().toISOString();
        saveToLocalStorage('playerInfo.json', playerInfo);
    }

    if (armyAConfig && typeof armyAConfig === 'object') {
        armyAConfig.experience = nextExperience;
        saveToLocalStorage('armyAConfig', armyAConfig);
    }

    updateExperienceDisplay(nextExperience);

    window.dispatchEvent(new CustomEvent('playerExperienceUpdated', {
        detail: {
            gained: gain,
            experience: nextExperience,
            source: options.source || 'unknown'
        }
    }));

    return nextExperience;
}

window.addEventListener('playerExperienceRequested', event => {
    addPlayerExperience(event?.detail?.amount, {
        source: event?.detail?.source
    });
});

window.addEventListener('beforeunload', () => {
    if (window.levelRunning === 'composition') return;
    if (sessionStorage.getItem('globalGameOverScreen') === 'true') {
        // A previous test/defeat must never erase a different, live combat on F5.
        // Only the actual terminal defeat screen is allowed to reset the world.
        if (gameStarted || battleOutcome !== 'defeat'
            || !document.querySelector('.overlay-defeat[data-save-preserved="false"]')) {
            sessionStorage.removeItem('globalGameOverScreen');
            return;
        }
        localStorage.removeItem('BattleLogsIndex');

        Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index)).forEach(key => {
            if (key.startsWith('BattleLog_')) {
                localStorage.removeItem(key);
            }
        });

        resetFullGame();
        sessionStorage.removeItem('globalGameOverScreen');
    }
});

function isDead(entite) {
    return entite?.isDEAD === true || entite?.statut?.includes("dead") || entite?.stats?.HP?.current <= 0;
}

// === DIRECTION UNIQUE DES ACTIONS DE COMBAT ================================

export const BATTLE_ACTION_MODE = Object.freeze({
    AUTO: 'auto',
    HIDDEN: 'hidden',
    START: 'start',
    QUIT: 'quit',
    FLEE: 'flee',
    ORDERS: 'orders'
});

const battleActionFactories = {
    start: null,
    flee: null,
    quit: null
};
let battleActionFleeLocked = () => false;
let exitCurrentStage = null;

export function configureBattleActionManager({
    createStartButton,
    createFleeButton,
    createQuitButton,
    isFleeLocked,
    exitStage
} = {}) {
    if (typeof createStartButton === 'function') {
        battleActionFactories.start = createStartButton;
    }

    if (typeof createQuitButton === 'function') {
        battleActionFactories.quit = createQuitButton;
    }

    if (typeof createFleeButton === 'function') {
        battleActionFactories.flee = createFleeButton;
    }

    if (typeof isFleeLocked === 'function') {
        battleActionFleeLocked = isFleeLocked;
    }
    if (typeof exitStage === 'function') exitCurrentStage = exitStage;
}

/**
 * Détermine la menace qui interdit de quitter gratuitement.
 *
 * HP.current n'est volontairement pas utilisé ici : après un F5, une armée B
 * restaurée peut conserver temporairement un ancien HP à 0 avant sa remise en
 * état. Tant que l'entité B existe dans le niveau et n'est pas explicitement
 * morte ou en fuite, elle représente une menace et autorise le combat.
 */

function removeStartAndQuitButtons() {
    document.querySelectorAll([
        '#startButton',
        '.launch-combat-button',
        '.quit-level-button'
    ].join(',')).forEach(element => element.remove());
}

function removeFleeButtons() {
    document.querySelectorAll([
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
}

function getOrCreateBattleActions() {
    const gameUi = document.querySelector('.Game-UI');
    if (!gameUi) {
        console.warn('[BattleActions] Élément .Game-UI introuvable.');
        return null;
    }

    let container = gameUi.querySelector(':scope > .battle-actions');
    if (!container) {
        container = document.createElement('div');
        container.className = 'battle-actions';
        gameUi.appendChild(container);
    }

    return container;
}

export function isBattleDialogueVisible() {
    const dialogue = document.querySelector(
        '#game-windows > .dialogue-window.active'
    );

    if (!dialogue || dialogue.hidden) return false;

    const style = window.getComputedStyle(dialogue);
    return (
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        Number(style.opacity || 1) > 0 &&
        dialogue.getClientRects().length > 0
    );
}

/**
 * Point d'entrée unique pour décider, nettoyer et préparer .battle-actions.
 *
 * Priorité du mode AUTO :
 * 1. dialogue actif -> rien ;
 * 2. aucun ennemi B vivant -> quitter le niveau ;
 * 3. ennemi B vivant + combat lancé -> fuir ;
 * 4. ennemi B vivant + combat non lancé -> démarrer le combat.
 *
 * Le statut historique du niveau (inexploré, en cours, terminé, échoué)
 * n'accorde jamais à lui seul le droit de quitter.
 */
export function manageBattleActions({
    mode = BATTLE_ACTION_MODE.AUTO,
    dialogueActive = null,
    entityList = null
} = {}) {
    refreshStageAccess();
    const activeDialogue = dialogueActive == null
        ? isBattleDialogueVisible()
        : dialogueActive;
    let resolvedMode = mode;
    const livingEnemyB = hasSideBThreat(entityList);
    const replayEnded = isBattleFinished() && isAdminReplay();

    if (activeDialogue || mode === BATTLE_ACTION_MODE.HIDDEN) {
        resolvedMode = BATTLE_ACTION_MODE.HIDDEN;
    } else if (replayEnded) {
        resolvedMode = BATTLE_ACTION_MODE.QUIT;
    } else if (mode === BATTLE_ACTION_MODE.AUTO) {
        if (isAdminMode() && window.levelRunning === 'admin') {
            resolvedMode = gameStarted ? BATTLE_ACTION_MODE.FLEE : BATTLE_ACTION_MODE.START;
        } else if (!livingEnemyB) {
            resolvedMode = BATTLE_ACTION_MODE.QUIT;
        } else {
            resolvedMode = gameStarted
                ? BATTLE_ACTION_MODE.FLEE
                : BATTLE_ACTION_MODE.START;
        }
    }

    // Protection d'autorisation : même un appel direct à QUIT ne permet pas
    // de quitter gratuitement sous la menace. Une relance admin terminée
    // peut encore avoir des ennemis vivants en cas de défaite.
    if (
        resolvedMode === BATTLE_ACTION_MODE.QUIT &&
        livingEnemyB &&
        battleOutcome !== 'escape' && !replayEnded
    ) {
        resolvedMode = gameStarted
            ? BATTLE_ACTION_MODE.FLEE
            : BATTLE_ACTION_MODE.START;
    }

    // Pendant une attaque surprise ennemie, la fuite reste verrouillée
    // jusqu'au premier tour terminé. L'absence de bouton est alors voulue.
    if (resolvedMode === BATTLE_ACTION_MODE.FLEE && battleActionFleeLocked()) {
        resolvedMode = BATTLE_ACTION_MODE.HIDDEN;
    }

    if (resolvedMode === BATTLE_ACTION_MODE.HIDDEN) {
        removeStartAndQuitButtons();
        removeFleeButtons();
        document.querySelectorAll('.battle-actions')
            .forEach(container => container.remove());
        return { mode: resolvedMode, container: null };
    }

    if (
        resolvedMode === BATTLE_ACTION_MODE.FLEE ||
        resolvedMode === BATTLE_ACTION_MODE.ORDERS
    ) {
        // Les contrôles de fuite et d'annulation peuvent coexister entre eux,
        // mais jamais avec Démarrer ou Quitter.
        removeStartAndQuitButtons();
    } else {
        removeStartAndQuitButtons();
        removeFleeButtons();
    }

    const container = getOrCreateBattleActions();
    if (!container) return { mode: resolvedMode, container: null };

    let actionElement = null;

    if (resolvedMode === BATTLE_ACTION_MODE.START) {
        actionElement = battleActionFactories.start?.(container) || null;
    } else if (resolvedMode === BATTLE_ACTION_MODE.FLEE) {
        actionElement = battleActionFactories.flee?.(container) || null;
    } else if (resolvedMode === BATTLE_ACTION_MODE.QUIT) {
        actionElement = battleActionFactories.quit?.(container) || null;
    }

    if (
        [BATTLE_ACTION_MODE.START, BATTLE_ACTION_MODE.FLEE, BATTLE_ACTION_MODE.QUIT]
            .includes(resolvedMode) &&
        !actionElement
    ) {
        console.error(
            `[BattleActions] Échec de création de l'action "${resolvedMode}".`,
            { factories: { ...battleActionFactories }, container }
        );
    }

    return { mode: resolvedMode, container, actionElement };
}

window.addEventListener('battleActionContextChanged', event => {
    manageBattleActions({
        mode: event?.detail?.dialogueActive === true
            ? BATTLE_ACTION_MODE.HIDDEN
            : BATTLE_ACTION_MODE.AUTO,
        dialogueActive: event?.detail?.dialogueActive === true
    });
});

let GameWon = false;
let GameLost = false;

// START GAME

// Select the HUD once per battle. The grid (including the attribute) is
// restored with the paused scene, so casualties never switch styles mid-fight.
const DENSE_HUD_MIN = 40;

export function startGame() {
    try {
        if (gameStarted) {
            console.log("Le jeu est déjà en cours.");
            return;
        }
        if (battleOutcome === 'victory') redeployAfterVictory(document.getElementById('hexGrid'), entites);
        resetBattleResolution();
        // A post-victory event can start another fight on the same board.
        // Release the previous battle's stop flags before dispatching any turns.
        initFightEntites();
        setPowerCombatActive(true);
        updateBattleState({ gameStarted: true });
        const participants = entites.filter(entity =>
            (entity?.side === 'A' || entity?.side === 'B')
            && !entity.isDEAD && !entity.statut?.includes('dead')
            && (Number(entity.stats?.HP?.current) || 0) > 0);
        document.getElementById('hexGrid')?.toggleAttribute('data-dense-hud', participants.length >= DENSE_HUD_MIN);
        if (participants.some(entity => entity.side === 'A')
            && participants.some(entity => entity.side === 'B')) {
            participants.forEach(entity => {
                recordEntityCombatStat(entity, 'battlesFought');
                beginEntityBattleRole(entity);
            });
        }
        refreshStageAccess();
        window.dispatchEvent(new Event('battleStarted'));
        checkGameOver();
        if (isBattleFinished()) return;
        // Une menace B est présente : AUTO remplace Démarrer par Fuir.
        manageBattleActions({ mode: BATTLE_ACTION_MODE.AUTO });
        console.log("Jeu démarré.");
        entiteCamp(entites); // Assurez-vous que 'entites' est défini ou accessible
    } catch (error) {
        console.error("Erreur lors du démarrage du jeu :", error);
    }
}
export function StopGame({ preserveScene = false } = {}) {
    setPowerCombatActive(false);
    updateBattleState({ gameStarted: false });
    window.dispatchEvent(new Event('battleStopped'));
    console.warn("🛑 Arrêt total du combat déclenché.");

    stopAllIntervals();
    freezeBattleEntities({ notifyResolved: false });

    clearCombatClock();

    fledEntities.length = 0; // ✅ Nettoyage du tableau des fuyards

    const gameOverMessage = document.querySelector(".GameOverMessage");
    if (gameOverMessage) gameOverMessage.remove();

    if (!preserveScene) document.querySelectorAll('.chest-container').forEach(chest => chest.remove());

    console.log("💀 Combat stoppé. Tout est nettoyé.");
}

// STOP TIMINGS
 // Liste pour suivre les intervalles actifs

// GAME OVER

// null | "victory" | "defeat" | "draw" | "escape"
let battleResolutionInProgress = false;

function removeFleeControls() {
    document.querySelectorAll(
        '.flee-button, .escape-button, .run-away-button, [data-action="flee"], [data-order="flee"], [data-order="escape"]'
    ).forEach(element => element.remove());
}

function freezeBattleEntities({ notifyResolved = true } = {}) {
    entites.forEach(entity => {
        if (!entity) return;
        entity.battleStopped = true;
        entity.stopPreparationAnimation?.();
        entity.stopRecoveryAnimation?.();
        entity.stopMysticismAnimation?.(false);
        entity.speedTimer = 0;
        entity.preparationTime = 0;
        entity.executionTime = 0;
        entity.recoveryTime = 0;
        entity.cooldownTimer = 0;
        entity.turnCount = 0;
        entity.status = 'inactive';
    });
    clearProjectileEffects(entites);

    if (notifyResolved) window.dispatchEvent(new CustomEvent('battleResolved', {
        detail: { outcome: battleOutcome }
    }));
}

function lockBattle(outcome) {
    if (battleOutcome) return false;
    window.dispatchEvent(new Event('battleEnding'));
    updateBattleState({ battleOutcome: outcome });
    updateBattleState({ gameOver: true });
    updateBattleState({ isGameOverHandled: true });
    setPowerCombatActive(false);
    updateBattleState({ gameStarted: false });
    stopAllIntervals();
    freezeBattleEntities();
    return true;
}

export function setGameOver(value) {
    updateBattleState({ gameOver: value });
    if (value === false) {
        updateBattleState({ battleOutcome: null });
        updateBattleState({ isGameOverHandled: false });
        battleResolutionInProgress = false;
    }
}

export function resetBattleResolution() {
    resetAttackSelectionRuntime();
    updateBattleState({ battleOutcome: null });
    updateBattleState({ gameOver: false });
    updateBattleState({ isGameOverHandled: false });
    battleResolutionInProgress = false;
}

function handleVictory({ skipGlobalStatus = false, escapedEnemies = [] } = {}) {
    if (!lockBattle("victory")) return false;

    console.log('Victoire !');
    const message = escapedEnemies.length ? 'L’armée adverse a pris la fuite !' : 'Victoire !';
    displayGameOverMessage(message);
    battleLogs("battle_victory", escapedEnemies.length ? { reason: 'enemy-escape', escapedEnemies } : {});
    removeFleeControls();
    manageBattleActions({ mode: BATTLE_ACTION_MODE.QUIT });
    if (isAdminReplay()) return true;

    const stageId = window.currentStageId || localStorage.getItem('currentStageId');
    if (stageId) {
        const victory = registerStageVictory(stageId);
        if (victory.isNewVictory) {
            console.log(`🏆 Première victoire du stage ${stageId}. Coffre créé : ${victory.chest?.id}`);
            window.dispatchEvent(new CustomEvent('stageVictoryChestCreated', { detail: victory }));
        } else {
            console.log(`ℹ️ Victoire du stage ${stageId} déjà enregistrée : aucun nouveau coffre.`);
        }
        MarkFinishedStage(stageId);
    }

    if (!skipGlobalStatus) GameStatut();
    return true;
}

export function triggerAdminStageVictory() {
    if (!isAdminMode() || window.levelRunning !== 'admin') {
        throw new Error('La victoire forcée est réservée au niveau administrateur.');
    }
    resetBattleResolution();
    return handleVictory({ skipGlobalStatus: true });
}

function handleDefeat() {
    if (!lockBattle("defeat")) return false;

    console.log('Défaite !');
    battleLogs("battle_defeat");
    displayGameOverMessage('Défaite !');
    removeFleeControls();
    if (isAdminReplay()) {
        manageBattleActions({ mode: BATTLE_ACTION_MODE.QUIT });
        return true;
    }
    // La défaite ne donne jamais un droit gratuit de quitter sous la menace.
    manageBattleActions({ mode: BATTLE_ACTION_MODE.HIDDEN });
    GameStatut();
    return true;
}

function handleDraw() {
    if (!lockBattle('draw')) return false;
    battleLogs('battle_draw');
    displayGameOverMessage('Double KO — Match nul !');
    removeFleeControls();
    manageBattleActions({ mode: BATTLE_ACTION_MODE.QUIT });
    refreshStageAccess();
    return true;
}

window.addEventListener('combatImpactsSettled', () => checkGameOver());

export function resolveBattleOutcome(entityList = entites) {
    if (isResolvingCombatImpacts()) return false;
    if (battleResolutionInProgress) return isBattleFinished();

    battleResolutionInProgress = true;
    try {
        const list = Array.isArray(entityList) ? entityList : entites;
        // Temporary changes of camp must never manufacture an end of combat.
        const originalSide = entity => entity?._combatOriginalSide ?? entity?.side;
        const originalA = list.filter(entity => originalSide(entity) === 'A' && !entity.hasFled);
        const originalB = list.filter(entity => originalSide(entity) === 'B' && !entity.hasFled);
        const remainingA = originalA.filter(entity => !isDead(entity)).length;
        const remainingB = originalB.filter(entity => !isDead(entity)).length;
        const escapedA = fledEntities.some(entity => originalSide(entity) === 'A');
        const escapedB = fledEntities.some(entity => originalSide(entity) === 'B');
        const terminal = (!remainingB && escapedB && remainingA > 0)
            || (originalB.length > 0 && !remainingB && !escapedB)
            || (originalA.length > 0 && !remainingA && !escapedA)
            || (!remainingA && escapedA && (remainingB > 0 || escapedB));
        if (!terminal) {
            if (gameStarted && !battleOutcome && list === entites) tryEnemyRunaway(list);
            return false;
        }
        // Synchronous cleanup restores camps and manual choices before computing the verdict.
        window.dispatchEvent(new Event('battleEnding'));
        const sideA = list.filter(entity => entity?.side === 'A' && !entity.hasFled);
        const sideB = list.filter(entity => entity?.side === 'B' && !entity.hasFled);
        const sideAAlive = sideA.filter(entity => !isDead(entity)).length;
        const sideBAlive = sideB.filter(entity => !isDead(entity)).length;
        const sideAFled = fledEntities.filter(entity => entity?.side === 'A').length;
        const sideBFled = fledEntities.filter(entity => entity?.side === 'B');

        console.log(`🧮 Résolution combat — A vivants: ${sideAAlive}, B vivants: ${sideBAlive}, A fuyards: ${sideAFled}`);

        // Both armies are evaluated after ALL impacts and survival effects.
        if (sideA.length > 0 && sideB.length > 0 && sideAAlive === 0 && sideBAlive === 0
            && sideAFled === 0 && sideBFled.length === 0) return handleDraw();

        // La victoire du stage est prioritaire si le dernier membre de B vient de mourir.
        if (sideBAlive === 0 && sideBFled.length && sideAAlive > 0) {
            return handleVictory({ skipGlobalStatus: true, escapedEnemies: sideBFled });
        }
        if (sideB.length > 0 && sideBAlive === 0 && !sideBFled.length) return handleVictory();

        // Une armée A entièrement morte est toujours une défaite.
        if (sideA.length > 0 && sideAAlive === 0 && sideAFled === 0) return handleDefeat();

        if (sideAAlive === 0 && sideAFled > 0 && (sideBAlive > 0 || sideBFled.length > 0)) {
            if (!lockBattle("escape")) return true;
            battleLogs("battle_escape");
            removeFleeControls();
            manageBattleActions({ mode: BATTLE_ACTION_MODE.QUIT });
            playRunawaySuccessAnimation(exitCurrentStage);
            return true;
        }

        if (gameStarted && !battleOutcome && list === entites) tryEnemyRunaway(list);
        return false;
    } finally {
        battleResolutionInProgress = false;
    }
}

export function checkGameOver(entityList = entites) {
    // Ne jamais laisser un ancien verrou masquer une condition terminale réelle.
    if (battleOutcome) return true;
    return resolveBattleOutcome(entityList);
}

function MarkFinishedStage(stageId) {
    const gameStages = loadFromLocalStorage('GameStages', { stages: [] });
    const stage = gameStages.stages.find(s => String(s.id) === String(stageId));
    if (stage) {
        stage.statut = 'finished';
        saveToLocalStorage('GameStages', gameStages);
        console.log(`🏁 Stage ${stageId} marqué comme terminé (finished).`);

        const button = document.querySelector(`.level-button[data-storageid="${stageId}"]`);
        if (button) {
            button.setAttribute('data-statut', 'finished');
            if (typeof applyLevelStatusClasses === 'function') {
                applyLevelStatusClasses();
            }
        }
    }
}

function GameStatut() {
    // The practice frame shares the tab's sessionStorage. Never arm a campaign reset here.
    if (window.levelRunning === 'composition') return;
    const allDead = entites.filter(e => e.side === 'A' && !isDead(e) && !e.hasFled).length === 0;

    const allStages = loadFromLocalStorage('GameStages', { stages: [] });
    const stages = Array.isArray(allStages?.stages) ? allStages.stages : [];
    const stageId = window.currentStageId || localStorage.getItem('currentStageId');
    // Les branches secondaires restent facultatives pour atteindre le Trône.
    const throneId = allStages.campaign?.throneId;
    const currentStage = stages.find(stage => stage?.id != null && String(stage.id) === String(stageId));
    const campaignWon = window.levelRunning !== 'admin' && currentStage?.statut === 'finished'
        && (throneId ? String(stageId) === throneId : stages.every(stage => stage?.statut === 'finished'));

    if (allDead) {
        GameWon = false;
        GameLost = true;
        updateBattleState({ isGameOverHandled: true });
		afficherEchecGlobal(); 

}
    else if (!allDead && campaignWon) {
        GameWon = true;
        GameLost = false;
        updateBattleState({ isGameOverHandled: true });
        afficherVictoireGlobale(); 
    }
}
function afficherVictoireGlobale() {
    StopGame();

    const overlay = document.createElement('div');
    overlay.classList.add('overlay-end-screen', 'overlay-victory');

    const message = document.createElement('div');
    message.innerText = "Félicitation. Vous avez purifié le monde.";

    overlay.appendChild(message);
    ensureGameShell().appendChild(overlay);

    // Déclencher le fondu noir après une frame
    requestAnimationFrame(() => {
        overlay.classList.add('visible');
    });
}

function closeAdminGlobalGameOver(overlay, source = 'admin-event') {
    sessionStorage.removeItem('globalGameOverScreen');
    resetBattleResolution();
    GameWon = false;
    GameLost = false;

    overlay.classList.remove('visible');
    const removeOverlay = () => overlay.remove();
    overlay.addEventListener('transitionend', removeOverlay, { once: true });
    setTimeout(removeOverlay, 700);

    manageBattleActions({ mode: BATTLE_ACTION_MODE.AUTO });
    window.dispatchEvent(new CustomEvent('adminStageGameOverClosed', {
        detail: {
            source,
            savePreserved: true
        }
    }));
}

function afficherEchecGlobal({
    preserveSave = false,
    dismissible = false,
    source = 'game'
} = {}) {
    StopGame();

    if (preserveSave) {
        // L’événement admin utilise le vrai Game Over, mais ne doit jamais
        // armer le nettoyage de sauvegarde exécuté dans beforeunload.
        sessionStorage.removeItem('globalGameOverScreen');
    } else {
        sessionStorage.setItem('globalGameOverScreen', 'true');
    }

    document.querySelectorAll('.overlay-end-screen.overlay-defeat')
        .forEach(existingOverlay => existingOverlay.remove());

    const overlay = document.createElement('div');
    overlay.classList.add('overlay-end-screen', 'overlay-defeat');
    overlay.dataset.savePreserved = preserveSave ? 'true' : 'false';
    overlay.dataset.source = source;
	overlay.appendChild(gameOverScreenDesign());
    const message = document.createElement('div');
   message.innerHTML = "Game Over.<br>Vous avez échoué.<br>Vous n'êtes même pas un souvenir.";
 message.classList.add('game-over-msg');
    const reportButton = document.createElement('button');
    reportButton.classList.add('end-button');
    reportButton.innerText = "Voir le dernier rapport de bataille";

    reportButton.addEventListener('click', () => {
        const battleBookIcon = document.getElementById('battle-book-display');

        if (!battleBookIcon) {
            console.warn("Icône BattleBook introuvable.");
            return;
        }

        battleBookIcon.click();
    });

    const actionButton = document.createElement('button');
    actionButton.classList.add('end-button');

    if (dismissible) {
        actionButton.id = 'admin-stage-game-over-exit';
        actionButton.innerText = "Quitter l’écran Game Over";
        actionButton.addEventListener('click', () => {
            closeAdminGlobalGameOver(overlay, source);
        });
    } else {
        actionButton.id = 'restartEndButton';
        actionButton.innerText = "Recommencer";
        actionButton.addEventListener('click', restartAfterGlobalGameOver);
    }

    overlay.appendChild(message);
    overlay.appendChild(reportButton);
    overlay.appendChild(actionButton);
    ensureGameShell().appendChild(overlay);

    requestAnimationFrame(() => {
        overlay.classList.add('visible');
    });

    return {
        overlay,
        message,
        reportButton,
        actionButton,
        dismissButton: dismissible ? actionButton : null,
        savePreserved: preserveSave,
        dismissible
    };
}

export function triggerAdminStageGameOver({ source = 'admin-event' } = {}) {
    if (!isAdminMode() || window.levelRunning !== 'admin') {
        throw new Error('Le Game Over forcé est réservé au niveau administrateur.');
    }
    resetBattleResolution();
    lockBattle('defeat');

    GameWon = false;
    GameLost = true;
    updateBattleState({ isGameOverHandled: true });

    console.log('Défaite administrateur : affichage du véritable Game Over.');
    battleLogs('battle_defeat');
    removeFleeControls();
    manageBattleActions({ mode: BATTLE_ACTION_MODE.HIDDEN });

    return afficherEchecGlobal({
        preserveSave: true,
        dismissible: true,
        source
    });
}

function gameOverScreenDesign() {
    const decorContainer = document.createElement('div');
    decorContainer.classList.add('game-over-decor-container');

    const decorLeft = document.createElement('div');
    decorLeft.classList.add('game-over-decor', 'game-over-decor-top');

    const decorRight = document.createElement('div');
    decorRight.classList.add('game-over-decor', 'game-over-decor-bot');

    decorContainer.appendChild(decorLeft);
    decorContainer.appendChild(decorRight);

    return decorContainer;
}

function restartAfterGlobalGameOver() {
    sessionStorage.removeItem('globalGameOverScreen');

    localStorage.removeItem('BattleLogsIndex');

    Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index)).forEach(key => {
        if (key.startsWith('BattleLog_')) {
            localStorage.removeItem(key);
        }
    });

    resetFullGame();
    window.location.reload();
}
// Afficher le message de Game Over dans une div dynamique
function displayGameOverMessage(message) {
    if (String(message).trim() === 'Victoire !') {
        displayVictoryOutcomeMessage(message);
        return;
    }

    const existingDiv = document.getElementById('gameOverMessage');

    if (existingDiv) {
        existingDiv.innerText = message;

        const existingContainer = existingDiv.closest('.GameOverMessage');
        if (existingContainer && !existingContainer.querySelector('.open-last-battle-report-button')) {
            addLastBattleReportButton(existingContainer);
        }

        return;
    }

    const gameUI = document.querySelector(".Game-UI");
    if (!gameUI) {
        console.error("Erreur : Élément .Game-UI introuvable.");
        return;
    }

    const existingGameOverContainer = document.querySelector(".GameOverMessage");
    if (existingGameOverContainer) {
        existingGameOverContainer.remove();
    }

    const GameOverMsgDiv = document.createElement('div');
    GameOverMsgDiv.className = 'GameOverMessage';

    const gameOverDiv = document.createElement('div');
    gameOverDiv.id = 'gameOverMessage';
    gameOverDiv.className = 'IngameAlert';
    gameOverDiv.innerText = message;

    const closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.className = 'close-button window-close';
    closeButton.id = 'close-battle-report';
    closeButton.setAttribute('aria-label', 'Fermer le rapport de combat');

    closeButton.addEventListener('click', () => {
        GameOverMsgDiv.remove();
    });

    GameOverMsgDiv.appendChild(closeButton);
    GameOverMsgDiv.appendChild(gameOverDiv);

    addLastBattleReportButton(GameOverMsgDiv);

    gameUI.appendChild(GameOverMsgDiv);
}

function displayVictoryOutcomeMessage(message) {
    const gameUI = document.querySelector(".Game-UI");
    if (!gameUI) {
        console.error("Erreur : Élément .Game-UI introuvable.");
        return;
    }

    document.querySelector(".GameOverMessage")?.remove();

    const GameOverMsgDiv = document.createElement('div');
    GameOverMsgDiv.className = 'GameOverMessage victory-outcome-message';

    const gameOverDiv = document.createElement('div');
    gameOverDiv.id = 'gameOverMessage';
    gameOverDiv.className = 'IngameAlert victory-msg';
    gameOverDiv.innerText = message;

    GameOverMsgDiv.appendChild(gameOverDiv);
    gameUI.appendChild(GameOverMsgDiv);

    const removeMessage = () => GameOverMsgDiv.remove();
    gameOverDiv.addEventListener('animationend', removeMessage, { once: true });
    setTimeout(removeMessage, 4000);
}

function addLastBattleReportButton(container) {
    const button = document.createElement('button');
    button.className = 'open-last-battle-report-button';
    button.innerText = 'Voir le dernier rapport de bataille';

    button.addEventListener('click', () => {
        const existingBattleBook = document.getElementById('battle-book-window');

        if (existingBattleBook) {
            existingBattleBook.remove();
        }

        const battleBookIcon = document.getElementById('battle-book-display');

        if (!battleBookIcon) {
            console.warn("Icône BattleBook introuvable.");
            return;
        }

        battleBookIcon.click();
    });

    container.appendChild(button);
}

// Restore flags without resetting cooldowns or counting another battle.
export function restoreRunningBattle(orderSide = null) {
    setPowerCombatActive(true);
    updateBattleState({ gameStarted: true }); updateBattleState({ gameOver: false }); updateBattleState({ isGameOverHandled: false });
    updateBattleState({ battleOutcome: null }); battleResolutionInProgress = false;
    setOrderSide(orderSide); refreshStageAccess();
}

export {
  setOrderSide, getOrderSide, gameStarted, activeIntervals, stopAllIntervals, gameOver, isGameOverHandled,
  battleOutcome, isBattleFinished,
} from '../combat/battleState.js';

export { getStageAccess, refreshStageAccess, setStageInterfaceLoading, requireSafeMenuAccess, hasSideBThreat } from './stageAccess.js';

export { OrderEntity } from '../combat/orderState.js';

configureBattleResolution(checkGameOver);

// Le secours est réservé à un échec du chargement. Sur un plateau jouable,
// seule la résolution normale du combat permet de quitter sous la menace.
export function canRecoverWorldMap(access = getStageAccess()) {
    return access.unavailable && !access.loading && !gameStarted
        && ['scripted', 'randomized', 'admin'].includes(window.levelRunning)
        && !(battleOutcome === 'defeat' && sessionStorage.getItem('globalGameOverScreen') === 'true');
}

// Sortie de secours : un plateau incomplet peut encore avoir des ressources
// en vol. Repartir du démarrage normal écarte aussi leurs rappels tardifs.
// Ne pas valider le niveau, avancer le jour ou sauvegarder une armée partielle.
export function recoverWorldMap() {
    if (!canRecoverWorldMap()) return;
    if (hasBlockedWrites()) throw new Error('Une sauvegarde est encore en attente.');
    window.dispatchEvent(new Event('stageInterfaceClosing'));
    // Un niveau admin est temporaire. Le rechargement retrouve la carte
    // persistante sans y copier les données de la session de test.
    if (!isAdminSessionActive()) {
        setCurrentLevel(localStorage.getItem('worldmap_id') || getOrCreateWorldMapID());
        localStorage.removeItem('currentStageId');
    }
    window.location.reload();
}

export function resetFullGame() {
    // End the old fight before clearing its world. This also invalidates the
    // paused checkpoint, so the ensuing reload cannot resurrect that fight.
    StopGame();
    sessionStorage.removeItem('globalGameOverScreen');
    const previousGameID = localStorage.getItem('currentGameID');
    if (previousGameID) {
        localStorage.removeItem(previousGameID);
    }

    clearAllGameData();
	resetCurrentLevel();
	clearAllGameData();
    const newGameID = getOrCreateGameID();
    console.log(`🆕 Nouvelle partie initialisée avec ID : ${newGameID}`);

    initializeArmyConfig();
    ResetGameStages();
    ResetEntitesB();
    ResetXp();
	ResetGameDay();
    return newGameID;
}
