// Archetype identity, cycles and level rules independent of entity runtime.
import { STAT_INDEX } from '../data/statsData.js';
import { ARCHETYPE_ATTRIBUTS, DEFAULT_CYCLE, CLASS_INDEX, BASE_EGARE_CYCLE } from '../data/cycleData.js';
import { balanceData } from '../data/balanceData.js';
import { cyclesData } from '../data/cycleData.js';

var archetypeTargetRatiosCache;

function readArchetypeNumber(value, fallback = 0) {
  if (value && typeof value === 'object') {
    return Number(value.max ?? value.current ?? fallback) || fallback;
  }

  return Number(value ?? fallback) || fallback;
}

function readArchetypeFoundationStat(entite, statKey, fallback = 0) {
  return readArchetypeNumber(entite?.baseStats?.[statKey], fallback) +
    readArchetypeNumber(entite?.modifierStats?.durable?.adminLevel?.[statKey], 0);
}

export function normalizeArchetypeKey(key) {
  return String(key ?? '').trim().toLowerCase();
}

export function isKnownArchetypeKey(key) {
  return !!CLASS_INDEX[normalizeArchetypeKey(key)];
}

export function ensureEntityLevelObject(entite, options = {}) {
  if (!entite) return;

  const defaultMax = balanceData.level.progression.tableMaxLevel;
  const globalMax = Math.max(1, Math.floor(Number(options.maxLevel ?? defaultMax) || defaultMax));
  const raw = entite.level;

  if (raw == null || typeof raw === 'number') {
    const current =
      (typeof raw === 'number' && raw > 0 && !Number.isNaN(raw))
        ? raw
        : 1;
    entite.level = { current, max: Math.max(current, globalMax) };
    return;
  }

  if (typeof raw === 'object') {
    const cur =
      (typeof raw.current === 'number' && raw.current > 0) ? raw.current :
      (typeof raw.level === 'number' && raw.level > 0) ? raw.level :
      1;
    const mx =
      (typeof raw.max === 'number' && raw.max > 0)
        ? raw.max
        : Math.max(cur, globalMax);

    entite.level = { ...raw, current: cur, max: mx };
  }
}

export function getArchetypeUID() {
  return 'arch_' + Math.random().toString(36).slice(2, 10);
}

export function calculateAwakeningStepCount(value, config = {}) {
  const cfg = {
    ...balanceData.level.will,
    ...config,
  };
  const {
    pointsPerAwakeningLevel,
    minAwakeningLevels,
    maxAwakeningLevels,
  } = cfg;
  const minLevels = config.minLevels ?? minAwakeningLevels;
  const maxLevels = config.maxLevels ?? maxAwakeningLevels;

  const v = Math.max(0, Number(value) || 0);
  const raw = Math.ceil(v / pointsPerAwakeningLevel);
  return Math.max(minLevels, Math.min(maxLevels, raw));
}

export function getArchetypeConfig(entite) {
  const DEFAULT_STRAT = balanceData.archetype.defaultStratWill;
  const will = readArchetypeFoundationStat(entite, 'will', 0);
  const stratArchetype = will > 0
    ? Math.floor(will)
    : DEFAULT_STRAT;

  return { stratArchetype, will: stratArchetype };
}

export function buildEgareCycle(entite) {
  const fallbackWill = balanceData.archetype.egareFallbackWill;
  const willRaw = readArchetypeFoundationStat(entite, 'will', fallbackWill);
  const targetLen = calculateAwakeningStepCount(willRaw, {
    ...balanceData.level.will,
  });

  const base = (CLASS_INDEX.egare?.cycle && CLASS_INDEX.egare.cycle.length)
    ? CLASS_INDEX.egare.cycle
    : BASE_EGARE_CYCLE;

  const result = [];
  while (result.length < targetLen) {
    for (let i = 0; i < base.length && result.length < targetLen; i++) {
      result.push(base[i]);
    }
  }

  return result;
}

export function getCycleForKey(classKey, entite) {
  const k = normalizeArchetypeKey(classKey);

  if (k === 'egare') {
    const dyn = buildEgareCycle(entite);
    return Array.isArray(dyn) && dyn.length > 0 ? dyn : null;
  }

  const arr = CLASS_INDEX[k]?.cycle;
  return Array.isArray(arr) && arr.length > 0 ? arr : null;
}

export function getCycleLenFor(name, entite) {
  const arr = getCycleForKey(name, entite);
  return arr ? arr.length : 0;
}

export function getClassLabel(key) {
  const meta = CLASS_INDEX[normalizeArchetypeKey(key)];
  return meta?.name || key;
}

function roundPercentTriple(fPct, aPct, iPct) {
  let f = Math.round(fPct);
  let a = Math.round(aPct);
  let i = Math.round(iPct);
  const corr = balanceData.archetype.ratioTotalPercent - (f + a + i);

  if (corr !== 0) {
    const arrCorr = [
      { k: 'f', v: f },
      { k: 'a', v: a },
      { k: 'i', v: i },
    ].sort((x, y) => y.v - x.v);

    arrCorr[0].v += corr;
    f = arrCorr.find(x => x.k === 'f').v;
    a = arrCorr.find(x => x.k === 'a').v;
    i = arrCorr.find(x => x.k === 'i').v;
  }

  return { f, a, i };
}

export function getNormalArchetype(force, agilite, intelligence) {
  const fRaw = Math.max(0, Number(force) || 0);
  const aRaw = Math.max(0, Number(agilite) || 0);
  const iRaw = Math.max(0, Number(intelligence) || 0);
  const total = fRaw + aRaw + iRaw;

  if (total === 0) return 'inerte';

  const { f, a, i } = roundPercentTriple(
    (fRaw / total) * 100,
    (aRaw / total) * 100,
    (iRaw / total) * 100
  );

  for (const cycle of cyclesData) {
    if (!cycle.dom || !cycle.pct) continue;
    const val =
      cycle.dom === 'force' ? f :
      cycle.dom === 'agilite' ? a :
      i;

    if (val >= cycle.pct) return cycle.key;
  }

  if (f >= 50 && i >= 50) return 'paladin';
  if (a >= 50 && f >= 50) return 'berzerker';
  if (i >= 50 && a >= 50) return 'fleau';
  if (f >= 40 && a >= 40) return 'sanguinaire';
  if (f >= 40 && i >= 40) return 'croise';
  if (a >= 40 && i >= 40) return 'mangemage';

  const ordered = [
    { n: 'force', v: f },
    { n: 'agilite', v: a },
    { n: 'intelligence', v: i },
  ].sort((x, y) => y.v - x.v);
  const [s1, s2] = ordered.map(x => x.n);
  const diff13 = ordered[0].v - ordered[2].v;

  if (diff13 >= 20) {
    if (s1 === 'force' && s2 === 'agilite') return 'bruiser';
    if (s1 === 'force' && s2 === 'intelligence') return 'fanatique';
    if (s1 === 'agilite' && s2 === 'force') return 'rodeur';
    if (s1 === 'agilite' && s2 === 'intelligence') return 'flagellateur';
    if (s1 === 'intelligence' && s2 === 'force') return 'mysticiste';
    if (s1 === 'intelligence' && s2 === 'agilite') return 'scrutateur';
  }

  if (diff13 >= 10) {
    if (s1 === 'force') return 'moloch';
    if (s1 === 'agilite') return 'vautour';
    if (s1 === 'intelligence') return 'zelote';
  }

  const max = Math.max(f, a, i);
  const min = Math.min(f, a, i);
  const d = max - min;
  if (d <= 3) return 'archon';
  if (d <= 6) return 'equinoxe';
  if (d <= 10) return 'erudit';

  return 'egare';
}

export function getClassFromAttributs(
  force,
  agilite,
  intelligence,
  level = 1,
  awakened = true,
  entite = null
) {
  if (!awakened || entite?.archetypeFrozen === true) {
    return 'egare';
  }

  return getNormalArchetype(force, agilite, intelligence);
}

export const MILESTONE_FAMILIES = Object.freeze({ force: 'attaque', agilite: 'defense', intelligence: 'utilitaire' });

// Les valeurs précèdent la dépense. L'ordre du tableau tranche les égalités restantes.
export function resolveMutation(cycleName, force, agilite, intelligence, investedAttrib) {
  if (!cycleName?.startsWith('mutation-')) return { finalName: cycleName, mutationLevel: null };
  const mutationLevel = Number(cycleName.split('-')[1]);
  const values = { force, agilite, intelligence };
  const max = Math.max(force, agilite, intelligence);
  const dominant = values[investedAttrib] === max
    ? investedAttrib
    : ARCHETYPE_ATTRIBUTS.find(attr => values[attr] === max);
  return { finalName: MILESTONE_FAMILIES[dominant] + '-' + mutationLevel, mutationLevel };
}

// Seule la famille d'une mutation dépend de statistiques qui peuvent changer ensuite.
// Les clés de ce relevé utilisent le même index de base zéro que milestone.
export function copyMutationStages(entry) {
  return entry?.mutationStages ? { mutationStages: { ...entry.mutationStages } } : {};
}

export function getPendingRepairKey(progress) {
  for (const key in progress) {
    const entry = progress[key];
    const step = entry.stage ?? entry.step;
    if (step > 0 && CLASS_INDEX[key]?.cycle[step - 1] === 'repair' &&
        (entry.milestones ?? entry.milestone)?.[step - 1]) return key;
  }
  return null;
}

export function getResolvedMilestoneStage(raw, index, entry) {
  if (raw.startsWith('mutation-')) return entry.mutationStages?.[index] ?? raw;
  if (raw.startsWith('broken-')) {
    const family = MILESTONE_FAMILIES[(entry.milestones ?? entry.milestone)?.[index - 1]];
    if (family) return family + '-' + raw.split('-')[1];
  }
  return raw;
}

// Même attribution pour le brouillon de niveau et les niveaux générés.
export function investArchetypePoint(key, entry, index, raw, point, before) {
  const points = entry.milestones ?? entry.milestone;
  points[index] = point;
  const repairing = raw === 'repair';
  const slot = repairing ? index + 1 : index;
  const origin = repairing ? CLASS_INDEX[key].cycle[slot] : raw;
  const mutation = raw.startsWith('mutation-');
  if (mutation) {
    const { finalName } = resolveMutation(raw, before.strength, before.agility, before.intelligence, point);
    (entry.mutationStages ??= {})[index] = finalName;
  }
  const stageName = getResolvedMilestoneStage(origin, slot, entry);
  const pickKey = repairing ? null : getStatKeyForArchetypeStep({
    archetypeKey: key, investedAttribut: point, stageName,
  });
  const effect = repairing ? 'broken' : mutation ? 'mutation' : raw.startsWith('broken-') ? 'setting' : null;
  return { pickKey, attributName: point, stageName, effect, slot };
}

export function getStatKeyForArchetypeStep({
  archetypeKey,
  investedAttribut,
  stageName,
} = {}) {
  const stage = String(stageName || '').trim();
  if (!stage) return null;

  return (
    STAT_INDEX.typeToKey?.[normalizeArchetypeKey(archetypeKey)]?.[stage] ||
    STAT_INDEX.typeToKey?.[investedAttribut]?.[stage] ||
    null
  );
}

export function getArchetypeMilestones(classKey, entite) {
  const cycle = getCycleForKey(classKey, entite) || DEFAULT_CYCLE;
  if (!cycle || !Array.isArray(cycle)) return [];

  const milestones = [];
  cycle.forEach((entry, index) => {
    const match = String(entry).match(/-(\d+)$/);
    if (!match) return;

    const level = parseInt(match[1], 10);
    if (level === 1 || level === 2 || level === 3) {
      milestones.push({
        index,
        level,
        stageName: entry,
      });
    }
  });

  return milestones;
}

function buildArchetypeTargetRatios() {
  const acc = {};
  const totalPercent = balanceData.archetype.ratioTotalPercent;

  for (let f = 0; f <= totalPercent; f++) {
    for (let a = 0; a <= totalPercent - f; a++) {
      const i = totalPercent - f - a;
      const key = normalizeArchetypeKey(getNormalArchetype(f, a, i));
      acc[key] ??= { count: 0, force: 0, agilite: 0, intelligence: 0 };
      acc[key].count += 1;
      acc[key].force += f;
      acc[key].agilite += a;
      acc[key].intelligence += i;
    }
  }

  const ratios = {};
  for (const [key, value] of Object.entries(acc)) {
    const count = Math.max(1, value.count);
    ratios[key] = {
      force: value.force / count / totalPercent,
      agilite: value.agilite / count / totalPercent,
      intelligence: value.intelligence / count / totalPercent,
    };
  }

  ratios.inerte ??= { force: 1 / 3, agilite: 1 / 3, intelligence: 1 / 3 };
  ratios.egare ??= { force: 1 / 3, agilite: 1 / 3, intelligence: 1 / 3 };
  return ratios;
}

export function getArchetypeTargetRatios(key) {
  archetypeTargetRatiosCache ??= buildArchetypeTargetRatios();
  return archetypeTargetRatiosCache[normalizeArchetypeKey(key)] || null;
}
