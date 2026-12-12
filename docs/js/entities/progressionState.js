// Read and normalize progression state without saving or updating the UI.
import { levelDetails, maxLevel as MAX_LEVEL } from './levelRules.js';
import { ensureEntityLevelObject as ensureCoreEntityLevelObject } from './archetypeRules.js';

function getFallbackMaxLevel() {
  // Fallback global si l'entité n'a pas encore son .max dédié
  if (typeof MAX_LEVEL === 'number') return MAX_LEVEL;
  if (Array.isArray(levelDetails) && levelDetails.length) {
    return Math.max(...levelDetails.map(l => l.level || 0));
  }
  return 100; // dernier filet de sécurité
}

export function ensureEntityLevelObject(entite) {
  return ensureCoreEntityLevelObject(entite, { maxLevel: getFallbackMaxLevel() });
}

export function getEntityLevelCurrent(entite) {
  if (!entite) return 1;
  ensureEntityLevelObject(entite);
  return entite.level.current;
}

export function getEntityLevelMax(entite) {
  if (!entite) return getFallbackMaxLevel();
  ensureEntityLevelObject(entite);
  return entite.level.max;
}

export function getPermStats(entite) {
  // stats = déjà durable + dérivées (HP incluse)
  return entite?.stats || {};
}

export function getPreviewStats(entite) {
  // preview.total = stats + preview.statLeveled + preview.generated
  return entite?.modifierStats?.preview?.total || getPermStats(entite);
}
