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
    attacks: ['autoAttack'], stuff: {}, stats: {}, baseStats: { HP: 10000, haste: h, intelligence: i, ...extra } };
  E.recomputeEntityStats(e, options); return e;
};
const effects = [
  ['attackPreparationReduc', 'hastePreparation', 'calculateHastePrepReduc', 61.1130400277764, 99.75927586249247],
  ['attackCooldownReduc', 'hasteCDReduc', 'calculateHasteCDReduc', 4.977759462833458, 93.2495264336146],
  ['attackExecutionReduc', 'hasteExecutionReduc', 'calculateHasteExecReduc', 4.977759462833458, 93.2495264336146],
  ['attackRecoveryReduc', 'hasteRecupReduc', 'calculateHasteRecupReduc', 4.977759462833458, 93.2495264336146],
  ['attackProjectileSpeed', 'hasteProjectilSpeed', 'calculateHasteProjectilSpeed', 5.238520408163266, 1381.3775510204082],
];
const html = await readFile('docs/index-14.html', 'utf8');
const script = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes('window.umbraLab ='));
const context = { window: {}, globalThis: { umbraProgression: P } };
vm.createContext(context); vm.runInContext(script, context); const L = context.window.umbraLab;
for (const limit of [0, 150, 1500]) for (const h of [-1, 0, .125, 1, 149, 150, 151, 1500]) for (const i of [0, 2.345, 30, 150, 1500]) {
  const e = entity(h, i, limit), before = JSON.stringify(e), shown = H.calculateStatsDisplay('haste', e);
  const lab = L.calculate({ ...L.initialState(), mode: 'maj', seuilUmbra: limit, limit, umbras: { haste: h }, attributes: { intelligence: i } });
  for (const [key, id, fn, at150, at1500] of effects) {
    const detail = D.hasteResult(e, key), model = shown.umbraHelperCalculations[id];
    eq(D[fn](e), detail.generated, `${key}: combat`);
    eq(model.value, detail.generated, `${key}: card contribution`);
    eq(model.parts.reduce((sum, part) => sum + part.value, 0), model.value, `${key}: source attribution`);
    eq(S.getStatSystemResult(e, key).value, detail.value, `${key}: entity total`);
    if (h >= 0) eq(lab.results[key].total, detail.value, `${key}: lab matches live rules`);
    if (h <= 0) eq(detail.generated, 0, `${key}: Intelligence does not unlock Haste`);
    if (h === i && h === limit && [150, 1500].includes(h)) eq(detail.value, h === 150 ? at150 : at1500, `${key}: approved calibration`);
    ok(detail.value < detail.max, `${key}: strict asymptote`);
    ok(model.parts.every(part => ['haste', 'intelligence'].includes(part.stat)), `${key}: Intelligence only`);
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
  eq(D[fn](entity(150, 150, 150, { strength: 9999, agility: 9999 })), D[fn](entity(150)), `${key}: Force/Agility irrelevant`);
  const e = entity(150, 150, 150, { [key]: 3, [key + 'Plus']: 2 });
  const entry = H.calculateStatsDisplay('haste', e).umbraPresentation.entries.find(x => x.id === id);
  eq(entry.value, D[fn](entity(150)), `${key}: card excludes external bonuses`);
  eq(entry.total.value, entry.value + 5, `${key}: helper includes normal and + once`);
  const high = D.hasteResult(entity(1e12, 1e12, 1e12), key);
  ok(high.value < high.max && F.statMaximumLabel(high.value, high.max) === (key === 'attackProjectileSpeed' ? '' : 'MAX'), `${key}: display MAX without reaching asymptote`);
  const normal = S.calculateStatSources({ intelligence: 150, [key]: 10 }, key);
  eq(normal.value, 10, `${key}: normal autonomous stat is fixed`);
  const plus = S.calculateStatSources({ intelligence: 150, [key + 'Plus']: 10 }, key);
  ok(plus.value === 10 && plus.state === '+', `${key}: no generated bonus with Haste zero, even with a + stat`);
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
eq(D.getEffectiveAttackTimings(ranged, entity(150)).effective.executionTime, 1444.6761914725015, 'Execution and projectile factors multiply at 150');
eq(D.getEffectiveAttackTimings(ranged, entity(1500, 1500, 1500)).effective.executionTime, 7.291022939274877, 'Combined duration continues below the former 5% floor');
eq(D.combineAttackExecutionReduction(0, 100), 50, '+100% speed halves duration');
eq(D.combineAttackExecutionReduction(25, 100), 62.5, 'Execution and speed multiply');
eq(D.combineAttackExecutionReduction(95, 1900), 99.75, 'No combined 95% cap');
const e = entity(150), initial = D.calculateHasteCDReduc(e);
e.modifierStats.preview = { statLeveled: { intelligence: 100 } };
ok(D.calculateHasteCDReduc(e) > initial, 'Live attribute preview invalidates reads');
e.modifierStats = {};
eq(D.calculateHasteCDReduc(e), initial, 'Preview removal');
const cfg = P.haste.effects.attackCooldownReduc, saved = cfg.ratios.source;
try { cfg.ratios.source *= 2; ok(D.calculateHasteCDReduc(e) > initial, 'Live configuration change'); }
finally { cfg.ratios.source = saved; }
eq(D.calculateHasteCDReduc(e), initial, 'No stale calculation cache');
console.log(`PASS Hâte: ${checks} checks (curves, limits, source attribution, Intelligence, timing, helpers, laboratory)`);

// Regression: finite Haste scores never become instant through rounding or
// cancellation; the projectile bonus continues beyond its former 1900% cap.
for (const n of [1500, 10000, 1e12, 1e100]) {
  const e = entity(n, n, n), t = D.getEffectiveAttackTimings(ranged, e);
  for (const [phase, ms] of Object.entries(t.effective)) ok(Number.isFinite(ms) && ms > 0, `${phase}: finite positive duration at ${n}`);
  if (n >= 10000) ok(D.getFinalAttackProjectileSpeed(e) > 1900, 'Unbounded projectile speed');
  e.currentAttack = ranged;
  const helper = H.calculateStatsDisplay('preparationTimeDetail', e, { baseMs: 1000 }).helperDetails.timing;
  ok(helper.calculatedMs === t.effective.preparationTime, 'Helper retains the precise duration at large scores');
}
const fast = D.getEffectiveAttackTimings(ranged, entity(10000, 10000, 10000));
ok(fast.effective.preparationTime < 1 && fast.effective.preparationTime > 0, 'Preparation can be shorter than one millisecond');
eq(D.applyReducToMs(0, 99), 0, 'A zero base duration stays zero');
eq(D.applyReducToMs(1000, 200), 0, 'Direct over-reduction never creates a negative duration');
console.log(`PASS Hâte asymptote: ${checks} total checks`);
