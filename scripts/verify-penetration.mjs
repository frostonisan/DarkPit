import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { installEntityTestEnvironment } from './entity-test-environment.mjs';
await installEntityTestEnvironment();
const E = await import('../docs/js/entities/runtime.js');
const S = await import('../docs/js/entities/statSystem.js');
const R = await import('../docs/js/entities/rules.js');
const D = await import('../docs/js/combat/statistics.js');
const UI = await import('../docs/js/ui/statistics/details.js');
const H = await import('../docs/js/data/helpers.js');
const U = await import('../docs/js/entities/progression.js');
const P = globalThis.umbraProgression;
const options = { equippedItems: [], persistEquipment: false, skipReverseArchetype: true };
const make = (baseStats, limit = 150) => {
  const e = { id: 987625, type: 'sbire', side: 'A', awakening: 3, level: 1, seuilUmbra: limit,
    attacks: ['autoAttack'], stuff: {}, baseStats: { HP: 1000, ...baseStats } };
  E.recomputeEntityStats(e, options); return e;
};
let checks = 0;
const eq = (a, b, label) => { assert.ok(Number.isFinite(a) && Math.abs(a - b) < 1e-6, `${label}: ${a} != ${b}`); checks++; };
const ok = (value, label) => { assert.ok(value, label); checks++; };
const html = await readFile('docs/index-14.html', 'utf8');
const script = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes('window.umbraLab ='));
const sandbox = { window: {}, structuredClone, console, umbraProgression: P };
vm.createContext(sandbox); vm.runInContext(script, sandbox);
const Lab = sandbox.window.umbraLab;
for (const [key, source, attribute, other] of [
  ['physicalPen', 'brutality', 'strength', 'intelligence'], ['magicalPen', 'inflexion', 'intelligence', 'strength'],
]) {
  eq(D.getGeneratedUmbraStatConfig(source).maxPercent, 99, 'Generated-stat metadata exposes the shared ceiling');
  eq(D.getGeneratedUmbraStatConfig(source).constant, 98, 'Generated-stat metadata exposes the shared conversion');
  for (const [points, multiplier] of [[150, 1.85], [300, 2.7], [1500, 9.5]]) {
    const e = make({ [source]: points, [attribute]: points }, points);
    const score = points * multiplier * 1.5;
    eq(e.stats[key], 99 * score / (98 + score), 'Independent common-curve anchor');
  }
  for (const limit of [150, 1500]) for (const points of [0, 1, 30, 149, 150, 160, 1500])
  for (const amount of [0, 1, 150, 1500]) for (const [normal, plus] of [[0, 0], [3, 5], [200, 200], [-10, 0]]) {
    const e = make({ [source]: points, [attribute]: amount, [other]: 999, [key]: normal, [key + 'Plus']: plus }, limit);
    const before = JSON.stringify(e), row = S.getStatSystemResult(e, key), model = S.buildStatSystemModel(row, e);
    const display = UI.calculateStatsDisplay(source, e), entry = display.umbraPresentation.entries[0];
    eq(e.stats[key], row.value, 'Engine and source evaluator agree');
    eq(R.calculatePenetrationPercent(e, key), row.value, 'Combat does not convert a percentage twice');
    eq(model.contributions.reduce((sum, p) => sum + p.value, 0), row.value, 'Source amounts reconcile');
    eq(entry.value, points > 0 ? row.generated : 0, 'Umbra card only shows its own bonus');
    eq(entry.total.value, row.value, 'Value helper exposes entity total');
    assert.equal(row.state, points > 0 ? 'X' : plus > 0 ? '+' : 'normal'); checks++;
    assert.doesNotMatch(H.buildUmbraEntryExplanation(entry, display, { admin: true }), /undefined|NaN/); checks++;
    ok(row.value >= 0 && row.value <= 99, 'All sources respect the ceiling');
    if (normal >= 0) {
      const lab = Lab.calculate({ ...Lab.initialState(), mode: 'maj', seuilUmbra: limit, limit,
        attributes: { [attribute]: amount }, umbras: { [source]: points }, fixed: { [key]: normal }, plus: { [key]: plus } });
      eq(lab.results[key].total, row.value, 'New laboratory agrees with engine');
    }
    assert.equal(JSON.stringify(e), before, 'Helper reads do not mutate the entity'); checks++;
    E.recomputeEntityStats(e, options); eq(e.stats[key], row.value, 'Recompute does not accumulate penetration');
  }
  eq(make({ [key]: 20, [attribute]: 150 }).stats[key], 20, 'Normal percentage ignores attribute');
  eq(make({ [key + 'Plus']: 3, [attribute]: 150 }).stats[key], 3 + 99 * 75 / 173, 'Plus unlocks fixed attribute ratio');
  eq(R.calculatePenetrationPercent({ stats: { [key]: 20 } }, key), 20, 'Plain entity uses direct normal percentage');
  eq(R.calculatePenetrationPercent(null, key, 1000), 99, 'Explicit direct ceiling');
  const e = make({ [source]: 149, [attribute]: 149 });
  const previous = e.stats[key];
  e.modifierStats.preview = { statLeveled: { [source]: 10, [attribute]: 10 } };
  U.ComputeStatPreview(e);
  ok(S.getStatSystemResult(e, key).value > previous, 'Preview grows through the limit');
  eq(e.stats[key], previous, 'Preview does not commit its value');
  e.modifierStats.preview = {}; eq(S.getStatSystemResult(e, key).value, previous, 'Cancel preview');
  e.baseStats[source] = 170; e.baseStatSources = { crystal: { [source]: 20 } };
  eq(S.getDirectingStatResult(e, source).value, 170, 'Crystals keep full overflow');
  e.baseStatSources = {}; eq(S.getDirectingStatResult(e, source).value, 152, 'Natural overflow is reduced once');
  const constrained = S.getStatSystemResult(e, key).value; e.seuilUmbra = 1500;
  ok(S.getStatSystemResult(e, key).value > constrained, 'Raising owner limit resumes full progression');
  const copy = JSON.parse(JSON.stringify(e)); E.recomputeEntityStats(copy, options);
  eq(copy.stats[key], S.getStatSystemResult(e, key).value, 'JSON reload preserves calculation');
  const huge = P.penetrationDetails(key, 1e15, 1e15, 0, 0, undefined, 1e15);
  ok(huge.value < 99, 'Finite generated score remains below the asymptote');
  eq(H.statMaximumLabel(huge.value, 99) === 'MAX' ? 1 : 0, 1, 'Display may round the asymptote to MAX');
  const settings = { ...Lab.conversionSettings(key), agility: 150, seuilUmbra: 1500 };
  eq(Lab.conversionPoints(Lab.conversionPercent(300, settings), settings), 300, 'Converter round trip');
  const cfg = P.penetration.curve, saved = cfg.constant, old = S.getStatSystemResult(e, key).value;
  try { cfg.constant *= 2; ok(S.getStatSystemResult(e, key).value < old, 'Live balance edits invalidate the next read'); }
  finally { cfg.constant = saved; }
  const target = make({ physicalResistance: 300, magicalResistance: 300 });
  const attack = make({ [source]: 150, [attribute]: 150 });
  const damage = R.calculateResistances(target, { physical: 100, magical: 100, hybridalDamage: 100 }, attack, { precise: true });
  eq(damage.details[key === 'physicalPen' ? 'physicalResistance' : 'magicalResistance'], 300 * (1 - attack.stats[key] / 100), 'Combat penetrates the correct resistance');
  eq(damage.details[key === 'physicalPen' ? 'magicalResistance' : 'physicalResistance'], 300, 'Other damage nature retains its resistance');
  eq(damage.reducedHybridalDamage, (damage.reducedPhysicalDamage + damage.reducedMagicalDamage) / 2, 'Hybrid split uses each penetration once');
  eq(D.calculateGeneratedUmbraStatBonus(attack, source), attack.stats[key], 'Durable generated bonus agrees');
}
console.log(`PASS Brutalité / Inflexion: ${checks} checks (curves, variants, thresholds, combat, helpers, preview, reload, laboratory)`);
