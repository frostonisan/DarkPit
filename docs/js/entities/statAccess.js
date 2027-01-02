// Read canonical live stat values, including preview and battle modifiers.
import { normalizeStatKey } from './statModifiers.js';
import { getStatSystemResult, getDirectingStatResult, getEntityVelocityTiming } from './statRead.js';
import { BOOSTABLE_POOL_STAT_KEYS } from '../data/statsData.js';
import { isUmbraRestricted } from '../procedural/proc-bareme.js';

export function normalizeStatPath(path) {
  const raw = String(path || "").trim();
  if (!raw) return raw;

  const normalizeRoot = (statPath) => {
    const parts = String(statPath || "").split(".");
    parts[0] = normalizeStatKey(parts[0]);
    return parts.join(".");
  };

  if (raw.startsWith("stats.")) {
    return `stats.${normalizeRoot(raw.slice("stats.".length))}`;
  }

  if (raw.startsWith("baseStats.")) {
    return `baseStats.${normalizeRoot(raw.slice("baseStats.".length))}`;
  }

  return normalizeRoot(raw);
}

function getByPath(obj, path) {
  return String(path).split(".").reduce((acc, key) => acc?.[key], obj);
}

function getBattleBoostStatKey(path) {
  const rawPath = String(path || "");
  if (!rawPath || rawPath.startsWith("baseStats.")) return null;

  const statPath = normalizeStatPath(
    rawPath.startsWith("stats.")
      ? rawPath.slice("stats.".length)
      : rawPath
  );

  if (!statPath.includes(".")) return normalizeStatKey(statPath) || null;

  const [root, child] = statPath.split(".");
  const normalizedRoot = normalizeStatKey(root);
  if (child === "max" && BOOSTABLE_POOL_STAT_KEYS.has(normalizedRoot)) return normalizedRoot;

  return null;
}

export function getEntityBattleBoostValue(entite, stat, mode = "flat") {
  if (isUmbraRestricted(entite, stat)) return 0;
  const statKey = normalizeStatKey(stat);
  if (!entite?.battleBoosts?.[statKey]) return 0;

  return entite.battleBoosts[statKey]
    .filter(boost => boost.mode === mode)
    .reduce((total, boost) => total + (Number(boost.value) || 0), 0);
}

function applyBattleBoostsToSafeValue(entite, path, value) {
  const stat = getBattleBoostStatKey(path);
  // These capacities are reconciled into the live pools on effect changes.
  if (BOOSTABLE_POOL_STAT_KEYS.has(stat) && String(path).endsWith('.max')) return value;
  if (!stat || typeof value !== "number" || !Number.isFinite(value)) {
    return value;
  }

  const flat = getEntityBattleBoostValue(entite, stat, "flat");
  const percent = getEntityBattleBoostValue(entite, stat, "percent");
  if (!flat && !percent) return value;

  const boosted = (value + flat) * (1 + percent / 100);
  if (['strength', 'agility', 'intelligence'].includes(stat)) return boosted;
  return Math.max(0, boosted);
}

export function turnDuration(entity) {
    return Math.max(1, Number(getSafe(entity, 'speed', 1000)) || 1000);
}

export function getSafe(entite, path, fallback = 0) {
  if (path == null) return fallback;
  if (isUmbraRestricted(entite, String(path).replace(/^baseStats\./, ''))) return 0;

  const rawPath = normalizeStatPath(path);
  const systemKey = rawPath.replace(/^stats\./, '');
  if (systemKey === 'speed') {
    const timing = getEntityVelocityTiming(entite);
    if (timing) return applyBattleBoostsToSafeValue(entite, rawPath, timing.adjustedSpeed);
  }
  const directing = getDirectingStatResult(entite, systemKey);
  if (directing) return directing.value;
  if (!['HP', 'armor', 'extraLife', 'shift'].includes(systemKey)) {
    const system = getStatSystemResult(entite, systemKey);
    if (system) return system.value;
  }
  const previewPaths = [rawPath];
  const statsPaths = [rawPath];
  const baseStatsPaths = [rawPath];

  if (rawPath.startsWith("stats.")) {
    const statPath = rawPath.slice("stats.".length);
    previewPaths.unshift(statPath);
    statsPaths.unshift(statPath);
  }

  if (rawPath.startsWith("baseStats.")) {
    baseStatsPaths.unshift(rawPath.slice("baseStats.".length));
  }

  const sources = [
    [entite?.modifierStats?.preview?.total, [...new Set(previewPaths)]],
    [entite?.stats, [...new Set(statsPaths)]],
    [entite?.baseStats, [...new Set(baseStatsPaths)]],
  ];

  for (const [source, paths] of sources) {
    for (const candidate of paths) {
      const value = getByPath(source, candidate);
      if (value !== undefined && value !== null) {
        return applyBattleBoostsToSafeValue(entite, rawPath, value);
      }
    }
  }

  const directValue = getByPath(entite, rawPath);
  return applyBattleBoostsToSafeValue(entite, rawPath, directValue ?? fallback);
}
