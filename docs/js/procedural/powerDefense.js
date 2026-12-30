import { balanceData } from '../data/balanceData.js';
import { POWER_BAREME } from '../data/powerBareme.js';
import { piercingDamageMultiplier } from '../combat/damageRules.js';
import { calculateStatSources } from '../entities/statFormula.js';
import { statCapacityValue } from '../entities/statInputs.js';
import { withStatReadSnapshot } from '../entities/statReadContext.js';

const pricedDefenses = new Set(['HP', 'armor', 'physicalResistance', 'magicalResistance', 'dodge', 'fadedLife']);

// The same sources drive the naked and equipped projections. Repeated flat
// bonuses stack, then the combined percentage applies once.
// rawQuantity keeps a permanent percentage separate from its reference price.
export function evaluateDefenseInteraction(details, seuilUmbra, equippedInputs = null) {
  const { taux, power_par_pv_effectif: rate } = POWER_BAREME.survie;
  if (!taux) return null;
  const inputs = Object.create(null), percentages = Object.create(null);
  let tariff = 0;
  for (const row of details) {
    if (row.unit !== 'flat' && row.unit !== 'percent') continue;
    if (pricedDefenses.has(row.stat)) tariff += row.score;
    const source = row.unit === 'flat' ? inputs : percentages;
    source[row.stat] = (source[row.stat] || 0) + row.rawQuantity;
  }
  if (!(inputs.HP > 0) && !equippedInputs) return null;
  for (const [stat, percent] of Object.entries(percentages)) {
    if (inputs[stat]) inputs[stat] = Math.round(inputs[stat] * (1 + percent / 100));
  }
  // Live durable inputs already account for restrictions, point caps and
  // Orfèvre. Equipment armor and lives have their own nominal reserves.
  if (equippedInputs) {
    const { armor, fadedLife } = inputs;
    Object.assign(inputs, equippedInputs, { armor, fadedLife });
  }
  inputs.HP = Math.max(1, statCapacityValue(inputs.HP));

  return withStatReadSnapshot(() => {
    const read = key => calculateStatSources(inputs, key, { seuilUmbra });
    const hp = read('HP'), armor = read('armor');
    const physical = read('physicalResistance'), magical = read('magicalResistance');
    const dodge = read('dodge').chancePercent / 100;
    const lives = Math.max(0, Math.floor(inputs.fadedLife || 0));
    const restored = lives * Math.ceil(hp.value * balanceData.resurrection.fadedLifeRatio);
    const health = hp.value + restored;
    const physicalHp = (armor.value + health / (1 - physical.reductionRatio)) / (1 - dodge);
    const magicalHp = armor.value + health / (1 - magical.reductionRatio);
    const piercing = piercingDamageMultiplier(physical.value, magical.value,
      physical.reductionRatio, magical.reductionRatio);
    // One yellow essence. Bypassed damage can kill before the armor is depleted.
    const bypass = Math.min(1, balanceData.attackNature.armorBypassPerLevel / 100);
    const exposedHp = health / piercing;
    const piercingHp = Math.min(armor.value + exposedHp, bypass > 0 ? exposedHp / bypass : Infinity) / (1 - dodge);
    const effectiveHp = (physicalHp + magicalHp + piercingHp) / 3;
    // Keep synergies, but do not pay twice for capacities granted by Umbras or + stats.
    const alreadyPriced = hp.enhanced + armor.enhanced;
    const target = rate * (effectiveHp - alreadyPriced);
    const targetProfile = { hp: health, armor: armor.value, dodge,
      stats: { physicalResistance: physical.value, magicalResistance: magical.value },
      alteration: read('alterationResistance').value / 100, cancel: read('resilienceTotal').value / 100 };
    return { tariff, rate, weight: taux, restored, physicalHp, magicalHp, piercingHp, targetProfile,
      effectiveHp, alreadyPriced, target, adjustment: taux * (target - tariff) };
  });
}
