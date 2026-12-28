import assert from 'node:assert/strict';
import { POWER_BAREME as B, evaluatePowerEffects, evaluateEntityPower, evaluateItemPower, evaluateItemTariff,
  setPowerCombatActive, getPowerBreakdownLines, finishPower } from '../docs/js/procedural/proc-bareme.js';
import { evaluatePowerEffect, evaluateAttackComponents } from '../docs/js/procedural/powerAttack.js';

const value = (stat, q) => evaluatePowerEffects([{ stat, value: q }]);
const example = { baseStats: { physicalDamage: 10, physicalDamagePlus: 4, vigueur: 5 },
  modifierStats: { durable: { level: { physicalDamage: 5 }, derived: { physicalDamage: 900 }, stuff: { physicalDamage: 999 } } },
  stats: { physicalDamage: 1919 }, battleBoosts: { physicalDamage: [{ value: 1000 }] } };
const before = JSON.stringify(example);
assert.equal(evaluateEntityPower(example).score, 380);
assert.equal(JSON.stringify(example), before);
assert.deepEqual(evaluateEntityPower(example).details.map(row => row.score), [125, 105, 150]);
assert.ok(getPowerBreakdownLines(evaluateEntityPower(example)).some(line => line.includes('100 + 5 × 10')));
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
assert.equal(evaluatePowerEffects([{ stat: 'strength', value: 2, mode: 'percent' }]).score, 300);
assert.equal(value('attackPreparationReduc', 2).score, 60);
assert.equal(value('weight', -5).score, 250);
assert.equal(evaluateEntityPower({ baseStats: { speed: 1000 } }).score, 0);
assert.equal(evaluateEntityPower({ baseStats: { speed: 1000 / 1.02 } }).score, 8);
const crystal = (key, amount) => ({ itemType: ['permanent'], effets: ['itemPermanentStat'], permanentStat: { key, amount } });
assert.equal(evaluateItemPower(crystal('speed', 2)).score, 8);
assert.equal(evaluateItemPower(crystal('weight', 5)).score, 250);
assert.equal(evaluateItemPower(crystal('vigueur', 5)).score, 150);
const armor = { itemId: 'one', itemType: ['stuff'], Stuffeffets: [{ type: 'stat-buff', stat: 'armor', value: 80 }], armorReserve: { current: 0, max: 80 } };
assert.equal(evaluateItemPower(armor).score, 1100);
armor.armorReserve.current = 80;
assert.equal(evaluateItemPower(armor).score, 1100);
assert.equal(evaluateEntityPower(example, { equipment: [armor, armor] }).score, 1480);
const dagger = { ...armor, serial: 'i13', Stuffeffets: [{ type: 'stat-buff', stat: 'physicalDamage', value: 5 }] };
const ring = { ...dagger, Stuffeffets: [{ type: 'stat-buff', stat: 'physicalResistance', value: 5 }] };
assert.equal(evaluateItemTariff(dagger).score, 225);
assert.equal(evaluateItemPower(dagger).score, 233);
assert.equal(evaluateItemPower(ring).score, 203, 'Actual effects take priority over a stale serial');
assert.equal(evaluateItemPower(armor).equipmentProfiles, 0, 'Unlisted mix uses the raw tariff');
const unarmed = evaluateEntityPower(example, { equipment: [dagger] });
assert.equal(unarmed.score, 380 + 225, 'No average damage bonus on a wearer without attacks');
// The intrinsic part stays independent of spent pools, equipment and combat buffs.
const defenseOf = (entity, options) => evaluateEntityPower(entity, options).details.find(row => row.stat === 'defenseInteraction');
assert.equal(defenseOf(example), undefined);
const immortal = { baseStats: { HP: 101, armor: 20, fadedLife: 1 } };
const defense = defenseOf(immortal);
assert.equal(defense.survival.restored, 51, 'Faded life restores half the max HP rounded up, without armor');
assert.equal(defense.survival.effectiveHp, 172);
assert.equal(defense.survival.tariff, 506);
const equippedDefense = equipment => evaluateEntityPower(immortal, { equipment }).details.find(row => row.stat === 'equipmentDefense');
assert.equal(equippedDefense([armor, armor]).survival.targetProfile.armor, 100, 'One nominal reserve per item id');
assert.equal(equippedDefense([armor, { ...armor, itemId: 'two' }]).survival.targetProfile.armor, 180);
assert.equal(equippedDefense([ring]).survival.targetProfile.stats.physicalResistance, 5);
assert.equal(equippedDefense([{ ...ring, Stuffeffets: [{ stat: 'HP', value: -120 }] }]).survival.targetProfile.hp, 2,
  'One HP plus a one-HP resurrection after a large equipment penalty');
assert.equal(defense.score, Math.round(0.30 * (172 * B.survie.power_par_pv_effectif - 506)));
assert.deepEqual(defenseOf({ ...immortal, stats: { HP: { current: 1, max: 101 }, armor: 0, fadedLife: 0 },
  modifierStats: { durable: { stuff: { armor: 80 } } }, battleBoosts: { armor: [{ value: 999 }] } },
  { equipment: [armor] }), defense);
assert.equal(defenseOf({ ...immortal, modifierStats: { durable: { level: { HP: 50 } } } }).survival.restored, 76);
assert.equal(defenseOf({ baseStats: { HP: 100 }, modifierStats: { durable: { level: { HP: { percent: 10 } } } } })
  .survival.effectiveHp, 110);
const shell = defenseOf({ baseStats: { HP: 10, armor: 1000 } }).survival;
assert.deepEqual([shell.physicalHp, shell.magicalHp, shell.piercingHp], [1010, 1010, 100],
  'Armor bypass can kill before armor runs out');
const agile = defenseOf({ baseStats: { HP: 100, dodge: 2 } }).survival;
assert.ok(agile.physicalHp > 100 && agile.physicalHp === agile.piercingHp);
assert.equal(agile.magicalHp, 100);
const resistant = defenseOf({ baseStats: { HP: 100, physicalResistance: 20 } }).survival;
assert.ok(resistant.physicalHp > 100 && resistant.piercingHp < 100);
assert.equal(resistant.magicalHp, 100);
assert.equal(resistant.effectiveHp, (resistant.physicalHp + resistant.magicalHp + resistant.piercingHp) / 3);
const gear = stat => ({ itemType: ['stuff'], Stuffeffets: [{ type: 'stat-buff', stat, value: 1 }] });
assert.equal(evaluateItemPower(gear('vigueur')).score, 260);
assert.equal(evaluateEntityPower(example, { equipment: [gear('vigueur')] }).score, 640);
const movement = value => evaluateItemPower({ itemType: ['stuff'], Stuffeffets: [{ type: 'stat-buff', stat: 'shift', value }] }).score;
assert.equal(movement({ current: 7, max: 0 }), 178);
assert.equal(movement({ current: 0, max: 3 }), 510);
assert.equal(movement({ current: 7, max: 3 }), 538);
assert.equal(evaluateItemPower({ effets: ['itemRez'], HealAmount: 20 }).score, 270);
assert.equal(evaluateItemPower({ effets: ['itemDamage'], hybridalDamage: 20, physicalDamage: 5 }).score, 25);
assert.equal(evaluateItemPower({ effets: ['itemExtraLife'], ExtraLifeAmount: 1 }).score, 55);
assert.equal(evaluateItemPower({ effets: ['itemResetProgression'] }).score, 80);
assert.equal(evaluateItemPower({ battleSlotBonus: 2, bagSlotBonus: 1 }).score, 30);
assert.equal(value('unknown', 5).eligibleForGeneration, false);
assert.equal(value('unknown', 5).score, 0);
assert.equal(value('__proto__', 5).eligibleForGeneration, false);
assert.equal(evaluatePowerEffects([{ stat: 'vigueur', value: 1 }, { stat: 'vigueur', value: 2, condition: 'night' }]).score, 130);
assert.equal(value('lifesteal', 1).eligibleForGeneration, false);
assert.equal(value('hybridalDamage', 900).score, 0);
const old = B.umbras.bloodFury.deblocage;
try { B.umbras.bloodFury.deblocage = 100; assert.equal(value('bloodFury', 10).score, 500); }
finally { B.umbras.bloodFury.deblocage = old; }
assert.equal(evaluatePowerEffect({ effectName: 'stun', effectDuration: 5 }).score, 200);
assert.equal(evaluatePowerEffect({ effectName: 'stun', effectDuration: 10 }).score, 300);
assert.equal(evaluatePowerEffect({ effectName: 'bonus-physicalDamage', statKey: 'physicalDamage', beneficial: true,
  effectValue: 10, effectDuration: 10, effectModifierMode: 'flat' }, { self: true }).score, 35);

// Sources independent of the owner, maximum pools, signed costs and native size.
assert.equal(Object.keys(B.umbras).length, 27);
for (const [k,v] of [['HP',1],['strength',100],['agility',100],['intelligence',100],['will',100],
  ['eternalLife',3000],['charge',620],['vigueur',110],['robustness',320],['movement',640]]) {
  assert.equal(value(k,1).score,v,k);
}
for (const legacy of ['brutality-old','fracass','rangeAttack','lifesteal']) {
  assert.equal(Object.hasOwn(B.statistiques,legacy), false);
  assert.equal(value(legacy, 10).score, 0);
  assert.equal(value(legacy, 10).eligibleForGeneration, false);
}
assert.equal(value('weight',5).score,-250);
assert.equal(value('HP',{current:5,max:100}).score,100);
assert.equal(evaluateEntityPower({...example,footprint:[[0,0],[1,0],[2,0]]}).score,180);
assert.equal(evaluateEntityPower({...example,sizeInCells:2}).score,280);
assert.equal(evaluateEntityPower({...example,sizeInCells:6,_gigantismBaseSize:1}).score,380);
assert.equal(evaluateEntityPower(example,{equipment:[gear('vigueur'),gear('vigueur')]}).score,900);
assert.equal(evaluateItemPower({itemType:['stuff']}).score,150);
assert.equal(evaluateItemPower({battleSlotBonus:1}).score,0);
assert.equal(evaluatePowerEffect({effectName:'poison',effectDot:999}).score,50);
assert.equal(evaluatePowerEffect({effectName:'brulure',effectStack:5}).score,100);
assert.equal(evaluatePowerEffect({effectName:'lifesteal'}).score,0);
const layered = ['poison','brulure','stun','silence','grab','folie','interruption'];
for (const [index, multiplier] of [1,1.15,1.35,1.60,1.90,2.25,2.65,3.10].entries()) {
  const effects = layered.slice(0,index).map(effectName=>({effectName}));
  const result = evaluateAttackComponents({}, {dps:1.04,effects});
  assert.equal(result.reference.multiplier,multiplier);
  assert.equal(result.score,5*Math.round(result.reference.subtotal*multiplier/5));
  assert.equal(result.details.reduce((s,d)=>s+d.score,0),result.score);
}
const onlyPoison = evaluateAttackComponents({}, {dps:5,directDps:0,effects:[{effectName:'poison'},{effectName:'poison'}]});
assert.equal(onlyPoison.reference.multiplier,1);
assert.equal(onlyPoison.score,400); // 100 + 5 × 50 + 50 for one poison
assert.equal(evaluateAttackComponents({}, {dps:1.24}).score,160);
assert.equal(evaluateAttackComponents({}, {dps:1.248}).score,160); // 162.4, no intermediate rounding
assert.equal(evaluateAttackComponents({isUndodgeable:true}, {dps:1.25}).score,165);
const profanation = evaluateAttackComponents({}, {effects:[{effectName:'summonProfanation'}], summonLevel:5});
assert.equal(profanation.reference.subtotal, 100 + 450 + 5 * 75 + 250 + 250);
assert.equal(profanation.reference.multiplier, 1.35);
assert.equal(profanation.score, 1925);
const resurrection = evaluateAttackComponents({}, {effects:[{effectName:'rez'}], impact:25});
assert.equal(resurrection.reference.multiplier, 1);
assert.equal(resurrection.reference.subtotal, 100 + 1000 + 25 * 2.5);
assert.equal(resurrection.score, 1165);
assert.equal(evaluateAttackComponents({}, {dps:1.25,effects:[{effectName:'deadshotfx'}]}).score,165);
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
assert.equal(evaluateEntityPower(example).score, 380);
console.log(`PASS: additive Power, ${cases} tariff quantities, source isolation, reserves, units, configurable unlocks and combat guard`);
