import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import { dismissStarterForFixture } from './browser-test-fixture.mjs';
const root = resolve('docs'), output = resolve('outputs/mysticism-20261130/browser');
await mkdir(output, { recursive: true });
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  if (!file.startsWith(root + sep)) return res.writeHead(403).end();
  try { res.setHeader('Content-Type', ({ '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml' })[extname(file)] || 'application/octet-stream'); res.end(await readFile(file)); }
  catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome', headless: true });
const checks = [], errors = [];
let page;
try {
  page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  await dismissStarterForFixture(page);
  const release = JSON.parse(await readFile('package.json', 'utf8'));
  await page.waitForFunction(version => document.querySelector('#game-version')?.textContent.includes(version), release.gameVersion);
  const fixture = await readFile('scripts/verify-umbra-helper-structure-browser.mjs', 'utf8');
  const start = fixture.indexOf('const keys = await page.evaluate(async () => {');
  const end = fixture.indexOf('  const card = page.locator', start);
  assert.ok(start >= 0 && end > start);
  await new (Object.getPrototypeOf(async function(){}).constructor)('page', fixture.slice(start, end))(page);
  const card = page.locator('.stat-hover[data-umbra-pinned="true"]:not([data-umbra-detail])');
  const detail = page.locator('[data-umbra-detail]').last();

  const ids = ['mysticismProcChance','mysticismTranceDuration','mysticismPreparationAcceleration','mysticismDamageBonus'];
  for(const width of [1440,1024,390]) for(const admin of [false,true]) {
    const height=width===1024?550:width===390?844:1000;
    await page.setViewportSize({width,height});
    await page.evaluate(admin=>{
      audit.G.setAdminMode(admin);
      audit.e.baseStats={HP:1000,mysticism:150,intelligence:150};audit.e.modifierStats={};audit.e.seuilUmbra=150;
      audit.E.recomputeEntityStats(audit.e,{equippedItems:[],persistEquipment:false,skipReverseArchetype:true});audit.show('mysticism');
    },admin);
    await card.waitFor({state:'visible'});
    assert.equal(await page.locator('#game-version').isVisible(),true);
    assert.equal(await card.locator('.umbra-passive-icon').count(),1);
    assert.equal(await card.locator('.umbra-unique-passive [data-umbra-capacity]').count(),4);
    assert.equal(await card.locator('[data-stat-state="X"]').count(),0);
    assert.equal(await card.locator('[data-umbra-detail-toggle]').count(),4);
    const fits=async locator=>{
      const metrics=await locator.evaluate(n=>{const r=n.getBoundingClientRect(),b=n.querySelector('.stat-hover-body')||n;return{rect:{top:r.top,bottom:r.bottom,left:r.left,right:r.right},scroll:b.scrollHeight>b.clientHeight+2||b.scrollWidth>b.clientWidth+2,overflow:getComputedStyle(b).overflowY};});
      assert.equal(metrics.scroll,false,JSON.stringify(metrics));assert.notEqual(metrics.overflow,'auto');
      assert.ok(metrics.rect.top>=-1&&metrics.rect.left>=-1&&metrics.rect.right<=width+1&&metrics.rect.bottom<=height+1,JSON.stringify(metrics));
    };
    for(const id of ids) {
      await card.locator(`[data-helper-entry="${id}"]`).first().click();await detail.waitFor({state:'visible'});
      assert.match(await detail.locator('.stat-hover-header').innerText(),/Passive exclusive/);await fits(detail);
      await card.locator('.umbra-card-ambiance').click();
      await card.locator(`[data-helper-value="${id}"]`).first().click();await detail.waitFor({state:'visible'});
      assert.equal(await detail.locator('[data-helper-technical]').count(),admin?1:0);await fits(detail);
      await card.locator('.umbra-card-ambiance').click();
    }
    {
      const toggle=card.locator('[data-umbra-info-toggle]');
      if(await toggle.getAttribute('aria-expanded')==='true') await toggle.click();
      await toggle.click();assert.equal(await card.locator('[data-umbra-inline-detail]:visible').count(),4);
      await card.locator('[data-umbra-detail-toggle]').first().click();assert.equal(await card.locator('[data-umbra-inline-detail]:visible').count(),3);
      await toggle.click();assert.equal(await card.locator('[data-umbra-inline-detail]:visible').count(),4);
      await fits(card);
      await page.evaluate(()=>document.activeElement?.blur());await page.mouse.move(0,0);
      await page.waitForFunction(()=>[...document.querySelectorAll('[data-umbra-pinned]')].every(n=>Number(getComputedStyle(n).opacity)>=.99));
      await card.screenshot({path:resolve(output,`${width}-calculations.png`)});await toggle.click();
    }
    await fits(card);await page.evaluate(()=>document.activeElement?.blur());await page.mouse.move(0,0);
    await page.waitForFunction(()=>[...document.querySelectorAll('[data-umbra-pinned]')].every(n=>Number(getComputedStyle(n).opacity)>=.99));
    await card.screenshot({path:resolve(output,`${width}-${admin?'admin':'player'}.png`)});
    checks.push(`${width}: ${admin?'admin':'player'} one exclusive passive with four parameters, helpers, calculations and no scrolling`);
  }
  await page.setViewportSize({width:1440,height:1000});
  const high=await page.evaluate(()=>{
    audit.e.baseStats.mysticism=audit.e.baseStats.intelligence=1500;audit.e.seuilUmbra=1500;
    audit.E.recomputeEntityStats(audit.e,{equippedItems:[],persistEquipment:false,skipReverseArchetype:true});audit.show('mysticism');
    return audit.D.calculateStatsDisplay('mysticism',audit.e).umbraPresentation.entries.map(e=>e.value);
  });
  assert.deepEqual(high.map(x=>Math.round(x*100)/100),[90.26,19.72,388.59,2577.57]);
  await page.waitForFunction(()=>Number(getComputedStyle(document.querySelector('[data-umbra-pinned]')).opacity)>=.99);
  await card.screenshot({path:resolve(output,'1500.png')});checks.push('1500-point card matches the approved table');

  await page.close();
  const source=await readFile('scripts/verify-indestructibility-browser.mjs','utf8');
  const a=source.indexOf('async function fixture('),b=source.indexOf('const checks =',a);
  const combatFixture=await new (Object.getPrototypeOf(async function(){}).constructor)('browser','server','errors',source.slice(a,b)+'\nreturn fixture;')(browser,server,errors);
  page=await combatFixture();
  await page.evaluate(async()=>{
    window.X=await import('/js/combat/attackExecution.js');window.D=await import('/js/combat/statistics.js');window.V=await import('/js/combat/vitals.js');
    for(const [i,e] of E.entites.entries()){
      e.baseStats={HP:100000,mysticism:i?0:150,intelligence:i?0:150,piercingDamage:100,speed:60000};e.stats={};e.modifierStats={};
      E.recomputeEntityStats(e,{equippedItems:[],persistEquipment:false,skipReverseArchetype:true});
    }
    window.B=E.entites[0];window.other=E.entites[1];window.normalRandom=Math.random;
    window.testAttack={...B.attacks[0],functionName:'mysticism-test',attackId:'mysticism-test',displayName:'Transe test',
      combatFunction:'Attaquant',attacknature:['piercingDamage'],attackRange:['melee'],attackTarget:['enemy'],deadTarget:['no'],
      physicalRatio:0,magicalRatio:0,piercingRatio:1,preparationTime:10000,executionTime:300,recoveryTime:100,cooldown:20000,effets:[],selfEffects:[],type:[]};
    G.startGame();
  });
  await page.waitForTimeout(150);assert.equal(await page.evaluate(()=>P.pauseCombat()),true);
  const impacts=await page.evaluate(()=>{
    const rows=[];
    const hit=(points,flag)=>{
      B.baseStats.mysticism=B.baseStats.intelligence=points;B.seuilUmbra=1500;
      E.recomputeEntityStats(B,{equippedItems:[],persistEquipment:false,skipReverseArchetype:true});
      const before=other.stats.HP.current;
      V.applyDamage(other,100,B,{...testAttack,isLaunchedUnderMysticism:flag},
        {physical:0,magical:0,piercingDamage:100,hybridalDamage:0},[],[]);
      rows.push({points,flag,damage:before-other.stats.HP.current});
    };
    try{Math.random=()=>.999;hit(150,false);hit(150,true);hit(150,true);hit(1500,true);hit(0,true);}
    finally{Math.random=normalRandom;}
    return rows;
  });
  assert.deepEqual(impacts.map(r=>r.damage),[100,160,160,2678,100]);
  await writeFile(resolve(output,'impacts.json'),JSON.stringify(impacts,null,2));
  checks.push('Actual damage: ordinary attack, 150 and 1500 bonuses, two identical impacts, Umbra removal');
  await page.evaluate(()=>{
    B.baseStats.mysticism=B.baseStats.intelligence=150;E.recomputeEntityStats(B,{equippedItems:[],persistEquipment:false,skipReverseArchetype:true});
    Math.random=()=>0;void X.executeAttack(B,other,testAttack);Clock.notifyCombatAction();
  });
  const read=()=>page.evaluate(async()=>{
    const E=await import('/js/entities/runtime.js'),C=await import('/js/combat/clock.js'),e=E.entites[0];
    return{now:C.clockNow(),trance:e.mysticTrance,action:e._combatAction?.stage,remaining:e.preparationTimeLeft};
  });
  const saved=await read();assert.equal(saved.trance.durationMs,12000);assert.equal(saved.trance.speedMultiplier,2.99);assert.equal(saved.trance.active,true);
  await page.waitForTimeout(250);assert.deepEqual(await read(),saved,'Pause freezes the active trance and preparation');
  await page.waitForFunction(()=>!document.querySelector('#combat-pause-control')?.disabled);
  await page.reload();await page.waitForFunction(()=>document.querySelector('#combat-pause-control')?.textContent==='Pause tactique · Espace pour reprendre'&&!document.querySelector('#combat-pause-control').disabled);
  assert.deepEqual(await read(),saved,'Reload restores the same trance without a new roll');
  await page.evaluate(async()=>{
    window.E=await import('/js/entities/runtime.js');window.B=E.entites[0];window.other=E.entites[1];window.Clock=await import('/js/combat/clock.js');
    window.G=await import('/js/app/state.js');window.X=await import('/js/combat/attackExecution.js');window.D=await import('/js/combat/statistics.js');
    window.hits=[];window.addEventListener('combatLogEntry',e=>{if(e.detail.type==='damage_resolution')hits.push(e.detail.data);});
  });
  await page.keyboard.press('Space');
  await page.waitForFunction(()=>hits.length>0,{},{timeout:10000});
  const launched=await page.evaluate(()=>({damage:hits[0].damage,boost:B.attackLaunchedUnderMysticism,now:Clock.clockNow(),start:B.mysticTrance.startedAt}));
  assert.equal(launched.damage,160);assert.ok(launched.now-launched.start<5000,'Preparation accelerates from 10 seconds to about 3.35 seconds');
  checks.push('Real launcher uses ×2.99 preparation and +60% damage; pause and F5 preserve the trance');
  await page.waitForFunction(()=>!B._combatAction);
  await page.evaluate(()=>{
    window.normalRandom=Math.random;Math.random=()=>0;
    // Shorten only this test's trance to exercise expiry before launch quickly.
    const c=globalThis.umbraProgression.mysticism.trance;window.originalTrance={...c};c.base=.2;c.max=.2;
    window.expiryStart=Clock.clockNow();window.expiryHits=hits.length;
    void X.executeAttack(B,other,{...B.currentAttack,preparationTime:2990,executionTime:300,recoveryTime:100});
  });
  await page.waitForFunction(()=>hits.length>expiryHits,{},{timeout:8000});
  assert.equal(await page.evaluate(()=>hits.at(-1).damage),100,'A trance expiring before launch grants no damage');
  assert.equal(await page.evaluate(()=>B.attackLaunchedUnderMysticism),false);
  await page.evaluate(()=>{Object.assign(globalThis.umbraProgression.mysticism.trance,originalTrance);Math.random=normalRandom;G.StopGame({preserveScene:true});});
  checks.push('Expiry before launch removes the damage bonus; combat cleanup completes');
  await page.close();
  page=await browser.newPage({viewport:{width:1440,height:1000}});page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/index-14.html`);
  const lab=page.locator('[data-entity-id="entity-1"]'),picker=lab.locator('[data-catalog="umbras"]');
  const settingsBefore=await page.evaluate(()=>JSON.stringify(globalThis.umbraProgression));
  if(!await picker.evaluate(n=>n.open))await picker.locator('summary').click();
  await picker.locator('[data-add="umbra-mysticism"]').click();
  assert.equal(await lab.locator('[data-add*="mysticism"]').count(),1,'Only the Umbra is offered; no fixed, + or X effect');
  for(const [points,expected] of [[150,[20,12,199,60]],[1500,[90.25602265856222,19.723880597014926,388.58988324460336,2577.5675675675675]]]){
    await lab.locator('[data-ui="limit"]').fill(String(points));
    await lab.locator('input[data-group="attributes"][data-key="intelligence"]').fill(String(points));
    await lab.locator('input[data-group="umbras"][data-key="mysticism"]').fill(String(points));
    for(const [i,id] of ids.entries()){
      const text=await lab.locator(`[data-stat-total="${id}"]`).innerText();
      const value=Number(text.replace(/[^0-9.,-]/g,'').replace(',','.'));
      assert.ok(Math.abs(value-expected[i])<.01,`${id} laboratory at ${points}: ${value}`);
      await lab.locator('[data-ui="curve-effect"]').selectOption(id);
      const formula=await lab.locator('[data-ui="curve-native"]').innerText();
      assert.ok(formula.includes('Score :')&&!/undefined|NaN/.test(formula),'Complete shared formula in inspector');
      const chart=Number(await lab.locator('[data-ui="curve-chart"]').getAttribute('data-current'));
      assert.ok(Math.abs(chart-expected[i])<1e-8,'Chart uses the same total');
    }
    await lab.getByRole('tab',{name:'Old',exact:true}).click();
    const old=await lab.locator('[data-stat-total="mysticismDamageBonus"]').innerText();
    assert.match(old,/60/,'Historical damage remains capped at +60%');
    await lab.getByRole('tab',{name:'New',exact:true}).click();
  }
  await lab.screenshot({path:resolve(output,'laboratory-1500.png')});
  assert.equal(await page.evaluate(()=>JSON.stringify(globalThis.umbraProgression)),settingsBefore,'Entity limit leaves shared game settings unchanged');
  await page.locator('#add-entity').click();
  assert.equal(await page.locator('[data-entity-id="entity-2"] [data-ui="limit"]').inputValue(),'150','Independent entity retains its default threshold');
  await page.locator('[data-entity-id="entity-2"] [data-remove-entity]').click();
  await lab.locator('input[data-group="umbras"][data-key="mysticism"]').fill('0');
  for(const id of ids)assert.match(await lab.locator(`[data-stat-total="${id}"]`).innerText(),/^0(?:\s|$)/,'Intelligence alone grants no trance');
  checks.push('Laboratory: four live totals and charts at 150/1500, historical comparison, no autonomous acquisitions, zero without Umbra');
  assert.deepEqual(errors,[]);
  await writeFile(resolve(output,'coverage.json'),JSON.stringify(checks,null,2));
  console.log(`Mysticism browser: ${checks.length} scenarios passed.`);
} catch(error) {
  if(page&&!page.isClosed())await page.screenshot({path:resolve(output,'failure.png')}).catch(()=>{});
  await writeFile(resolve(output,'failure.json'),JSON.stringify({message:error.message,stack:error.stack,errors},null,2));
  throw error;
} finally { await browser.close(); await new Promise(done=>server.close(done)); }
