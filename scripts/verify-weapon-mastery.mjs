import assert from 'node:assert/strict';
import { installEntityTestEnvironment } from './entity-test-environment.mjs';
await installEntityTestEnvironment();
const E = await import('../docs/js/entities/runtime.js');
const S = await import('../docs/js/entities/statSystem.js');
const D = await import('../docs/js/combat/statistics.js');
const H = await import('../docs/js/ui/statistics/details.js');
const P = globalThis.umbraProgression;
let checks = 0;
const eq = (a,b,label) => { assert.ok(Number.isFinite(a) && Math.abs(a-b)<1e-8, `${label}: ${a} != ${b}`); checks++; };
const ok = (v,label) => { assert.ok(v,label); checks++; };
const recalc = e => E.recomputeEntityStats(e,{equippedItems:[],persistEquipment:false,skipReverseArchetype:true});
const fixture = (baseStats, seuilUmbra=1500) => {
  const e={id:989780,type:'sbire',side:'A',awakening:3,seuilUmbra,level:1,attacks:['autoAttack'],stuff:{},stats:{},baseStats:{HP:1000,...baseStats}};
  recalc(e); return e;
};
const effects=[['charge','charge','weaponMasteryChargeBonus'],['weaponOrfevre','orfevre','weaponOrfevreBonus'],['weaponCollector','trophy','weaponMasteryTrophyChance']];
for (const n of [0,1,10,150,1500]) {
  const e=fixture({weaponMastery:n,strength:n}), before=JSON.stringify(e), display=H.calculateStatsDisplay('weaponMastery',e);
  for (const [stat,key,id] of effects) {
    const expected=P.weaponMasteryDetails(key,n,n,0,0,1500).value;
    eq(e.stats[stat],expected,`${stat} runtime ${n}`);
    eq(display.umbraHelperCalculations[id].value,expected,`${stat} helper ${n}`);
    const entry=display.umbraPresentation.entries.find(x=>x.id===id);
    eq(entry.value,expected,`${stat} card ${n}`);
    ok(entry.exclusive===(stat==='charge'),`${stat} exclusivity`);
    assert.equal(entry.state,stat==='charge'?'':'X'); checks++;
    const parts=display.umbraHelperCalculations[id].parts;
    eq(parts.reduce((sum,p)=>sum+p.value,0),expected,`${stat} calculation reconciles`);
  }
  eq(Object.keys(e.stuff).length,e.stats.charge,'Slot allocation matches Charge');
  eq(E.getWeaponOrfevreStuffActivePercent(e),Math.round(e.stats.weaponOrfevre*100)/100,'Equipment pass uses same threshold and formula');
  assert.equal(JSON.stringify(e),before,'Read-only helpers');checks++;
}
const at150=fixture({weaponMastery:150,strength:150},150), at1500=fixture({weaponMastery:1500,strength:1500});
eq(at150.stats.charge,9,'150: nine slots');eq(at150.stats.weaponOrfevre,41,'150: 41%');eq(at150.stats.weaponCollector,40,'150: 40%');
eq(at1500.stats.charge,18,'1500: eighteen slots');eq(at1500.stats.weaponOrfevre,97.23575457580293,'1500 equipment');eq(at1500.stats.weaponCollector,96.0123320181122,'1500 collection');
const low=fixture({weaponMastery:1500,strength:1500},150);
for(const [stat] of effects)ok(low.stats[stat]<at1500.stats[stat],`${stat} threshold overflow retained`);
for(const force of [0,150,1500])eq(fixture({weaponMastery:150,strength:force}).stats.charge,9,'Force never adds Charge');
for(const mastery of [1,150,1500]){
  const e=fixture({weaponMastery:mastery,strength:150});eq(e.stats.weaponOrfevre,41,'Force controls Orfevre');eq(e.stats.weaponCollector,40,'Force controls collection');
}
for(const stat of ['weaponOrfevre','weaponCollector']){
  const plain=fixture({[stat]:7,strength:1500});eq(plain.stats[stat],7,`${stat} autonomous normal has no ratio`);
  const plus=fixture({[stat]:7,[stat+'Plus']:3,strength:150});
  ok(plus.stats[stat]>10,`${stat}+ applies Force without Umbra`);
  assert.equal(S.getStatSystemResult(plus,stat).state,'+');checks++;
  plus.baseStats.weaponMastery=1;recalc(plus);
  assert.equal(S.getStatSystemResult(plus,stat).state,'X');checks++;
  eq(plus.stats[stat],(stat==='weaponOrfevre'?41:40)+10,`${stat} direct and plus count once`);
}
const direct=fixture({charge:100,strength:1500});eq(direct.stats.charge,18,'Total cap includes base slots');eq(Object.keys(direct.stuff).length,18,'Actual capacity capped');
eq(fixture({charge:-4}).stats.charge,-4,'Negative Charge debt preserved');eq(D.calculateChargeEquipmentSlots(null,-4),0,'Negative debt grants no slots');
eq(fixture({chargePlus:99}).stats.charge,0,'No autonomous Charge+ variant');
const debt={stuff:Object.fromEntries(Array.from({length:25},(_,i)=>['slot'+(i+1),['e'+i]])),modifierStats:{durable:{stuff:{byId:{}}}}};
E.normalizeStuffSlots(debt,100,{persistEquipment:false,protectedIds:new Set(Array.from({length:25},(_,i)=>'e'+i))});
eq(Object.keys(debt.stuff).length,18,'Protected malus equipment cannot bypass hard capacity');
const e=fixture({weaponMastery:150,strength:150},150);
e.modifierStats.preview={statLeveled:{strength:150}};
const preview=S.getStatSystemResult(e,'weaponOrfevre').value;ok(preview>41,'Force preview increases effect');
ok(D.getFinalWeaponCollectorBonus(e)>40,'Codex still previews the collector bonus');
eq(D.getFinalWeaponCollectorBonus(e,{preview:false}),40,'Loot ignores unconfirmed Force preview');
e.modifierStats.preview={statLeveled:{weaponCollector:50}};
eq(D.getFinalWeaponCollectorBonus(e),90,'Codex still previews a direct collector bonus');
eq(D.getFinalWeaponCollectorBonus(e,{preview:false}),40,'Loot ignores unconfirmed direct collector preview');
e.modifierStats.preview={statLeveled:{weaponMastery:-150}};eq(S.getStatSystemResult(e,'weaponOrfevre').value,0,'Removing Umbra removes X');
e.modifierStats={};
const old=P.weaponMastery.charge.ratio;
try { P.weaponMastery.charge.ratio*=2;ok(S.getStatSystemResult(e,'charge').value>9,'Live configuration takes effect'); }
finally { P.weaponMastery.charge.ratio=old; }
eq(S.getStatSystemResult(e,'charge').value,9,'No stale configuration cache');
eq(H.calculateStatsDisplay('weaponMastery',e,0).umbraPresentation.entries[0].value,0,'Explicit helper preview removes Charge');
eq(e.stats.charge,9,'Explicit helper preview is read only');
const amplification=E.buildWeaponOrfevreStuffModifier({physicalDamage:100,physicalResistance:-100,extraLife:1},41);
eq(amplification.effective.physicalDamage,141,'Equipment bonus amplified once');
ok(amplification.effective.physicalResistance>-100,'Equipment malus attenuated');
eq(amplification.effective.extraLife,1,'Life exclusion preserved');
const gearOwner=fixture({weaponMastery:150,strength:100});
const item={equippedId:'e-mastery-regression',equippedTo:gearOwner.id,itemId:'i-mastery-regression',itemType:['stuff'],
  Stuffeffets:[{type:'stat-buff',stat:'strength',value:50},{type:'stat-buff',stat:'weaponOrfevre',value:20},
    {type:'stat-buff',stat:'physicalDamage',value:100}]};
gearOwner.stuff.slot1=[item.equippedId];
const equip=()=>E.recomputeEntityStats(gearOwner,{equippedItems:[item],persistEquipment:false,skipReverseArchetype:true});
for(let i=0;i<3;i++){
  equip();eq(E.getWeaponOrfevreStuffActivePercent(gearOwner),61,'Raw equipment points feed a single amplification pass');
  eq(gearOwner.stats.strength,181,'Amplified Force does not recursively amplify its own equipment');
  eq(gearOwner.stats.physicalDamage,161,'Repeated recompute does not compound amplification');
}
const U=await import('../docs/js/entities/progression.js');
gearOwner.modifierStats.preview={statLeveled:{strength:50}};U.ComputeStatPreview(gearOwner);
const projected=structuredClone(gearOwner.modifierStats.preview.total);
gearOwner.modifierStats.durable.statLeveled={strength:50};delete gearOwner.modifierStats.preview;equip();
for(const key of ['strength','weaponOrfevre','physicalDamage','charge'])eq(gearOwner.stats[key],projected[key],`${key} equipment preview matches applied points`);
for(const stat of ['weaponMastery','strength']){
  const old=P.progression.curves[stat].intensity;
  const sample=fixture({weaponMastery:65,strength:65}),key=stat==='weaponMastery'?'charge':'weaponOrfevre';
  const baseline=S.getStatSystemResult(sample,key).weaponMasteryCurve.raw;
  try {P.progression.curves[stat].intensity=10;ok(S.getStatSystemResult(sample,key).weaponMasteryCurve.raw>baseline,`${stat} uses its shared curve`);}
  finally {if(old==null)delete P.progression.curves[stat].intensity;else P.progression.curves[stat].intensity=old;}
}
console.log(`Weapon mastery: ${checks} checks passed.`);
