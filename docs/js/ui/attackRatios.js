import { getAttackStatRatios, isAttackPowerStat } from '../combat/attackResolution.js';
import { stats } from '../data/statsData.js';
import { normalizeStatKey } from '../entities/statModifiers.js';

const powers = {
  physicalRatio: ['physicalDamage', 'physique'],
  magicalRatio: ['magicalDamage', 'magique'],
  piercingRatio: ['piercingDamage', 'perçant'],
};

export function attackRatioStat(field) {
  return powers[field]?.[0] ?? (field.startsWith('ratio.') ? field.slice(6) : null);
}

export function attackRatioLabel(stat) {
  return stats.find(row => normalizeStatKey(row.key) === stat)?.name || stat;
}

function ratioField(stat, key = `ratio.${stat}`, name = attackRatioLabel(stat)) {
  return { key, stat, name, label: `Ratio ${name}`, step: 0.1 };
}

export function attackRatioFields(attack) {
  return [
    ...Object.entries(powers).map(([field, [stat, label]]) => ratioField(stat, field, label)),
    ...Object.keys(attack.ratio || {}).filter(key => !isAttackPowerStat(key)).map(key => ratioField(key)),
  ];
}

export function attackRatioPatch(attack, stat, value) {
  return { ratio: { ...getAttackStatRatios(attack), [stat]: value } };
}

// Only build the catalogue when the editor opens. Selecting a stat creates
// an input, but the attack stays unchanged until the coefficient is entered.
export function createAttackRatioPicker(attack, addField) {
  const select = document.createElement('select');
  select.className = 'admin-attack-editor-input';
  select.style.maxWidth = '100%';
  select.setAttribute('aria-label', 'Ajouter un ratio');
  select.add(new Option('Ajouter un ratio…', ''));
  const seen = new Set(Object.keys(attack.ratio || {}));
  for (const row of stats) {
    const key = normalizeStatKey(row.key);
    if (!key || isAttackPowerStat(key) || seen.has(key)) continue;
    seen.add(key);
    select.add(new Option(row.name || key, key));
  }
  select.addEventListener('change', event => {
    event.stopPropagation();
    if (!select.value) return;
    const field = ratioField(select.value);
    select.remove(select.selectedIndex);
    select.selectedIndex = 0;
    addField(field);
  });
  return select;
}
