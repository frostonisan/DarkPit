import assert from 'node:assert/strict';
import { installEntityTestEnvironment } from './entity-test-environment.mjs';
await installEntityTestEnvironment();
const E = await import('../docs/js/entities/runtime.js');
const D = await import('../docs/js/combat/statistics.js');
const H = await import('../docs/js/ui/statistics/details.js');
const P = globalThis.umbraProgression;
let checks = 0;
const eq = (a,b,label) => { assert.ok(Number.isFinite(a)&&Math.abs(a-b)<1e-8,`${label}: ${a} != ${b}`);checks++; };
const ok = (v,label) => { assert.ok(v,label);checks++; };
const recalc=e=>E.recomputeEntityStats(e,{equippedItems:[],persistEquipment:false,skipReverseArchetype:true});
const entity=(m,intelligence=m,limit=1500)=>{
  const e={id:989780,type:'sbire',side:'A',awakening:3,seuilUmbra:limit,level:1,attacks:['autoAttack'],stuff:{},stats:{},
    baseStats:{HP:10000,mysticism:m,intelligence}};
  recalc(e);return e;
};
const parameters=[
  ['proc','mysticismProcChance','calculateMysticismProcChance',1,20,90.25602265856222],
  ['trance','mysticismTranceDuration','calculateMysticismTranceDuration',1000,12,19.723880597014926],
  ['preparation','mysticismPreparationAcceleration','calculateMysticismPreparationAcceleration',1,199,388.58988324460336],
  ['damage','mysticismDamageBonus','calculateMysticismTotalDamageBonus',1,60,2577.5675675675675],
];
for(const n of [0,1,10,150,1500]){
  const e=entity(n),before=JSON.stringify(e),shown=H.calculateStatsDisplay('mysticism',e);
  for(const [key,id,fn,factor,at150,at1500] of parameters){
    const d=D.mysticismResult(e,key),model=shown.umbraHelperCalculations[id];
    eq(D[fn](e)/factor,d.value,`${key} runtime units`);
    eq(model.value,d.value,`${key} helper total`);eq(shown[id]/factor,d.value,`${key} display units`);
    eq(model.parts.reduce((sum,p)=>sum+p.value,0),d.value,`${key} contributions reconcile`);
    ok(model.parts.length===3&&model.parts.every(p=>!p.rounded),`${key} precise base, Mysticisme and Intelligence`);
    if(n===150||n===1500)eq(d.value,n===150?at150:at1500,`${key} approved calibration ${n}`);
    eq(d.source.value,d.attribute.value*2,`${key} Mysticisme twice Intelligence at equal points`);
    if(key!=='damage')ok(d.value<P.mysticism[key].max,`${key} asymptote`);
  }
  const entries=shown.umbraPresentation.entries;
  ok(entries.length===4&&entries.every(e=>e.exclusive||e.passiveOf),'Four exclusive parameters');
  ok(entries.filter(e=>e.exclusive&&!e.passiveOf).length===1,'Single Transe mystique parent');
  ok(entries.every(e=>!e.state&&!e.grant),'No autonomous statistics or extra gifts');
  ok(entries.filter(e=>e.signed).length===2,'Only acceleration and damage carry a plus sign');
  assert.equal(JSON.stringify(e),before,'Read-only helper');checks++;
}
const inactive=entity(0,1500);
for(const [key,,fn] of parameters){eq(D[fn](inactive),0,`${key} cannot activate without Mysticisme`);eq(D.mysticismResult({archetypeFrozen:true,stats:{mysticism:150,intelligence:150}},key).value,0,`${key} frozen inactive`);}
const e=entity(150,150,150),baseline=parameters.map(([key])=>D.mysticismResult(e,key).value);
e.seuilUmbra=1500;recalc(e);
for(const [i,[key]] of parameters.entries())eq(D.mysticismResult(e,key).value,baseline[i],`${key} limit change does not rescale existing points`);
for(const [key,,fn,factor] of parameters){
  ok(D[fn](entity(1500,1500,150))/factor<D[fn](entity(1500))/factor,`${key} point overflow applies`);
  let previous=0;
  for(const n of [1,10,50,150,151,300,750,1500]){const value=D.mysticismResult(entity(n),key).value;ok(value>previous,`${key} monotonic at ${n}`);previous=value;}
}
for(const source of ['mysticism','intelligence']){
  e.modifierStats.preview={statLeveled:{[source]:100}};
  for(const [i,[key]] of parameters.entries())ok(D.mysticismResult(e,key).value>baseline[i],`${key} reacts to ${source} preview`);
}
e.modifierStats.preview={statLeveled:{mysticism:-150}};
for(const [key] of parameters)eq(D.mysticismResult(e,key).value,0,`${key} lost Umbra`);
e.modifierStats={};
const cfg=P.mysticism.damage,original=cfg.ratios.source;
try{cfg.ratios.source*=2;eq(D.calculateMysticismTotalDamageBonus(e),60+100/3,'Live balance configuration');}
finally{cfg.ratios.source=original;}
eq(D.calculateMysticismTotalDamageBonus(e),60,'No stale ratio cache');
ok(D.calculateMysticismTotalDamageBonus(entity(3000,3000,3000))>D.calculateMysticismTotalDamageBonus(entity(1500)),'Damage continues beyond 1500');
console.log(`Mysticism: ${checks} checks passed.`);
