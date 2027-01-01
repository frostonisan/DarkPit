// Shared by stat inputs and Power. The same source key must pass the same
// awakening restrictions in a live entity and in an equipment projection.
import { stats as definitions, STAT_KEY_ALIASES } from '../data/statsData.js';

const aliases = {
  ...STAT_KEY_ALIASES,
  force: 'strength', agilite: 'agility', intel: 'intelligence',
  transpiercingDamage: 'piercingDamage',
  hybridDamage: 'hybridalDamage',
};

export const powerStatKey = value => {
  const key = String(value || '').replace(/^stats\./, '').replace(/\.(current|max)$/, '');
  return Object.hasOwn(aliases, key) ? aliases[key] : key;
};
export const metadata = new Map(definitions.map(entry => [powerStatKey(entry.key), entry]));

export function isPowerEntityAwakened(entity) {
  if (entity?.archetypeFrozen === true) return false;
  const key = String(entity?.Archetype?.current?.key || 'egare').toLowerCase();
  return key !== 'egare' && key !== 'inerte';
}

export function isUmbraRestricted(entity, stat) {
  if (!entity?.Archetype && entity?.archetypeFrozen !== true) return false;
  const key = powerStatKey(stat);
  const entry = metadata.get(key);
  const rank = Number(String(entry?.type || '').split('-').pop()) || 0;
  // A manual admin grant unlocks only this Umbra, even on an unawakened entity.
  // Clearing the grant restores the ordinary restriction; point limits still apply.
  const grant = Number(entity?.modifierStats?.durable?.adminLevel?.[key]);
  if (entity?.isAlpha && entity.wild?.alphaUmbra === key) return false;
  if (Number.isFinite(grant) && grant > 0) return false;
  return !!entity && entry?.nature === 'umbra' && rank >= 2 && !isPowerEntityAwakened(entity);
}

export function filterRestrictedUmbras(entity, values) {
  const result = { ...values };
  for (const key of Object.keys(result)) {
    if (isUmbraRestricted(entity, key)) result[key] = 0;
  }
  return result;
}
