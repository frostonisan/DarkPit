// Stage access policy from combat state and live threats, independent of start/stop orchestration.
import { gameStarted, battleOutcome, isBattleFinished } from '../combat/battleState.js';
import { isCombatInteractionBlocked } from '../combat/clock.js';
import { entites } from '../entities/battleRoster.js';
import { isAdminMode } from '../storage/playerState.js';
import { isAdminSessionActive } from '../storage/sessionStorage.js';
import { showGamePopupMessage } from '../ui/popups.js';

let stageInterfaceLoading = false;

let stageInterfaceFailed = false;
let eventBoardLocked = false;

let lastStageAccess = '';

function isInStage() {
    return Boolean(window.levelRunning && window.levelRunning !== 'worldmap');
}

// Seule une relance joue un niveau de campagne dans la session temporaire.
// La session est également restaurée lors d'une reprise de pause.
export function isAdminReplay() {
    return isAdminSessionActive() && (window.levelRunning === 'scripted' || window.levelRunning === 'randomized');
}

// Le joueur peut reprendre la main même sous menace ou en pause tactique.
// Les restrictions propres à une entité ou à un coffre s'appliquent ensuite.
export function isStagePassive() {
    return isInStage() && !stageInterfaceLoading && !stageInterfaceFailed
        && !eventBoardLocked && !isCombatInteractionBlocked()
        && (!isBattleFinished() || battleOutcome === 'victory');
}

export function setEventBoardLocked(locked) {
    const changed = eventBoardLocked !== locked;
    if (!changed && !locked) return;
    eventBoardLocked = locked;
    // Le dialogue est un frère du plateau. Les éléments recréés sous ce
    // conteneur héritent du verrou, y compris au clavier et au toucher.
    const stage = document.getElementById('game-container');
    if (stage && stage.inert !== locked) stage.inert = locked;
    if (changed) refreshStageAccess();
}

export function getStageAccess() {
    const inStage = isInStage();
    const admin = isAdminMode() && window.levelRunning === 'admin';
    const loading = inStage && stageInterfaceLoading;
    const unavailable = inStage && (stageInterfaceLoading || stageInterfaceFailed);
    const threatened = inStage && (unavailable || hasSideBThreat() || (gameStarted && !battleOutcome));
    const finished = isBattleFinished();
    const battleActive = inStage && gameStarted && !finished;
    const passive = isStagePassive();
    // Une nouvelle menace peut rouvrir le placement sur le plateau d'une victoire.
    const preparingBattle = passive && !gameStarted && (threatened || (admin && !finished));
    const menusAllowed = !eventBoardLocked && (admin || !threatened);
    return { inStage, admin, loading, unavailable, finished, battleActive, preparingBattle, threatened, menusAllowed, passive };
}

export function refreshStageAccess() {
    const access = getStageAccess();
    const signature = JSON.stringify(access);
    if (signature !== lastStageAccess) {
        lastStageAccess = signature;
        window.dispatchEvent(new CustomEvent('stageAccessChanged', { detail: access }));
    }
    return access;
}

export function setStageInterfaceLoading(loading, { failed = false } = {}) {
    stageInterfaceLoading = Boolean(loading);
    stageInterfaceFailed = !loading && failed;
    if (loading) window.dispatchEvent(new Event('stageInterfaceClosing'));
    return refreshStageAccess();
}

export function requireSafeMenuAccess() {
    if (getStageAccess().menusAllowed) return true;
    showGamePopupMessage({
        mode: 'auto', tone: 'warning', key: 'nearby-threat',
        message: 'Vous ne pouvez pas faire cela quand une menace est proche.',
    });
    return false;
}

function isExplicitlyRemovedEnemy(entity) {
    const status = entity?.statut;
    const markedDead = Array.isArray(status)
        ? status.includes('dead')
        : status === 'dead';

    return (
        entity?.hasFled === true ||
        entity?.isDEAD === true ||
        markedDead
    );
}

export function hasSideBThreat(entityList = null) {
    const list = Array.isArray(entityList) ? entityList : entites;

    return list.some(entity => (
        entity?.side === 'B' &&
        !isExplicitlyRemovedEnemy(entity)
    ));
}
