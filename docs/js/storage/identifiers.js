// Persistent unique identifiers shared by games, maps and entity instances.
import { gameStorage as localStorage } from './sessionStorage.js';

export function generateUniqueID() {
    const existing = getStoredGameIDs();
    let id;
    do { id = Math.floor(Math.random() * 1_000_000); } while (existing.includes(id));
    existing.push(id);
    saveGameIDs(existing);
    return id;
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
