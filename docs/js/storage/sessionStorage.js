import { gameStarted } from '../combat/battleState.js';
import { isArmy, isArmyPart, isRevision, readArmy, writeArmy, forgetArmy } from './armyStorage.js';
import { writeWithReportRelief } from './reportStorage.js';

// Emergency path only. Freeze the clock at the first refusal and retain the
// rest of that synchronous action in order, including its removals. The pause
// checkpoint owns these strings until the same writes can be acknowledged.
let pending = [];
export function captureBlockedWrites() { return pending.slice(); }
export function restoreBlockedWrites(entries = []) { pending = entries; }
export function hasBlockedWrites() { return pending.length > 0; }
export function retryBlockedWrites() {
    while (pending.length) {
        const [key, value, previous] = pending[0];
        try {
            const storage = window.localStorage;
            const current = storage.getItem(key);
            if (current !== value) {
                if (current !== previous) return false;
                if (value === null) storage.removeItem(key);
                else writeWithReportRelief(storage, key, value);
            }
        } catch { return false; }
        pending.shift();
    }
    return true;
}

const persistent = {
    getItem(key) {
        const change = pending.length && pending.findLast(([name]) => name === key);
        return change ? change[1] : window.localStorage.getItem(key);
    },
    removeItem(key) {
        if (pending.length) pending.push([key, null, persistent.getItem(key)]);
        else window.localStorage.removeItem(key);
    },
    keys() { return Object.keys(window.localStorage); },
};

function commit(key, value) {
    if (pending.length) {
        pending.push([key, value, persistent.getItem(key)]);
        return;
    }
    try { writeWithReportRelief(window.localStorage, key, value); }
    catch (error) {
        if (!gameStarted || !['QuotaExceededError', 'SecurityError'].includes(error.name)) throw error;
        pending.push([key, value, persistent.getItem(key)]);
        window.dispatchEvent(new Event('combatStorageBlocked'));
    }
}

function readPersistent(key, revisionOnly = false) {
    const raw = persistent.getItem(key);
    return !revisionOnly && isArmy(key) ? readArmy(persistent, key, raw) : raw;
}

let adminSession = null;
// Module initializers can write before the asynchronous paused checkpoint loads.
// Keep those bootstrap writes temporary; restore replaces them with the saved session.
let pausedBootstrap = window.sessionStorage.getItem('DarkPitPausedCombat:available') === '1'
    ? readPersistentSnapshot() : null;
const activeSession = () => adminSession || pausedBootstrap;

function readPersistentSnapshot() {
    const snapshot = new Map();
    for (let index = 0; index < window.localStorage.length; index++) {
        const key = window.localStorage.key(index);
        if (!isArmyPart(key)) snapshot.set(key, readPersistent(key));
    }
    return snapshot;
}

export function beginAdminSession() {
    if (adminSession) return;
    adminSession = readPersistentSnapshot();
    adminSession.delete('DarkPitAdminMenuState');
    adminSession.delete('DarkPitAdminInvincibleMode');
}

export function isAdminSessionActive() {
    return adminSession !== null;
}

// Rebuild the ordinary map from saved data while keeping its setup writes temporary.
export function restorePersistentSession() {
    if (adminSession) adminSession = readPersistentSnapshot();
}

export function endAdminSession() {
    adminSession = null;
}

// The game uses one storage API; admin sessions never call persistent write methods.
export const gameStorage = {
    get length() { return activeSession()?.size ?? window.localStorage.length; },
    key(index) { return activeSession() ? [...activeSession().keys()][index] ?? null : window.localStorage.key(index); },
    getItem(key, revisionOnly = false) {
        return activeSession() ? activeSession().get(String(key)) ?? null : readPersistent(key, revisionOnly);
    },
    setItem(key, value, updates = null) {
        if (activeSession()) { activeSession().set(String(key), String(value)); return String(value); }
        if (isArmy(key)) {
            const raw = persistent.getItem(key);
            if (gameStarted || isRevision(raw)) return writeArmy(persistent, key, raw, value, updates, commit);
        }
        commit(key, String(value));
        return String(value);
    },
    removeItem(key) {
        if (activeSession()) activeSession().delete(String(key));
        else {
            persistent.removeItem(key);
            if (isArmy(key)) forgetArmy(persistent, key);
        }
    },
    clear() {
        if (activeSession()) activeSession().clear();
        else window.localStorage.clear();
    },
};

export function captureAdminSession() { return adminSession ? [...adminSession] : null; }
export function restoreAdminSession(entries) { adminSession = entries ? new Map(entries) : null; pausedBootstrap = null; }
