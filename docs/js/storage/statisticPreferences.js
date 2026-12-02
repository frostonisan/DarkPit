// User interface preferences, independent of saved entities and temporary admin
// game data. Read on UI refresh (no cache); write only on an explicit UI choice.
const DEFAULT_KEY = 'umbraCalculationDetailsVisible';
const CHOICES_KEY = 'statisticCalculationChoices';
const MAX_CHOICES = 2048;
export function readStatisticCalculationPreferences() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(CHOICES_KEY) || '{}');
    const choices = Object.fromEntries(Object.entries(parsed && typeof parsed === 'object' ? parsed : {})
      .filter(([key, value]) => key.length <= 240 && typeof value === 'boolean').slice(-MAX_CHOICES));
    return { expanded: window.localStorage.getItem(DEFAULT_KEY) === 'true', choices };
  } catch { return { expanded: false, choices: {} }; }
}
export function statisticCalculationChoiceKey(stat, effect, calculation) {
  // Stable across entities, windows and reconstructed cards; no DOM/instance ID.
  return JSON.stringify([stat, effect || '', calculation]);
}
export function saveStatisticCalculationChoice(key, expanded) {
  const preferences = readStatisticCalculationPreferences();
  delete preferences.choices[key];
  preferences.choices[key] = Boolean(expanded);
  try {
    window.localStorage.setItem(CHOICES_KEY, JSON.stringify(Object.fromEntries(Object.entries(preferences.choices).slice(-MAX_CHOICES))));
  } catch { /* An unavailable store must not prevent toggling the current card. */ }
}
export function saveStatisticCalculationDefault(expanded) {
  try {
    window.localStorage.setItem(DEFAULT_KEY, String(Boolean(expanded)));
    window.localStorage.removeItem(CHOICES_KEY);
  } catch { /* Keep the current interaction usable if storage is unavailable. */ }
}

const CODEX_GROUPS_KEY = 'codexStatisticGroups';
const MAX_CODEX_ENTITIES = 512;

function normalizeCodexGroups(value) {
  return {
    showAll: typeof value?.showAll === 'boolean' ? value.showAll : true,
    openGroups: [...new Set(Array.isArray(value?.openGroups) ? value.openGroups : [])]
      .filter(key => typeof key === 'string' && key.length <= 80).slice(0, 64),
  };
}

function readCodexGroupEntries() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(CODEX_GROUPS_KEY) || '{}');
    return Object.entries(parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {})
      .filter(([id]) => id.length <= 240).slice(-MAX_CODEX_ENTITIES);
  } catch { return []; }
}

export function readCodexStatGroupPreferences(entityId) {
  return normalizeCodexGroups(readCodexGroupEntries().find(([id]) => id === String(entityId))?.[1]);
}

export function saveCodexStatGroupPreferences(entityId, preferences) {
  if (entityId == null || String(entityId).length > 240) return;
  const entries = readCodexGroupEntries().filter(([id]) => id !== String(entityId));
  entries.push([String(entityId), normalizeCodexGroups(preferences)]);
  try {
    window.localStorage.setItem(CODEX_GROUPS_KEY, JSON.stringify(Object.fromEntries(entries.slice(-MAX_CODEX_ENTITIES))));
  } catch { /* The current panel remains usable when preferences cannot be saved. */ }
}
