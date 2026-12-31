import assert from 'node:assert/strict';
import { readdir, stat } from 'node:fs/promises';
import { portraits } from '../docs/js/rendering/portraits/catalog.js';
import { DEFAULT_DEAD_SPRITE } from '../docs/js/data/entityVisuals.js';
import { installEntityTestEnvironment } from './entity-test-environment.mjs';
await installEntityTestEnvironment();
const { entitesNest, isEntityAvailableInMode } = await import('../docs/js/data/entityNest.js');
const { attackDetails } = await import('../docs/js/data/attackList.js');
const { enrichEntityStats, recomputeEntityStats } = await import('../docs/js/entities/runtime.js');
const { resetEntityAttackEssences } = await import('../docs/js/items/essenceInventory.js');
const { resetDailyMovement, spendMovementCharges } = await import('../docs/js/items/resourceStocks.js');
const { previewAttackEffects } = await import('../docs/js/combat/effectParameters.js');
const { calculateImpactDefenseInput } = await import('../docs/js/combat/vitalRules.js');
const { describeAttackChoices, startAttackCooldown, resetAttackSelectionRuntime } =
  await import('../docs/js/combat/attackResolution.js');
const { calculateEntityPower, calculateAttackPower, calculateAttackDamagePreview, calculateAttackDps, getAttackUmbraAccess,
  calculateProfanationSummonLevel,
  calculateShiftDailyStartingCharges, getEffectiveAttackTimings, calculateRangeRatio } =
  await import('../docs/js/combat/statistics.js');
const { evaluateEntityPower, getProfanationTemplate } = await import('../docs/js/procedural/proc-bareme.js');
const { POWER_BAREME } = await import('../docs/js/data/powerBareme.js');
assert.equal(new Set(entitesNest.map(e => e.serial)).size, entitesNest.length, 'Unique catalogue serials');
assert.equal(new Set(entitesNest.map(e => e.id)).size, entitesNest.length, 'Unique catalogue selection IDs');
assert.ok(entitesNest.every(e => e.id === e.serial), 'Catalogue identity is its serial, before instantiation');

// Dynamic paths escape the static asset scan. Check exact casing even on Windows.
for (const key of ['torche-noire', 'porc-bas-fond', 'lance-jarret', 'mouche-asticoteuse', 'pleureuse-transcandee',
  'escargot-coulissant', 'grouille-doigt', 'precheur-eteint', 'profanateur-engoulmort', 'jeune-salamandron', 'alpha-poulet', 'mimic']) {
  assert.ok(portraits.has(key) && entitesNest.some(entity => entity.class === key), key);
}
const summon = getProfanationTemplate(1);
assert.deepEqual(portraits.get(summon.class)?.sources, [summon.sprite, DEFAULT_DEAD_SPRITE]);
const beacon = portraits.get('baliseur-soin');
assert.deepEqual([beacon.idle, beacon.special, beacon.fps], [130, 150, 25]);
assert.deepEqual([beacon.left, beacon.right, beacon.above, beacon.below], [260, 344, 488, 50]);
assert.equal(beacon.viewBitmap, true);
const mimic = portraits.get('mimic');
assert.deepEqual(mimic.sources, ['./media/entites/mimic/coffre.webp']);
assert.equal(mimic.clip, './media/entites/mimic/eveil.webm');
assert.deepEqual([mimic.idle, mimic.special, mimic.fps], [1, 660, 25]);
assert.deepEqual([mimic.left, mimic.right, mimic.above, mimic.below], [295, 295, 453, 47]);
const domingo = portraits.get('domingo-lacte');
assert.deepEqual(domingo.sources, ['./media/entites/domingo-lacte/sprite.png']);
assert.equal(domingo.clip, './media/entites/domingo-lacte/creme.webm');
assert.deepEqual([domingo.idle, domingo.special, domingo.clipVariant, domingo.fps], [48, [120, 444], 1, 25]);
assert.deepEqual([domingo.left, domingo.right, domingo.above, domingo.below], [480, 480, 450, 90]);
const finger = portraits.get('grouille-doigt');
assert.deepEqual([finger.idle, finger.special, finger.fps], [420, 260, 25]);
assert.deepEqual([finger.idlePages ?? 1, finger.pages, finger.variantPages, finger.viewBitmap], [1, 2, [2], true]);
const fly = portraits.get('mouche-asticoteuse');
assert.equal(fly.continuous, true);
assert.equal(fly.fps, 25);
assert.deepEqual([fly.left, fly.above, fly.right, fly.below], [320, 600, 320, 40]);
const glutton = portraits.get('goinfre-vase');
assert.deepEqual(glutton.sources, ['./media/entites/goinfre-vase/grattage.webp']);
assert.equal(glutton.clip, './media/entites/goinfre-vase/repas.webm');
assert.deepEqual([glutton.idle, glutton.special, glutton.fps], [75, 150, 25]);
assert.deepEqual([glutton.left, glutton.above, glutton.right, glutton.below], [116, 204, 124, 16]);
const salamandron = portraits.get('jeune-salamandron');
assert.deepEqual([salamandron.idle, salamandron.special, salamandron.fps ?? 25], [50, 100, 25]);
assert.deepEqual([salamandron.idlePages ?? 1, salamandron.pages, salamandron.variantPages], [1, 3, [3]]);
assert.deepEqual([salamandron.left, salamandron.above, salamandron.right, salamandron.below], [484, 592, 680, 192]);
assert.equal(salamandron.viewBitmap, true);
const worm = portraits.get('vers-basique');
assert.deepEqual([worm.idle, worm.special, worm.fps ?? 25], [100, 125, 25]);
assert.deepEqual([worm.idlePages ?? 1, worm.pages, worm.variantPages], [1, 2, [2]]);
assert.deepEqual([worm.left, worm.above, worm.right, worm.below, worm.center], [116, 152, 116, 16, -4]);
assert.equal(worm.viewBitmap, true);
const mystic = portraits.get('precheur-eteint');
assert.deepEqual(mystic.sources, ['./media/entites/precheur-eteint/veille.webp']);
assert.equal(mystic.clip, './media/entites/precheur-eteint/ascension.webm');
assert.deepEqual([mystic.idle, mystic.special, mystic.fps], [100, 360, 30]);
assert.deepEqual([mystic.left + mystic.right, mystic.above + mystic.below], [244, 252]);
const prayer = portraits.get('pleureuse-transcandee');
const prayerDir = './media/entites/pleureuse-transcandee/';
assert.deepEqual(prayer.sources, ['habit.webp', 'larmes.webp', 'priere.bin'].map(name => prayerDir + name));
assert.equal(prayer.clip, prayerDir + 'apparition.webm');
assert.deepEqual([prayer.idle, prayer.special, prayer.fps], [176, 384, 30]);
assert.equal((await stat(new URL('../docs/' + prayer.sources[2], import.meta.url))).size,
  31 * 29 * 2 * 5 + 89 * 5 * 2, 'Motion grid and pose coefficients');
const sangogne = portraits.get('sangogne-viperine');
assert.deepEqual(sangogne.sources, ['./media/entites/sangogne-viperine/sprite.png']);
assert.equal(sangogne.fps, 30);
assert.deepEqual([sangogne.left + sangogne.right, sangogne.above + sangogne.below], [1024, 1024]);
assert.deepEqual([sangogne.idle, ...sangogne.special], [120, 150, 162, 72, 96]);
const classes = new Set([...portraits.keys(), ...entitesNest.map(entity => entity.class), 'seller-coquin']);
const folders = await readdir(new URL('../docs/media/entites/', import.meta.url));
for (const key of classes) {
  assert.ok(folders.includes(key), `Missing entity folder: ${key}`);
  const base = `./media/entites/${key}/`;
  const files = await readdir(new URL(`../docs/${base}`, import.meta.url));
  assert.ok(files.includes('sprite.png'), `Missing ${base}sprite.png`);
  if (key !== 'seller-coquin') assert.ok(files.includes('portrait.jpg'), `Missing ${base}portrait.jpg`);
  const spec = portraits.get(key);
  if (spec === fly) assert.deepEqual(files.filter(name => name.endsWith('.webp')), ['animation.webp']);
  if (spec) {
    if (spec.sources) {
      for (const source of spec.clip ? [...spec.sources, spec.clip] : spec.sources) {
        const url = new URL(`../docs/${source}`, import.meta.url);
        assert.ok((await readdir(new URL('.', url))).includes(url.pathname.split('/').pop()), source);
      }
    } else {
      const idlePages = spec.idlePages ?? 1;
      assert.ok(Number.isInteger(idlePages) && idlePages >= 1 && idlePages <= (spec.pages ?? 1), key);
      for (let page = 1; page <= (spec.pages ?? 1); page++) {
        const file = page === 1 ? 'animation.webp' : `animation-${page}.webp`;
        assert.ok(files.includes(file), `Missing ${base}${file}`);
      }
    }
    const renderer = await spec.renderer();
    assert.equal(typeof (renderer.createRenderer ?? renderer.draw), 'function', key);
  }
  const variants = entitesNest.filter(entity => entity.class === key);
  for (const entity of variants) {
    assert.equal(entity.sprite, base + 'sprite.png', `Sprite of ${entity.serial}`);
    assert.equal(entity.portrait, base + 'portrait.jpg', `Portrait of ${entity.serial}`);
  }
}

// The catalogue can be rebalanced. Check the actual sources of Power at every level.
function checkPower(entity, label) {
  const power = calculateEntityPower(entity, { equipment: [] });
  assert.equal(power.version, POWER_BAREME.version, label);
  assert.ok(Number.isSafeInteger(power.score) && power.score > 0, `${label}: positive integer Power`);
  assert.deepEqual(power.fallbacks, [], `${label}: unpriced sources`);
  assert.equal(power.incomplete, false, `${label}: incomplete Power`);
  assert.equal(power.details.reduce((sum, row) => sum + row.score, 0), power.score, `${label}: breakdown total`);

  const prices = entity.attackDetails.map(attack => calculateAttackPower(attack, entity).score);
  const attacks = power.details.filter(row => row.stat === 'ownedAttack');
  // Rounding can hide a fallback to the fixed catalogue profile.
  for (const row of attacks) {
    assert.equal(row.breakdown.pricing, 'porteur', `${label}: ${row.label} uses its owner's stats`);
  }
  assert.deepEqual(attacks.map(row => row.score), prices, `${label}: each owned attack priced once`);
  const attackTotal = prices.reduce((sum, price) => sum + price, 0);
  const count = new Set(entity.attackDetails.filter((_, i) => prices[i] > 0)
    .map(attack => attack.attackKey)).size;
  const diversity = Math.round(attackTotal * Math.max(0, count - 1) * 3 / 100);
  assert.equal(power.details.find(row => row.stat === 'attackDiversity')?.score ?? 0, diversity, label);
  const statsOnly = evaluateEntityPower(entity).score;
  const rotation = power.details.find(row => row.stat === 'rotationInteraction');
  if (rotation) {
    const { damage, healing, losses, tariff, weight, rate } = rotation.rotation;
    assert.equal(weight, 0.30);
    assert.equal(rotation.score, Math.round(weight * ((damage + healing - losses) * rate - tariff)), label);
  }
  const matchup = power.details.find(row => row.stat === 'opponentInteraction');
  assert.equal(matchup.coefficient, 0.30);
  const { offense, protection } = matchup.matchup;
  assert.equal(matchup.score, Math.round(offense + protection), label);
  assert.equal(power.score, statsOnly + attackTotal + diversity
    + (rotation?.score || 0) + matchup.score, `${label}: stats, attacks, diversity, rotation and opponents without equipment`);
  return power.score;
}

function createProfile(template, level) {
  const nativeRandom = Math.random;
  let seed = template.serial * 31 + level;
  Math.random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  try { return enrichEntityStats({ ...structuredClone(template), level }); }
  finally { Math.random = nativeRandom; }
}

const unavailable = [];
const births = new Map([[15, 10], [17, 30], [18, 30], [19, 30], [20, 10], [11, 30], [1, 30], [9, 30], [22116, 50],
  [21, 50], [22, 50], [3521, 50], [716, 50], [666, 70], [10, 70], [12, 90],
  [23, 90], [24, 10], [25, 50], [26, 10], [27, 50], [28, 30], [29, 50]]);
// HP, starting charges, capacity, daily charges, Power and direct impact per attack.
const startingProfiles = new Map([
  [26, [7, 0, 1, 0, 956, [['soin', 5]]]],
  [27, [25, 1, 2, 1, 1593, [['autoAttack', 10]]]],
  [29, [28, 1, 1, 1, 1740, [['autoAttack', 12]]]],
  [20, [27, 1, 1, 1, 2261, [['soin', 17]]]],
  [28, [27, 1, 3, 2, 2966, [['deadshot', 53]]]],
  [24, [16, 1, 3, 2, 2606, [['incineration', 15]]]],
  [25, [45, 1, 2, 1, 2812, [['autoAttack', 12], ['venin', 0]]]],
  [716, [25, 1, 3, 1, 2831, [['lancedejarret', 25]]]],
  [23, [134, 1, 1, 1, 3618, [['autoAttack', 15], ['frappe-fracassante', 13]]]],
  [22116, [35, 1, 2, 1, 3639, [['resurrection', 20]]]],
  [10, [56, 1, 3, 2, 4299, [['incineration', 15], ['boulassefeu', 21]]]],
  [666, [300, 1, 3, 1, 6532, [['venin', 0], ['quickAttack', 5]]]],
  [12, [15, 1, 1, 1, 3103, [['venin', 0], ['carapace', 0]]]],
]);
for (const serial of startingProfiles.keys()) {
  const template = entitesNest.find(e => e.serial === serial);
  assert.ok(template?.level === 1 && isEntityAvailableInMode(template) && portraits.has(template.class),
    `Playable level-one profile with portrait: ${serial}`);
}
const versa = entitesNest.find(e => e.serial === 19);
assert.ok(isEntityAvailableInMode(versa) && versa.class === 'versa-soufle' && portraits.has(versa.class),
  'Versa-Soufflé is playable with its own portrait');
for (const [serial, key] of [[21, 'lezard-louzeux'], [22, 'sangogne-viperine']]) {
  const template = entitesNest.find(e => e.serial === serial);
  assert.ok(isEntityAvailableInMode(template) && template.class === key && portraits.has(key), key);
}
let checks = 0;
for (const template of entitesNest.filter(e => isEntityAvailableInMode(e))) {
  for (const level of [1, 10, 25, 40]) {
    const e = createProfile(template, level);
    const power = checkPower(e, `${template.name} level ${level}`);
    if ([1, 12, 22, 25, 666].includes(template.serial)) {
      const venom = e.attackDetails.find(a => a.functionName === 'venin');
      assert.equal(venom?.cooldown, template.serial === 1 ? 15000 : 5000, `${template.name}: native Venin cooldown`);
    }
    if (template.serial === 17) {
      assert.deepEqual(e.attackDetails.map(a => a.functionName), ['regard-vide']);
      const [gaze] = e.attackDetails;
      assert.deepEqual(gaze.essenceSlots, []);
      assert.deepEqual(gaze.attacknature, ['inerte']);
      assert.equal(calculateAttackPower(gaze, e).score, POWER_BAREME.attaque_nouvelle.deblocage);
      const opponent = calculateEntityPower(e, { equipment: [] }).details.find(row => row.stat === 'opponentInteraction');
      assert.equal(opponent.matchup.offense, 0, 'Regard vide never creates damage');
      assert.equal(power, evaluateEntityPower(e).score + POWER_BAREME.attaque_nouvelle.deblocage + opponent.score);
      const preview = calculateAttackDamagePreview(e, gaze);
      assert.equal(preview.totalDamage, 0);
      for (const key of ['canCrit', 'canAmbidextry', 'canBeDodged', 'canBrokenSpell', 'canBloodFuryExec']) {
        assert.equal(preview.flags[key], false, key);
      }
      if (level === 1) {
        assert.deepEqual([e.stats.HP.max, e.stats.speed, e.stats.physicalResistance, e.stats.magicalResistance, power],
          [18, 5000, 5, 0, 391]);
        assert.deepEqual([e.stats.shift.current, e.stats.shift.max, calculateShiftDailyStartingCharges(e)], [1, 1, 1]);
      }
    }
    if (births.has(template.serial)) {
      const birth = births.get(template.serial);
      assert.equal(e.baseStats.weight, birth, 'Progression preserves birth weight');
      assert.ok(Math.abs(e.stats.weight - birth) <= 20, 'Natural evolution stays within twenty points');
      if (level === 1) assert.equal(e.stats.weight, birth, 'No generation surcharge at birth');
    }
    assert.ok(e.stats.HP.max > 0 && e.stats.HP.current === e.stats.HP.max, `${template.name}: complete initial health`);
    for (const [key, value] of Object.entries(e.stats)) {
      if (typeof value === 'number') assert.ok(Number.isFinite(value), `${template.name}: ${key}`);
    }
    if (level === 1) {
      assert.equal(power, calculateEntityPower(template, { equipment: [] }).score,
        `${template.name}: instantiation preserves native Power`);
      const access = e.attackDetails.flatMap(attack => getAttackUmbraAccess(e, attack));
      if (startingProfiles.has(template.serial)) {
        const impacts = e.attackDetails.map(a => [a.functionName, calculateAttackDamagePreview(e, a).totalDamage]);
        assert.deepEqual([e.stats.HP.max, e.stats.shift.current, e.stats.shift.max,
          calculateShiftDailyStartingCharges(e), power, impacts], startingProfiles.get(template.serial), template.name);
      }
      if (template.serial === 15) assert.equal(power, 612, template.name);
      if (template.serial === 16) assert.equal(power, 791, template.name);
      if (template.serial === 666) {
        const defense = evaluateEntityPower(e).details.find(row => row.stat === 'defenseInteraction');
        assert.equal(defense.survival.alreadyPriced, 14, 'Robustesse armor is not paid twice');
      }
      if (template.serial === 23) {
        assert.deepEqual([e.stats.physicalDamage, e.stats.physicalResistance, e.stats.magicalResistance],
          [20, 23, 8]);
        const smash = e.attackDetails[1];
        assert.deepEqual([smash.preparationTime, smash.executionTime, smash.recoveryTime, smash.cooldown],
          [3500, 1000, 1500, 12000]);
        const control = owner => previewAttackEffects(smash, owner).map(f => [f.effectName, f.effectDuration]);
        assert.deepEqual(control(e), [['stun', 2.6], ['immobilisation', 2.6]]);
        assert.deepEqual(control({ stats: { strength: 0 } }), [['stun', 2], ['immobilisation', 2]]);
        assert.deepEqual(control({ stats: { strength: 5 } }), [['stun', 2.25], ['immobilisation', 2.25]]);
        assert.equal(calculateAttackPower(smash, e).score, 660);
      }
      if (template.serial === 12) {
        assert.deepEqual([e.stats.strength, e.stats.agility, e.stats.intelligence, e.stats.will], [1, 1, 12, 2]);
        assert.deepEqual([e.stats.speed, e.stats.physicalResistance, e.stats.magicalResistance], [3000, 10, 5]);
        assert.deepEqual([e.stats.armor.current, e.stats.armor.totalMax, e.stats.armor.regenMax],
          [24, 24, 0], 'The snail starts with fixed armor, independent of Robustness');
        const [venom, shell] = e.attackDetails;
        assert.equal(previewAttackEffects(venom, e)[0].effectDuration, 6.4);
        assert.equal(calculateAttackPower(venom, e).score, 540);
        assert.deepEqual(shell.attackTarget, ['self']);
        assert.deepEqual([shell.preparationTime, shell.executionTime, shell.recoveryTime, shell.cooldown],
          [2500, 1000, 1500, 6000]);
        const personal = getEffectiveAttackTimings(shell, e);
        assert.deepEqual(personal.effective, { preparationTime: 2500, executionTime: 0, recoveryTime: 1800, cooldown: 6000 });
        assert.equal(personal.impactExecutionTime, 0, 'No melee minimum on personal attacks');
        const shot = getEffectiveAttackTimings({ ...shell, attackRange: ['range'] }, e);
        assert.equal(shot.impactExecutionTime, 1000);
        assert.equal(shot.effective.recoveryTime, 1500, 'No exhaustion on a self-targeted projectile');
        assert.equal(calculateAttackDamagePreview(e, shell).flags.canCrit, false);
        assert.equal(previewAttackEffects(shell, e)[0].effectAmount, 10);
        assert.equal(previewAttackEffects(shell, { stats: { physicalDamage: 15 } })[0].effectAmount, 18);
        assert.equal(calculateAttackPower(shell, e).score, 295);
      }
      if ([10, 666, 12].includes(template.serial)) {
        assert.equal(e.stats.magicalDamage, ({ 10: 14, 666: 22, 12: 18 })[template.serial]);
      }
      if (template.serial === 666) {
        assert.deepEqual([e.stats.robustness, e.stats.armor.current, e.stats.armor.regenMax, e.footprint.length],
          [5, 14, 14, 3], 'Five armor Umbras on the three-cell Souverain');
      }
      if (template.serial === 10 || template.serial === 24) {
        const expected = template.serial === 10 ? [3000, 6000] : [5000];
        assert.deepEqual(e.attackDetails.map(a => a.preparationTime), expected);
        resetEntityAttackEssences(e);
        recomputeEntityStats(e, { equippedItems: [], persistEquipment: false });
        assert.deepEqual(e.attackDetails.map(a => a.preparationTime), expected, 'Personal cast times survive a reset');
        assert.deepEqual(['incineration', 'boulassefeu'].map(key =>
          attackDetails.find(a => a.functionName === key).preparationTime), [3000, 4000], 'Shared cast times unchanged');
      }
      if (template.serial === 11) {
        assert.deepEqual([e.stats.HP.max, e.stats.strength, e.stats.agility, e.stats.speed, power], [7, 2, 2, 2800, 736]);
        assert.deepEqual(e.attackDetails.map(a => a.functionName), ['autoAttack']);
        assert.deepEqual(e.attackDetails[0].essenceSlots.map(s => s.color), ['red']);
      }
      if (template.class === 'jeune-salamandron') {
        assert.deepEqual([e.stats.HP.max, e.stats.strength, e.stats.agility, e.stats.intelligence, e.stats.will],
          [23, 4, 3, 1, 1]);
        assert.deepEqual([e.stats.speed, e.stats.physicalDamage, e.stats.physicalResistance, e.stats.magicalResistance, e.stats.dodge],
          [2200, 20, 12, 6, 2]);
        assert.deepEqual(e.stats.shift, { current: 2, max: 3 });
        assert.equal(calculateShiftDailyStartingCharges(e), 2);
        assert.deepEqual(e.attackDetails.map(a => a.functionName), ['morsure-goulue']);
        const [bite] = e.attackDetails;
        assert.deepEqual(bite.essenceSlots.map(s => s.color), ['red', 'blue']);
        assert.deepEqual(bite.selfEffects, ['lifesteal']);
        const damage = calculateAttackDamagePreview(e, bite).sources.hybridalDamage;
        assert.equal(damage, 8);
        const price = calculateAttackPower(bite, e);
        assert.equal(price.reference.impact, damage);
        assert.equal(price.score, 675);
        assert.equal(power, 2103);
      }
      if (template.class === 'alpha-poulet') {
        assert.deepEqual([e.stats.HP.max, e.stats.strength, e.stats.agility, e.stats.speed], [17, 4, 4, 1800]);
        assert.deepEqual([e.stats.physicalResistance, e.stats.magicalResistance, e.stats.dodge], [5, 2, 4]);
        assert.deepEqual(e.stats.shift, { current: 2, max: 3 });
        assert.equal(calculateShiftDailyStartingCharges(e), 2);
        assert.deepEqual(e.attackDetails.map(a => a.functionName), ['quickAttack']);
        const [strike] = e.attackDetails;
        assert.equal(calculateAttackDamagePreview(e, strike).sources.piercingDamage, 4);
        assert.equal(calculateAttackPower(strike, e).score, 360);
        assert.equal(power, 1737);
      }
      if (template === versa) {
        assert.deepEqual([e.stats.HP.max, e.stats.strength, e.stats.agility, e.stats.intelligence, e.stats.will, e.stats.speed],
          [15, 4, 5, 1, 1, 1400]);
        assert.deepEqual([e.stats.physicalResistance, e.stats.magicalResistance, e.stats.dodge], [3, 1, 2]);
        assert.deepEqual(e.attackDetails.map(a => a.functionName), ['quickAttack']);
        const [strike] = e.attackDetails;
        assert.equal(calculateAttackDamagePreview(e, strike).sources.piercingDamage, 4);
        assert.equal(calculateAttackPower(strike, e).score, 370);
        assert.equal(power, 1909);
        assert.deepEqual(e.stats.shift, { current: 3, max: 4 });
        spendMovementCharges(e, 2);
        recomputeEntityStats(e, { equippedItems: [], persistEquipment: false });
        assert.deepEqual(e.stats.shift, { current: 1, max: 4 }, 'Recalculation preserves spent movement');
        resetDailyMovement(e, calculateShiftDailyStartingCharges(e));
        assert.deepEqual(e.stats.shift, { current: 2, max: 4 }, 'Daily allowance differs from starting stock');
      }
      if (template.serial === 29) {
        assert.equal(e.class, 'diarrheux-immortel');
        assert.deepEqual([e.stats.strength, e.stats.agility, e.stats.intelligence, e.stats.will], [7, 1, 1, 1]);
        assert.deepEqual([e.stats.speed, e.stats.physicalDamage, e.stats.physicalResistance, e.stats.magicalResistance],
          [3500, 14, 5, 0]);
        assert.equal(e.stats.fadedLife, 1);
        assert.equal(e.resourceStocks.fadedLife.natural, 1);
      }
      if (template.serial === 3521) {
        assert.deepEqual([e.stats.strength, e.stats.agility, e.stats.intelligence, e.stats.will], [1, 1, 12, 2]);
        assert.deepEqual([e.stats.HP.max, e.stats.speed, e.stats.magicalDamage, e.stats.physicalResistance,
          e.stats.magicalResistance], [45, 2500, 18, 5, 25]);
        assert.deepEqual([e.stats.shift.current, e.stats.shift.max, calculateShiftDailyStartingCharges(e)], [1, 2, 1]);
        assert.deepEqual(e.attackDetails.map(a => a.functionName), ['profanation']);
        const [spell] = e.attackDetails;
        assert.equal(calculateProfanationSummonLevel(e, spell).level, 5);
        assert.equal(calculateAttackPower(spell, e).score, 2340);
        assert.equal(power, 4466);
      }
      if (template.serial === 28) {
        assert.equal(e.class, 'foudre-fange');
        assert.deepEqual([e.stats.piercingDamage, e.stats.agility, e.stats.dodge,
          e.stats.physicalResistance, e.stats.magicalResistance], [22, 12, 3, 3, 3]);
        const [shot] = e.attackDetails;
        assert.deepEqual(shot.attackRange, ['range']);
        const { sources, flags } = calculateAttackDamagePreview(e, shot);
        const impact = calculateImpactDefenseInput(sources, flags, 0, 0, calculateRangeRatio(e, shot));
        assert.equal(impact.sources.piercingDamage, 39, 'Dead-shot after the range penalty, before resistances');
        const timing = getEffectiveAttackTimings(shot, e);
        assert.deepEqual([timing.effective.preparationTime, timing.impactExecutionTime], [16000, 500]);
      }
      if (template.serial === 21 || template.serial === 22) {
        const lizard = template.serial === 21;
        assert.deepEqual(e.stats.shift, { current: 1, max: 3 });
        assert.equal(calculateShiftDailyStartingCharges(e), 1);
        assert.deepEqual([e.stats.HP.max, e.stats.physicalResistance, e.stats.magicalResistance],
          lizard ? [34, 20, 15] : [48, 6, 6]);
        assert.deepEqual(e.attackDetails.map(a => a.functionName), lizard ? ['autoAttack'] : ['venin', 'autoAttack']);
        const strike = e.attackDetails.find(a => a.functionName === 'autoAttack');
        assert.equal(calculateAttackDamagePreview(e, strike).sources.physical, lizard ? 15 : 10);
        assert.equal(power, lizard ? 2314 : 2977);
        if (!lizard) {
          assert.deepEqual([e.stats.strength, e.stats.intelligence, e.stats.physicalDamage, e.stats.magicalDamage],
            [5, 5, 10, 20]);
          const [venom] = e.attackDetails;
          const effects = previewAttackEffects(venom, e);
          assert.deepEqual(effects.map(effect => [effect.effectName, effect.effectDuration]), [['poison', 8.5]]);
          const rate = calculateAttackDps(venom, e, effects);
          assert.equal(rate.directDamage, 0);
          assert.ok(Math.abs(rate.expectedDamage - 17 * (1 - rate.brokenChance)) < 1e-8,
            'A successful Venin applies 17 damage over its full duration');
        }
      }
      if (template.class === 'mouche-asticoteuse') {
        assert.deepEqual([e.stats.HP.max, e.stats.intelligence, power], [10, 1, 1511]);
        assert.deepEqual(e.attackDetails.map(a => a.functionName), ['piqure', 'venin']);
        const [sting, venom] = e.attackDetails;
        const piercingDamage = calculateAttackDamagePreview(e, sting).sources.piercingDamage;
        assert.equal(piercingDamage, 6);
        assert.equal(calculateAttackPower(sting, e).reference.impact, piercingDamage);
        assert.deepEqual(venom.effets, ['poison']);
        assert.equal(calculateAttackDamagePreview(e, venom).totalDamage, 0);
        assert.equal(calculateAttackPower(venom, e).score, 480);
        const cooldown = attack => getEffectiveAttackTimings(attack, e).effective.cooldown;
        assert.deepEqual(e.attackDetails.map(cooldown), [3000, 15000]);
        startAttackCooldown(e, venom, cooldown(venom), 1000);
        const remaining = now => describeAttackChoices(e, e.attackDetails, cooldown, now).map(c => c.remaining);
        assert.deepEqual(remaining(15999), [0, 1], 'Piqûre remains available while Venin recharges');
        assert.deepEqual(remaining(16000), [0, 0]);
        resetAttackSelectionRuntime();
        resetEntityAttackEssences(e);
        recomputeEntityStats(e, { equippedItems: [], persistEquipment: false });
        assert.deepEqual(e.attackDetails.map(cooldown), [3000, 15000], 'Native cooldowns survive an essence reset');
        // Check the yellow attack's Umbra access independently of the creature's native kit.
        const boosted = createProfile({ ...template, baseStats: { ...template.baseStats,
          piercingDamage: 32, criticalPower: 12, ambidextry: 6 } }, 1);
        assert.equal(calculateAttackDamagePreview(boosted, boosted.attackDetails[0]).sources.piercingDamage, 21);
        const active = getAttackUmbraAccess(boosted, boosted.attackDetails[0]).filter(row => row.usable);
        for (const key of ['criticalPower', 'ambidextry']) {
          assert.equal(active.find(row => row.key === key)?.value, boosted.baseStats[key], `Piqûre activates ${key}`);
        }
      }
      const owned = new Set(access.filter(row => row.owned > 0).map(row => row.key));
      for (const key of owned) {
        if (!access.some(row => row.key === key && row.usable)) {
          unavailable.push(`${template.name}: ${key} unavailable with ${e.attackDetails.map(a => a.functionName).join(', ')}`);
        }
      }
    }
    checks++;
  }
}
console.log(`PASS: unique catalogue identities, ${checks} level profiles and additive Power.`);
assert.deepEqual(unavailable, [], 'Native offensive Umbras must work with at least one attack');
console.log('PASS: compatible native offensive Umbras.');

function rotationFor(serial, bonus = {}) {
  const template = entitesNest.find(t => t.serial === serial);
  const entity = createProfile({ ...template, baseStats: { ...template.baseStats, ...bonus } }, 1);
  return calculateEntityPower(entity, { equipment: [] }).details.find(row => row.stat === 'rotationInteraction')?.rotation;
}
const closeRate = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} ≠ ${expected}`);
const balise = rotationFor(26), pleureuse = rotationFor(20), mystique = rotationFor(22116);
closeRate(balise.healing, (5 * 0.718 + 1 * 0.282) / 7.8);
closeRate(pleureuse.healing, (17 * 0.741 + 2 * 0.259) / 7);
closeRate(mystique.healing, (20 * 0.757 + 3 * 0.243) / 20);
assert.equal(mystique.tariff, 50, 'Keep the resurrection premium outside the HP budget');
const jarret = rotationFor(716);
assert.equal(jarret.tariff, 25);
closeRate(jarret.healing, 25 * 0.85 / 8.4);
closeRate(jarret.losses, 25 * 0.15 / 8.4);
closeRate(jarret.net, 25 * 0.70 / 8.4);
const bite = rotationFor(9);
closeRate(bite.damage, 8 / 8.1);
closeRate(bite.healing, 1 / 8.1);
closeRate(rotationFor(9, { esprit: 5 }).healing, 2 / 8.1);
assert.ok(rotationFor(20, { esprit: 5 }).healing > pleureuse.healing);
assert.ok(rotationFor(20, { haste: 5 }).healing > pleureuse.healing);
closeRate(rotationFor(11, { vigueur: 5 }).damage, rotationFor(11, { physicalDamage: 13 }).damage);
closeRate(rotationFor(11, { esprit: 5 }).damage, rotationFor(11).damage);
const flyRotation = rotationFor(1);
assert.deepEqual(flyRotation.contributions.map(row => row.count), [5, 2]);
assert.equal(flyRotation.durationMs, 46240);
const yellow = rotationFor(1, { finesse: 5 });
assert.ok(yellow.contributions[0].damage > flyRotation.contributions[0].damage);
closeRate(yellow.contributions[1].periodic, flyRotation.contributions[1].periodic);
assert.ok(rotationFor(1, { criticalPower: 5, ambidextry: 5 }).damage > flyRotation.damage);
const torch = rotationFor(10);
assert.deepEqual(torch.contributions.map(row => row.count), [1, 2]);
assert.equal(torch.durationMs, 26400);
closeRate(torch.losses, 0.254 * (2 + 2 * 3) / 26.4);
closeRate(rotationFor(24).damage, 5.104114689);
assert.deepEqual(rotationFor(12).contributions.map(row => row.count), [1, 2], 'Carapace shares the action clock');
assert.equal(rotationFor(12).durationMs, 10000 + 2 * (3000 + 2500 + 1800), 'Two instant Carapaces with exhaustion');
assert.equal(rotationFor(17), undefined, 'Regard vide has no HP budget');
assert.equal(rotationFor(3521), undefined, 'Profanation retains its separate summon price');
console.log('PASS: shared rotation, periodic effects, overloads, healing and compatible Umbra sources.');

// Both corrections redistribute a fixed budget across the level-one benchmark.
const benchmark = entitesNest.filter(t => isEntityAvailableInMode(t) && !t.name.includes('TEST')).map(template => {
  const entity = createProfile(template, 1);
  return calculateEntityPower(entity, { equipment: [] });
});
assert.equal(benchmark.length, 24);
assert.equal(benchmark.reduce((sum, p) => sum + (p.details.find(row => row.stat === 'attackDiversity')?.score ?? 0), 0), 227);
assert.equal(benchmark.reduce((sum, p) => sum + p.score, 0), 58276 + 227);
const matches = benchmark.map(p => p.details.find(row => row.stat === 'opponentInteraction').matchup);
assert.equal(matches.filter(m => m.neutral > 0).length, 18);
// The opponent tariff is frozen. Only Venin's frequency changes because the
// snail's two self casts shorten its former 25.6 s cycle by one second.
const snailOffenseDelta = 0.4106762890888771 * (25600 / 24600 - 1);
closeRate(matches.reduce((sum, m) => sum + m.offense, 0), snailOffenseDelta);
closeRate(matches.reduce((sum, m) => sum + m.protection, 0), 0);
const opposed = (serial, bonus = {}) => {
  const template = entitesNest.find(t => t.serial === serial);
  const entity = createProfile({ ...template, baseStats: { ...template.baseStats, ...bonus } }, 1);
  const result = calculateEntityPower(entity, { equipment: [] });
  return { score: result.score, ...result.details.find(row => row.stat === 'opponentInteraction').matchup };
};
for (const [id, stats, expected] of [
  [11,{vigueur:5},938], [11,{esprit:5},886], [21,{brutality:5},2714], [21,{brutality:20},3015],
  [24,{inflexion:5},3007], [24,{inflexion:20},3309], [1,{finesse:5},1713], [1,{esprit:5},1679],
  [28,{vision:5},3118], [28,{vision:20},3271], [1,{criticalPower:5},1911], [1,{criticalPower:5,ambidextry:5},2712],
  [23,{bloodFury:5},4418], [23,{bloodFury:20},5018], [20,{resilience:5},2661], [21,{resilience:20},3016],
  [11,{adresse:5},886], [23,{integrite:5},3782], [24,{constitution:5},2759], [21,{robustness:5},2714],
  [21,{vitality:5},2469], [24,{haste:5},2757], [11,{hypercognition:5},1573], [15,{weaponMastery:20},2026],
  [20,{esprit:5},2517],
]) assert.equal(opposed(id, stats).score, expected, `Opponent calibration ${id} ${JSON.stringify(stats)}`);
closeRate(opposed(11, { esprit: 5 }).effective, opposed(11).effective);
assert.ok(opposed(21, { brutality: 20 }).effective > opposed(21).effective);
assert.ok(opposed(24, { inflexion: 20 }).effective > opposed(24).effective);
assert.ok(opposed(28, { vision: 5 }).effective > opposed(28).effective);
assert.ok(opposed(21, { resilience: 20 }).capacity > opposed(21).capacity);
assert.ok(opposed(11, { adresse: 5 }).capacity > opposed(11).capacity);
assert.equal(opposed(20, { esprit: 5 }).offense, 0, 'Independent healing is unaffected by enemy defenses');
console.log('PASS: opponent calibration, 24 base entities, 25 Umbra configurations.');
