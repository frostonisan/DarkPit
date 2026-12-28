// Frozen level-one benchmark, captured from the 24 profiles of 0.105.59.
// Only their effective defenses and the distribution of incoming hits are
// retained. Never build an army or run a combat to display a score.
import { POWER_BAREME } from '../data/powerBareme.js';
import { calculateResistances } from '../combat/resistance.js';
import { calculateHpDamage, calculateImpactDefenseInput } from '../combat/vitalRules.js';
import { buildScaledDamageSources, criticalNaturePlan, DAMAGE_SOURCE_KEYS } from '../combat/damageRules.js';
import { splitDodgeDamageSources } from '../combat/attackResolution.js';
import { calculateDodgePercent, calculatePrecisionPercent } from '../entities/statMath.js';

// HP including faded lives, armor, physical and magical resistance, dodge points.
const defenders = [
  [23,0,12,6,2], [56,0,0,20,3], [7,0,3,0,0], [15,24,10,5,0],
  [300,14,18,20,2], [10,0,0,0,4], [27,0,0,15,0], [35,0,0,20,0],
  [45,0,5,25,0], [25,0,8,6,1], [5,0,2,0,2], [8,3,15,0,0],
  [18,0,5,0,0], [17,0,5,2,4], [15,0,3,1,2], [34,0,20,15,0],
  [48,0,6,6,0], [134,0,23,8,0], [16,0,0,10,1], [45,0,0,0,0],
  [7,0,0,7,0], [25,0,10,5,0], [27,0,3,3,3], [42,0,5,0,0],
].map(([hp,armor,physicalResistance,magicalResistance,dodge]) =>
  ({ hp, armor, stats: { physicalResistance, magicalResistance, dodge } }));

// Eighteen rotations, each contributing 1/18 of one unresisted HP/s.
// Pairs are [impact after range, frequency]. Equal impacts are grouped.
// Piercing hits also record armor loss and the part reaching HP under armor.
const physical = [[6, .018518518518519], [10, .007152622063793], [12, .006343672439563],
  [13, .001564945226917], [15, .006051121544079]];
const magic = [[15, .001492695489431], [21, .001182033096927]];
const piercing = [[4, .027777777777778, 3.6, .4], [5, .001195462978902, 4.5, .5],
  [6, .006964641905972, 5.4, .6], [39, .001424501424501, 47.7, 4]];
const effects = [[1, .001182033096927], [7, .001966814874246], [14, .002499074416883],
  [16, .003472222222222], [17, .002328522969011], [18, .002754346703391], [35, .000591016548463]];
const total = sources => DAMAGE_SOURCE_KEYS.reduce((sum,key) => sum + (sources[key] || 0), 0);

function received(target, sources, view, inert = false, precise = false) {
  const x = calculateResistances(target, sources, view, { inert, precise });
  const loss = x.reducedPhysicalDamage + x.reducedMagicalDamage + x.reducedpiercingDamage + x.reducedHybridalDamage;
  return precise ? loss : calculateHpDamage(target.hp, loss).finalDamage;
}

// Use a shared armor phase. A piercing attack can kill before armor runs out.
function lifetime(target, pressure) {
  const { hp, armor } = target;
  const { wear, bypass, damage } = pressure;
  const protectedTime = armor ? Math.min(wear ? armor / wear : Infinity, bypass ? hp / bypass : Infinity) : 0;
  const left = Math.max(0, hp - protectedTime * bypass);
  const time = protectedTime + (left ? left / damage : 0);
  return { time, fraction: Number.isFinite(time) ? protectedTime / time : 0 };
}

function dotLoss(groups, retained) {
  let loss = 0;
  for (const [amount, frequency] of groups) loss += Math.round(amount * retained) * frequency;
  return loss;
}

function incoming(target, runs) {
  const hit = 1 - target.dodge;
  const pool = { wear: 0, bypass: 0, damage: 0 };
  const add = (sources, frequency, wear, bypass = 0, inert = false) => {
    pool.damage += frequency * received(target, sources, null, inert);
    pool.wear += frequency * wear;
    if (bypass) pool.bypass += frequency * received(target, { piercingDamage: bypass }, null);
  };
  for (const [n,f] of physical) add({ physical: n }, hit*f, n);
  for (const [n,f] of magic) add({ magical: n }, f, n);
  for (const [n,f,wear,pass] of piercing) add({ piercingDamage: n }, hit*f, wear, pass);
  add({ physical: 5 }, hit / 90, 5, 0, true);
  add({ hybridalDamage: 8 }, hit / 144, 8);
  add(splitDodgeDamageSources({ hybridalDamage: 8 }).remaining, target.dodge / 144, 4);
  const retained = received(target, { magical: 1 }, null, false, true) * (1 - target.alteration);
  const active = 1 - target.cancel;
  const fire = .042030371441041305;
  pool.damage += active * (dotLoss(effects, retained) + fire * dotLoss(runs, retained));
  pool.wear += active * (effects.reduce((sum,[amount, freq]) => sum + amount * freq, 0) + fire);
  return lifetime(target, pool).time;
}

// Limit execution credit to missing damage at each eligible remaining HP.
// The frozen targets have at most 300 HP.
function executeGain(execution, target, impact, sources, attack) {
  const { flags, range, view, nature } = attack;
  const threshold = Math.floor(target.hp * execution.threshold.percent / 100);
  if (threshold <= impact) return 0;
  const enhanced = calculateImpactDefenseInput(sources, flags, 0, Math.ceil(execution.damage.value), range);
  const extra = received(target, enhanced.sources, view, nature.isInert) - impact;
  let amount = 0;
  for (let hp = impact + 1; hp <= threshold; hp++) amount += Math.max(0, Math.min(hp - impact, extra));
  return amount * execution.chance.percent / (100 * target.hp);
}

function addHit(pool, target, attack, base, frequency, critical) {
  if (!frequency || !total(base)) return;
  const { nature, flags, view, range, drain, execution } = attack;
  let sources = base;
  if (critical) {
    const plan = criticalNaturePlan(nature, total(base), critical, base);
    sources = Object.fromEntries(DAMAGE_SOURCE_KEYS.map(key => [key, (base[key] || 0) + plan.immediate[key]]));
    if (plan.burn) {
      pool.damage += frequency * Math.round(received(target, { magical: plan.burn }, view, false, true));
      pool.wear += frequency * plan.burn;
    }
  }
  const hit = calculateImpactDefenseInput(sources, flags, 0, 0, range);
  const hp = received(target, hit.sources, view, nature.isInert);
  pool.damage += frequency * hp;
  if (drain && hp) pool.drain += frequency * drain(hp);
  if (execution?.active) pool.damage += frequency * executeGain(execution, target, hp, sources, attack);
  if (!target.armor) return;
  const barrier = calculateImpactDefenseInput(sources, flags, Infinity, 0, range);
  pool.wear += frequency * barrier.absorbed;
  if (total(barrier.sources)) {
    const pass = received(target, barrier.sources, view, nature.isInert);
    pool.bypass += frequency * pass;
    if (drain && pass) pool.armoredDrain += frequency * drain(pass);
  }
}

function outgoing(target, attacks) {
  const pool = { damage: 0, wear: 0, bypass: 0, drain: 0, armoredDrain: 0 };
  const dodge = calculateDodgePercent(target.stats.dodge) / 100;
  for (const attack of attacks) {
    const { view, flags, hits, dots, critChance, bonus, precision } = attack;
    if (dots.length) {
      const retained = received(target, { magical: 1 }, view, false, true);
      pool.damage += dotLoss(dots, retained);
      for (const [amount, frequency] of dots) pool.wear += amount * frequency;
    }
    for (const [sources, frequency] of hits) {
      const resolve = (weight, critical) => {
        if (!weight) return;
        const aim = precision + (flags.isPurePhysical ? critical / 10 : 0);
        const miss = flags.canBeDodged ? dodge * (1 - calculatePrecisionPercent(aim) / 100) : 0;
        addHit(pool, target, attack, sources, weight * (1 - miss), critical);
        if (miss) addHit(pool, target, attack, splitDodgeDamageSources(sources).remaining, weight * miss, critical);
      };
      resolve(frequency * (1 - critChance), 0);
      resolve(frequency * critChance, bonus);
    }
  }
  const { fraction } = lifetime(target, pool);
  return (1 - fraction) * (pool.damage + pool.drain) + fraction * (pool.wear + pool.bypass + pool.armoredDrain);
}

export function evaluateOpposition(actions, rotation, survival, runs) {
  const { taux: weight, attaque, defense } = POWER_BAREME.adversaires;
  if (!weight || (!rotation?.damage && !survival)) return null;
  let neutral = rotation?.damage || 0;
  const attacks = [];
  if (neutral) actions.forEach(({ opponent }, index) => {
    const row = rotation.contributions[index];
    if (!opponent || !row.damage) return;
    if (opponent.drain) neutral += row.healing;
    const { sources, direct } = opponent;
    const casts = row.count * 1000 / rotation.durationMs;
    const hits = [];
    if (row.damage > row.periodic) {
      hits.push([sources, casts * (1 - direct.brokenChance)]);
      if (direct.expectedProcs) hits.push([buildScaledDamageSources(sources, direct.secondImpact),
        casts * direct.expectedProcs / direct.projectedCycles]);
    }
    attacks.push({ ...opponent, hits, critChance: direct.critChance });
  });
  const effective = attacks.length ? defenders.reduce((sum, target) => sum + outgoing(target, attacks), 0) / defenders.length : 0;
  const previous = survival ? survival.effectiveHp - survival.alreadyPriced : 0;
  const duration = survival ? incoming(survival.targetProfile, runs) - survival.alreadyPriced : 0;
  const capacity = Number.isFinite(duration) ? duration : previous / defense;
  const offense = weight * POWER_BAREME.rotation.power_par_pv_seconde * (attaque * effective - neutral);
  const protection = weight * POWER_BAREME.survie.power_par_pv_effectif * (defense * capacity - previous);
  return { weight, neutral, effective, previous, capacity, offense, protection, adjustment: offense + protection };
}
