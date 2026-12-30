// Persistent unique identifiers shared by games, maps and entity instances.
import { gameStorage as localStorage } from './sessionStorage.js';

export function generateUniqueID() {
    return reserveGameIDs(1)[0];
}

// Une carte réserve toutes ses cases en une seule écriture.
export function reserveGameIDs(count) {
    const existing = new Set(getStoredGameIDs());
    const ids = [];
    for (let i = 0; i < count; i++) {
        let id = 1 + Math.floor(Math.random() * 999_999);
        while (existing.has(id)) id++;
        existing.add(id);
        ids.push(id);
    }
    saveGameIDs([...existing]);
    return ids;
}

function getStoredGameIDs() {
    try {
        return JSON.parse(localStorage.getItem("gameData"))?.gameIDs || [];
    } catch {
        return [];
    }
}

function saveGameIDs(gameIDs) {
    const cleaned = [...new Set(gameIDs.map(id => parseInt(id.toString().replace('Game_', ''), 10)).filter(Boolean))];
    const data = {
        ...(JSON.parse(localStorage.getItem("gameData")) || {}),
        gameIDs: cleaned,
        lastUpdated: new Date().toISOString()
    };
    localStorage.setItem("gameData", JSON.stringify(data));
}
