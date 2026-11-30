import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { installEntityTestEnvironment } from './entity-test-environment.mjs';
await installEntityTestEnvironment();
const E=await import('../docs/js/entities/runtime.js'),D=await import('../docs/js/combat/statistics.js');
const H=await import('../docs/js/ui/statistics/details.js'),R=await import('../docs/js/entities/rules.js');
const F=await import('../docs/js/data/helpers.js');
const P=globalThis.umbraProgression;
let checks=0; const ok=(v,m)=>{assert.ok(v,m);checks++;};
const eq=(a,b,m)=>ok(Number.isFinite(a)&&Math.abs(a-b)<1e-8,`${m}: ${a} != ${b}`);
const options={equippedItems:[],persistEquipment:false,skipReverseArchetype:true};
const entity=(o,a=o,limit=150)=>{const e={id:989983,type:'sbire',side:'A',awakening:3,seuilUmbra:limit,level:1,attacks:['autoAttack'],stuff:{},stats:{},baseStats:{HP:10000,occultism:o,agility:a}};E.recomputeEntityStats(e,options);return e;};
const cases=[
 ['invisibility','occultismInvisibilityChance','calculateOccultismInvisibilityChance',65,96.9285570266819],
 ['avoidance','occultismTargetableChance','calculateOccultismTargetableChanceDisplay',98,98.97814530419373],
 ['dodge','occultismDodgeBonus','calculateOccultismDodgeBonus',75,1334],
 ['critical','occultismCritChanceBonus','calculateOccultismCritChanceBonus',25,93.60444285202436],
];
const html=await readFile('docs/index-14.html','utf8');
const script=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(s=>s.includes('window.umbraLab ='));
const context={window:{},globalThis:{umbraProgression:P}};vm.createContext(context);vm.runInContext(script,context);const L=context.window.umbraLab;
for(const limit of [0,150,1500])for(const o of [-1,0,.1,1,149,150,151,1500])for(const a of [0,30,150,1500]){
 const e=entity(o,a,limit),before=JSON.stringify(e),shown=H.calculateStatsDisplay('occultism',e);
 const lab=L.calculate({...L.initialState(),mode:'maj',seuilUmbra:limit,limit,umbras:{occultism:o},attributes:{agility:a}});
 for(const [key,id,fn,at150,at1500] of cases){
  const d=D.occultismResult(e,key),model=shown.umbraHelperCalculations[id];
  eq(D[fn](e),d.value,`${key}: combat`);eq(model.value,d.value,`${key}: helper`);
  const sum=model.parts.reduce((s,p)=>s+p.value,0);eq(key==='dodge'?Math.round(sum):sum,d.value,`${key}: contribution sum and final rounding`);
  // The laboratory only accepts nonnegative acquisition values.
  if(o>=0)eq(lab.results[id].total,d.value,`${key}: laboratory`);
  if(o<=0)eq(d.value,0,`${key}: Agility cannot activate the Umbra`);
  if(o===a&&o===limit&&[150,1500].includes(o))eq(d.value,o===150?at150:at1500,`${key}: approved calibration`);
  if(key!=='dodge')ok(d.value<P.occultism[key].max,`${key}: strict asymptote`);
  ok(model.parts.length===3&&model.parts[0].fixed,`${key}: fixed base and two real sources`);
 }
 eq(D.calculateOccultismTargetableChance(e),o>0?100-D.calculateOccultismTargetableChanceDisplay(e):0,'Targetability is the complement');
 ok(shown.umbraPresentation.entries.filter(x=>x.exclusive&&!x.passiveOf).length===1,'One exclusive parent');
 ok(shown.umbraPresentation.entries.every(x=>x.total&&!x.state&&!x.grant),'Every helper has a total, no invented X');
 assert.equal(JSON.stringify(e),before);checks++;
}
for(const [key,,fn] of cases){
 let previous=0;
 for(const n of [1,50,150,151,300,750,1500]){const value=D[fn](entity(n,n,1500));ok(value>=previous,`${key}: monotonic`);if(key!=='dodge')ok(value>previous,`${key}: continued growth`);previous=value;}
 eq(D[fn](entity(150,150,150)),D[fn](entity(150,150,1500)),`${key}: limit never renormalizes existing points`);
 ok(D[fn](entity(1500,1500,150))<D[fn](entity(1500,1500,1500)),`${key}: overflow yields less`);
 const high=D.occultismResult(entity(1e9,1e9,1e9),key);
 ok(Number.isFinite(high.value),`${key}: finite high value`);
 eq(P.occultismDetails(key,150,150).source.value,2*P.occultismDetails(key,150,150).attribute.value,`${key}: 2:1 source ratio`);
 if(key!=='dodge')assert.equal(F.statMaximumLabel(high.value,high.max),'MAX');
 else assert.equal(F.statMaximumLabel(high.value,high.max),'');
}
const e=entity(150,150),base=D.calculateOccultismDodgeBonus(e);
e.modifierStats.preview={statLeveled:{occultism:100}};ok(D.calculateOccultismDodgeBonus(e)>base,'Live preview');
e.modifierStats.preview={statLeveled:{occultism:-150}};eq(D.calculateOccultismDodgeBonus(e),0,'Umbra removal');e.modifierStats={};
const cfg=P.occultism.dodge,original=cfg.ratios.source;
try{cfg.ratios.source*=2;ok(D.calculateOccultismDodgeBonus(e)>base,'Live configuration');}finally{cfg.ratios.source=original;}
eq(D.calculateOccultismDodgeBonus(e),base,'No stale cache');
const boost=R.entityBattleBooste(e,{stat:'agility',value:100,source:'occultism-test',mode:'flat'});
ok(D.calculateOccultismDodgeBonus(e)>base,'Live attribute buff');boost.remove();eq(D.calculateOccultismDodgeBonus(e),base,'Buff cleanup');
const frozen={archetypeFrozen:true,stats:{occultism:150,agility:150}};
for(const [,,fn] of cases)eq(D[fn](frozen),0,'Frozen Umbra');
eq(D.calculateOccultismPreparationSpeedDebuff(e),100,'Preparation duration doubles');eq(D.calculateOccultismShadowFragilityPercent(e),100,'Damage doubles');
for(const precision of [0,1,30,150])eq(D.calculateInvisibleTargetAvoidChance({stats:{precision}}),50*(1-E.calculatePrecisionPercent(precision)/100),'Separate forced-target avoidance');
console.log(`Occultism: ${checks} checks passed.`);
