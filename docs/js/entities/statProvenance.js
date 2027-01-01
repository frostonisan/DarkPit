// Stat contribution provenance from native values, levels, equipment and battle modifiers.
import { STAT_SYSTEM_ORIGINS } from '../data/statSources.js';
import { getDirectingStatResult } from './statRead.js';
import { getWeightDetails } from './weight.js';
import { stats as statDefinitions } from '../data/statsData.js';
import { balanceData } from '../data/balanceData.js';
import { normalizeStatKey, getDisplayStatKey } from './statModifiers.js';
import { getWeaponOrfevrePreviewActivePercent, buildWeaponOrfevreStuffModifiersById, isBeneficialStuffNumber } from './statInputs.js';
import { getEquippedItemById } from '../storage/valueStorage.js';

const number = value => typeof value === 'number' ? value : Number(value?.flat ?? value?.max ?? value?.current) || 0;

export function getStatContributions(entity, stat, { resolveLabels = true, includePreview = false, includePlus = false } = {}) {
  const key = normalizeStatKey(stat);
  const durable = entity?.modifierStats?.durable || {};
  const result = [];
  const add = (value, source, id = '', equipment = false, external = false) => {
    if (number(value)) result.push({ value: number(value), mode: 'flat', source, id, equipment, external });
    if (value?.percent) result.push({ value: Number(value.percent), mode: 'percent', source, id, equipment, external });
  };
  const pointLimited = resolveLabels && (['strength', 'intelligence', 'agility'].includes(key)
    || statDefinitions.some(definition => definition.key === key && definition.nature === 'umbra'));
  const crystal = pointLimited || key === 'weight' ? number(entity?.baseStatSources?.crystal?.[key]) : 0;
  if (key === 'weight') add(getWeightDetails(entity).birth, 'Base');
  else add(crystal ? number(entity?.baseStats?.[key]) - crystal : entity?.baseStats?.[key], 'Base');
  if (crystal) add(crystal, 'Cristaux');
  add(durable.summonCritical?.[key], 'Invocation critique');
  add(durable.alpha?.[key], 'Alpha');
  for (const [layer, label] of [['level', 'Niveaux'], ['adminLevel', 'Niveaux admin'], ['archetype', 'Archétype'], ['statLeveled', 'Progression']]) {
    add(durable[layer]?.[key], label);
  }
  if (includePreview) add(entity?.modifierStats?.preview?.statLeveled?.[key], 'Prévision');
  const previewStuff = includePreview && durable.stuff?.orfevre && Object.keys(entity?.modifierStats?.preview?.statLeveled || {}).length
    ? buildWeaponOrfevreStuffModifiersById(durable.stuff?.byId || {}, getWeaponOrfevrePreviewActivePercent(entity)) : null;
  const byId = previewStuff?.byId || durable.stuff?.orfevre?.effectiveById || durable.stuff?.byId || {};
  for (const [id, delta] of Object.entries(byId)) {
    if (delta[key] !== undefined) {
      const start = result.length;
      add(delta[key], (resolveLabels && getEquippedItemById(id)?.displayName) || 'Équipement', id, true, true);
      const detail = previewStuff ? previewStuff.detailsById?.[id]?.[key] : durable.stuff?.orfevre?.byId?.[id]?.[key];
      if (detail) for (const entry of result.slice(start)) {
        entry.rawValue = entry.mode === 'percent' ? Number(detail.raw?.percent) || 0 : number(detail.raw);
        entry.orfevreBonus = entry.mode === 'percent' ? Number(detail.bonus?.percent) || 0 : number(detail.bonus);
        entry.orfevrePercent = detail.activePercent;
      }
    }
  }
  const generatedSource = Object.entries(balanceData.generatedUmbraStats.sources).find(([, cfg]) => cfg.target === key)?.[0];
  add(durable.derived?.[key], generatedSource
    ? `Umbra : ${statDefinitions.find(stat => stat.key === generatedSource)?.name || generatedSource}` : 'Bonus dérivés');
  for (const boost of entity?.battleBoosts?.[key] || []) {
    if (boost.value) result.push({ value: boost.value, mode: boost.mode, source: boost.source || 'Effet de combat', id: boost.id, equipment: false, external: true, combat: true });
  }
  const pointResult = pointLimited ? getDirectingStatResult(entity, key) : null;
  const baseKey = key.replace(/Plus$/, '');
  for (const source of result) {
    source.stat = getDisplayStatKey(baseKey);
    source.state = key === baseKey ? 'normal' : '+';
    source.category = source.combat ? 'combat' : source.equipment ? 'equipment'
      : ['Base', 'Cristaux'].includes(source.source) ? 'fixed'
        : source.source === 'Bonus dérivés' || source.source.startsWith('Umbra :') ? 'umbra' : 'stat';
    if (['strength', 'agility', 'intelligence', 'will'].includes(baseKey)) source.displayState = 'attribute';
    if (source.equipment) {
      source.provenance = 'equipment';
      source.displayState ||= statDefinitions.find(stat => normalizeStatKey(stat.key) === baseKey)?.nature === 'umbra' ? 'umbra' : source.state;
    }
    if (pointLimited) {
      source.improvementKind = source.source === 'Cristaux' ? 'intense' : source.external || source.source === 'Niveaux admin' ? 'external' : 'standard';
      source.underflow = pointResult?.[source.improvementKind === 'intense' ? 'crystalUnderflow' : source.improvementKind === 'external' ? 'otherUnderflow' : 'naturalUnderflow'] || 0;
    }
    if (source.source === 'Cristaux') source.provenance = 'crystal';
    source.malus = source.source !== 'Base' && source.category !== 'umbra' && !isBeneficialStuffNumber(baseKey, source.value);
  }
  if (includePlus && Object.hasOwn(STAT_SYSTEM_ORIGINS, key)) {
    result.push(...getStatContributions(entity, `${key}Plus`, { resolveLabels, includePreview }));
  }
  return result;
}

export function getStatInputProvenance(entity, key, unit = '', category = null) {
  key = normalizeStatKey(key);
  const baseKey = key.replace(/Plus$/, '');
  const name = baseKey === 'shift' ? 'Déplacements max' : statDefinitions.find(stat => normalizeStatKey(stat.key) === baseKey)?.name;
  return getStatContributions(entity, key, { includePlus: true, includePreview: true })
    .filter(source => (source.provenance || source.malus) && (!category || source.category === category))
    .map(source => ({ ...source, name, unit }));
}

export { number };
