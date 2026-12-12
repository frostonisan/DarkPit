import assert from 'node:assert/strict';
import { installEntityTestEnvironment } from './entity-test-environment.mjs';
await installEntityTestEnvironment();
const { entitesNest, isEntityAvailableInMode } = await import('../docs/js/data/entityTemplates.js');
const { enrichEntityStats } = await import('../docs/js/entities/runtime.js');
const { calculateEntityPower, getAttackUmbraAccess } = await import('../docs/js/combat/statistics.js');
assert.equal(new Set(entitesNest.map(e => e.serial)).size, entitesNest.length, 'Unique catalogue serials');
assert.equal(new Set(entitesNest.map(e => e.id)).size, entitesNest.length, 'Unique catalogue selection IDs');
assert.ok(entitesNest.every(e => e.id === e.serial), 'Catalogue identity is its serial, before instantiation');
const bands = { 11:[700,900], 1:[1700,2100], 9:[2200,2800], 12:[2500,3100],
  666:[2800,3500],10:[4500,5500],4568773:[1400,1800] };
for (const serial of [2,3,4,5,6,8,13,14,774300,5132521,754331]) bands[serial]=[1400,1800];
let checks=0;
for (const template of entitesNest.filter(e=>isEntityAvailableInMode(e))) {
  for (const level of [1,10,25,40]) {
    const nativeRandom=Math.random;let seed=template.serial*31+level;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    let e;try{e=enrichEntityStats({...structuredClone(template),level});}finally{Math.random=nativeRandom;}
    const power=calculateEntityPower(e,{equipment:[]}).score;
    assert.ok(Number.isFinite(power)&&power>0,`${template.name} level ${level}: finite Power`);
    assert.ok(e.stats.HP.max>0&&e.stats.HP.current===e.stats.HP.max,`${template.name}: complete initial health`);
    for(const[key,value]of Object.entries(e.stats))if(typeof value==='number')assert.ok(Number.isFinite(value),`${template.name}: ${key}`);
    if(level===1){
      const band=bands[template.serial];if(band)assert.ok(power>=band[0]&&power<=band[1],`${template.name}: Power ${power} outside ${band}`);
      const access=e.attackDetails.flatMap(a=>getAttackUmbraAccess(e,a));
      for(const row of access.filter(x=>x.owned>0))assert.ok(access.some(x=>x.key===row.key&&x.usable),`${template.name}: owned ${row.key} cannot work with any attack`);
    }
    checks++;
  }
}
console.log(`PASS: unique catalogue identities, ${checks} level profiles, base Power bands and compatible native offensive Umbras.`);
