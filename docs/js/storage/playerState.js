// Player experience and administrator settings in the current storage session.
import { setAdminAttacksEnabled } from '../data/attackList.js';
import { saveToLocalStorage, loadFromLocalStorage } from './valueStorage.js';
import { gameStorage as localStorage } from './sessionStorage.js';

export function getAdminSettings() {
    const gameId = localStorage.getItem('currentGameID');
    const game = gameId ? loadFromLocalStorage(gameId, {}) : null;
    const state = game?.adminSettings || loadFromLocalStorage('proceduralAdmin', {});
    return { enabled: state?.enabled === true, experience: Math.max(0, Math.min(1000000000000,
        Number(state?.experience ?? 1000000000000) || 0)) };
}

export function isAdminMode() {
    return getAdminSettings().enabled;
}

if (typeof window !== 'undefined' && window.localStorage) setAdminAttacksEnabled(isAdminMode());

function persistAdminSettings(state) {
    saveToLocalStorage('proceduralAdmin', state);
    const gameId = localStorage.getItem('currentGameID');
    if (gameId) {
        const game = loadFromLocalStorage(gameId, {});
        game.adminSettings = state;
        saveToLocalStorage(gameId, game);
    }
}

export function setAdminMode(enabled) {
    const state = { ...getAdminSettings(), enabled: enabled === true };
    persistAdminSettings(state);
    setAdminAttacksEnabled(state.enabled);
    document.documentElement.classList.toggle('admin-mode-enabled', state.enabled);
    document.querySelectorAll('[data-admin-power]').forEach(node => { node.hidden = !state.enabled; });
    document.querySelectorAll('[data-leveltype="admin"]').forEach(node => { node.hidden = !state.enabled; });
    if (!state.enabled) {
        window.__adminInvincibleMode = false;
        localStorage.setItem('DarkPitAdminInvincibleMode', 'false');
    }
    window.dispatchEvent(new CustomEvent('adminModeChanged', { detail: state }));
    return state;
}

export function getNormalPlayerExperience() {
    const stored = loadFromLocalStorage('playerExperience', 0);
    return Math.max(0, Number(typeof stored === 'object' ? stored?.experience : stored) || 0);
}

export function getAvailablePlayerExperience() {
    const admin = getAdminSettings();
    return getNormalPlayerExperience() + (admin.enabled ? admin.experience : 0);
}

export function spendPlayerExperience(amount) {
    const cost = Number(amount);
    if (!Number.isFinite(cost) || cost < 0 || cost > getAvailablePlayerExperience()) return null;
    const state = getAdminSettings();
    const admin = state.enabled ? Math.min(cost, state.experience) : 0;
    const normal = cost - admin;
    if (admin) persistAdminSettings({ ...state, experience: state.experience - admin });
    saveToLocalStorage('playerExperience', getNormalPlayerExperience() - normal);
    window.dispatchEvent(new CustomEvent('playerWalletChanged'));
    return { normal, admin };
}

export function creditPlayerExperience(amount, { admin = false } = {}) {
    const gain = Math.max(0, Number(amount) || 0);
    if (!Number.isFinite(gain)) return getAvailablePlayerExperience();
    if (admin) {
        const state = getAdminSettings();
        persistAdminSettings({ ...state, experience: Math.min(1000000000000, state.experience + gain) });
    } else saveToLocalStorage('playerExperience', getNormalPlayerExperience() + gain);
    window.dispatchEvent(new CustomEvent('playerWalletChanged'));
    return getAvailablePlayerExperience();
}

export const PLAYER_INFO_STORAGE_KEY = 'playerInfo.json';

function cloneQuestValue(value) {
    try {
        return structuredClone(value);
    } catch {
        return JSON.parse(JSON.stringify(value));
    }
}

function normalizeQuestBucket(bucket) {
    return bucket && typeof bucket === 'object' && !Array.isArray(bucket)
        ? { ...bucket }
        : {};
}

export function normalizeQuestState(quest) {
    const source = quest && typeof quest === 'object' && !Array.isArray(quest)
        ? quest
        : {};

    return {
        ...source,
        version: Number.isInteger(source.version) && source.version > 0
            ? source.version
            : 1,
        activeEventKey: typeof source.activeEventKey === 'string' && source.activeEventKey
            ? source.activeEventKey
            : null,
        inProgress: normalizeQuestBucket(source.inProgress),
        finished: normalizeQuestBucket(source.finished),
        failed: normalizeQuestBucket(source.failed),
    };
}

export function loadPlayerInfo() {
    const playerInfo = loadFromLocalStorage(PLAYER_INFO_STORAGE_KEY, {});
    const normalized = playerInfo && typeof playerInfo === 'object' && !Array.isArray(playerInfo)
        ? { ...playerInfo }
        : {};

    normalized.quest = normalizeQuestState(normalized.quest);
    normalized.battleSlotCount = Math.max(0, Math.min(24, Math.floor(Number(normalized.battleSlotCount ?? 4)) || 0));
    return normalized;
}

export function savePlayerInfo(playerInfo, { updatedKey = 'playerInfo' } = {}) {
    const previous = loadFromLocalStorage(PLAYER_INFO_STORAGE_KEY, {});
    const incoming = playerInfo && typeof playerInfo === 'object' && !Array.isArray(playerInfo)
        ? playerInfo
        : {};
    const nextPlayerInfo = {
        ...(previous && typeof previous === 'object' ? previous : {}),
        ...incoming,
        battleSlotCount: Math.max(0, Math.min(24, Math.floor(Number(incoming.battleSlotCount ?? previous?.battleSlotCount ?? 4)) || 0)),
        quest: normalizeQuestState(incoming.quest ?? previous?.quest),
    };

    saveToLocalStorage(PLAYER_INFO_STORAGE_KEY, nextPlayerInfo);
    window.dispatchEvent(new CustomEvent('playerInfoUpdated', {
        detail: {
            key: updatedKey,
            playerInfo: cloneQuestValue(nextPlayerInfo),
        },
    }));

    return nextPlayerInfo;
}

export function loadQuestState() {
    return normalizeQuestState(loadPlayerInfo().quest);
}

export function updateQuestState(updateFunction) {
    if (typeof updateFunction !== 'function') {
        throw new TypeError('updateQuestState attend une fonction de mise à jour.');
    }

    const playerInfo = loadPlayerInfo();
    const draft = cloneQuestValue(normalizeQuestState(playerInfo.quest));
    const returnedState = updateFunction(draft, playerInfo);
    playerInfo.quest = normalizeQuestState(returnedState ?? draft);

    return savePlayerInfo(playerInfo, { updatedKey: 'quest' }).quest;
}
