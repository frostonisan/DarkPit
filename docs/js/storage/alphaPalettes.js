import { ALPHA_PALETTES, defaultAlphaEffect } from '../rendering/alphaAppearance.js';
import { loadFromLocalStorage, saveToLocalStorage } from './valueStorage.js';

// Cette opération ponctuelle ne doit pas écraser les calibrages ultérieurs.
// Le témoin reste local et ne fait pas partie des exports de l'atelier.
const applied = ALPHA_PALETTES + ':auraFirefliesApplied';

export function saveAlphaPalettes(palettes) {
    saveToLocalStorage(ALPHA_PALETTES, palettes);
    saveToLocalStorage(applied, true);
}

export function loadAlphaPalettes() {
    const palettes = loadFromLocalStorage(ALPHA_PALETTES);
    if (!palettes || typeof palettes !== 'object' || Array.isArray(palettes)) return {};
    if (loadFromLocalStorage(applied) === true) return palettes;
    let updated = false;
    for (const entry of Object.values(palettes)) {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
        Object.assign(entry, defaultAlphaEffect);
        updated = true;
    }
    if (updated) {
        try { saveAlphaPalettes(palettes); }
        catch (error) { console.warn('Application locale des lucioles non enregistrée.', error); }
    }
    return palettes;
}
