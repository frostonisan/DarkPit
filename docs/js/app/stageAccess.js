// Stage access policy from combat state and live threats, independent of start/stop orchestration.
import { gameStarted, battleOutcome, isBattleFinished } from '../combat/battleState.js';
import { entites } from '../entities/battleRoster.js';
import { isAdminMode } from '../storage/playerState.js';
import { showGamePopupMessage } from '../ui/popups.js';

let stageInterfaceLoading = false;

let stageInterfaceFailed = false;

let lastStageAccess = '';

export function getStageAccess() {
    const inStage = Boolean(window.levelRunning && window.levelRunning !== 'worldmap');
    const admin = isAdminMode() && window.levelRunning === 'admin';
    const loading = inStage && stageInterfaceLoading;
    const unavailable = inStage && (stageInterfaceLoading || stageInterfaceFailed);
    const threatened = inStage && (unavailable || hasSideBThreat() || (gameStarted && !battleOutcome));
    const finished = isBattleFinished();
    const battleActive = inStage && gameStarted && !finished;
    return { inStage, admin, loading, unavailable, finished, battleActive, threatened, menusAllowed: admin || !threatened };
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
