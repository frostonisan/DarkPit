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
    eq(e.stats[key], score, 'Uncapped common-curve anchor after tier unlock');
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
    ok(row.value >= 0 && (row.penetrationCurve.breaking.floor < 0 || row.value <= 99), 'Ceiling only lifts with the matching Umbra tier');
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
  ok(huge.value > 99 && Number.isFinite(huge.value), 'Unlocked score is finite and uncapped');
  eq(H.statMaximumLabel(huge.value, huge.max) === 'MAX' ? 1 : 0, 0, 'Uncapped penetration never displays MAX');
  const settings = { ...Lab.conversionSettings(key), agility: 150, seuilUmbra: 1500 };
  eq(Lab.conversionPoints(Lab.conversionPercent(300, settings), settings), 300, 'Converter round trip');
  const cfg = P.penetration.effects[key].ratios, saved = cfg.source, old = S.getStatSystemResult(e, key).value;
  try { cfg.source *= 2; ok(S.getStatSystemResult(e, key).value > old, 'Live balance edits invalidate the next read'); }
  finally { cfg.source = saved; }
  const target = make({ physicalResistance: 300, magicalResistance: 300 });
  const attack = make({ [source]: 150, [attribute]: 150 });
  const damage = R.calculateResistances(target, { physical: 100, magical: 100, hybridalDamage: 100 }, attack, { precise: true });
  eq(damage.details[key === 'physicalPen' ? 'physicalResistance' : 'magicalResistance'], -100, 'Combat clamps the correct negative resistance at its unlocked floor');
  eq(damage.details[key === 'physicalPen' ? 'magicalResistance' : 'physicalResistance'], 300, 'Other damage nature retains its resistance');
  eq(damage.reducedHybridalDamage, (damage.reducedPhysicalDamage + damage.reducedMagicalDamage) / 2, 'Hybrid split uses each penetration once');
  eq(D.calculateGeneratedUmbraStatBonus(attack, source), attack.stats[key], 'Durable generated bonus agrees');
}

for (const [source, key, attribute, floorKey] of [
  ['brutality', 'physicalPen', 'strength', 'physicalResistanceFloor'],
  ['inflexion', 'magicalPen', 'intelligence', 'magicalResistanceFloor']
]) {
  for (const [depth, points] of [[10,17],[50,63],[100,113],[250,207],[500,329],[1000,496],[2500,839],[5000,1228],[10000,1789]]) {
    const prev=P.resistanceBreakDetails(source,points-1,2000), next=P.resistanceBreakDetails(source,points,2000);
    ok(prev.floor > -depth, 'Tier locked at preceding whole point'); eq(next.floor,-depth,'Independent tier threshold');
  }
  for (const [points, limit, floor] of [[0,150,0],[150,150,-100],[1500,1500,-5000],[1500,150,-250]]) {
    const e=make({[source]:points,[attribute]:points},limit), detail=R.calculateResistanceBreak(e,key);
    eq(detail.floor,floor,'Effective acquisition and ratio thresholds applied once');
    const model=UI.calculateStatsDisplay(source,e), entry=model.umbraPresentation.entries.find(x=>x.exclusive);
    eq(entry.value,floor,'Exclusive passive shows the same floor as combat');
    assert.equal(entry.state,undefined); checks++;
    eq(entry.total.value,floor,'Every passive value has the entity total');
    assert.doesNotMatch(H.buildUmbraEntryExplanation(entry,model,{admin:true}),/NaN|undefined|Infinity/); checks++;
    e.baseStats[attribute]=10000; E.recomputeEntityStats(e,options);
    eq(R.calculateResistanceBreak(e,key).floor,floor,'Attribute cannot unlock a tier');
  }
  const e=make({[source]:16,[attribute]:5000},1500);
  ok(e.stats[key]<99,'Huge attribute does not bypass locked ceiling');
  e.modifierStats.preview={statLeveled:{[source]:1}}; U.ComputeStatPreview(e);
  ok(S.getStatSystemResult(e,key).value>100,'Preview unlocks the correct ceiling');
  eq(R.calculateResistanceBreak(e,key).floor,-10,'Preview unlocks first tier');
  e.modifierStats.preview={}; eq(R.calculateResistanceBreak(e,key).floor,0,'Cancelled preview relocks tier');
  e.baseStats[source]=150; E.recomputeEntityStats(e,options);
  const target=make({physicalResistance:300,magicalResistance:300});
  const before=JSON.stringify(target), a=R.calculateResistances(target,{physical:100,magical:100,hybridalDamage:100},e,{precise:true});
  eq(a.details[floorKey],-100,'Attacker supplies floor per impact');
  const damageKey=key==='physicalPen'?'reducedPhysicalDamage':'reducedMagicalDamage';
  eq(a[damageKey],100*(1+.99*100/170),'Signed shared curve increases damage');
  assert.deepEqual(R.calculateResistances(target,{physical:100,magical:100,hybridalDamage:100},e,{precise:true}),a); checks++;
  assert.equal(JSON.stringify(target),before,'Penetration never changes target stats'); checks++;
  const noUmbra=make({[key]:5000,[key+'Plus']:5000,[attribute]:10000});
  eq(noUmbra.stats[key],99,'Normal and plus alone cannot break ceiling');
  eq(R.calculateResistanceBreak(noUmbra,key).floor,0,'No unlock without Umbra');
  const capped=R.calculateResistances(target,{physical:100,magical:100},noUmbra,{precise:true});
  ok(capped[damageKey]<=100,'No vulnerability without a matching passive');
  const plain={stats:{[source]:150,[key]:150},seuilUmbra:150};
  eq(R.calculatePenetrationPercent(plain,key),150,'Plain entities preserve unlocked penetration');
  eq(R.calculateResistanceBreak(plain,key).floor,-100,'Plain entities unlock correct tier');
  const restricted=make({[source]:150,[attribute]:150,[key]:2});
  restricted.Archetype={current:{key:'egare'}}; E.recomputeEntityStats(restricted,options);
  eq(R.calculateResistanceBreak(restricted,key).floor,0,'Restricted Umbra cannot unlock a floor');
  eq(R.calculatePenetrationPercent(restricted,key),2,'Restricted Umbra cannot lift the ceiling');
  const adjustable=make({[source]:150,[attribute]:150});
  const savedRatio=P.penetration.breaking.ratio;
  try {
    P.penetration.breaking.ratio=.25;
    eq(R.calculateResistanceBreak(adjustable,key).floor,-50,'Live unlock ratio edits apply on next read');
    P.penetration.breaking.ratio=0;
    eq(R.calculateResistanceBreak(adjustable,key).floor,0,'Removing unlock strength relocks tier');
    ok(R.calculatePenetrationPercent(adjustable,key)<99,'Ceiling relocks without persisting an unlock');
  } finally { P.penetration.breaking.ratio=savedRatio; }

}
for (const [base, pen, floor, expected] of [[100,0,-100,100],[100,80,-100,20],[100,100,-100,0],[100,180,0,0],[100,180,-10,-10],[100,180,-50,-50],[100,180,-100,-80],[0,200,-100,0],[-80,200,-50,-50]]) {
  eq(P.penetratedResistanceDetails(base,pen,floor).value,expected,'Floor permits negative resistance; never subtracts by itself');
}
for (const resistance of [0,1,69.9999,70,70.0001,100,5000,1e15,Number.MAX_VALUE]) {
  const positive=P.penetratedResistanceDetails(resistance,0,0).reduction;
  const negative=P.penetratedResistanceDetails(-resistance,0,-Number.MAX_VALUE).reduction;
  eq(positive,-negative,'Curve mirror is continuous and has no negative pole');
  ok(Number.isFinite(negative)&&negative>-1,'Finite vulnerability without singularity');
}
const both=make({brutality:150,inflexion:150,strength:150,intelligence:150});
const dual=make({physicalResistance:100,magicalResistance:100});
const normal=R.calculateResistances(dual,{physical:100,magical:100,hybridalDamage:100},both,{precise:true});
const inert=R.calculateResistances(dual,{physical:100},both,{precise:true,inert:true});
eq(normal.reducedHybridalDamage,(normal.reducedPhysicalDamage+normal.reducedMagicalDamage)/2,'Hybrid applies each nature once');
eq(inert.reducedPhysicalDamage,100*(1+.99*100/170)**2,'Inert keeps its existing sequential resistance rule');
console.log(`PASS Brutalité / Inflexion and breaking tiers: ${checks} checks`);
