// Native extra lives share an arithmetic recharge duration (3, 6, 9… days).
// Store contiguous cohorts instead of allocating one object per possible life.
// Size follows actual distinct consumption/recharge histories, never capacity.
// Plain data is saved by the existing entity storage; there is no runtime cache.
export function isRegenKey(key) {
  return /^\d{3,}$/.test(key);
}

export function toNonNegInt(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.floor(number)) : 0;
}

const count = value => Math.max(0, Math.round(Number(value) || 0));
const length = group => Math.max(0, group.to - group.from + 1);
const duration = (reserve, index) => Math.min(Number.MAX_VALUE, reserve.base + (index - 1) * reserve.step);
const age = (reserve, group, index) => group.readySince ?? (group.readyOrigin + duration(reserve, index));

function compact(reserve) {
  const groups = [];
  for (const group of reserve.groups) {
    if (group.to < group.from) continue;
    const last = groups.at(-1);
    if (last && last.to + 1 === group.from && last.ready === group.ready
      && last.progress === group.progress && last.readySince === group.readySince
      && last.readyOrigin === group.readyOrigin) last.to = group.to;
    else groups.push(group);
  }
  reserve.groups = groups;
}

export function ensureNativeLifeReserve(entity, max, current, day, base = 3, step = 3, preserve = true) {
  max = count(max); current = Math.min(max, count(current));
  let reserve = entity.extraLifeRegen;
  if (!preserve || !reserve?.groups) {
    reserve = entity.extraLifeRegen = {firstUpdate: day, lastUpdate: day, capacity: 0, base, step, groups: []};
  }
  reserve.base = base; reserve.step = step;
  const old = reserve.capacity;
  reserve.groups = reserve.groups.filter(group => group.from <= max)
    .map(group => ({...group, to: Math.min(group.to, max)}));
  if (max > old) {
    if (current > old) reserve.groups.push({from: old + 1, to: current, ready: true, readySince: day});
    if (max > Math.max(old, current)) reserve.groups.push({from: Math.max(old, current) + 1, to: max, ready: false, progress: 0});
  }
  reserve.capacity = max;
  compact(reserve);
  return reserve;
}

export function nativeLifeReadyCount(reserve) {
  return reserve?.groups?.reduce((sum, group) => sum + (group.ready ? length(group) : 0), 0) || 0;
}

export function nativeLifeSlot(reserve, index, group = reserve?.groups?.find(g => index >= g.from && index <= g.to)) {
  if (!group) return null;
  const maxRegen = duration(reserve, index);
  return {maxRegen, currentRegen: group.ready ? maxRegen : Math.min(maxRegen, group.progress),
    ...(group.ready ? {readySince: age(reserve, group, index)} : {})};
}

export function firstNativeLife(reserve) {
  let chosen = null;
  for (const group of reserve?.groups || []) if (group.ready) {
    const slot = nativeLifeSlot(reserve, group.from, group);
    if (!chosen || slot.readySince < chosen.slot.readySince
      || (slot.readySince === chosen.slot.readySince && group.from < chosen.index)) {
      chosen = {index: group.from, id: String(group.from).padStart(3, '0'), source: 'natural', slot};
    }
  }
  return chosen;
}

export function consumeNativeLife(reserve, index) {
  const at = reserve.groups.findIndex(g => g.ready && index >= g.from && index <= g.to);
  if (at < 0) return false;
  const group = reserve.groups[at];
  reserve.groups.splice(at, 1,
    ...(index > group.from ? [{...group, to: index - 1}] : []),
    {from: index, to: index, ready: false, progress: 0},
    ...(index < group.to ? [{...group, from: index + 1}] : []));
  compact(reserve);
  return true;
}

export function advanceNativeLife(reserve, elapsed, day) {
  let changed = false;
  const groups = [];
  for (const group of reserve.groups) {
    if (group.ready) {groups.push(group); continue;}
    const progress = Math.min(Number.MAX_VALUE, group.progress + elapsed);
    const lastReady = reserve.step > 0 ? Math.floor((progress - reserve.base) / reserve.step) + 1
      : progress >= reserve.base ? group.to : 0;
    const to = Math.min(group.to, lastReady);
    if (to >= group.from) groups.push({from: group.from, to, ready: true, readyOrigin: day - progress});
    if (to < group.to) groups.push({...group, from: Math.max(group.from, to + 1), progress});
    changed ||= progress !== group.progress;
  }
  reserve.groups = groups; compact(reserve);
  return changed;
}

export function refillNativeLife(reserve, day = reserve.lastUpdate) {
  reserve.groups = reserve.capacity > 0 ? [{from: 1, to: reserve.capacity, ready: true, readySince: day}] : [];
}

// UI projection only. Counts and consumption use the complete reserve above.
export function nativeLifePreview(reserve, perState = 128) {
  const entries = [];
  for (const ready of [true, false]) {
    let remaining = perState;
    // When the view is truncated, keep the oldest ready life visible so the
    // "next consumed" marker agrees with the complete reserve, not its preview.
    const groups = reserve?.capacity > perState && ready ? reserve.groups.slice().sort((a,b) =>
      Number(b.ready) - Number(a.ready) || (a.ready && b.ready ? age(reserve,a,a.from) - age(reserve,b,b.from) : 0))
      : reserve?.groups || [];
    for (const group of groups) {
      if (group.ready !== ready || remaining <= 0) continue;
      for (let offset = 0, n = Math.min(remaining, length(group)); offset < n; offset++) {
        const index = group.from + offset;
        entries.push({id: String(index).padStart(3, '0'), source: 'natural', slot: nativeLifeSlot(reserve, index, group)});
        remaining--;
      }
    }
  }
  return entries;
}
