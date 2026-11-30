import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {installEntityTestEnvironment} from './entity-test-environment.mjs';
await installEntityTestEnvironment();
const E = await import("../docs/js/entities/runtime.js"),D = await import("../docs/js/ui/statistics/details.js");
const S = await import("../docs/js/entities/statSystem.js"),U = await import("../docs/js/entities/progression.js");
const A=await import('../docs/js/items/armor.js'),Rules = await import("../docs/js/entities/rules.js");
const P=globalThis.umbraProgression;
let checks=0;
const ok=(v,label)=>{assert.ok(v,label);checks++;};
const eq=(a,b,label)=>ok(Math.abs(a-b)<1e-8,`${label}: ${a} != ${b}`);
const options={equippedItems:[],persistEquipment:false,skipReverseArchetype:true};
const entity=(baseStats={},seuilUmbra=150)=>{
 const e={id:989918,name:'Robustesse audit',type:'sbire',side:'A',awakening:3,seuilUmbra,
  level:{current:30,max:250},attacks:['autoAttack'],stuff:{},baseStats:{HP:1000,...baseStats}};
 E.recomputeEntityStats(e,options);return e;
};
const html=await readFile(new URL('../docs/index-14.html',import.meta.url),'utf8');
const script=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(s=>s.includes('window.umbraLab ='));
const context={window:{},globalThis:{umbraProgression:P}};vm.createContext(context);vm.runInContext(script,context);
const L=context.window.umbraLab;
for(const [r,f,expected] of [[1,0,2],[10,10,27],[1,100,90],[50,50,164],[150,150,567]]){
 const e=entity({robustness:r,strength:f});
 eq(e.stats.armor.totalMax,expected,'Approved example');eq(e.armorLayers.robustness.max,expected,'Solar capacity includes direct gift');
 eq(A.calculateRobustnessBonus(r,f),expected,'Pool calculator matches examples');
}
for(const threshold of [150,300])for(const r of [0,1,10,149,150,151,300,1000])for(const f of [0,10,150,200])for(const plus of [0,7]){
 const e=entity({robustness:r,strength:f,armor:5,armorPlus:plus},threshold);
 const input=L.initialState();input.mode='maj';input.seuilUmbra=threshold;input.umbras.robustness=r;input.attributes.strength=f;input.fixed.armor=5;input.plus.armor=plus;
 const row=S.getStatSystemResult(e,'armor'),lab=L.calculate(input).results.armor;
 eq(e.stats.armor.totalMax,lab.total,'Maj matches current/max resource');eq(row.value,lab.total,'Stat engine matches Maj');
 const parts=L.contributions(lab,'maj');eq(parts.fixed+parts.plus+parts.umbra,lab.total,'Lab has no double-counted X');
 const retainedR=P.calculateStatPointLimit(r,0,0,threshold).value,retainedF=P.calculateStatPointLimit(f,0,0,threshold).value;
 eq(e.armorLayers.robustness.max,A.calculateRobustnessBonus(retainedR,retainedF,threshold),'Solar layer follows retained points');
 const before=JSON.stringify(e),h=D.calculateStatsDisplay('robustness',e);
 eq(h.umbraHelperCalculations.armorTotal.value,lab.total,'Helper entity total');
 eq(h.umbraHelperCalculations.armorBonus.value,e.armorLayers.robustness.max,'Helper solar grant');
 ok(h.helpContent.includes('data-umbra-passive="solarArmor"'),'Exclusive solar card');
 ok(!/NaN|undefined/.test(h.helpContent),'Valid helper markup');ok(JSON.stringify(e)===before,'Helper never fills or mutates resource');
}
eq(entity({armor:10000,strength:150}).stats.armor.totalMax,10000,'Fixed armor unlimited and no Force ratio');
const alone=entity({armorPlus:7,strength:100});eq(alone.stats.armor.totalMax,57,'Standalone plus uses fixed .5 ratio');eq(alone.armorLayers.robustness.max,0,'Standalone plus never regenerates');
const shared=entity({robustness:50,strength:50,armor:5,armorPlus:7});eq(shared.stats.armor.totalMax,176,'Fixed/+ and Umbra pooled once');
A.consumeEntityArmor(shared,60);const remaining=shared.stats.armor.current;
for(let i=0;i<3;i++)E.recomputeEntityStats(shared,options);
eq(shared.stats.armor.current,remaining,'Repeated recompute preserves spent armor');
const restored=JSON.parse(JSON.stringify(shared));E.recomputeEntityStats(restored,options);eq(restored.stats.armor.current,remaining,'Save/reload preserves remaining armor');
const boost=Rules.entityBattleBooste(shared,{stat:'strength',value:20,source:'robustness-audit'});
eq(shared.armorLayers.robustness.current,remaining,'Attribute buff never refills armor');
const boostedMax=shared.armorLayers.robustness.max;E.recomputeEntityStats(shared,options);eq(shared.armorLayers.robustness.max,boostedMax,'Active buff survives recompute');
boost.remove();eq(shared.armorLayers.robustness.max,164,'Removing buff restores capacity');
const frozen=entity({robustness:50,strength:50});frozen.archetypeFrozen=true;E.recomputeEntityStats(frozen,options);eq(frozen.armorLayers.robustness.max,0,'Rank restriction is retained');
A.resetEntityRegenerableArmor(shared);eq(shared.armorLayers.robustness.current,164,'Solar refill restores its reserve');eq(shared.armorLayers.external.current,0,'Solar refill leaves external reserve empty');
const preview=entity({robustness:50,strength:50});A.consumeEntityArmor(preview,30);preview.modifierStats.preview={statLeveled:{robustness:10,strength:5}};U.ComputeStatPreview(preview);
const projected=entity({robustness:60,strength:55});eq(preview.modifierStats.preview.total.armor.max,projected.stats.armor.totalMax,'Level preview matches confirmed capacity');eq(preview.stats.armor.current,134,'Preview never changes real reserve');
const cfg=P.sources.robustness,saved={...cfg.ratios},curve={...P.progression.curves.robustness};
try{
 cfg.ratios.source=2;cfg.ratios.attribute=.25;P.progression.curves.robustness.intensity=4;
 const e=entity({robustness:50,strength:50}),input=L.initialState();input.mode='maj';input.umbras.robustness=50;input.attributes.strength=50;
 ok(e.stats.armor.totalMax!==164,'Editable bases and own curve change combat capacity');eq(L.calculate(input).results.armor.total,e.stats.armor.totalMax,'Maj reads live settings');
}finally{Object.assign(cfg.ratios,saved);P.progression.curves.robustness=curve;}
const old=L.initialState();old.mode='current';old.umbras.robustness=1;old.attributes.strength=100;eq(L.calculate(old).results.armor.total,888,'Current comparison retains historical formula');
const C=await import('../docs/js/combat/statistics.js');
const presence=entity({robustness:150,strength:150});
eq(C.calculateImposingPresence(presence),49.5,'Calibrated 150 Robustness / 150 Force');
eq(C.calculateImposingPresence(entity({robustness:150})),33,'150 Robustness with no Force');
eq(C.calculateImposingPresence(entity({strength:150})),0,'Force alone grants no presence');
eq(C.calculateImposingPresence(entity({imposingPresence:7,strength:150})),7,'Normal source has no Force ratio');
const autonomous=entity({imposingPresencePlus:7,strength:150});
eq(C.calculateImposingPresence(autonomous),P.robustnessPresenceDetails(0,150,0,7).value,'Autonomous plus keeps fixed Force ratio');
eq(C.calculateImposingPresence(frozen),0,'Frozen rank-two Umbra has no presence');
for(const limit of [150,300,1500])for(const r of [0,1,50,150,151,300,1500])for(const f of [0,50,150,300])for(const fixed of [0,7])for(const plus of [0,5]) {
 const e=entity({robustness:r,strength:f,imposingPresence:fixed,imposingPresencePlus:plus},limit);
 const input=L.initialState();Object.assign(input,{mode:'maj',seuilUmbra:limit});input.umbras.robustness=r;input.attributes.strength=f;
 input.fixed.imposingPresence=fixed;input.plus.imposingPresence=plus;
 const row=S.getStatSystemResult(e,'imposingPresence'),lab=L.calculate(input).results.imposingPresence;
 eq(C.calculateImposingPresence(e),row.value,'Combat calculator matches source engine');
 eq(row.value,lab.total,'Lab matches presence including independent point limits and direct sources');
 const parts=L.contributions(lab,'maj');eq(parts.fixed+parts.plus+parts.umbra,lab.total,'Lab pools presence once');
 const card=D.calculateStatsDisplay('robustness',e).umbraPresentation;
 const entry=card.entries.find(x=>x.stat==='imposingPresence');
 eq(entry.value,r>0?row.generated:0,'Card shows only the Umbra contribution');
 eq(entry.total.value,row.value,'Value helper includes all entity sources');
 ok(!entry.exclusive&&entry.state==='X','Presence is a generated X stat, not a second passive');
}
const beforePresence=C.calculateImposingPresence(presence);
A.destroyEntityArmor(presence);
eq(C.calculateImposingPresence(presence),beforePresence,'Empty armor cannot disable presence');
const savedPresence=JSON.parse(JSON.stringify(presence));E.recomputeEntityStats(savedPresence,options);
eq(C.calculateImposingPresence(savedPresence),beforePresence,'Save/recompute preserves presence without refilling armor');
eq(savedPresence.stats.armor.current,0,'Presence has no armor refill side effect');
presence.baseStats.strength=50;E.recomputeEntityStats(presence,options);
ok(C.calculateImposingPresence(presence)<beforePresence,'Force changes take effect on next read');
const savedCurve=P.progression.curves.robustness, savedPresenceRatios={...P.robustnessPresence.ratios};
try {
 P.progression.curves.robustness={...savedCurve,intensity:4};
 const value=C.calculateImposingPresence(presence);
 P.robustnessPresence.ratios.source=savedPresenceRatios.source/2;
 ok(C.calculateImposingPresence(presence)<value,'Live balance change is not cached between reads');
} finally {P.progression.curves.robustness=savedCurve;Object.assign(P.robustnessPresence.ratios,savedPresenceRatios);}
eq(C.calculateImposingPresence(entity({robustness:150,strength:150},1500)),49.5,'Raising the limit does not renormalize attained ratios');
ok(C.calculateImposingPresence(entity({robustness:300,strength:300},1500))>49.5,'Growth continues above the 150 anchor');
let previous=0;
for(const n of [1,10,50,150,300,1500,1e9,1e100,Number.MAX_VALUE]){
 const current=P.robustnessPresenceDetails(n,n,0,0,undefined,Number.MAX_VALUE).value;
 ok(current>=previous&&Number.isFinite(current),'Unbounded curve is monotone and remains numerically finite');previous=current;
}
eq(C.calculateImposingPresence(entity({imposingPresence:150})),150,'Direct presence can exceed 99');
eq(C.calculateImposingPresence(entity({imposingPresence:500,imposingPresencePlus:250})),750,'Independent sources have no percentage ceiling');
const {getStatEffectMaximum}=await import('../docs/js/data/balanceData.js');
const {statMaximumLabel}=await import('../docs/js/data/helpers.js');
ok(getStatEffectMaximum('imposingPresence')===undefined,'No game ceiling declared for presence');
for(const [r,f,limit,expected,armor] of [[150,0,150,33,428],[150,150,150,49.5,567],
 [1500,0,1500,1694.5945945945946,15750],[1500,1500,1500,2541.891891891892,22875]]){
 const e=entity({robustness:r,strength:f},limit),row=S.getStatSystemResult(e,'imposingPresence');
 eq(C.calculateImposingPresence(e),expected,'Unbounded presence reference');
 eq(e.stats.armor.totalMax,armor,'Armor also grows without a fixed ceiling');
 eq(A.calculateRobustnessBonus(r,f,limit),armor,'Armor resource uses the same progressive curves');
 eq(getStatEffectMaximum('armor')??0,0,'No fixed armor ceiling');
 ok(statMaximumLabel(row.value,row.maximum)==='','No MAX badge for uncapped presence');
 const settings={...L.conversionSettings('imposingPresence'),agility:f,seuilUmbra:limit};
 eq(L.conversionPercent(r,settings),expected,'Forward converter follows point limit');
 eq(L.conversionPoints(expected,settings),r,'Reverse converter accepts percentages above 100');
}
ok(C.calculateImposingPresence(entity({robustness:1500,strength:1500},150))<2541.891891891892,'Natural overflow still reduces gains beyond the entity limit');
eq(C.calculateImposingPresence(entity({imposingPresence:-50})),0,'Negative direct sources cannot create negative threat');
const oldPresence=L.initialState();oldPresence.mode='current';oldPresence.umbras.robustness=150;oldPresence.attributes.strength=150;
oldPresence.fixed.imposingPresence=7;oldPresence.plus.imposingPresence=5;
eq(L.calculate(oldPresence).results.imposingPresence.total,0,'Historical laboratory does not invent presence');
console.log(`Robustesse: ${checks} checks passed.`);
