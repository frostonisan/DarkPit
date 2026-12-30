import { getStatSystemInputs, buildStuffModifierDelta } from '../entities/statInputs.js';
import { calculateStatSources } from '../entities/statFormula.js';
import { getEquipmentResourceIds, projectLifeGrants, stripStuffResourceModifiers } from '../items/resourceStocks.js';
import { projectArmorGrants, stripStuffArmorModifier } from '../items/armor.js';
import { buildEffectiveStuffArmorPool } from '../combat/armorRules.js';
import { POWER_BAREME } from '../data/powerBareme.js';

// Only run for permanent percentage gear. Keep all flat points and compare
// the same permanent inputs with and without the relative modifiers. The
// effective map already includes Orfèvre on a live, recomputed wearer.
export function getEquippedPercentGains(entity, entries, equippedInputs) {
  const durable = entity?.modifierStats?.durable ?? {};
  const stuff = durable.stuff;
  const effective = stuff?.orfevre?.effectiveById ?? stuff?.byId;
  const modifiers = [], flat = [], groups = new Map();
  for (const entry of entries) {
    const { item, id, tariff } = entry;
    const delta = effective?.[id] ?? stripStuffResourceModifiers(stripStuffArmorModifier(buildStuffModifierDelta(item)));
    modifiers.push(delta);
    const baseline = { ...delta };
    for (const row of tariff.details) {
      if (row.unit !== 'percent' || row.fallback) continue;
      const key = row.stat;
      const group = groups.get(key) ?? new Map();
      group.set(entry, (group.get(entry) ?? 0) + row.percent);
      groups.set(key, group);
      if (delta[key]?.percent) baseline[key] = delta[key].flat ?? 0;
    }
    flat.push(baseline);
  }
  if (!groups.size) return;
  const read = byId => getStatSystemInputs({
    ...entity, baseStats: { speed: POWER_BAREME.references.speed, ...(entity?.baseStats ?? entity?.stats) },
    modifierStats: { durable: { ...durable, stuff: { byId } } },
  }, { preview: false, combat: false });
  const full = equippedInputs ?? read(modifiers);
  const before = read(flat);
  const value = (inputs, key) => calculateStatSources(inputs, key, { seuilUmbra: entity?.seuilUmbra }).value;
  for (const [stat, group] of groups) {
    // Isolate this input so a change in Force cannot be billed again as
    // generated damage. The shared formulas apply thresholds and final caps.
    const key = stat.replace(/Plus$/, '');
    const afterValue = value(full, key);
    const beforeValue = value({ ...full, [stat]: before[stat] }, key);
    const gain = stat === 'speed' ? (afterValue > 0 ? (beforeValue / afterValue - 1) * 100 : 0)
      : afterValue - beforeValue;
    const total = [...group.values()].reduce((sum, n) => sum + n, 0);
    for (const [entry, percent] of group) {
      entry.gains ??= new Map();
      entry.gains.set(stat, { gain: total ? gain * percent / total : 0, percent });
    }
    if (['armor', 'fadedLife', 'eternalLife'].includes(stat)) {
      // These charges live in independent reserves outside durable.stuff.
      const ids = getEquipmentResourceIds(entity);
      const sorted = [...entries].sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
      const items = sorted.map(entry => entry.item);
      const grants = stat === 'armor' ? projectArmorGrants(items, afterValue) : projectLifeGrants(entity, items, stat);
      const boost = stuff?.orfevre?.activePercent;
      const capacity = max => stat === 'armor' ? buildEffectiveStuffArmorPool({ max }, boost).max : max;
      grants.forEach(({ flat, percent, max }, i) => {
        const row = sorted[i].gains?.get(stat);
        if (percent && row) row.gain += capacity(max) - capacity(flat);
      });
    }
  }
}
