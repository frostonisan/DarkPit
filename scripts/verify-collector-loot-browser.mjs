import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import { dismissStarterForFixture } from './browser-test-fixture.mjs';
const root = resolve('docs'), output = resolve('outputs/collector-first-opening-20261201');
await mkdir(output, { recursive: true });
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  if (!file.startsWith(root + sep)) return res.writeHead(403).end();
  try { res.setHeader('Content-Type', ({ '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml' })[extname(file)] || 'application/octet-stream'); res.end(await readFile(file)); }
  catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome', headless: true });
const errors = [];
let page;
try {
  page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, hasTouch: true });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  await dismissStarterForFixture(page);
  // Keep the production UI and responsive shell visible outside the hidden starter.
  await page.evaluate(() => {
    const ui = document.querySelector('.Game-UI');
    document.querySelector('#game-shell').append(ui);
    ui.style.cssText = 'position:absolute;inset:0';
  });
  const release = JSON.parse(await readFile('package.json', 'utf8'));
  await page.waitForFunction(version => document.querySelector('#game-version')?.textContent.includes(version), release.gameVersion);

  const report=await page.evaluate(async()=>{
    const E=await import('/js/entities/runtime.js'),L=await import('/js/items/loot.js');
    const S=await import('/js/storage/gameStorage.js'),{balanceData:B}=await import('/js/data/balanceData.js');
    const P=await import('/js/entities/statSystem.js');
    let count=0;
    const check=(v,m)=>{if(!v)throw Error(m);count++;};
    const equal=(a,b,m)=>check(a===b,`${m}: ${a} != ${b}`);
    const originalBase=B.loot.equipmentBaseChancePercent,random=Math.random;
    const make=(id,bonus=0)=>{
      const e={id,side:'A',type:'sbire',awakening:3,level:1,attacks:['autoAttack'],stuff:{},stats:{},statut:['alive'],
        baseStats:{HP:100,weaponCollector:bonus}};
      E.recomputeEntityStats(e,{equippedItems:[],persistEquipment:false,skipReverseArchetype:true});return e;
    };
    const actor=make(991701,40),other=make(991702,20),enemy={...make(991703,99),side:'B'};
    const setArmy=(...army)=>E.entites.splice(0,E.entites.length,...army);
    const chest=(id,loot)=>({id,sourceType:'chest',level:id,stageId:id,statut:'closed',durabilityVersion:3,loot:loot||{entities:[],stuff:[],consommables:[]}});
    const stored=id=>S.getChestStorage().chests.find(x=>x.id===id);
    const save=c=>{const storage=S.getChestStorage();storage.chests.push(c);S.saveToLocalStorage(S.CHESTS_STORAGE_KEY,storage);};
    const at=(value,fn)=>{Math.random=()=>value;try{return fn();}finally{Math.random=random;}};
    S.saveToLocalStorage(S.CHESTS_STORAGE_KEY,{chests:[]});S.saveToLocalStorage('PersistentCorpseLootSources',{version:2,corpses:[]});
    try{
      setArmy(actor,other,enemy);B.loot.equipmentBaseChancePercent=20;
      equal(L.getEquipmentLootChance().percent,60,'Base 20 + strongest collector 40, no army sum');
      equal(L.getEquipmentLootChance().collectorPercent,40,'Enemy cannot supply a player bonus');
      actor.modifierStats.preview={statLeveled:{weaponCollector:50,strength:1500,weaponMastery:1500}};
      equal(L.getEquipmentLootChance().percent,60,'Unconfirmed level-up preview ignored');delete actor.modifierStats.preview;
      actor.isDEAD=true;equal(L.getEquipmentLootChance().percent,40,'Dead owner ignored');actor.isDEAD=false;
      actor.hasFled=true;equal(L.getEquipmentLootChance().percent,40,'Fled owner ignored');actor.hasFled=false;
      actor.stats.HP.current=0;equal(L.getEquipmentLootChance().percent,40,'Zero HP owner ignored');actor.stats.HP.current=100;
      actor.statut=['dead'];equal(L.getEquipmentLootChance().percent,40,'Dead status ignored');actor.statut=['alive'];
      const x=make(991704);x.baseStats.weaponMastery=150;x.baseStats.strength=150;
      E.recomputeEntityStats(x,{equippedItems:[],persistEquipment:false,skipReverseArchetype:true});
      equal(L.getEquipmentLootChance([x]).percent,60,'Umbra X feeds the same loot roll');
      const plus=make(991705);plus.baseStats.weaponCollectorPlus=4;plus.baseStats.strength=150;
      E.recomputeEntityStats(plus,{equippedItems:[],persistEquipment:false,skipReverseArchetype:true});
      equal(L.getEquipmentLootChance([plus]).percent,20+P.getStatSystemResult(plus,'weaponCollector').value,'Autonomous + feeds the loot roll');
      S.saveToLocalStorage('selectedArmyA',[actor]);setArmy(enemy);
      equal(L.getEquipmentLootChance().percent,60,'Stored selected army available before live army loads');
      setArmy({...actor,isDEAD:true},enemy);equal(L.getEquipmentLootChance().percent,20,'Live dead army never falls back to stale alive save');
      setArmy(actor,other,enemy);
      for(const size of [10,40,80]){
        const army=Array.from({length:size},(_,i)=>make(992000+i,i===size-1?40:20));
        equal(L.getEquipmentLootChance(army).percent,60,`${size} entities use a single strongest bonus`);
      }
      for(const [roll,expected] of [[.599999,1],[.6,0],[.99,0]]){
        const loot=at(roll,()=>L.rewardPlayerA('boundary'));
        equal(loot.stuff.length,expected,`60% boundary at ${roll}`);
        equal(loot.entities.length,1,'Entity reward unchanged');equal(loot.consommables.length,1,'Consumable reward unchanged');
      }
      for(const [roll,collector] of [[.199999,false],[.2,true],[.599999,true]]){
        const loot=at(roll,()=>L.rewardPlayerA('attribution'));
        equal(loot.stuff[0].collectorLoot===true,collector,`Only the bonus interval is marked at ${roll}`);
        check([...loot.entities,...loot.consommables].every(item=>!item.collectorLoot),'Other categories are never marked');
      }
      actor.isDEAD=other.isDEAD=true;
      equal(at(.3,()=>L.rewardPlayerA('dead-collectors')).stuff.length,0,'Dead carriers cannot generate a collector reward');
      equal(at(.1,()=>L.rewardPlayerA('base-with-dead-collectors')).stuff[0].collectorLoot===true,false,'Dead carriers cannot mark base loot');
      actor.isDEAD=other.isDEAD=false;
      B.loot.equipmentBaseChancePercent=100;
      let calls=0;Math.random=()=>{calls++;return .99;};
      const guaranteed=L.rewardPlayerA('guaranteed');Math.random=random;
      equal(guaranteed.stuff.length,1,'100% development baseline still grants exactly one equipment');
      equal(guaranteed.stuff[0].collectorLoot===true,false,'Development guarantee never claims a collector win');
      equal(calls,3,'Guaranteed baseline preserves existing RNG draws');
      const unreadable={side:'A',stats:{HP:{current:100}},get baseStats(){throw Error('Guaranteed loot must not evaluate army stats');}};
      setArmy(unreadable);equal(L.rewardPlayerA('guaranteed-no-stat-read').stuff.length,1,'100% baseline avoids all collector stat reads');setArmy(actor,other,enemy);
      B.loot.equipmentBaseChancePercent=80;equal(L.getEquipmentLootChance().percent,100,'Base plus stat capped at 100');
      const capped=at(.99999,()=>L.rewardPlayerA('capped'));
      equal(capped.stuff.length,1,'Over 100 never creates a second equipment');
      equal(capped.stuff[0].collectorLoot,true,'A capped total still identifies the collector interval');
      B.loot.equipmentBaseChancePercent=0;setArmy(make(991706));
      equal(at(0,()=>L.rewardPlayerA('zero')).stuff.length,0,'Zero chance never wins, even at random zero');
      setArmy(actor);equal(at(.3999,()=>L.rewardPlayerA('only-stat')).stuff.length,1,'Stat alone remains effective when base is zero');
      B.loot.equipmentBaseChancePercent=20;
      const rates=[];
      for(const bonus of [0,40]){
        setArmy(make(991710+bonus,bonus));let found=0;
        for(let i=0;i<1000;i++)found+=at((i+.5)/1000,()=>L.rewardPlayerA('rate-'+i)).stuff.length;
        rates.push(found);
      }
      equal(rates[0],200,'Base 20% wins 200 of 1000 stratified rolls');equal(rates[1],600,'Base 20 + bonus 40 wins 600 of 1000 rolls');
      setArmy(actor);window.currentStageId='collector-other-stage';window.levelRunning='scripted';
      const openAt=(roll,source)=>{
        L.closeOpenLootInterfaces();
        // Control only the equipment roll; UI item IDs and particles need their
        // normal RNG to avoid collisions when opening many fixtures synchronously.
        Math.random=()=>{Math.random=random;return roll;};
        try { const ui=L.openChestLootInterface(source);L.closeOpenLootInterfaces();return ui; }
        finally {Math.random=random;}
      };
      const failed=chest('collector-failed'),stale=structuredClone(failed),success=chest('collector-success'),bonus=chest('collector-bonus');
      at(.8,()=>L.createChestLoot(failed));at(.1,()=>L.createChestLoot(success));
      at(.3,()=>L.createChestLoot(bonus));
      equal(stored(failed.id).loot.stuff.length,1,'Creation reserves a candidate without rolling');
      check(!stored(bonus.id).openedAt && !stored(bonus.id).loot.stuff[0].collectorLoot,'Creation cannot consume Collectionneur');
      openAt(.8,failed.id);openAt(.1,success.id);
      setArmy(make(991725));
      // An existing unopened chest benefits from a collector acquired later.
      const waiting=chest('collector-waiting');L.createChestLoot(waiting);
      setArmy(actor);openAt(.3,waiting.id);openAt(.3,bonus.id);
      equal(stored(waiting.id).loot.stuff[0].collectorLoot,true,'Collector acquired after discovery applies at first opening');
      equal(stored(failed.id).loot.stuff.length,0,'First opening failure persisted');equal(stored(success.id).loot.stuff.length,1,'First opening base success persisted');
      equal(stored(bonus.id).loot.stuff[0].collectorLoot,true,'First opening collector attribution persisted');
      const deadOwner=chest('collector-dead-owner');L.createChestLoot(deadOwner);
      actor.isDEAD=true;openAt(.3,deadOwner.id);actor.isDEAD=false;
      equal(stored(deadOwner.id).loot.stuff.length,0,'Owner alive at creation but dead at opening cannot contribute');
      const seededBonus=chest('collector-prefilled-bonus',structuredClone(guaranteed));save(seededBonus);at(.3,()=>L.createChestLoot(seededBonus.id));
      check(!stored(seededBonus.id).loot.stuff[0].collectorLoot,'Prefilled victory candidates wait for opening');
      openAt(.3,seededBonus.id);
      equal(stored(seededBonus.id).loot.stuff[0].collectorLoot,true,'Prepopulated victory candidates retain collector attribution');
      const failureJSON=JSON.stringify(stored(failed.id)),successJSON=JSON.stringify(stored(success.id));
      B.loot.equipmentBaseChancePercent=100;
      at(0,()=>{L.createChestLoot(stale);L.createChestLoot(failed.id);});
      equal(JSON.stringify(stored(failed.id)),failureJSON,'Stale creation and restoration cannot reroll a failed chest');
      equal(JSON.stringify(stored(success.id)),successJSON,'Successful chest remains unchanged');
      openAt(0,stale);
      equal(stored(failed.id).loot.stuff.length,0,'Reopening a stale reference cannot reroll a failed chest');
      equal(stored(failed.id).openedAt,JSON.parse(failureJSON).openedAt,'First opening stays fixed');
      B.loot.equipmentBaseChancePercent=0;setArmy(make(991720));
      const seeded=chest('collector-prefilled',structuredClone(guaranteed));save(seeded);L.createChestLoot(seeded.id);
      equal(stored(seeded.id).loot.stuff.length,1,'Zero chance does not discard an unopened candidate');
      openAt(0,seeded.id);
      equal(stored(seeded.id).loot.stuff.length,0,'Prepopulated victory candidates obey the same chance');
      equal(stored(seeded.id).loot.entities.length,1,'Prefilled entity untouched');equal(stored(seeded.id).loot.consommables.length,1,'Prefilled consumable untouched');
      const empty=chest('collector-empty');empty.lootGeneratedAt=new Date().toISOString();save(empty);
      S.createStageVictoryChest({id:empty.level,reward:'chest'});
      equal(stored(empty.id).loot.stuff.length,0,'Storage victory cannot regenerate an already generated empty loot');
      const noReward={...enemy,id:991721,statut:['dead'],stats:{HP:{current:0,max:100}},hasReward:false};
      equal(L.createCorpseLoot(noReward).loot.stuff.length,0,'No-reward corpse stays empty');
      equal(L.createCorpseLoot({...noReward,id:991722,isSummonedEntity:true}),null,'Summons remain ineligible for corpse loot');
      check(!openAt(.3,L.createCorpseLoot(noReward)).querySelector('.loot-item-wrapper'),'No-reward corpse remains empty on opening');
      setArmy(make(991726));B.loot.equipmentBaseChancePercent=20;
      const corpse={...enemy,id:991723,statut:['dead'],stats:{HP:{current:0,max:100}}};
      const deadLoot=at(.8,()=>L.createCorpseLoot(corpse));equal(deadLoot.loot.stuff.length,1,'Corpse creation preserves its unopened equipment candidate');
      const bonusCorpse={...corpse,id:991724};
      const corpseLoot=at(.3,()=>L.createCorpseLoot(bonusCorpse));
      check(!corpseLoot.openedAt && !corpseLoot.loot.stuff[0].collectorLoot,'Corpse creation cannot consume Collectionneur');
      setArmy(actor);openAt(.8,deadLoot.id);openAt(.3,corpseLoot.id);
      equal(L.createCorpseLoot(bonusCorpse).loot.stuff[0].collectorLoot,true,'Corpse uses the collector acquired between death and first search');
      B.loot.equipmentBaseChancePercent=100;
      equal(at(0,()=>L.createCorpseLoot(corpse)).loot.stuff.length,0,'Repeated corpse creation never rerolls');
      equal(L.createCorpseLoot(bonusCorpse).loot.stuff[0].collectorLoot,true,'Compact corpse storage preserves attribution');
      openAt(0,deadLoot.id);
      equal(L.createCorpseLoot(corpse).loot.stuff.length,0,'Repeated corpse opening never rerolls a failure');
      for(const status of ['locked','destroyed']){
        const blocked=chest(`collector-${status}`);blocked.statut=status;save(blocked);
        equal(openAt(0,blocked.id),null,`${status} chest cannot open`);
        check(!stored(blocked.id).openedAt,`${status} chest does not consume its first opening`);
      }
      const doomed=chest('collector-destroyed-before-opening');L.createChestLoot(doomed);
      L.destroyChest(doomed.id);
      equal(openAt(0,doomed.id),null,'Destruction before first opening permanently blocks access');
      check(!stored(doomed.id).openedAt,'Destruction does not consume or resolve Collectionneur');
      const reloadChest=chest('collector-unopened-reload');L.createChestLoot(reloadChest);
      const reloadCorpse=L.createCorpseLoot({...corpse,id:991727});
      window.collectorFixture={failedId:failed.id,successId:success.id,bonusId:bonus.id,corpseBonusId:corpseLoot.id,corpse,stale,failureJSON,successJSON};
      return {checks:count,rates,failedId:failed.id,successId:success.id,bonusId:bonus.id,corpseBonusId:corpseLoot.id,reloadCorpseId:reloadCorpse.id};
    }finally{B.loot.equipmentBaseChancePercent=originalBase;Math.random=random;}
  });
  // Reopening, collecting, and reloading exercise the persisted production sources.
  for(const width of [1440,390]){
    await page.setViewportSize({width,height:width===390?844:1000});
    const cards=await page.evaluate(async()=>{
      const L=await import('/js/items/loot.js'),S=await import('/js/storage/gameStorage.js');
      const find=id=>S.getChestStorage().chests.find(c=>c.id===id);
      const ids=[collectorFixture.failedId,collectorFixture.successId,collectorFixture.bonusId],counts=[];
      for(const id of ids){
        L.closeOpenLootInterfaces();const ui=L.openChestLootInterface(id);if(!ui)throw Error('Missing loot interface');
        const marks=ui.querySelectorAll('.item-collector-mark');
        counts.push([ui.querySelectorAll('.loot-item-wrapper').length,marks.length]);
        for(const mark of marks){
          const css=getComputedStyle(mark),icon=mark.querySelector('.picto-stat.weaponCollector');
          const halo=getComputedStyle(mark,'::before');
          if(css.boxShadow!=='none')throw Error('Collector frame shadow must be removed');
          if(!halo.filter.includes('blur(')||halo.opacity!=='1'||parseFloat(halo.width)<68)throw Error('Collector halo must remain soft, larger and fully luminous');
          if(!getComputedStyle(icon).backgroundImage.includes('picto-weapon-collector.svg'))throw Error('Missing collector pictogram');
          if(!mark.parentElement.classList.contains('stuff'))throw Error('Only equipment may be marked');
        }
        const source=find(id);if(source.loot.stuff.length>1)throw Error('Unexpected extra equipment');
      }
      return counts;
    });
    assert.deepEqual(cards,[[2,0],[3,0],[3,1]]);
    await page.locator('.loot-interface').waitFor({state:'visible'});
    await page.waitForFunction(()=>[...document.querySelectorAll('.loot-interface [data-loot-reveal]')].every(node=>node.dataset.lootReveal==='ready'));
    await page.waitForFunction(()=>[...document.querySelectorAll('.loot-interface [data-loot-reveal]')].every(node=>node.getAnimations({subtree:true}).every(animation=>animation instanceof CSSAnimation)));
    assert.equal(await page.locator('#game-version').isVisible(),true);
    if(width===390)await page.waitForFunction(()=>document.querySelector('#game-shell')?.dataset.rotated==='true');
    await page.screenshot({path:resolve(output,`${width}-loot.png`)});
    const marked=page.locator('.loot-item-wrapper:has(.item-collector-mark)');
    await marked.tap();
    const detail=page.locator('.item-description-card.persistent:has(.item-collector-mark)');
    await detail.waitFor({state:'visible'});
    assert.equal(await detail.locator('.item-collector-mark > .picto-stat').count(),1);
    await detail.screenshot({path:resolve(output,`${width}-item-card.png`)});
    await page.evaluate(()=>document.querySelectorAll('.item-description-card').forEach(n=>n.remove()));
  }
  // The marked reward was selected while checking its detail card.
  await page.locator('.collect-selected').tap();
  const collected=await page.evaluate(async()=>{
    const S=await import('/js/storage/gameStorage.js');return S.getChestStorage().chests.find(c=>c.id==='collector-bonus').loot.stuff[0].collected;
  });assert.equal(collected,true);
  await page.evaluate(async id=>{
    const L=await import('/js/items/loot.js');L.closeOpenLootInterfaces();L.openChestLootInterface(id);
  },report.corpseBonusId);
  await page.waitForFunction(()=>[...document.querySelectorAll('.loot-interface [data-loot-reveal]')].every(node=>node.dataset.lootReveal==='ready'));
  await page.reload();await dismissStarterForFixture(page);
  await page.waitForFunction(version => document.querySelector('#game-version')?.textContent.includes(version), release.gameVersion);
  assert.equal(await page.locator('#game-version').isVisible(),true);
  const reloaded=await page.evaluate(async({corpseBonusId,reloadCorpseId})=>{
    const L=await import('/js/items/loot.js'),S=await import('/js/storage/gameStorage.js'),M=await import('/js/items/itemManager.js');
    window.currentStageId='collector-other-stage';window.levelRunning='scripted';
    L.createChestLoot('collector-failed');L.createChestLoot('collector-success');
    const find=id=>S.getChestStorage().chests.find(c=>c.id===id);
    const inventory=S.loadFromLocalStorage('PlayerSave',{}).Playerinventory;
    const owned=inventory.find(item=>item.collectorLoot===true);
    const card=owned&&M.createItemDescription(owned,owned.itemId,document.querySelector('#game-version'));
    const instant=ui=>[...ui.querySelectorAll('[data-loot-reveal]')].every(n=>n.dataset.lootReveal==='ready'&&n.getAnimations({subtree:true}).every(a=>a instanceof CSSAnimation))&&!ui.querySelector('.loot-collector-burst');
    L.closeOpenLootInterfaces();const chestInstant=instant(L.openChestLootInterface('collector-bonus'));
    L.closeOpenLootInterfaces();const corpseUI=L.openChestLootInterface(corpseBonusId);
    const corpseInstant=instant(corpseUI),corpseMarks=corpseUI.querySelectorAll('.item-collector-mark').length;
    const E=await import('/js/entities/runtime.js'),{balanceData:B}=await import('/js/data/balanceData.js');
    const actor={id:991728,side:'A',type:'sbire',awakening:3,level:1,attacks:['autoAttack'],stuff:{},stats:{},statut:['alive'],baseStats:{HP:100,weaponCollector:40}};
    E.recomputeEntityStats(actor,{equippedItems:[],persistEquipment:false,skipReverseArchetype:true});E.entites.splice(0,E.entites.length,actor);
    const random=Math.random,base=B.loot.equipmentBaseChancePercent;
    B.loot.equipmentBaseChancePercent=20;
    try { for(const id of ['collector-unopened-reload',reloadCorpseId]) {
      L.closeOpenLootInterfaces();Math.random=()=>{Math.random=random;return .3;};L.openChestLootInterface(id);
    } } finally {Math.random=random;B.loot.equipmentBaseChancePercent=base;}
    const reopenedCorpse=S.loadFromLocalStorage('PersistentCorpseLootSources',{}).corpses.find(c=>c.id===reloadCorpseId);
    return {failed:find('collector-failed').loot.stuff.length,success:find('collector-success').loot.stuff.length,
      collected:find('collector-bonus').loot.stuff[0].collected,collector:find('collector-bonus').loot.stuff[0].collectorLoot,
      inventory:!!owned,card:!!card?.querySelector('.item-collector-mark'),corpseMarks,chestInstant,corpseInstant,
      waitingChest:find('collector-unopened-reload').loot.stuff[0]?.collectorLoot===true,waitingCorpse:reopenedCorpse.loot.stuff[0]?.collectorLoot===true};
  },report);
  assert.deepEqual(reloaded,{failed:0,success:1,collected:true,collector:true,inventory:true,card:true,corpseMarks:1,chestInstant:true,corpseInstant:true,waitingChest:true,waitingCorpse:true});
  assert.deepEqual(errors,[]);
  await writeFile(resolve(output,'report.json'),JSON.stringify({...report,reloaded,viewports:[1440,390]},null,2));
  console.log(JSON.stringify({...report,reloaded}));
} finally { await browser.close(); await new Promise(done=>server.close(done)); }
