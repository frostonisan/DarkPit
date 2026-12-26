import assert from 'node:assert/strict';
import { installEntityTestEnvironment } from './entity-test-environment.mjs';
await installEntityTestEnvironment();
const E = await import('../docs/js/entities/runtime.js');
const S = await import('../docs/js/entities/statSystem.js');
const D = await import('../docs/js/combat/statistics.js');
const UI = await import('../docs/js/ui/statistics/details.js');
const R = await import('../docs/js/items/resourceStocks.js');
const Progress = await import('../docs/js/entities/progression.js');
const { getStatContributions } = await import('../docs/js/entities/statProvenance.js');
const P = globalThis.umbraProgression;
let id = 997300, checks = 0;
const equal = (a, b, label) => { assert.deepEqual(a, b, label); checks++; };
const ok = (value, label) => { assert.ok(value, label); checks++; };
const near = (a, b, label) => ok(Math.abs(a - b) < 1e-6, `${label}: ${a} / ${b}`);
const recompute = entity => E.recomputeEntityStats(entity, { equippedItems: [], persistEquipment: false, skipReverseArchetype: true });
const make = (movement, agility = movement, seuilUmbra = 1500, extra = {}) => recompute({
  id: ++id, name: 'Movement regression', type: 'sbire', side: 'A', awakening: 3,
  level: { current: 1, max: 250 }, seuilUmbra, attacks: ['autoAttack'], stuff: {},
  baseStats: { HP: 100, strength: 1, intelligence: 1, movement, agility, ...extra },
});

// 100 HP, 10 carrying capacity. Changes to the ratio alone affect natural weight.
const born = (weight = 30) => make(0, 5, 1500, { HP: 100, strength: 4, intelligence: 3, weight });
const weighted = born();
equal(weighted.stats.weight, 30, 'Explicit birth replaces automatic weight');
equal(born(0).stats.weight, 0, 'An explicit zero is a valid birth weight');
weighted.stats.HP.current = 1;
weighted.level.current = 40;
equal(recompute(weighted).stats.weight, 30, 'Level and wounds do not affect weight');
weighted.baseStats.HP = 300;
equal(recompute(weighted).stats.weight, 40, 'Tripling max HP adds ten points');
const restored = JSON.parse(JSON.stringify(weighted));
equal(recompute(recompute(restored)).stats.weight, 40, 'No drift on reload or recomputation');
restored.baseStats.HP = 100;
equal(recompute(restored).stats.weight, 30, 'Original HP restores birth weight');
for (const [stat, gain] of [['agility', 20], ['strength', 40], ['intelligence', 60]]) {
  const carrier = born();
  carrier.modifierStats.preview = { statLeveled: { [stat]: gain } };
  equal(Progress.ComputeStatPreview(carrier).weight, 20, stat + ' preview triples carrying capacity');
  equal(carrier.stats.weight, 30, 'Preview preserves actual weight');
  carrier.modifierStats.preview = {};
  carrier.baseStats[stat] += gain;
  equal(recompute(carrier).stats.weight, 20, stat + ' confirmed weight agrees with preview');
}
const gear = born();
gear.baseStats.charge = 1;
gear.stuff = { slot1: ['e-weight-gear'] };
const equippedItems = [{ itemId: 'i-weight-gear', equippedId: 'e-weight-gear', equippedTo: gear.id, Stuffeffets: [
  { type: 'stat-buff', stat: 'agility', value: 20 }, { type: 'stat-malus', stat: 'weight', value: 5 },
] }];
E.recomputeEntityStats(gear, { equippedItems, persistEquipment: false });
equal(gear.stats.weight, 15, 'Equipment improves portage and applies its direct reduction once');
gear.stuff = {};
equal(recompute(gear).stats.weight, 30, 'Removing equipment restores the original weight');
const extreme = born();
extreme.baseStats.HP = 100000;
equal(recompute(extreme).stats.weight, 50, 'Natural gain is capped at twenty');
extreme.baseStatSources.crystal = { weight: -7 };
equal(recompute(extreme).stats.weight, 43, 'Permanent modifiers apply outside natural variation');
equal(getStatContributions(extreme, 'weight').map(row => [row.source, row.value]), [['Base', 30], ['Cristaux', -7]],
  'The helper attributes the reduction to the crystal without changing birth');
extreme.baseStats.HP = 1;
equal(recompute(extreme).stats.weight, 3, 'Natural reduction and crystal can exceed twenty together');
extreme.baseStatSources.crystal.weight = -40;
equal(recompute(extreme).stats.weight, 0, 'The final value cannot be negative');
equal(Progress.ComputeStatPreview(extreme).weight, 0, 'Preview preserves saturation');
for (const [hp, expected] of [[10, 20], [30, 40], [100, 60], [300, 80], [1000, 100], [5000, 100]]) {
  equal(make(0, 5, 1500, { HP: hp, strength: 4, intelligence: 3 }).stats.weight, expected, 'Automatic birth at ' + hp + ' HP');
}

// Approved examples are fixed expectations, independent of the implemented formula.
for (const [points, start, max] of [[1, 1, 3], [5, 2, 4], [10, 2, 5], [30, 4, 9],
  [50, 6, 13], [100, 13, 24], [150, 20, 32], [300, 46, 57], [1000, 89, 92], [1500, 94, 96]]) {
  const e = make(points);
  equal(e.stats.shift, { current: start, max }, `Approved reserve at ${points}`);
  equal(D.calculateMovementMaxCharges(e), max, 'Public calculation agrees with pool');
  equal(D.calculateShiftDailyStartingCharges(e), start, 'Daily reset reuses the same Umbra grant');
  const ui = UI.calculateStatsDisplay('movement', e);
  equal(ui.movementStartingCharges, start, 'Helper starting grant');
  equal(ui.movementMaxCharges, max, 'Helper maximum grant');
  near(ui.movementMarathonChance, e.stats.marathon, 'Helper Marathonien');
  near(ui.movementTrailerChance, e.stats.trailer, 'Helper Trailer');
  ok(!/NaN|undefined/.test(ui.helpContent), 'Card contains valid values');
}
const own = make(10, 10, 1500, { shift: { current: 4, max: 8 } });
equal(own.stats.shift, { current: 6, max: 13 }, 'Own reserve plus starting and max grants');
equal(D.calculateShiftDailyStartingCharges(own), 6, 'Day allowance adds native and Umbra parts');
const big = make(1500, 1500, 1500, { shift: { current: 8, max: 12 } });
equal(big.stats.shift, { current: 102, max: 108 }, 'Total reserve can exceed 100');
const capped = make(10000, 10000, 10000, { shift: { current: 20, max: 40 }, shiftPlus: 7 });
equal(S.getStatSystemResult(capped, 'shift').generated, 100, 'Only generated reserve reaches cap');
equal(capped.stats.shift.max, 147, 'Normal and plus maximum contributions add outside the cap');
const noUmbra = make(0, 17, 150, { shift: 10 });
equal(noUmbra.stats.shift, { current: 5, max: 10 }, 'Native reserve keeps its existing allowance');
equal(D.calculateMovementStartingCharges(noUmbra), 0, 'No Umbra means no additional starting charges');
equal([noUmbra.stats.marathon, noUmbra.stats.trailer], [0, 0], 'No implicit chances without sources');
const removed = make(10);
removed.stats.shift.current = 12;
removed.baseStats.movement = 0;
recompute(removed);
equal(removed.stats.shift, { current: 12, max: 1, baseDefault: true }, 'Losing the last capacity source preserves existing stock');

const blank = make(0, 0, 150, { shift: { current: 0, max: 0 } });
equal(blank.stats.shift, { current: 0, max: 1, baseDefault: true }, 'Ordinary entities retain their default capacity');
blank.adminZeroBaseline = true;
for (let i = 0; i < 3; i++) recompute(blank);
equal(blank.stats.shift, { current: 0, max: 0 }, 'Admin hard reset stays empty across recomputations');
const blankDisplay = UI.calculateStatsDisplay('shift', blank);
equal([blankDisplay.shiftMax, blankDisplay.shiftBaseMax, blankDisplay.shiftOtherMaxBonus], [0, 0, 0], 'Blank helper adds no implicit capacity or negative correction');
blank.modifierStats.preview = { statLeveled: { movement: 5 } };
Progress.ComputeStatPreview(blank);
equal(UI.calculateStatsDisplay('shift', blank).shiftMax, 4, 'A new movement gain can be previewed after hard reset');
equal(blank.stats.shift, { current: 0, max: 0 }, 'Preview does not modify the blank confirmed reserve');
blank.modifierStats.preview = {};
const blankReloaded = JSON.parse(JSON.stringify(blank));
recompute(blankReloaded);
equal(blankReloaded.stats.shift, { current: 0, max: 0 }, 'Saved admin baseline stays blank');
blankReloaded.baseStats.movement = 5; blankReloaded.baseStats.agility = 5;
recompute(blankReloaded);
equal(blankReloaded.stats.shift, { current: 0, max: 4 }, 'New Umbra capacity works after hard reset without refilling');
R.resetDailyMovement(blankReloaded, D.calculateShiftDailyStartingCharges(blankReloaded));
equal(blankReloaded.stats.shift.current, 2, 'A real day reset grants the new movement allowance');
blankReloaded.baseStats.movement = 0;
recompute(blankReloaded);
equal(blankReloaded.stats.shift, { current: 2, max: 0 }, 'Removing the new source does not erase acquired stock');
blankReloaded.baseStats.shiftPlus = 3;
recompute(blankReloaded);
equal(blankReloaded.stats.shift, { current: 2, max: 3 }, 'Explicit plus capacity remains available after hard reset');

for (const current of [0, -2, 50]) {
  own.stats.shift.current = current;
  for (let i = 0; i < 3; i++) recompute(own);
  equal(own.stats.shift.current, current, 'Repeated recalculation keeps spent stock, debt and surplus');
  const saved = structuredClone(own);
  recompute(saved);
  equal(saved.stats.shift.current, current, 'Restoring saved state never grants the starting bonus again');
}
own.stats.shift.current = 50;
own.battleBoosts = { strength: [{ mode: 'flat', value: 1 }] };
recompute(own);
equal(own.stats.shift.current, 50, 'An unrelated combat buff cannot clip movement surplus');
own.baseStats.movement = 0;
recompute(own);
equal(own.stats.shift.max, 8, 'Removing Umbra removes only generated capacity');
equal(own.stats.shift.current, 50, 'Removing Umbra does not erase stock');
own.baseStats.movement = 10;
recompute(own);
equal(own.stats.shift.current, 50, 'Restoring Umbra does not refill');
R.resetDailyMovement(own, D.calculateShiftDailyStartingCharges(own));
equal(own.stats.shift.current, 6, 'A real day reset deliberately restores the daily allowance');

for (const limit of [150, 300, 750, 1500]) {
  const e = make(1500, 1500, limit);
  const retained = P.calculateStatPointLimit(1500, 0, 0, limit).value;
  equal(e.stats.movement, retained, 'Entity threshold applies once');
  equal(S.getStatSystemResult(e, 'shift').movementCurve.limit, limit, 'Reserve uses owner threshold');
  const before = JSON.stringify(e);
  UI.calculateStatsDisplay('movement', e); UI.calculateStatsDisplay('shift', e);
  equal(JSON.stringify(e), before, 'Helper reads never mutate stock');
}
const at1000 = make(1000), at1500 = make(1500);
ok(at1500.stats.shift.max > at1000.stats.shift.max, 'Still gains maximum reserve near 1500');
ok(at1500.stats.shift.current > at1000.stats.shift.current, 'Still gains initial stock near 1500');
ok(at1500.stats.marathon > at1000.stats.marathon && at1500.stats.trailer > at1000.stats.trailer, 'Both chances still progress');
const weakAgility = make(1500, 10), weakMovement = make(10, 1500);
equal(weakAgility.stats.shift.max, at1500.stats.shift.max, 'Maximum depends on Movement');
equal(weakMovement.stats.trailer, make(10).stats.trailer, 'Trailer depends on Movement');
equal(weakMovement.stats.marathon, at1500.stats.marathon, 'Marathonien depends on Agility');
const preview = make(10, 10, 1500, { shift: { current: 4, max: 8 } });
preview.stats.shift.current = 0;
const stored = JSON.stringify(preview.stats);
preview.modifierStats.preview = { statLeveled: { movement: 140 } };
Progress.ComputeStatPreview(preview);
const previewDisplay = UI.calculateStatsDisplay('shift', preview);
equal(previewDisplay.shiftMax, 40, 'Level preview uses the new curve plus eight native capacity');
equal(previewDisplay.shiftCurrent, 0, 'Preview cannot refill an empty pool');
equal(JSON.stringify(preview.stats), stored, 'Preview leaves confirmed stats unchanged');
const oldCurve = P.progression.curves.movement;
try {
  P.progression.curves.movement = { gainPercent: 40 };
  const tuned = make(150);
  equal(tuned.stats.shift.max, 27, 'Live common curve settings affect the generated reserve');
  equal(UI.calculateStatsDisplay('movement', tuned).movementMaxCharges, 27, 'Helper follows changed common settings');
} finally {
  if (oldCurve === undefined) delete P.progression.curves.movement;
  else P.progression.curves.movement = oldCurve;
}
for (const limit of [0, 150, 1500]) {
  let prev = [0, 0, 0];
  for (let n = 0; n <= 10000; n++) {
    const retained = P.calculateStatPointLimit(n, 0, 0, limit).value;
    const rows = ['shift', 'marathon', 'trailer'].map(key => P.movementDetails(key, retained, retained, 0, 0, limit));
    rows.forEach((row, i) => { ok(row.generated >= prev[i], 'Monotone growth'); prev[i] = row.generated; });
    ok(rows[0].generated <= 100 && rows[1].generated < 99 && rows[2].generated < 99, 'All generation bounds respected');
  }
}
console.log(`Movement: ${checks} checks; approved values, additive grants, thresholds, helpers, debt, reload and daily allowance.`);
