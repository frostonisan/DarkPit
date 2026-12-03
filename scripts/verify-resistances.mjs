import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { installEntityTestEnvironment } from './entity-test-environment.mjs';
await installEntityTestEnvironment();
const S = await import('../docs/js/entities/statSystem.js');
const E = await import('../docs/js/entities/runtime.js');
const D = await import('../docs/js/ui/statistics/details.js');
await import('../docs/js/combat/statistics.js');
const R = await import('../docs/js/entities/rules.js');
const P = globalThis.umbraProgression;
let checks = 0;
const ok = (value, label) => { assert.ok(value, label); checks++; };
const near = (a, b, label) => ok(Number.isFinite(a) && Math.abs(a - b) <= 1e-10 * Math.max(1, Math.abs(b)), `${label}: ${a} / ${b}`);
const recompute = e => E.recomputeEntityStats(e, { equippedItems: [], persistEquipment: false, skipReverseArchetype: true });
const make = (values, limit = 150) => {
  const e = { id: 996712, name: 'Resistance contract', type: 'sbire', side: 'A', awakening: 1,
    level: { current: 1, max: 250 }, attacks: ['autoAttack'], stuff: {}, seuilUmbra: limit,
    baseStats: { HP: 100, charge: 4, ...values }, stats: {} };
  recompute(e); return e;
};
const families = [
  ['constitution', 'strength', 'physicalResistance', 'physical', 'brutality', 'physicalPen'],
  ['integrite', 'intelligence', 'magicalResistance', 'magical', 'inflexion', 'magicalPen'],
];
for (const [source, attribute, stat, nature, breaking, penetration] of families) {
  for (const [values, limit, expected, state] of [
    [{ [stat]: 150 }, 150, 150, 'normal'],
    [{ [stat + 'Plus']: 145, [attribute]: 10 }, 150, 150, '+'],
    [{ [stat]: 3, [stat + 'Plus']: 2, [source]: 10, [attribute]: 10 }, 150, 32, 'X'],
    [{ [source]: 1, [attribute]: 1 }, 150, 3, 'X'],
    [{ [source]: 150, [attribute]: 150 }, 150, 567, 'X'],
    [{ [source]: 1500, [attribute]: 1500 }, 1500, 22875, 'X'],
  ]) {
    const e = make(values, limit), row = S.getStatSystemResult(e, stat);
    near(row.value, expected, 'Every source pools as points');
    ok(row.resistancePoints && row.unit === '' && row.state === state, 'Autonomous / + / X use point units');
    const expectedPercent = 99 * expected / (expected + 70);
    near(row.reductionRatio * 100, expectedPercent, 'Shared conversion after pooling');
    near(R.calculateResistanceReductionPercent(row.value), expectedPercent, 'Exported conversion keeps precision');
    near(D.calculateStatsDisplay(stat, e).displayValue, expected, 'Entity display stays in points');
    near(D.calculateStatsDisplay(stat, e).reductionPercent, expectedPercent, 'Helper uses same reduction');
    near(R.calculateResistances(e, { [nature]: 100 }, null, { precise: true })[
      nature === 'physical' ? 'reducedPhysicalDamage' : 'reducedMagicalDamage'], 100 - expectedPercent, 'Combat agrees with helper');
    const serialized = JSON.stringify(e);
    recompute(e); near(S.getStatSystemResult(e, stat).value, expected, 'Recompute does not accumulate');
    const restored = JSON.parse(serialized); recompute(restored);
    near(S.getStatSystemResult(restored, stat).value, expected, 'Reload keeps pooled resistance');
  }
  const mixed = make({ [source]: 150, [attribute]: 150, [stat]: 20, [stat + 'Plus']: 10 });
  const entry = D.calculateStatsDisplay(source, mixed).umbraPresentation.entries[0];
  near(entry.value, 567, 'Umbra card owns only its contribution');
  near(entry.total.value, 597, 'Entity total belongs to helper');
  for (const [natural, external, crystal, expected] of [[160, 0, 0, 151], [150, 10, 0, 155], [150, 0, 10, 160]]) {
    const e = make({ [source]: natural + crystal, [attribute]: 150 });
    e.baseStatSources = { crystal: { [source]: crystal } };
    e.modifierStats = { durable: { adminLevel: { [source]: external } } };
    recompute(e);
    near(S.getStatSystemResult(e, stat).umbra, expected, 'Acquisition source retains 10 / 50 / 100 percent beyond owner limit');
  }
  let previous = 0;
  for (const amount of [150, 1500, 1e6, 1e12, 1e50, 1e100, 1e150]) {
    const e = make({ [source]: amount, [attribute]: amount }, amount);
    const row = S.getStatSystemResult(e, stat);
    ok(Number.isFinite(row.value) && row.value > previous, 'Point pool keeps growing at large finite limits');
    ok(row.reductionRatio > 0 && row.reductionRatio < .99, '99 percent remains an asymptote');
    previous = row.value;
  }
  const overflow = make({ [source]: 151, [attribute]: 151 });
  ok(S.getStatSystemResult(overflow, stat).value > 567, 'Reduced gains still progress beyond the limit');
  const bare = { stats: { [stat]: 567 } };
  near(D.calculateStatsDisplay(stat, bare).displayValue, 567, 'No-system display remains points');
  near(D.calculateStatsDisplay(stat, bare).reductionPercent, 99 * 567 / 637, 'No-system helper uses current conversion');
  const noSkill = make({ [penetration]: 120 });
  near(R.calculatePenetrationPercent(noSkill, penetration), 99, 'Penetration without skill retains ceiling');
  near(R.calculateResistanceBreak(noSkill, penetration).floor, 0, 'No skill cannot unlock negative resistance');
  const attacker = make({ [breaking]: 150, [penetration]: -157.5 });
  near(R.calculatePenetrationPercent(attacker, penetration), 120, 'Real entity obtains 120 percent with skill');
  for (const [points, expected] of [[0, 0], [100, -20], [200, -40], [1000, -100]]) {
    const hit = R.calculateResistances(make({ [stat]: points }), { [nature]: 100 }, attacker, { precise: true });
    near(hit.details[stat], expected, 'Combat penetration remains proportional and floor-bounded');
    near(hit[nature === 'physical' ? 'reducedPhysicalDamage' : 'reducedMagicalDamage'],
      100 * (1 + .99 * Math.abs(expected) / (Math.abs(expected) + 70)), 'Negative resistance uses mirrored curve');
  }
  const cfg = P.sources[source], was = cfg.progressive;
  try {
    cfg.progressive = false;
    near(S.getStatSystemResult(mixed, stat).value, 597, 'Resistance never returns to mixed percent/point model');
    ok(S.getProgressiveStatKeys().includes(source), 'Resistance keeps common limits and curves');
  } finally { cfg.progressive = was; }
}
for (const [points, result] of [[100, -20], [200, -40], [500, -50]])
  near(P.penetratedResistanceDetails(points, 120, -50).value, result, 'Validated 120 percent / minus 50 examples');
near(P.penetratedResistanceDetails(100, 0, -50).value, 100, 'Unlocking a tier subtracts nothing');
near(P.penetratedResistanceDetails(100, 120, 0).value, 0, 'Floor zero prevents negative result');
near(P.resistanceReductionRatio(Number.MAX_VALUE, Number.MAX_VALUE), .495, 'Conversion avoids denominator overflow');
const constant = P.resistanceCurve.magicalConstant;
try {
  P.resistanceCurve.magicalConstant = 140;
  const bare = { stats: { physicalResistance: 70, magicalResistance: 70 } };
  near(D.calculateStatsDisplay('magicalResistance', bare).reductionPercent, 33, 'Magical fallback reads its own parameter live');
  near(D.calculateStatsDisplay('physicalResistance', bare).reductionPercent, 49.5, 'Physical parameter stays independent');
  const hit = R.calculateResistances(bare, { physical: 100, magical: 100 }, null, { precise: true });
  near(hit.reducedPhysicalDamage, 50.5, 'Physical combat uses physical curve');
  near(hit.reducedMagicalDamage, 67, 'Magical combat uses magical curve');
} finally { P.resistanceCurve.magicalConstant = constant; }
// Test the live laboratory without loading the game or storing player data.
const html = await readFile('docs/index-14.html', 'utf8');
const sandbox = vm.createContext({ window: {} });
vm.runInContext(await readFile('docs/js/data/umbraProgression.js', 'utf8'), sandbox);
vm.runInContext([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)][0][1], sandbox);
const L = sandbox.window.umbraLab;
for (const points of [0, 1, 150, 1500, 1e6]) for (const [source, attribute, stat] of families) {
  const limit = Math.max(150, points), e = make({ [source]: points, [attribute]: points, [stat]: 20, [stat + 'Plus']: 10 }, limit);
  const result = L.calculate({ ...L.initialState(), mode: 'maj', seuilUmbra: limit,
    umbras: { [source]: points }, attributes: { [attribute]: points }, fixed: { [stat]: 20 }, plus: { [stat]: 10 } }).results[stat];
  const row = S.getStatSystemResult(e, stat);
  near(result.total, row.value, 'Live laboratory and engine pool the same points');
  near(result.reductionPercent, row.reductionRatio * 100, 'Live laboratory and engine share conversion');
}
console.log(`PASS rationalized resistances: ${checks} checks`);
