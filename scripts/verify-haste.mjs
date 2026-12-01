import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { installEntityTestEnvironment } from './entity-test-environment.mjs';
await installEntityTestEnvironment();
const E = await import('../docs/js/entities/runtime.js');
const D = await import('../docs/js/combat/statistics.js');
const H = await import('../docs/js/ui/statistics/details.js');
const S = await import('../docs/js/entities/statSystem.js');
const F = await import('../docs/js/data/helpers.js');
const P = globalThis.umbraProgression;
let checks = 0;
const ok = (v, message) => { assert.ok(v, message); checks++; };
const eq = (a, b, message) => ok(Number.isFinite(a) && Math.abs(a - b) < 1e-7, `${message}: ${a} != ${b}`);
const options = { equippedItems: [], persistEquipment: false, skipReverseArchetype: true };
const entity = (h, i = h, limit = 150, extra = {}) => {
  const e = { id: 989982, type: 'sbire', side: 'A', awakening: 3, seuilUmbra: limit, level: 1,
    attacks: ['autoAttack'], stuff: {}, stats: {}, baseStats: { HP: 10000, haste: h, intelligence: i, strength: i, agility: i, ...extra } };
  E.recomputeEntityStats(e, options); return e;
};
const effects = [
  ['attackPreparationReduc', 'hastePreparation', 'calculateHastePrepReduc', 61.1, 93.98453951321027],
  ['attackCooldownReduc', 'hasteCDReduc', 'calculateHasteCDReduc', 25, 90.0878418846077],
  ['attackExecutionReduc', 'hasteExecutionReduc', 'calculateHasteExecReduc', 25, 90.0878418846077],
  ['attackRecoveryReduc', 'hasteRecupReduc', 'calculateHasteRecupReduc', 25, 90.0878418846077],
  ['attackProjectileSpeed', 'hasteProjectilSpeed', 'calculateHasteProjectilSpeed', 100 / 3, 908.862034239677],
];
const expectedAttributes = { attackPreparationReduc: 'intelligence', attackCooldownReduc: 'intelligence',
  attackExecutionReduc: 'strength', attackRecoveryReduc: 'agility', attackProjectileSpeed: 'strength' };
for (const [key, attribute] of Object.entries(expectedAttributes)) assert.equal(P.haste.effects[key].attribute, attribute);
const html = await readFile('docs/index-14.html', 'utf8');
const script = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes('window.umbraLab ='));
const context = { window: {}, globalThis: { umbraProgression: P } };
vm.createContext(context); vm.runInContext(script, context); const L = context.window.umbraLab;
for (const limit of [0, 150, 1500]) for (const h of [-1, 0, .125, 1, 149, 150, 151, 1500]) for (const i of [0, 2.345, 30, 150, 1500]) {
  const e = entity(h, i, limit), before = JSON.stringify(e), shown = H.calculateStatsDisplay('haste', e);
  const lab = L.calculate({ ...L.initialState(), mode: 'maj', seuilUmbra: limit, limit, umbras: { haste: h }, attributes: { intelligence: i, strength: i, agility: i } });
  for (const [key, id, fn, at150, at1500] of effects) {
    const detail = D.hasteResult(e, key), model = shown.umbraHelperCalculations[id];
    eq(D[fn](e), detail.generated, `${key}: combat`);
    ok(detail.source.compact.source.stat === 'haste', `${key}: Umbra keeps its own identity`);
    ok(detail.attribute.compact.source.stat === expectedAttributes[key], `${key}: attribute keeps its own identity`);
    eq(detail.attribute.compact.source.value, detail.attributePoints, `${key}: actual attribute points are shown, not Haste points`);
    eq(model.value, detail.generated, `${key}: card contribution`);
    eq(model.parts.reduce((sum, part) => sum + part.value, 0), model.value, `${key}: source attribution`);
    eq(S.getStatSystemResult(e, key).value, detail.value, `${key}: entity total`);
    if (h >= 0) eq(lab.results[key].total, detail.value, `${key}: lab matches live rules`);
    if (h <= 0) eq(detail.generated, 0, `${key}: Attributes do not unlock Haste`);
    if (h === i && h === limit && [150, 1500].includes(h)) eq(detail.value, h === 150 ? at150 : at1500, `${key}: approved calibration`);
    ok(detail.value < detail.max, `${key}: strict asymptote`);
    ok(model.parts.every(part => ['haste', expectedAttributes[key]].includes(part.stat)), `${key}: only its own supporting attribute`);
  }
  assert.equal(JSON.stringify(e), before); checks++;
}
for (const [key, id, fn] of effects) {
  let previous = 0;
  for (const n of [1, 30, 149, 150, 151, 300, 1500]) {
    const value = D[fn](entity(n, n, 1500)); ok(value > previous, `${key}: continued progression`); previous = value;
  }
  eq(D[fn](entity(150, 150, 150)), D[fn](entity(150, 150, 1500)), `${key}: higher limit does not rescale existing points`);
  ok(D[fn](entity(1500, 1500, 150)) < D[fn](entity(1500, 1500, 1500)), `${key}: overflow rates apply`);
  for (const attribute of ['intelligence', 'strength', 'agility']) {
    const modified = D[fn](entity(150, 150, 150, { [attribute]: 200 })), base = D[fn](entity(150));
    if (attribute === expectedAttributes[key]) ok(modified > base, `${key}: ${attribute} improves its effect`);
    else eq(modified, base, `${key}: unrelated ${attribute} has no effect`);
  }
  const e = entity(150, 150, 150, { [key]: 3, [key + 'Plus']: 2 });
  const entry = H.calculateStatsDisplay('haste', e).umbraPresentation.entries.find(x => x.id === id);
  eq(entry.value, D[fn](entity(150)), `${key}: card excludes external bonuses`);
  eq(entry.total.value, entry.value + 5, `${key}: helper includes normal and + once`);
  const high = D.hasteResult(entity(1e12, 1e12, 1e12), key);
  ok(high.value < high.max && F.statMaximumLabel(high.value, high.max) === 'MAX', `${key}: display MAX without reaching asymptote`);
  const normal = S.calculateStatSources({ [expectedAttributes[key]]: 150, [key]: 10 }, key);
  eq(normal.value, 10, `${key}: normal autonomous stat is fixed`);
  const plus = S.calculateStatSources({ [expectedAttributes[key]]: 150, [key + 'Plus']: 10 }, key);
  ok(plus.value > 10 && plus.state === '+', `${key}: autonomous + preserves its attribute support`);
}
const mixedAttributes = { intelligence: 6, strength: 17, agility: 23 };
const mixedEntity = entity(1, 6, 150, mixedAttributes);
const mixedLab = L.calculate({ ...L.initialState(), mode: 'maj', seuilUmbra: 150, limit: 150,
  umbras: { haste: 1 }, attributes: mixedAttributes });
for (const [key, id, fn] of effects) {
  const model = H.calculateStatsDisplay('haste', mixedEntity).umbraHelperCalculations[id];
  const attribute = expectedAttributes[key];
  eq(mixedLab.results[key].total, D[fn](mixedEntity), `${key}: laboratory uses the correct distinct attribute`);
  eq(model.parts.find(part => part.stat === attribute).compact.source.value, mixedAttributes[attribute], `${key}: helper shows its own attribute points`);
}
eq(D.calculateHastePrepReduc(entity(1, 0)), 1.5, 'First point preparation minimum');
const ranged = { attackRange: ['range'], attacknature: ['physicalDamage'], preparationTime: 1000, executionTime: 1600, cooldown: 1000, recoveryTime: 1000 };
for (const e of [entity(0), entity(150), entity(1500, 1500, 1500), entity(150, 150, 150, { attackProjectileSpeed: 200 })]) {
  e.currentAttack = ranged;
  const timing = D.getEffectiveAttackTimings(ranged, e);
  const helper = H.calculateStatsDisplay('executionRangeTimeDetail', e, { baseMs: 1600 }).helperDetails.timing;
  eq(helper.calculatedMs, timing.effective.executionTime, 'Timing helper uses the corrected duration');
  eq(helper.bonus, timing.reduc.totalExecReduc, 'Timing helper uses corrected combined reduction');
  const projectiles = helper.groups.find(group => group.stat === 'projectileTime');
  eq(projectiles.parts.reduce((sum, part) => sum + part.value, 0), projectiles.value, 'Projectile breakdown uses duration units consistently');
}
eq(D.getEffectiveAttackTimings(ranged, entity(150)).effective.executionTime, 900, '1600 × .75 / (4/3) = 900 ms');
eq(D.getEffectiveAttackTimings(ranged, entity(1500, 1500, 1500)).effective.executionTime, 80, 'Combined duration retains 5%');
eq(D.combineAttackExecutionReduction(0, 100), 50, '+100% speed halves duration');
eq(D.combineAttackExecutionReduction(25, 100), 62.5, 'Execution and speed multiply');
eq(D.combineAttackExecutionReduction(95, 1900), 95, 'Combined explicit cap');
const e = entity(150), initial = D.calculateHasteCDReduc(e);
e.modifierStats.preview = { statLeveled: { intelligence: 100 } };
ok(D.calculateHasteCDReduc(e) > initial, 'Live attribute preview invalidates reads');
e.modifierStats = {};
eq(D.calculateHasteCDReduc(e), initial, 'Preview removal');
const cfg = P.haste.effects.attackCooldownReduc, saved = cfg.ratios.source;
try { cfg.ratios.source *= 2; ok(D.calculateHasteCDReduc(e) > initial, 'Live configuration change'); }
finally { cfg.ratios.source = saved; }
eq(D.calculateHasteCDReduc(e), initial, 'No stale calculation cache');
console.log(`PASS Hâte: ${checks} checks (curves, limits, source attribution, Intelligence/Force/Agility, timing, helpers, laboratory)`);
