// Canonical stat names and modifier shapes shared by calculations and views.
import { STAT_KEY_ALIASES, STAT_KEY_DISPLAY } from '../data/statsData.js';

export function isPercentModifier(effect) {
  return effect.mode === 'percent' || effect.valueType === 'percent' || effect.percent === true;
}

function cloneStatModifierValue(value) {
  if (value && typeof value === "object") {
    return structuredClone(value);
  }

  return value;
}

function isObjectStatDelta(value) {
  return value && typeof value === "object" && ("current" in value || "max" in value);
}

function toObjectStatDelta(value) {
  if (isObjectStatDelta(value)) {
    const current = Number(value.current ?? value.max ?? 0) || 0;
    const max = Number(value.max ?? value.current ?? 0) || 0;
    return { current, max };
  }

  const n = Number(value) || 0;
  return { current: n, max: n };
}

function toFlatPercentDelta(value) {
  if (typeof value === "number") {
    return { flat: Number(value) || 0, percent: 0 };
  }

  return {
    flat: Number(value?.flat ?? 0) || 0,
    percent: Number(value?.percent ?? 0) || 0,
  };
}

export function normalizeStatKey(key) {
  const raw = String(key || "").trim();
  if (!raw) return raw;
  if (raw.endsWith('+')) return `${normalizeStatKey(raw.slice(0, -1))}Plus`;
  if (raw.endsWith('Plus')) return `${normalizeStatKey(raw.slice(0, -4))}Plus`;
  return STAT_KEY_ALIASES[raw] || raw;
}

export function getDisplayStatKey(key) {
  const canonical = normalizeStatKey(key);
  if (canonical.endsWith('Plus')) return getDisplayStatKey(canonical.slice(0, -4));
  return STAT_KEY_DISPLAY[canonical] || canonical;
}

export function addStatModifierValue(existing, incoming) {
  if (incoming === undefined || incoming === null) {
    return cloneStatModifierValue(existing);
  }

  if (existing === undefined || existing === null) {
    return cloneStatModifierValue(incoming);
  }

  if (isObjectStatDelta(existing) || isObjectStatDelta(incoming)) {
    const a = toObjectStatDelta(existing);
    const b = toObjectStatDelta(incoming);
    return {
      current: a.current + b.current,
      max: a.max + b.max,
    };
  }

  if (
    (existing && typeof existing === "object") ||
    (incoming && typeof incoming === "object")
  ) {
    const a = toFlatPercentDelta(existing);
    const b = toFlatPercentDelta(incoming);
    const out = {};
    if (a.flat + b.flat) out.flat = a.flat + b.flat;
    if (a.percent + b.percent) out.percent = a.percent + b.percent;
    return out;
  }

  return (Number(existing) || 0) + (Number(incoming) || 0);
}

export function normalizeStatModifierMap(map = {}) {
  const normalized = {};

  for (const [key, value] of Object.entries(map || {})) {
    const statKey = normalizeStatKey(key);
    if (!statKey) continue;
    normalized[statKey] = addStatModifierValue(normalized[statKey], value);
  }

  return normalized;
}

export function normalizeStatModifierMapInPlace(map) {
  if (!map || typeof map !== "object") return map;

  const normalized = normalizeStatModifierMap(map);

  for (const key of Object.keys(map)) {
    delete map[key];
  }

  Object.assign(map, normalized);
  return map;
}
