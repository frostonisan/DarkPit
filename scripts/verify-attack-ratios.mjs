import assert from 'node:assert/strict';
import { installEntityTestEnvironment } from './entity-test-environment.mjs';

await installEntityTestEnvironment();
const { initializeAttackPowerRatios, getAttackPowerRatios, isAttackSublime, ensureEntityAttackInstances, readAttackDefinitionsForEntity, updateEntityAttackDefinition, applyEntityAttackModifier } = await import("../docs/js/combat/attackResolution.js");
const { allAttackDetails: catalog } = await import('../docs/js/data/attackList.js');
const { resetEntityAttackEssences } = await import("../docs/js/items/essenceInventory.js");

const complete = (nature, fields = {}) => {
  const attack = { attacknature: [nature].flat(), ...fields };
  initializeAttackPowerRatios(attack);
  return getAttackPowerRatios(attack);
};
const ratios = (physical, magical, piercing) => ({ physical, magical, piercing });
for (const [nature, expected] of [
  ['physicalDamage', ratios(1, 0, 0)],
  ['magicalDamage', ratios(0, 1, 0)],
  ['piercingDamage', ratios(0, 0, 1)],
  ['transpiercingDamage', ratios(0, 0, 1)],
  ['hybridalDamage', ratios(0.5, 0.5, 0)],
  ['physicalPiercingDamage', ratios(0.5, 0, 0.5)],
  ['magicalPiercingDamage', ratios(0, 0.5, 0.5)],
  [['magicalDamage', 'piercingDamage'], ratios(0, 0.5, 0.5)],
]) assert.deepEqual(complete(nature), expected, `Default power sources for ${nature}`);

for (const [label, nature, fields, expected] of [
  ['kinetic missing piercing', 'physicalPiercingDamage', { physicalRatio: 0.3 }, ratios(0.3, 0, 0.7)],
  ['kinetic explicit zero', 'physicalPiercingDamage', { physicalRatio: 0.3, piercingRatio: 0 }, ratios(0.3, 0, 0)],
  ['prism explicit zero and missing', 'hybridalPiercingDamage', { physicalRatio: 0.3, piercingRatio: 0 }, ratios(0.3, 0.7, 0)],
  ['prism over one', 'hybridalPiercingDamage', { physicalRatio: 1.2, piercingRatio: 0.2 }, ratios(1.2, 0, 0.2)],
  ['spectral over one', 'magicalPiercingDamage', { magicalRatio: 1.2 }, ratios(0, 1.2, 0)],
  ['exactly one', 'hybridalPiercingDamage', { physicalRatio: 0.3, magicalRatio: 0.7 }, ratios(0.3, 0.7, 0)],
  ['off-nature source counts in remainder', 'magicalDamage', { piercingRatio: 0.6 }, ratios(0, 0.4, 0.6)],
  ['off-nature only with explicit zero', 'magicalDamage', { piercingRatio: 0.6, magicalRatio: 0 }, ratios(0, 0, 0.6)],
  ['off-nature fills budget', 'magicalDamage', { piercingRatio: 1 }, ratios(0, 0, 1)],
  ['off-nature zero does not fill budget', 'magicalDamage', { piercingRatio: 0 }, ratios(0, 1, 0)],
  ['complete below one', 'hybridalDamage', { physicalRatio: 0.2, magicalRatio: 0.3 }, ratios(0.2, 0.3, 0)],
  ['native zero does not fall back', 'physicalDamage', { physicalRatio: 0 }, ratios(0, 0, 0)],
  ['all explicit zeros', 'hybridalPiercingDamage', { physicalRatio: 0, magicalRatio: 0, piercingRatio: 0 }, ratios(0, 0, 0)],
  ['precision retained', 'physicalPiercingDamage', { physicalRatio: 0.35 }, ratios(0.35, 0, 0.65)],
]) assert.deepEqual(complete(nature, fields), expected, label);

function withRandom(draws, action) {
  const original = Math.random;
  let calls = 0;
  Math.random = () => {
    assert.ok(calls < draws.length, 'Only generation may draw random ratio rounding');
    return draws[calls++];
  };
  try { return action(); } finally { Math.random = original; }
}
const winners = new Set();
for (const draws of [[0, 0], [0, 0.9], [0.9, 0.9]]) {
  const values = withRandom(draws, () => complete('hybridalPiercingDamage'));
  assert.deepEqual(Object.values(values).sort(), [0.3, 0.3, 0.4]);
  winners.add(Object.keys(values).find(key => values[key] === 0.4));
}
assert.equal(winners.size, 3, 'Any constituent may receive the extra tenth');
const precise = withRandom([0], () => complete('hybridalPiercingDamage', { physicalRatio: 0.35 }));
assert.equal(precise.physical, 0.35);
assert.deepEqual([precise.magical, precise.piercing].sort(), [0.32, 0.33]);
withRandom([], () => complete('magicalPiercingDamage'));

for (const invalid of [-1, NaN, Infinity, null, '', '0.3', undefined]) {
  const attack = { attacknature: ['physicalDamage'], physicalRatio: invalid };
  assert.throws(() => initializeAttackPowerRatios(attack), /Ratio invalide/);
  assert.equal(Object.hasOwn(attack, 'magicalRatio'), false, 'Invalid definitions are not partially filled');
}

const originalCatalog = JSON.stringify(catalog);
const auto = { id: 970001, attacks: ['autoAttack'] };
ensureEntityAttackInstances(auto, catalog);
assert.deepEqual(getAttackPowerRatios(auto.attackDetails[0]), ratios(.5, 0, 0));
const nativeRatios = getAttackPowerRatios(auto.attackDetails[0]);
const saved = JSON.stringify(auto);
withRandom([], () => {
  updateEntityAttackDefinition(auto, 'autoAttack', { essenceSlots: [{ color: 'yellow', kind: 'open' }] });
  assert.deepEqual(auto.attackDetails[0].attacknature, ['piercingDamage']);
  assert.deepEqual(getAttackPowerRatios(auto.attackDetails[0]), nativeRatios);
  updateEntityAttackDefinition(auto, 'autoAttack', { essenceSlots: [{ color: 'blue', kind: 'open' }] });
  assert.deepEqual(getAttackPowerRatios(auto.currentAttack), nativeRatios);
  applyEntityAttackModifier(auto, 'autoAttack', { essences: ['red'] }, [], { sourceId: 'test-nature' });
  assert.deepEqual(getAttackPowerRatios(readAttackDefinitionsForEntity(auto)[0]), nativeRatios);
  const loaded = JSON.parse(saved);
  ensureEntityAttackInstances(loaded, catalog);
  assert.deepEqual(getAttackPowerRatios(loaded.currentAttack), nativeRatios);
  resetEntityAttackEssences(auto);
  ensureEntityAttackInstances(auto, catalog);
  assert.deepEqual(getAttackPowerRatios(auto.currentAttack), nativeRatios);
});

const prismTemplate = { functionName: 'prism', combatFunction: 'Attaquant', attackTarget: ['enemy'],
  attackRange: ['melee'], attacknature: ['hybridalPiercingDamage'] };
const prism = { id: 970002, attacks: ['prism'] };
withRandom([0, 0], () => ensureEntityAttackInstances(prism, [prismTemplate]));
const frozenRatios = getAttackPowerRatios(prism.currentAttack);
withRandom([], () => {
  for (let pass = 0; pass < 5; pass++) {
    readAttackDefinitionsForEntity(prism);
    ensureEntityAttackInstances(prism);
    assert.deepEqual(getAttackPowerRatios(prism.currentAttack), frozenRatios);
  }
  const copy = { ...JSON.parse(JSON.stringify(prism)), id: 970003 };
  ensureEntityAttackInstances(copy);
  assert.deepEqual(getAttackPowerRatios(copy.currentAttack), frozenRatios, 'A copied instance retains its generated ratios');
  assert.deepEqual(getAttackPowerRatios(prism.nativeAttacks[0]), frozenRatios);
});
assert.equal(Object.hasOwn(prismTemplate, 'physicalRatio'), false, 'Generation does not modify catalog templates');
assert.equal(JSON.stringify(catalog), originalCatalog);
assert.deepEqual(getAttackPowerRatios({ attacknature: ['physicalDamage'] }), ratios(0, 0, 0),
  'Runtime reading never derives ratios from the current nature');
for (const [nature, physical, magical, piercing] of [
  ['physicalDamage', 0.3, 0, 0],
  ['magicalDamage', 0, 1.2, 0],
  ['piercingDamage', 0, 0, 1],
  ['transpiercingDamage', 0, 0, 0.5],
  ['hybridalDamage', 0.3, 0.8, 0],
  ['physicalPiercingDamage', 0.3, 0, 0.7],
  ['magicalPiercingDamage', 0, 0.8, 0.2],
  [['magicalDamage', 'piercingDamage'], 0, 1.2, 0.2],
  ['hybridalPiercingDamage', 0.3, 0.3, 0.4],
]) {
  const attack = { attacknature: [nature].flat(), physicalRatio: physical, magicalRatio: magical, piercingRatio: piercing };
  const snapshot = JSON.stringify(attack);
  assert.equal(isAttackSublime(attack), true, `Matching sources qualify as sublime: ${nature}`);
  assert.equal(JSON.stringify(attack), snapshot, 'Sublime classification does not mutate the attack');
}
const spectral = { attacknature: ['magicalPiercingDamage'], physicalRatio: 0, magicalRatio: 0.8, piercingRatio: 0.2 };
assert.equal(isAttackSublime({ ...spectral, physicalRatio: 0.1 }), false, 'An extra source disqualifies sublime');
assert.equal(isAttackSublime({ ...spectral, piercingRatio: 0 }), false, 'A missing constituent disqualifies sublime');
assert.equal(isAttackSublime({ ...spectral, magicalRatio: 0, piercingRatio: 0 }), false, 'Zero ratios never qualify');
assert.equal(isAttackSublime({ attacknature: ['magicalDamage'] }), false, 'No runtime ratio inference for sublime');
assert.equal(isAttackSublime({ ...spectral, essenceSlots: [] }), false, 'No active nature never qualifies');
assert.equal(isAttackSublime({ ...spectral, essences: ['red'] }), false, 'Current essence nature overrides the original nature');
assert.equal(isAttackSublime({ ...spectral, essences: ['blue', 'blue', 'yellow'] }), true,
  'Essence proportions do not need to match ratio proportions');
const { calculateAttackDamagePreview, getAttackAppliedStats, calculateDirectAttackDps } = await import('../docs/js/combat/statCalculations.js');
const { syncEntityArmorLayers, consumeEntityArmor, grantEntityExternalArmor } = await import('../docs/js/items/armor.js');
const { entityBattleBooste } = await import('../docs/js/entities/rules.js');
const { renderAttackDamagePreview } = await import('../docs/js/data/helpers.js');
const { defaultEffect, previewAttackEffects } = await import('../docs/js/combat/effectParameters.js');

const expected = [
  [0,0,0], [.5,0,0], [0,.5,0], [0,0,.5], [0,0,0], [0,0,0], [0,0,0], [0,1,0], [0,1,0], [0,.5,0],
  [.75,0,0], [0,1,0], [0,0,1.5], [.4,0,0], [0,.75,0], [0,0,0], [0,0,0], [0,0,0],
  ...Array(7).fill([.5,.5,0]),
];
assert.deepEqual(catalog.map(attack => Object.values(getAttackPowerRatios(attack))), expected);
assert.equal(new Set(catalog.map(a => a.attackId)).size, catalog.length);
assert.equal(new Set(catalog.map(a => a.functionName)).size, catalog.length);

const archer = { id: 970012, attacks: ['deadshot'], stats: { physicalDamage: 100, magicalDamage: 80, piercingDamage: 40 } };
ensureEntityAttackInstances(archer, catalog);
const shot = archer.currentAttack;
assert.deepEqual(shot.attacknature, ['piercingDamage']);
assert.deepEqual(shot.essenceSlots.map(slot => slot.color), ['yellow']);
assert.deepEqual(shot.ratio, { piercingDamage: 1.5 });
assert.deepEqual([shot.preparationTime, shot.executionTime, shot.recoveryTime, shot.cooldown], [16000, 500, 1000, 4000]);
assert.equal(shot.baseDamage, 20);
assert.equal(calculateAttackDamagePreview(archer, shot).sources.piercingDamage, 80);
archer.stats.piercingDamage = 0;
assert.equal(calculateAttackDamagePreview(archer, shot).totalDamage, 20);
archer.stats.piercingDamage = 20;
updateEntityAttackDefinition(archer, 'deadshot', { essenceSlots: [{ color: 'blue', kind: 'open' }] });
assert.equal(calculateAttackDamagePreview(archer, archer.attackDetails[0]).sources.magical, 50);
assert.deepEqual(archer.attackDetails[0].projectileSprite, shot.projectileSprite);

const biter = { id: 970013, attacks: ['morsure-goulue'], stats: { physicalDamage: 100, magicalDamage: 20 } };
ensureEntityAttackInstances(biter, catalog);
const morsure = biter.currentAttack;
assert.deepEqual(morsure.attacknature, ['hybridalDamage']);
assert.deepEqual(morsure.ratio, { physicalDamage: 0.4 });
assert.equal(morsure.baseDamage, 0);
assert.deepEqual([morsure.preparationTime, morsure.executionTime, morsure.recoveryTime, morsure.cooldown], [2500, 3000, 1000, 500]);
assert.equal(calculateAttackDamagePreview(biter, morsure).sources.hybridalDamage, 40);
biter.stats.magicalDamage = 100;
assert.equal(calculateAttackDamagePreview(biter, morsure).sources.hybridalDamage, 48, 'Balanced powers still grant hybrid resonance');
biter.stats.physicalDamage = 0;
assert.equal(calculateAttackDamagePreview(biter, morsure).totalDamage, 0, 'Magic alone does not deal bite damage');
assert.deepEqual(morsure.selfEffects, ['lifesteal']);
assert.equal(morsure.resolvedSelfEffects[0].effectMagicalRatio, 0.1);
assert.equal(previewAttackEffects(morsure, biter, true)[0].effectMagicalRatio, 0.1);
assert.equal(defaultEffect('lifesteal', biter).effectMagicalRatio, 0.5, 'The bite leaves the generic lifesteal ratio intact');

const sneezer = { id: 970006, attacks: ['sneeze'], stats: { physicalDamage: 100, magicalDamage: 80, piercingDamage: 60 } };
ensureEntityAttackInstances(sneezer, catalog);
const [sneeze] = sneezer.attackDetails;
assert.deepEqual(sneeze.attacknature, ['inerte']);
assert.deepEqual(sneeze.essenceSlots.map(slot => slot.color), [null]);
assert.equal(sneeze.baseDamage, 5);
assert.deepEqual(sneeze.ratio, { charge: 1 });
for (const [charge, damage] of [[0, 5], [2, 6], [5, 8], [10, 12]]) {
  sneezer.stats.charge = charge;
  assert.equal(calculateAttackDamagePreview(sneezer, sneeze).totalDamage, damage,
    'Inert energy loss applies only to current Charge, not to the five base damage');
}
updateEntityAttackDefinition(sneezer, 'sneeze', { essenceSlots: [{ color: 'blue', kind: 'open' }] });
assert.equal(calculateAttackDamagePreview(sneezer, sneezer.attackDetails[0]).sources.magical, 15);

const trio = { id: 970005, attacks: ['autoAttack', 'impulsion', 'piqure'] };
ensureEntityAttackInstances(trio, catalog);
assert.equal(trio.attackDetails.length, 3);
assert.deepEqual(trio.attackDetails.map(attack => attack.attackAsset), [
  './media/assets/spells/auto-attack', './media/assets/spells/impulsion', './media/assets/spells/piqure',
]);
for (const [index, [id, power, color, output, phases]] of [
  ['a1', 'physicalDamage', 'red', 'physical', [1100, 1100, 1800]],
  ['a15', 'magicalDamage', 'blue', 'magical', [1800, 1100, 1100]],
  ['a16', 'piercingDamage', 'yellow', 'piercingDamage', [1600, 800, 1600]],
].entries()) {
  const attack = trio.attackDetails[index];
  assert.equal(attack.attackId, id);
  assert.deepEqual(attack.attacknature, [power]);
  assert.deepEqual(attack.essenceSlots.map(slot => slot.color), [color]);
  assert.deepEqual(attack.ratio, { [power]: .5 });
  assert.equal(attack.baseDamage, 5);
  assert.deepEqual(attack.attackRange, ['melee']);
  assert.deepEqual(attack.attackTarget, ['enemy']);
  assert.deepEqual(attack.effets, ['none']);
  assert.equal(isAttackSublime(attack), true);
  assert.deepEqual([attack.preparationTime, attack.executionTime, attack.recoveryTime], phases);
  assert.equal(attack.preparationTime + attack.executionTime + attack.recoveryTime, 4000);
  assert.equal(attack.cooldown, 3000);
  for (const value of [0, 20, 100]) {
    const owner = { stats: { physicalDamage: 80, magicalDamage: 60, piercingDamage: 40, [power]: value } };
    const preview = calculateAttackDamagePreview(owner, attack);
    assert.equal(preview.totalDamage, 5 + value * .5);
    assert.equal(preview.sources[output], preview.totalDamage);
  }
}
updateEntityAttackDefinition(trio, 'impulsion', { essenceSlots: [{ color: 'red', kind: 'open' }] });
const converted = trio.attackDetails[1];
assert.deepEqual(converted.ratio, { magicalDamage: .5 });
assert.equal(calculateAttackDamagePreview({ stats: { physicalDamage: 80, magicalDamage: 20 } }, converted).sources.physical, 15);
assert.deepEqual(trio.attackDetails[2].attacknature, ['piercingDamage']);
for (const ratio of [null, [], { armor: '0.5' }, { armor: NaN }, { armor: Infinity },
  { 'HP.max': 1 }, { constructor: 2 }, { piercingPower: 1, piercingDamage: 2 }]) {
  assert.throws(() => initializeAttackPowerRatios({ ratio }), /Ratio invalide/);
}
const quickOwner = { id: 970007, name: 'Frappe vive', attacks: ['quickAttack'],
  stats: { strength: 10, physicalDamage: 100, magicalDamage: 80, piercingDamage: 40 } };
ensureEntityAttackInstances(quickOwner, catalog);
const quick = quickOwner.currentAttack;
const quickPreview = () => calculateAttackDamagePreview(quickOwner, quick);
assert.equal(quick.displayName, 'Frappe vive');
assert.equal(quick.baseDamage, 3);
assert.deepEqual(quick.ratio, { strength: .3 });
assert.deepEqual(quick.attacknature, ['piercingDamage']);
assert.deepEqual(quick.essenceSlots.map(slot => slot.color), ['yellow']);
assert.deepEqual([quick.preparationTime, quick.executionTime, quick.recoveryTime, quick.cooldown], [500, 500, 500, 3000]);
assert.equal(isAttackSublime(quick), false);
assert.equal(quickPreview().totalDamage, 6);
assert.equal(quickPreview().sources.piercingDamage, 6);
const strengthBoost = entityBattleBooste(quickOwner, { stat: 'strength', value: 10 });
assert.equal(quickPreview().sources.piercingDamage, 9, 'Frappe vive reads current Strength, independently of attack powers');
strengthBoost.remove();
assert.equal(quickPreview().sources.piercingDamage, 6);
assert.match(renderAttackDamagePreview(quickPreview()), /data-power-source="strength"/);

const crawler = { id: 970008, name: 'Asticoterie', attacks: ['asticoterie'],
  stats: { strength: 0, physicalDamage: 100, magicalDamage: 80, piercingDamage: 40 } };
ensureEntityAttackInstances(crawler, catalog);
const bite = crawler.currentAttack;
assert.deepEqual(bite.attacknature, ['physicalDamage']);
assert.deepEqual(bite.essenceSlots.map(slot => slot.color), ['red']);
assert.equal(bite.baseDamage, 1);
assert.deepEqual(bite.ratio, {});
assert.deepEqual([bite.preparationTime, bite.executionTime, bite.recoveryTime, bite.cooldown], [1000, 3000, 2000, 5000]);
assert.deepEqual(bite.effets, ['immobilisation']);
const rootDuration = () => previewAttackEffects(bite, crawler)[0].effectDuration;
for (const [strength, seconds] of [[0, 3], [1, 3.05], [8, 3.4], [20, 4], [100, 8]]) {
  crawler.stats.strength = strength;
  assert.equal(rootDuration(), seconds);
  const damage = calculateAttackDamagePreview(crawler, bite);
  assert.equal(damage.totalDamage, 1);
  assert.equal(damage.sources.physical, 1);
}
const bonus = entityBattleBooste(crawler, { stat: 'strength', value: 10 });
assert.equal(rootDuration(), 8.5);
bonus.remove();
assert.equal(rootDuration(), 8);
assert.equal(defaultEffect('immobilisation', crawler).effectDuration, 5, 'The duration override belongs only to Asticoterie');

const pyromancer = { id: 970014, attacks: ['boulassefeu', 'incineration'], stats: { magicalDamage: 40 } };
ensureEntityAttackInstances(pyromancer, catalog);
const [fireball, incineration] = pyromancer.attackDetails;
assert.deepEqual(fireball.attacknature, ['magicalDamage']);
assert.deepEqual(fireball.attackRange, ['range']);
assert.deepEqual(fireball.ratio, { magicalDamage: 0.75 });
assert.deepEqual([fireball.preparationTime, fireball.executionTime, fireball.recoveryTime, fireball.cooldown], [4000, 2000, 2000, 7000]);
const { impactBurnDamage } = await import('../docs/js/combat/effectRules.js');
const [impactBurn] = previewAttackEffects(fireball, pyromancer);
assert.deepEqual([impactBurn.effectName, impactBurn.effectImpactPercent, impactBurn.effectDuration], ['brulure', 5, 3]);
for (const [pm, raw, extra] of [[0, 10, 1], [20, 25, 1], [40, 40, 2], [100, 85, 4]]) {
  pyromancer.stats.magicalDamage = pm;
  assert.equal(calculateAttackDamagePreview(pyromancer, fireball).sources.magical, raw);
  assert.equal(impactBurnDamage(impactBurn, raw), extra);
}
const [collective] = previewAttackEffects(incineration, pyromancer);
assert.deepEqual([collective.effectImpactPercent, collective.effectDuration, collective.effectDot, collective.effectStack], [0, 5, 5, 5]);

const poisoner = { id: 970009, name: 'Venin', attacks: ['venin'],
  stats: { intelligence: 0, physicalDamage: 100, magicalDamage: 20, piercingDamage: 40 } };
ensureEntityAttackInstances(poisoner, catalog);
const venin = poisoner.currentAttack;
assert.deepEqual(venin.attackRange, ['range']);
assert.deepEqual(venin.attacknature, ['magicalDamage']);
assert.deepEqual(venin.essenceSlots.map(slot => slot.color), ['blue']);
assert.deepEqual([venin.preparationTime, venin.executionTime, venin.recoveryTime, venin.cooldown], [4000, 2000, 3000, 5000]);
assert.equal(venin.baseDamage, 0);
assert.deepEqual(venin.ratio, {});
assert.deepEqual(venin.effets, ['poison']);
const venomEffect = () => previewAttackEffects(venin, poisoner)[0];
for (const [intelligence, seconds] of [[0, 10], [10, 7], [12, 6.4], [20, 4], [29, 1.3], [30, 1], [31, 1], [100, 1]]) {
  poisoner.stats.intelligence = intelligence;
  assert.equal(calculateAttackDamagePreview(poisoner, venin).totalDamage, 0);
  const effect = venomEffect();
  assert.ok(Math.abs(effect.effectDuration - seconds) < 1e-9, `Venin duration at ${intelligence} Intelligence`);
  assert.equal(effect.effectTickInterval, 1);
  assert.equal(effect.effectDot, 7);
  assert.equal(effect.effectPhysicalRatio, 0);
  assert.equal(effect.effectMagicalRatio, .5);
}
poisoner.stats.intelligence = 20;
const intellectBoost = entityBattleBooste(poisoner, { stat: 'intelligence', value: 15 });
assert.equal(venomEffect().effectDuration, 1);
intellectBoost.remove();
assert.equal(venomEffect().effectDuration, 4);
const ordinaryPoison = defaultEffect('poison', poisoner);
assert.deepEqual([ordinaryPoison.effectDuration, ordinaryPoison.effectDot, ordinaryPoison.effectPhysicalRatio], [5, 15, 1]);
assert.equal(previewAttackEffects({ effets: ['poison'], effectOverrides: { poison: { effectDuration: 0 } } }, poisoner)[0].effectDuration, 0);

const mystic = { id: 970010, name: 'Mystique éteint', attacks: ['resurrection'], stats: { magicalDamage: 25, intelligence: 14 } };
ensureEntityAttackInstances(mystic, catalog);
const resurrection = mystic.currentAttack;
assert.deepEqual(resurrection.attackTarget, ['ally']);
assert.deepEqual(resurrection.deadTarget, ['yes']);
assert.deepEqual(resurrection.attackRange, ['range']);
assert.deepEqual(resurrection.attacknature, ['magicalDamage']);
assert.deepEqual(resurrection.effets, ['rez']);
assert.equal(resurrection.baseDamage, 10);
assert.deepEqual(resurrection.ratio, { magicalDamage: .5 });
assert.deepEqual([resurrection.preparationTime, resurrection.executionTime, resurrection.recoveryTime, resurrection.cooldown],
  [5000, 2000, 3000, 20000]);
const resurrectionHP = () => calculateAttackDamagePreview(mystic, resurrection).totalDamage;
assert.equal(resurrectionHP(), 23, 'Mystique éteint has 26 effective magical power');
const powerBoost = entityBattleBooste(mystic, { stat: 'magicalDamage', value: 10 });
assert.equal(resurrectionHP(), 28);
powerBoost.remove();
assert.equal(resurrectionHP(), 23);
mystic.stats.magicalDamage = 0;
assert.equal(resurrectionHP(), 10);

const thrower = { id: 970011, name: 'Lance-Jarret', attacks: ['lancedejarret'], stats: { physicalDamage: 22, strength: 10 } };
ensureEntityAttackInstances(thrower, catalog);
const jarret = thrower.currentAttack;
assert.equal(jarret.baseDamage, 10);
assert.deepEqual(jarret.ratio, { physicalDamage: .75 });
assert.deepEqual([jarret.preparationTime, jarret.executionTime, jarret.recoveryTime, jarret.cooldown],
  [3000, 2000, 4000, 6000]);
const jarretPower = () => calculateAttackDamagePreview(thrower, jarret).totalDamage;
assert.equal(jarretPower(), 27, 'Lance-Jarret uses 23 effective physical power');
const physicalBoost = entityBattleBooste(thrower, { stat: 'physicalDamage', value: 4 });
assert.equal(jarretPower(), 30);
physicalBoost.remove();
assert.equal(jarretPower(), 27);
thrower.stats.physicalDamage = 0;
assert.equal(jarretPower(), 10);
const { getRangePenaltyDetails } = await import('../docs/js/combat/statCalculations.js');
assert.equal(getRangePenaltyDetails(thrower, jarret).penalty, 0);
assert.equal(getRangePenaltyDetails(thrower, { ...jarret, effets: ['none'], attackTarget: ['enemy'] }).penalty, 0,
  'Pure physical projectiles ignore range');
const mixedJarret = { ...jarret, essenceSlots: [{color:'red'}, {color:'yellow'}] };
assert.equal(getRangePenaltyDetails(thrower, mixedJarret).penalty, 0, 'Mixed consumables still ignore range');
assert.equal(getRangePenaltyDetails(thrower, { ...mixedJarret, effets: ['none'], attackTarget: ['enemy'] }).penalty, 30,
  'An ordinary kinetic projectile keeps the range penalty at the same flight time');

const actor = { id: 970004, name: 'Test', attacks: ['quickAttack'], stuff: { slot1: ['e123'] },
  stats: { HP: { current: 60, max: 120 }, armor: { current: 20, max: 20 }, weight: 10,
    physicalDamage: 100, magicalDamage: 80, piercingDamage: 40, speed: 1000, futureStat: 5 } };
ensureEntityAttackInstances(actor, catalog);
const patch = ratio => updateEntityAttackDefinition(actor, 'quickAttack', { ratio }, catalog);
const preview = () => calculateAttackDamagePreview(actor, actor.currentAttack);
updateEntityAttackDefinition(actor, 'quickAttack', {
  baseDamage: 0, ratio: { armor: .5 }, essenceSlots: [{ color: 'red', kind: 'open' }],
}, catalog);
assert.deepEqual(getAttackPowerRatios(actor.currentAttack), ratios(0, 0, 0));
assert.equal(preview().totalDamage, 10, 'No automatic physical remainder');
syncEntityArmorLayers(actor, { equippedItems: [{ equippedId: 'e123',
  Stuffeffets: [{ type: 'stat-buff', stat: 'armor', value: 20 }] }] });
assert.equal(preview().sources.physical, 20, 'Equipment is counted once');
assert.equal(getAttackAppliedStats(actor, actor.currentAttack).find(row => row.key === 'armor').value, 40);
consumeEntityArmor(actor, 34);
assert.equal(preview().totalDamage, 3, 'Only six armor points remain');
assert.equal(calculateDirectAttackDps(actor.currentAttack, actor).directDamage, 3);
grantEntityExternalArmor(actor, 10, 'spell');
assert.equal(preview().totalDamage, 8);
assert.match(renderAttackDamagePreview(preview()), /data-power-source="armor".*16.*0\.5/);
updateEntityAttackDefinition(actor, 'quickAttack', { essenceSlots: [{ color: 'blue', kind: 'open' }] });
assert.equal(preview().sources.magical, 8, 'Essences route the resulting damage without changing the source');
assert.deepEqual(actor.currentAttack.ratio, { armor: .5 });
assert.deepEqual(JSON.parse(JSON.stringify(actor)).attackDetails[0].ratio, { armor: .5 });
patch({ armor: .5, weight: 1, HP: .1, id: 100, missing: 10 });
const flat = entityBattleBooste(actor, { stat: 'weight', value: 2 });
const percent = entityBattleBooste(actor, { stat: 'weight', mode: 'percent', value: 50 });
assert.equal(preview().totalDamage, 8 + 18 + 6, 'Current HP and both modifiers, no entity metadata');
flat.remove(); percent.remove();
assert.equal(preview().totalDamage, 8 + 10 + 6);
patch({ physicalDamage: .25, armor: .5, weight: -.2 });
assert.equal(preview().sources.magical, 25 + 8 - 2);
assert.equal(isAttackSublime({ attacknature: ['physicalDamage'], ratio: actor.currentAttack.ratio }), false);
patch({ futureStat: 1.5, weight: .05 });
assert.equal(preview().totalDamage, 8, 'Round after summing arbitrary stats');
patch({ armor: -1 });
assert.equal(preview().totalDamage, 0);
patch({});
assert.equal(preview().totalDamage, 0);
patch({ armor: .5 });
updateEntityAttackDefinition(actor, 'quickAttack', { essenceSlots: [] });
assert.equal(preview().totalDamage, 5, 'Inert reduction applied exactly once');
updateEntityAttackDefinition(actor, 'quickAttack', { baseDamage: 5 });
assert.equal(preview().totalDamage, 10, 'Only ratios lose energy on an inert attack');
assert.equal(preview().details.powerSources.baseDamage, 5);
assert.match(renderAttackDamagePreview(preview()), /data-power-source="baseDamage".*5 de base/);
grantEntityExternalArmor(actor, 24, 'spell');
updateEntityAttackDefinition(actor, 'quickAttack', { essenceSlots: [{ color: 'blue', kind: 'open' }] });
assert.equal(preview().sources.magical, 25);
updateEntityAttackDefinition(actor, 'quickAttack', { essenceSlots: [{ color: 'red', kind: 'open' }] });
assert.equal(preview().sources.physical, 25);
assert.equal(calculateDirectAttackDps(actor.currentAttack, actor).directDamage, 25);
patch({});
assert.equal(preview().totalDamage, 5, 'No implicit native power for a flat attack');
assert.deepEqual(complete('physicalDamage', { baseDamage: 5 }), ratios(0, 0, 0));
for (const baseDamage of [NaN, Infinity, -1, null, '5']) {
  assert.throws(() => initializeAttackPowerRatios({ baseDamage }), /Dégâts de base invalides/);
}
assert.equal(JSON.stringify(catalog), originalCatalog);
console.log('PASS: attack ratios, generation, live reserves, equipment, boosts, DPS, display, essences and ownership');
