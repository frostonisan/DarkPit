import assert from 'node:assert/strict';
import { installEntityTestEnvironment } from './entity-test-environment.mjs';
await installEntityTestEnvironment();
const E = await import('../docs/js/entities/runtime.js');
const D = await import('../docs/js/combat/statistics.js');
const UI = await import('../docs/js/ui/statistics/details.js');
const H = await import('../docs/js/data/helpers.js');
const R = await import('../docs/js/items/resourceStocks.js');
const L = await import('../docs/js/entities/lifeReserve.js');
const A = await import('../docs/js/combat/astralReturn.js');
const P = globalThis.umbraProgression;
const near = (a,b) => assert.ok(Math.abs(a-b) < 1e-8, `${a} != ${b}`);
const entity = (baseStats, limit = 150) => E.recomputeEntityStats({id: 998719, name: 'Umbra regression',
  type: 'sbire', side: 'A', awakening: 3, seuilUmbra: limit, stuff: {}, level: 1, attacks: ['autoAttack'],
  baseStats: {HP: 1000, ...baseStats}}, {equippedItems: [], persistEquipment: false, skipReverseArchetype: true});

for (const n of [0,1,79,150,300,1500,1e6]) {
  const e = entity({transcendence: 1, intelligence: n}, Math.max(150,n));
  const heal = D.calculateExtraLifeResurrect(e);
  assert.ok(heal.totalPercent >= 20 && heal.totalPercent < 99);
  const display = UI.calculateStatsDisplay('transcendence',e);
  const entry = display.umbraPresentation.entries.find(row => row.id === 'improvedResurrection');
  near(entry.value, heal.totalPercent - 20); near(entry.total.value, heal.totalPercent);
  near(display.resurrectionHealing[0].restoredHP, heal.restoredHP);
}
const e = entity({transcendence: 1, intelligence: 1500},1500);
const healing = D.calculateExtraLifeTotalPercent(e);
e.seuilUmbra = 150;
assert.ok(D.calculateExtraLifeTotalPercent(e) < healing);
const gain = P.progression.curves.intelligence?.gainPercent;
const previous = P.progression.curves.intelligence;
P.progression.curves.intelligence = {...previous, gainPercent: 170};
assert.notEqual(D.calculateExtraLifeTotalPercent(e), D.calculateExtraLifeTotalPercent(entity({transcendence: 1,intelligence: 0})));
e.seuilUmbra = 1500; assert.ok(D.calculateExtraLifeTotalPercent(e) > healing);
if (previous) {P.progression.curves.intelligence = previous; if (gain !== undefined) previous.gainPercent = gain;}
else delete P.progression.curves.intelligence;
near(D.calculateExtraLifeIntelPercent(entity({intelligence:1500},1500)),0);
assert.ok(P.precisionPercent(294) < 80);
near(P.precisionPercent(294),79.95058552524455);
near(P.movementDetails('starting',1,2714,0,0,2714).generated,98.50008748364651);
for (const [key,id,maximum] of [['vivacite','agileRetreat',49],['weaponMastery','weaponOrfevreBonus',100]]) {
  const display = UI.calculateStatsDisplay(key,entity({[key]:1e6,strength:1e6,agility:1e6},1e6));
  const row = display.umbraPresentation.entries.find(row => row.id === id);
  assert.equal(row.maximum,maximum); assert.equal(H.statMaximumLabel(row.value,row.maximum),'MAX');
}
for (const n of [1e150,1e155,1e200,1e300]) {
  for (const [key,cfg] of Object.entries(P.sources)) if (cfg.progressive) {
    assert.ok(Number.isFinite(P.calculateProgressivePower(n,n,cfg,key,n)), key);
  }
  assert.ok(Number.isFinite(P.criticalDamageDetails(n,n).value));
}

// Match the old tick deadlines exactly for ordinary budgets, also at epoch dates.
for (const start of [0,1.8e12]) for (const amount of [1,2,7,100,931,978,1001]) {
  const tick = amount < 10 ? 1 : amount < 100 ? 2 : 3;
  const effect = {startedAt:start, durationMs:2040.703308874429, expiresAt:start+2040.703308874429,
    amount, delivered:0, tickAmount:tick};
  for (let k=0;k<=20;k++) {
    const now = start + effect.durationMs*k/20;
    let due=0;
    while (due < amount) {
      const next=Math.min(amount,due+tick);
      if(now < start + effect.durationMs * next / amount) break;
      due=next;
    }
    near(A.astralReturnDue(effect,now),due);
  }
}
const hugeHeal={startedAt:1.8e12,expiresAt:1.8e12+2000,durationMs:2000,amount:1e20,delivered:1e20-16384,tickAmount:3};
assert.equal(A.astralReturnDue(hugeHeal,hugeHeal.expiresAt),hugeHeal.amount);
assert.ok(A.astralReturnNextAt({...hugeHeal,delivered:0},hugeHeal.startedAt)>hugeHeal.startedAt);

// Compare the compact native reserve against individual timers through mixed
// consumption, living/dead days, and JSON round trips. No equipment semantics change.
let native={stats:{extraLife:{max:40,current:40}},stuff:{}};
L.ensureNativeLifeReserve(native,40,40,1);
const slots=Array.from({length:40},(_,i)=>({maxRegen:(i+1)*3,currentRegen:(i+1)*3,readySince:1}));
let day=1, seed=7169;
for(let turn=0;turn<500;turn++) {
  seed=(seed*1664525+1013904223)>>>0;
  if(seed%3) {
    const eligible=slots.map((slot,i)=>({slot,i})).filter(({slot})=>slot.currentRegen===slot.maxRegen)
      .sort((a,b)=>a.slot.readySince-b.slot.readySince||a.i-b.i)[0];
    assert.equal(R.consumeRechargeableLife(native,'extraLife'),!!eligible);
    if(eligible) {eligible.slot.currentRegen=0;delete eligible.slot.readySince;}
  } else {
    const elapsed=seed%9+1, alive=seed%5!==0;day+=elapsed;
    R.advanceLifeRegen(native,'extraLife',elapsed,day,alive);
    if(alive) for(const slot of slots) {
      const before=slot.currentRegen;slot.currentRegen=Math.min(slot.maxRegen,before+elapsed);
      if(slot.currentRegen===slot.maxRegen && slot.readySince==null) slot.readySince=day-elapsed+slot.maxRegen-before;
    }
  }
  assert.equal(native.stats.extraLife.current,slots.filter(s=>s.currentRegen===s.maxRegen).length);
  for(let i=0;i<40;i++) assert.deepEqual(L.nativeLifeSlot(native.extraLifeRegen,i+1),slots[i]);
  if(turn%13===0) native=JSON.parse(JSON.stringify(native));
}
const large={stats:{extraLife:{max:1e9,current:1e9}},stuff:{}};
E.ensureExtraLifeRegen(large,large.stats.extraLife);
assert.ok(large.extraLifeRegen.groups.length<=2);
assert.ok(R.consumeRechargeableLife(large,'extraLife'));
assert.equal(large.stats.extraLife.current,1e9-1);
assert.equal(L.nativeLifeSlot(large.extraLifeRegen,1000).maxRegen,3000);
L.consumeNativeLife(large.extraLifeRegen,1000);R.syncLifeCurrent(large,'extraLife');
assert.equal(large.stats.extraLife.current,1e9-2);
L.refillNativeLife(large.extraLifeRegen);R.syncLifeCurrent(large,'extraLife');
assert.equal(large.stats.extraLife.current,1e9);
assert.ok(JSON.stringify(large).length<500);
const previewEntity={};L.ensureNativeLifeReserve(previewEntity,200,200,1);
for(let index=1;index<=129;index++) L.consumeNativeLife(previewEntity.extraLifeRegen,index);
L.advanceNativeLife(previewEntity.extraLifeRegen,390,391);
const next=L.firstNativeLife(previewEntity.extraLifeRegen);
assert.equal(next.index,130);
assert.ok(L.nativeLifePreview(previewEntity.extraLifeRegen).some(entry=>entry.id===next.id));
const resetEntity = entity({extraLife:1100});
L.consumeNativeLife(resetEntity.extraLifeRegen,1000);R.syncLifeCurrent(resetEntity,'extraLife');
assert.equal(resetEntity.stats.extraLife.current,1099);
const reset = await (await import('../docs/js/entities/progression.js')).resetEntityProgression(resetEntity);
assert.equal(reset.ok,true);
assert.equal(resetEntity.stats.extraLife.current,1100);
assert.equal(L.nativeLifeSlot(resetEntity.extraLifeRegen,1000).currentRegen,3000);
console.log('Umbra effects: curves, contribution totals/MAX, large numbers, exact healing deadlines and 500 reserve histories passed.');
