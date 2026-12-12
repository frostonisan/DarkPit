import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve, extname, relative } from 'node:path';
import { chromium } from 'playwright';
const root=resolve('docs'), baseline=process.env.RESERVE_STORAGE_BASELINE && resolve(process.env.RESERVE_STORAGE_BASELINE);
const output=resolve(process.env.RESERVE_STORAGE_OUTPUT || 'outputs/combat-reserve-storage');
const fixture=JSON.parse(await readFile('scripts/fixtures/combat-reference.json','utf8'));
let variant='current';
const server=createServer(async(req,res)=>{
 const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 const file=resolve(root,'.'+(path==='/'?'/index.html':path));
 if(relative(root,file).startsWith('..'))return res.writeHead(403).end();
 try{
  res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.gif':'image/gif','.png':'image/png','.jpg':'image/jpeg'})[extname(file)]||'application/octet-stream');
  res.end(await readFile(variant==='baseline'&&path.startsWith('/js/')?resolve(baseline,'.'+path):file));
 }catch{res.writeHead(404).end();}
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const browser=await chromium.launch({channel:process.env.VERIFY_BROWSER||'chrome',headless:true}),report={};
try{
 for(variant of baseline?['baseline','current']:['current']){
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.locator('#game-container').waitFor({state:'attached'});
  report[variant]=await page.evaluate(async fixture=>{
   const S=await import('/js/storage/gameStorage.js'),E=await import('/js/storage/entityStorage.js');
   const Armor=await import('/js/items/armor.js'),Session=await import('/js/storage/sessionStorage.js');
   const actors=[structuredClone(fixture.armyA[0]),structuredClone(fixture.armyB[0])];
   for(const actor of actors){
    actor.stats.shift={current:3,max:5};actor.resourceStocks={shift:{temporary:1,spell:1,stuff:{}}};
    delete actor.armorLayers;
    actor.stats.armor={current:30,max:30};
    Armor.syncEntityArmorLayers(actor,{robustnessArmorMax:10,previousArmorCurrent:30,previousArmorMax:30,equippedItems:[]});
   }
   window.currentStageId='reserve-test';
   S.saveToLocalStorage('selectedArmyA',[actors[0],...structuredClone(fixture.armyA.slice(1,31))]);
   S.saveToLocalStorage('ArmyB',{armies:{'ArmyB_reserve-test':{entities:[actors[1],...structuredClone(fixture.armyB.slice(1))]}}});
   for(const key of ['equippedItems','PlayerSave','IngameItemsData'])S.saveToLocalStorage(key,key==='equippedItems'?[]:{equippedItems:[]});
   const keys=['selectedArmyA','ArmyB'],get=key=>Session.gameStorage.getItem(key);
   const parse=JSON.parse,stringify=JSON.stringify,set=Storage.prototype.setItem;
   let active=false,failWrite=false,work;const rows=[],writes=[];
   JSON.parse=function(text,...args){if(active){work.chars+=String(text).length;if(keys.some(k=>get(k)===text))work.armyParses++;}return parse(text,...args);};
   JSON.stringify=function(value,...args){if(active&&(Array.isArray(value)&&value[0]?.id!=null||value?.armies))work.armySerializations++;return stringify(value,...args);};
   Storage.prototype.setItem=function(key,value){
    if(active&&keys.includes(String(key))){if(failWrite){failWrite=false;throw new DOMException('Test quota','QuotaExceededError');}writes.push([String(key),String(value)]);}
    return set.call(this,key,value);
   };
   const check=(condition,message)=>{if(!condition)throw Error(message);};
   const run=(name,callback)=>{
    work={chars:0,armyParses:0,armySerializations:0};active=true;let error=null;
    try{callback();}catch(e){error=e.name;}finally{active=false;}
    rows.push({name,work,error,raw:keys.map(get),writes:writes.length});
   };
   try{
    for(let i=0;i<2;i++){
     const actor=actors[i],side=i?'B':'A';
     run(`${side}-prime`,()=>E.saveEntityHPToStorage(actor));
     for(let turn=0;turn<3;turn++){
      Armor.consumeEntityArmor(actor,1);
      run(`${side}-armor-${turn}`,()=>E.saveEntityArmorState(actor));
      actor.stats.shift.current--;actor.resourceStocks.shift.temporary=turn;
      run(`${side}-movement-${turn}`,()=>E.saveEntityMovementState(actor));
      actor.stats.HP.current--;
      run(`${side}-hp-${turn}`,()=>E.saveEntityHPToStorage(actor));
     }
     const saved=keys.map(get);actor.resourceStocks.shift.temporary=99;
     check(stringify(saved)===stringify(keys.map(get)),'Live resource mutations leaked into storage');
     delete actor.armorLayers;
     run(`${side}-remove-layers`,()=>E.saveEntityArmorState(actor));
     const stored=i?parse(get('ArmyB')).armies['ArmyB_reserve-test'].entities[0]:parse(get('selectedArmyA'))[0];
     check(!Object.hasOwn(stored,'armorLayers'),'Removed armor layers persisted');
     check(stored.resourceStocks.shift.temporary===2,'Armor save lost or aliased movement reserves');
     check(stored.stats.shift.current===0,'Spent movement was refilled');
    }
    const external=parse(get('selectedArmyA'));external[0].nickname='external edit';external[0].stats.HP.current=7;
    Session.gameStorage.setItem('selectedArmyA',stringify(external));
    run('external-edit',()=>E.saveEntityMovementState(actors[0]));
    check(parse(get('selectedArmyA'))[0].nickname==='external edit'&&parse(get('selectedArmyA'))[0].stats.HP.current===7,'External edit was overwritten');
    actors[0].stats.armor.current--;failWrite=true;
    run('quota-error',()=>E.saveEntityArmorState(actors[0]));
    run('quota-recovery',()=>E.saveEntityArmorState(actors[0]));
    const persistent=keys.map(get);Session.beginAdminSession();
    Session.gameStorage.setItem('selectedArmyA',stringify([actors[0]]));
    run('admin-movement',()=>E.saveEntityMovementState(actors[0]));
    actors[0].stats.armor.current--;run('admin-armor',()=>E.saveEntityArmorState(actors[0]));
    Session.endAdminSession();
    check(stringify(persistent)===stringify(keys.map(get)),'Admin write leaked into normal session');
    run('normal-return',()=>E.saveEntityMovementState(actors[0]));
    return{rows,writes};
   }finally{JSON.parse=parse;JSON.stringify=stringify;Storage.prototype.setItem=set;Session.endAdminSession();}
  },fixture);
  assert.deepEqual(errors,[]);await page.close();
  for(const row of report[variant].rows)assert.equal(row.error,row.name==='quota-error'?'QuotaExceededError':null,row.name);
 }
 const warm=report.current.rows.filter(r=>/^[AB]-(armor|movement|hp)-[12]$/.test(r.name));
 for(const row of warm){assert.equal(row.work.armyParses,0,row.name);assert.equal(row.work.armySerializations,0,row.name);}
 if(baseline){
  const states=r=>({writes:r.writes,rows:r.rows.map(({work,...state})=>state)});
  assert.deepEqual(states(report.current),states(report.baseline),'Immediate serialized bytes, write order or error behavior changed');
  const totals=r=>r.rows.reduce((sum,row)=>sum+row.work.chars,0);
  assert.ok(totals(report.current)<totals(report.baseline),'Partial writers must reduce parsed JSON');
 }
 await mkdir(output,{recursive:true});await writeFile(resolve(output,'report.json'),JSON.stringify(report,null,2));
 console.log(`PASS ${report.current.rows.length} reserve persistence cases; bytes/order parity: ${!!baseline}; no warm full-army parse/serialization.`);
}finally{await browser.close();await new Promise(done=>server.close(done));}
