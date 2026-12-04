import assert from 'node:assert/strict';
import { POWER_BAREME as B, evaluatePowerEffects, evaluateEntityPower, evaluateItemPower,
  setPowerCombatActive, getPowerBreakdownLines, finishPower } from '../docs/js/procedural/proc-bareme.js';
import { evaluatePowerEffect, evaluateAttackComponents } from '../docs/js/procedural/powerAttack.js';

const value = (stat, q) => evaluatePowerEffects([{ stat, value: q }]);
const example = { baseStats: { physicalDamage: 10, physicalDamagePlus: 4, vigueur: 5 },
  modifierStats: { durable: { level: { physicalDamage: 5 }, derived: { physicalDamage: 900 }, stuff: { physicalDamage: 999 } } },
  stats: { physicalDamage: 1919 }, battleBoosts: { physicalDamage: [{ value: 1000 }] } };
const before = JSON.stringify(example);
assert.equal(evaluateEntityPower(example).score, 747);
assert.equal(JSON.stringify(example), before);
assert.deepEqual(evaluateEntityPower(example).details.map(row => row.score), [45, 237, 465]);
assert.ok(getPowerBreakdownLines(evaluateEntityPower(example)).some(line => line.includes('420 + 5 × 9')));
let cases = 0;
for (const [key, tariff] of Object.entries({ ...B.umbras, ...B.statistiques })) {
  if (key === 'speed' || key === 'weight') continue;
  for (const q of [0, 1, 5, 150]) {
    assert.equal(value(key, q).score, Math.round(q ? tariff.deblocage + q * tariff.valeur_par_point : 0), `${key} ${q}`);
    cases++;
  }
  assert.equal(evaluatePowerEffects([{ stat: key, value: 2 }, { stat: key, value: 3 }]).score, value(key, 5).score);
  assert.equal(value(key, -2).score, Math.round(-2 * tariff.valeur_par_point) || 0);
}
assert.equal(evaluatePowerEffects([{ stat: 'strength', value: 2, mode: 'percent' }]).score, 18);
assert.equal(value('attackPreparationReduc', 2).score, 16);
assert.equal(value('weight', -5).score, 10);
assert.equal(evaluateEntityPower({ baseStats: { speed: 1000 } }).score, 0);
assert.equal(evaluateEntityPower({ baseStats: { speed: 1000 / 1.02 } }).score, 8);
const crystal = (key, amount) => ({ itemType: ['permanent'], effets: ['itemPermanentStat'], permanentStat: { key, amount } });
assert.equal(evaluateItemPower(crystal('speed', 2)).score, 8);
assert.equal(evaluateItemPower(crystal('weight', 5)).score, 10);
assert.equal(evaluateItemPower(crystal('vigueur', 5)).score, 465);
const armor = { itemId: 'one', itemType: ['stuff'], Stuffeffets: [{ type: 'stat-buff', stat: 'armor', value: 80 }], armorReserve: { current: 0, max: 80 } };
assert.equal(evaluateItemPower(armor).score, 100);
armor.armorReserve.current = 80;
assert.equal(evaluateItemPower(armor).score, 100);
assert.equal(evaluateEntityPower(example, { equipment: [armor, armor] }).score, 847);
const gear = stat => ({ itemType: ['stuff'], Stuffeffets: [{ type: 'stat-buff', stat, value: 1 }] });
assert.equal(evaluateItemPower(gear('vigueur')).score, 449);
assert.equal(evaluateEntityPower(example, { equipment: [gear('vigueur')] }).score, 1196);
const movement = value => evaluateItemPower({ itemType: ['stuff'], Stuffeffets: [{ type: 'stat-buff', stat: 'shift', value }] }).score;
assert.equal(movement({ current: 7, max: 0 }), 48);
assert.equal(movement({ current: 0, max: 3 }), 44);
assert.equal(movement({ current: 7, max: 3 }), 72);
assert.equal(evaluateItemPower({ effets: ['itemRez'], HealAmount: 20 }).score, 270);
assert.equal(evaluateItemPower({ effets: ['itemDamage'], hybridalDamage: 20, physicalDamage: 5 }).score, 25);
assert.equal(evaluateItemPower({ effets: ['itemExtraLife'], ExtraLifeAmount: 1 }).score, 250);
assert.equal(evaluateItemPower({ effets: ['itemResetProgression'] }).score, 80);
assert.equal(evaluateItemPower({ battleSlotBonus: 2, bagSlotBonus: 1 }).score, 230);
assert.equal(value('unknown', 5).eligibleForGeneration, false);
assert.equal(value('unknown', 5).score, 0);
assert.equal(value('__proto__', 5).eligibleForGeneration, false);
assert.equal(evaluatePowerEffects([{ stat: 'vigueur', value: 1 }, { stat: 'vigueur', value: 2, condition: 'night' }]).score, 447);
assert.equal(value('lifesteal', 1).eligibleForGeneration, false);
assert.equal(value('hybridalDamage', 900).score, 0);
const old = B.umbras.bloodFury.deblocage;
try { B.umbras.bloodFury.deblocage = 100; assert.equal(value('bloodFury', 10).score, 150); }
finally { B.umbras.bloodFury.deblocage = old; }
assert.equal(evaluatePowerEffect({ effectName: 'stun', effectDuration: 5 }).score, 120);
assert.equal(evaluatePowerEffect({ effectName: 'stun', effectDuration: 10 }).score, 220);
assert.equal(evaluatePowerEffect({ effectName: 'bonus-physicalDamage', statKey: 'physicalDamage', beneficial: true,
  effectValue: 10, effectDuration: 10, effectModifierMode: 'flat' }, { self: true }).score, 18);
const rounded = finishPower([{ score: 1.4 }, { score: 1.4 }]);
assert.equal(rounded.score, 3);
assert.equal(rounded.details.reduce((sum, row) => sum + row.score, 0), 3);
setPowerCombatActive(true);
try {
  const trap = new Proxy({}, { get() { throw new Error('Power accessed combat data'); }, ownKeys() { throw new Error('Power iterated combat data'); } });
  assert.equal(evaluateEntityPower(trap).deferred, true);
  assert.equal(evaluateItemPower(trap).score, null);
  assert.equal(evaluatePowerEffects(trap).deferred, true);
  assert.equal(evaluateAttackComponents(trap).deferred, true);
} finally { setPowerCombatActive(false); }
assert.equal(evaluateEntityPower(example).score, 747);
console.log(`PASS: additive Power, ${cases} tariff quantities, source isolation, reserves, units, configurable unlocks and combat guard`);
