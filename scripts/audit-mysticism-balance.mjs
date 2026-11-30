import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
// AUDIT_PLAN=full (default), groups, or budget. AUDIT_SOURCE can point at a
// previous source-snapshot.json to test exactly that engine revision. Use a new
// AUDIT_OUTPUT folder whenever this fixture changes; raw runs are immutable.
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const plan=process.env.AUDIT_PLAN||'full';
assert.ok(['full','groups','budget'].includes(plan),'Unknown AUDIT_PLAN');
const suffix={full:'final',groups:'groups4s',budget:'budget'}[plan];
const root = resolve('docs'), output = resolve(process.env.AUDIT_OUTPUT || `outputs/mysticism-balance-20261130-${suffix}`);
await mkdir(output, { recursive: true });
// All trials in a run use the same source bytes, even if another editor saves
// a module while simulations are in progress. Assets can remain streamed.
const sourceFiles = new Map(), hashes = {};
const frozen = process.env.AUDIT_SOURCE ? JSON.parse(await readFile(resolve(process.env.AUDIT_SOURCE),'utf8')) : null;
const names = frozen ? Object.keys(frozen) : await readdir(root, { recursive: true });
for (const name of names.sort()) {
 if (!/\.(?:js|html|css)$/.test(name)) continue;
 const path = resolve(root, name), bytes = frozen ? Buffer.from(frozen[name]) : await readFile(path);
 sourceFiles.set(path, bytes); hashes[name.replaceAll('\\','/')] = createHash('sha256').update(bytes).digest('hex');
}
const manifest = resolve(output, 'source-hashes.json');
let previous; try { previous = JSON.parse(await readFile(manifest,'utf8')); } catch {}
if(previous)assert.deepEqual(hashes,previous,'Cannot mix source versions in one audit; choose another output folder.');
await writeFile(manifest,JSON.stringify(hashes,null,2));
await writeFile(resolve(output,'source-snapshot.json'),JSON.stringify(Object.fromEntries([...sourceFiles].map(([path,bytes])=>[path.slice(root.length+1).replaceAll('\\','/'),bytes.toString('utf8')]))));
const fixtureHash=createHash('sha256').update(await readFile(new URL(import.meta.url))).digest('hex');
let previousFixture;try{previousFixture=await readFile(resolve(output,'fixture-sha256.txt'),'utf8');}catch{}
if(previousFixture)assert.equal(fixtureHash,previousFixture,'Cannot mix fixtures in one audit.');
await writeFile(resolve(output,'fixture-sha256.txt'),fixtureHash);
await writeFile(resolve(output,'fixture-script.mjs'),await readFile(new URL(import.meta.url)));
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  if (!file.startsWith(root + sep)) return res.writeHead(403).end();
  try { res.setHeader('Content-Type', ({ '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml' })[extname(file)] || 'application/octet-stream'); res.end(sourceFiles.get(file) || await readFile(file)); }
  catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome', headless: true });

// Balance measurements, not FPS measurements. Every fight runs sequentially
// through the real combat engine and its seeded simulation clock.
const errors=[],cases=[];
const add=(mode,points,build,profile='standard',extra={})=>cases.push({
 id:`${mode}-${points}-${build}-${profile}${extra.idSuffix||''}`,mode,points,build,profile,
 limit:Math.max(150,points),count:8,population:2,hp:mode==='dps'?1e9:2000,
 opponent:mode==='dps'?'dummy':'ambidextry',durationMs:mode==='dps'?60000:120000,...extra});
for(const n of [1,10,50,150,300,750,1500]){
 add('dps',n,'none','standard',{count:1});add('dps',n,'mysticism','standard',{count:[150,1500].includes(n)?10:3});add('dps',n,'legacy','standard',{count:2});
}
for(const n of [150,1500])for(const profile of ['fast','slow']){
 add('dps',n,'none',profile,{count:1});add('dps',n,'mysticism',profile,{count:6});add('dps',n,'legacy',profile,{count:2});
}
for(const n of [150,1500])for(const profile of ['standard','slow'])for(const build of ['ambidextry','criticalPower'])add('dps',n,build,profile,{count:profile==='standard'?10:6});
for(const n of [150,1500])for(const build of ['mysticism+ambidextry','mysticism+criticalPower'])add('dps',n,build,'standard',{count:4});
for(const n of [150,1500])for(const profile of ['standard','slow'])for(const opponent of ['none','ambidextry','criticalPower'])
 add('duel',n,'mysticism',profile,{opponent,count:opponent==='none'?2:6,idSuffix:`-vs-${opponent}`});
for(const profile of ['standard','slow'])for(const opponent of ['ambidextry','criticalPower'])
 add('duel',1500,'mysticism',profile,{opponent,hp:100000,count:6,idSuffix:`-vs-${opponent}-tank`});
for(const population of [10,40,80])for(const n of [150,1500])
 add('group',n,'mysticism','standard',{population,opponent:'ambidextry',count:2,durationMs:4000,idSuffix:`-${population}`});
// Separately show that 1500 entered points with a 150 limit are not the 1500-limit build.
add('dps',1500,'mysticism','standard',{limit:150,count:6,idSuffix:'-limit150'});
for(const n of [150,1500])add('dps',n,'mysticism','standard',{umbraPoints:1,count:6,idSuffix:'-M1'});
add('dps',1500,'mysticism','standard',{intelligencePoints:1,count:6,idSuffix:'-I1'});
if(plan==='groups')cases.splice(0,cases.length,...cases.filter(c=>c.mode==='group'));
if(plan==='budget'){
 cases.length=0;
 for(const n of [150,1500])for(const peer of ['ambidextry','criticalPower'])
  add('dps',n,'mysticism+'+peer,'standard',{umbraPoints:n/2,count:6,idSuffix:'-budget-split'});
 for(const peer of ['ambidextry','criticalPower'])
  add('dps',1500,'mysticism+'+peer,'standard',{umbraPointsByKey:{mysticism:1,[peer]:1499},count:6,idSuffix:'-budget-dip'});
}
const selected=process.env.AUDIT_FILTER?cases.filter(c=>new RegExp(process.env.AUDIT_FILTER).test(c.id)):cases;
await writeFile(resolve(output,'cases.json'),JSON.stringify(cases,null,2));
const {appendFile}=await import('node:fs/promises');
const path=resolve(output,'trials.jsonl');let rows=[];
try{rows=(await readFile(path,'utf8')).trim().split('\n').filter(Boolean).map(JSON.parse);}catch{}
const done=new Set(rows.map(r=>`${r.caseId}/${r.index}`));
const jobs=[];
for(let index=0;index<Math.max(...cases.map(c=>c.count));index++){
 const ordered=index%2?[...selected].reverse():selected;
 for(const c of ordered)if(index<Math.min(c.count,Number(process.env.AUDIT_LIMIT)||Infinity)&&!done.has(`${c.id}/${index}`))jobs.push({c,index});
}
let page;
try{
 page=await browser.newPage({viewport:{width:1440,height:960}});page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
 await page.evaluate(async()=>{
  const UI=await import('/js/ui/application.js'),E=await import('/js/entities/runtime.js'),C=await import('/js/rendering/entities.js');
  const G=await import('/js/storage/gameStorage.js'),State=await import('/js/app/state.js'),Sim=await import('/js/debug/simulation.js');
  const Stats=await import('/js/combat/statistics.js');
  UI.createGameContainer();UI.GameUi();G.setAdminMode(true);window.levelRunning='admin';document.querySelector('.worldmap')?.remove();
  State.configureBattleActionManager({createStartButton:c=>c,createFleeButton:c=>c,createQuitButton:c=>c});
  const template=(await import('/js/data/entityTemplates.js')).entitesNest.find(e=>e.serial===900013);
  const grid=document.createElement('div');grid.id='hexGrid';grid.style.cssText='position:absolute;inset:60px;';document.getElementById('game-container').append(grid);
  window.auditTrial=async(c,index)=>{
   const flip=index%2===1,subjectSide=flip?'B':'A',half=c.population/2;
   grid.replaceChildren();E.entites.length=0;
   for(let i=0;i<c.population;i++){
    const subject=i<half,side=subject?subjectSide:subjectSide==='A'?'B':'A';
    const build=subject?c.build:c.opponent,variant=build==='legacy'?'mysticism':build;
    const n=c.points,prep={fast:100,standard:1500,slow:6000}[c.profile];
    const attack={functionName:'mystic-audit-'+i,attackId:'mystic-audit-'+i,displayName:'Attaque de contrôle',combatFunction:'Attaquant',
     attacknature:['piercingDamage'],essences:['yellow'],essenceSlots:[{slotId:'audit-yellow',kind:'open',color:'yellow'}],
     attackRange:['melee'],attackTarget:['enemy'],deadTarget:['no'],type:[],effets:[],selfEffects:[],
     preparationTime:prep,executionTime:300,recoveryTime:300,cooldown:0,physicalRatio:0,magicalRatio:0,piercingRatio:1};
    const entity={...structuredClone(template),id:997000+i,name:subject?'Sujet '+build+' '+i:'Adversaire '+build+' '+i,side,
     type:'sbire',role:'gueux',position:String(i+1),level:{current:1,max:250},awakening:3,seuilUmbra:c.limit,
     stuff:{},stats:{},modifierStats:{durable:{levelUpMeta:{source:'manualLevelUp',confirmedLevel:1,reverseBaseLevel:1}}},
     baseStats:{HP:c.hp,strength:n,intelligence:c.intelligencePoints??n,agility:n,will:0,physicalDamage:0,magicalDamage:0,piercingDamage:100,
      speed:build==='dummy'?1e8:1000,...Object.fromEntries(variant.split('+').filter(k=>!['none','dummy'].includes(k)).map(k=>[k,subject?(c.umbraPointsByKey?.[k]??c.umbraPoints??n):n]))},attacks:[attack]};
    E.recomputeEntityStats(entity,{equippedItems:[],persistEquipment:false,skipReverseArchetype:true});
    entity.statut=['alive'];entity.isDEAD=false;E.entites.push(entity);
    const hex=document.createElement('div');hex.className=`hex Side${side} occupied`;hex.dataset.position=String(i+1);
    const local=i%half;hex.style.cssText=`position:absolute;left:${(side==='A'?0:700)+(local%5)*115}px;top:${Math.floor(local/5)*110}px;width:100px;height:100px`;grid.append(hex);
    const created=C.createEntiteInDOM(entity);hex.append(created.element);await created.spriteReady;
   }
   const Board=await import('/js/board/controller.js');Board.invalidateFootprintGeometry(grid);Board.rebuildBoardOccupancy(grid);
   const snapshot=Sim.captureSimulationBoard();
   if(c.build==='legacy'){
    // Reconstruct only the old four outputs in this disposable frame. No game file or live config is edited.
    const intel=E.entites[0].stats.intelligence,x=Math.min(intel/150,1),old={proc:5+Math.round(15*(1-(1-x)**2)*100)/100,
     trance:2+Math.round(10*(1-(1-x)**3)*1000)/1000,preparation:100+Math.round(99*(1-(1-x)**2)*100)/100,
     damage:10+Math.round(50*(1-(1-x)**2)*100)/100};
    for(const [key,value]of Object.entries(old)){
     const cfg=snapshot.balance.mysticism[key];cfg.base=value;if(cfg.max!=null)cfg.max=value;
     cfg.ratios.source=cfg.ratios.attribute=0;
    }
   }
   const currentStats=E.entites[0].stats;
   const formulas=Object.fromEntries(['proc','trance','preparation','damage'].map(key=>[key,Stats.mysticismResult(E.entites[0],key).value]));
   const attackView=Stats.createAttackStatView(E.entites[0],snapshot.entities[0].attackDetails[0]);
   const peerFormulas={ambidextryChance:Stats.calculateAmbidextryTotalChance(attackView),ambidextryDamage:Stats.calculateAmbidextryDamageBonus(attackView)};
   const trial=await Sim.simulateTrial(snapshot,{seed:(0x5A170000+index*7919)>>>0,durationMs:c.durationMs,trace:true});
   return{trial,formulas,peerFormulas,subjectSide,expected:{mysticism:currentStats.mysticism,intelligence:currentStats.intelligence,piercingDamage:currentStats.piercingDamage}};
  };
 });
 console.log(`Mysticisme: ${jobs.length} combats restants ; ${rows.length} enregistrés. Une seule simulation à la fois.`);
 for(const {c,index}of jobs){
  const started=Date.now();let result;
  try{result=await page.evaluate(({c,index})=>auditTrial(c,index),{c,index});}catch(e){await writeFile(resolve(output,'failure.json'),JSON.stringify({caseId:c.id,index,message:e.message,errors},null,2));throw e;}
  const {trial,formulas,peerFormulas,subjectSide,expected}=result;
  const subjects=trial.entities.filter(e=>e.side===subjectSide),hits=trial.journal.filter(e=>e.type==='damage_resolution'&&e.attacker?.side===subjectSide);
  assert.ok(subjects.length===c.population/2);assert.ok(trial.durationMs>0);
  for(const e of subjects){assert.equal(e.initialStats.piercingDamage,100,'Fixed base power');assert.equal(e.initialStats.intelligence,expected.intelligence,'Retained attribute');}
  if(c.mode==='dps'&&c.points===1500){
   if(c.build.includes('ambidextry'))assert.ok(hits.some(h=>h.attack?.ambidextryHitIndex===2),'Ambidextry actually enabled');
   if(c.build.includes('criticalPower'))assert.ok(hits.some(h=>h.modifiers?.critical),'Critical power actually enabled');
  }
  const record={caseId:c.id,index,seed:trial.seed,end:trial.end,winner:trial.winner,subjectSide,durationMs:trial.durationMs,firstDeath:trial.firstDeath,
   formulas,peerFormulas,expected,wallMs:Date.now()-started,entities:trial.entities.map(e=>({id:e.id,side:e.side,hpStart:e.hpStart,hpEnd:e.hpEnd,dead:e.dead,damage:e.damage,actions:e.actions,turns:e.turns,phases:e.phases,details:e.details})),
   hitCount:hits.length,hitTimes:hits.map(h=>h.timeMs),hitDamage:hits.map(h=>h.damage),
   damage:subjects.reduce((s,e)=>s+e.damage,0),actions:subjects.reduce((s,e)=>s+e.actions,0),procs:subjects.reduce((s,e)=>s+(e.details.procs?.mysticism||0),0)};
  if(index===0)await writeFile(resolve(output,c.id+'-trace.json'),JSON.stringify(trial));
  await appendFile(path,JSON.stringify(record)+'\n');rows.push(record);
  console.log(`${rows.length} · ${c.id} #${index+1} · ${trial.end} ${trial.winner||''} · ${(record.damage/(trial.durationMs/1000)).toFixed(1)} DPS · ${record.procs}/${record.actions} transes · ${(record.wallMs/1000).toFixed(1)} s calcul`);
 }
 await writeFile(resolve(output,'run.json'),JSON.stringify({completed:rows.length,planned:cases.reduce((n,c)=>n+c.count,0),filtered:!!process.env.AUDIT_FILTER,errors},null,2));
 assert.deepEqual(errors,[]);
}finally{await browser.close();await new Promise(done=>server.close(done));}
