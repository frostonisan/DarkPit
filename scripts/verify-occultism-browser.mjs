import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import { dismissStarterForFixture } from './browser-test-fixture.mjs';
const root = resolve('docs'), output = resolve('outputs/occultism-20261130/browser');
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

  const ids = ['occultismInvisibilityChance','occultismTargetableChance','occultismDodgeBonus','occultismCritChanceBonus','occultismPreparationSpeedDebuff','occultismShadowFragilityPercent'];
  for(const width of [1440,1024,390]) for(const admin of [false,true]) {
    const height=width===1024?550:width===390?844:1000;
    await page.setViewportSize({width,height});
    await page.evaluate(admin=>{
      audit.G.setAdminMode(admin);
      audit.e.baseStats={HP:1000,occultism:150,agility:150};audit.e.modifierStats={};audit.e.seuilUmbra=150;
      audit.E.recomputeEntityStats(audit.e,{equippedItems:[],persistEquipment:false,skipReverseArchetype:true});audit.show('occultism');
    },admin);
    await card.waitFor({state:'visible'});
    assert.equal(await page.locator('#game-version').isVisible(),true);
    assert.equal(await card.locator('.umbra-passive-icon').count(),1);
    assert.equal(await card.locator('.umbra-unique-passive [data-umbra-capacity]').count(),6);
    assert.equal(await card.locator('[data-stat-state="X"]').count(),0);
    assert.equal(await card.locator('[data-umbra-detail-toggle]').count(),6);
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
      assert.equal(await detail.locator('[data-helper-technical]').count(),admin?1:0);assert.match(await detail.innerText(),/Total de l’entité/);await fits(detail);
      await card.locator('.umbra-card-ambiance').click();
    }
    {
      const toggle=card.locator('[data-umbra-info-toggle]');
      if(await toggle.getAttribute('aria-expanded')==='true') await toggle.click();
      await toggle.click();assert.equal(await card.locator('[data-umbra-inline-detail]:visible').count(),6);
      await card.locator('[data-umbra-detail-toggle]').first().click();assert.equal(await card.locator('[data-umbra-inline-detail]:visible').count(),5);
      await toggle.click();assert.equal(await card.locator('[data-umbra-inline-detail]:visible').count(),6);
      await fits(card);
      await page.evaluate(()=>document.activeElement?.blur());await page.mouse.move(0,0);
      await page.waitForFunction(()=>[...document.querySelectorAll('[data-umbra-pinned]')].every(n=>Number(getComputedStyle(n).opacity)>=.99));
      await card.screenshot({path:resolve(output,`${width}-calculations.png`)});await toggle.click();
    }
    await fits(card);await page.evaluate(()=>document.activeElement?.blur());await page.mouse.move(0,0);
    await page.waitForFunction(()=>[...document.querySelectorAll('[data-umbra-pinned]')].every(n=>Number(getComputedStyle(n).opacity)>=.99));
    await card.screenshot({path:resolve(output,`${width}-${admin?'admin':'player'}.png`)});
    checks.push(`${width}: ${admin?'admin':'player'} one exclusive passive with six parameters, helpers, calculations and no scrolling`);
  }
  await page.setViewportSize({width:1440,height:1000});
  await card.locator('[data-umbra-detail-toggle="occultismCritChanceBonus"]').click();
  await page.evaluate(()=>audit.show('occultism'));
  assert.equal(await card.locator('[data-umbra-inline-detail="occultismCritChanceBonus"]:visible').count(),1,'Individual critical calculation preference survives reopening');
  assert.equal(await card.locator('[data-umbra-inline-detail]:visible').count(),1,'Other parameter preferences remain independent');
  await card.locator('[data-umbra-detail-toggle="occultismCritChanceBonus"]').click();
  checks.push('Calculation choices survive reopening independently for each parameter');
  const high=await page.evaluate(()=>{
    audit.e.baseStats.occultism=audit.e.baseStats.agility=1500;audit.e.seuilUmbra=1500;
    audit.E.recomputeEntityStats(audit.e,{equippedItems:[],persistEquipment:false,skipReverseArchetype:true});audit.show('occultism');
    return audit.D.calculateStatsDisplay('occultism',audit.e).umbraPresentation.entries.map(e=>e.value);
  });
  assert.deepEqual(high.map(x=>Math.round(x*100)/100),[96.93,93.6,98.98,1334,100,100]);
  await page.waitForFunction(()=>Number(getComputedStyle(document.querySelector('[data-umbra-pinned]')).opacity)>=.99);
  await card.screenshot({path:resolve(output,'1500.png')});checks.push('1500-point card matches the approved table');

  await page.close();
  const source=await readFile('scripts/verify-indestructibility-browser.mjs','utf8');
  const a=source.indexOf('async function fixture('),b=source.indexOf('const checks =',a);
  const combatFixture=await new (Object.getPrototypeOf(async function(){}).constructor)('browser','server','errors',source.slice(a,b)+'\nreturn fixture;')(browser,server,errors);
  page=await combatFixture();
  const result=await page.evaluate(async()=>{
    window.X=await import('/js/combat/attackExecution.js');window.D=await import('/js/combat/statistics.js');window.V=await import('/js/combat/vitals.js');
    window.R=await import('/js/entities/rules.js');window.H=await import('/js/ui/statistics/details.js');window.Focus=await import('/js/combat/minionTargeting.js');window.Lord=await import('/js/combat/lordTurn.js');
    for(const [i,e] of E.entites.entries()){
      e.baseStats={HP:100000,occultism:i?0:150,agility:i?0:150,dodge:20,criticalChance:10,piercingDamage:100,speed:60000};e.stats={};e.modifierStats={};
      E.recomputeEntityStats(e,{equippedItems:[],persistEquipment:false,skipReverseArchetype:true});
    }
    window.B=E.entites[0];window.other=E.entites[1];window.normalRandom=Math.random;
    const check=(v,m)=>{if(!v)throw new Error(m);}; const recalc=()=>E.recomputeEntityStats(B,{equippedItems:[],persistEquipment:false,skipReverseArchetype:true});
    try{
      Math.random=()=>0;check(D.attemptOccultismInvisibility(B).success,'Activation succeeds');
      check(R.getSafe(B,'dodge')===95,'75 points added to own 20 dodge');
      const dodgeEntry=H.calculateStatsDisplay('occultism',B).umbraPresentation.entries.find(e=>e.id==='occultismDodgeBonus');
      check(dodgeEntry.value===75&&dodgeEntry.total.value===95,'Card keeps its 75-point contribution; value helper exposes entity total 95');
      D.attemptOccultismInvisibility(B);check(R.getSafe(B,'dodge')===95,'Repeated success does not stack');
      const hit={combatFunction:'Attaquant',attacknature:['piercingDamage'],attackRange:['melee'],attackTarget:['enemy'],effets:[],selfEffects:[]};
      const hp=B.stats.HP.current;Math.random=()=>.999;
      V.applyDamage(B,100,other,hit,{physical:0,magical:0,piercingDamage:100,hybridalDamage:0},[],[]);
      V.applyDamage(B,100,other,hit,{physical:0,magical:0,piercingDamage:100,hybridalDamage:0},[],[]);
      check(hp-B.stats.HP.current===400,'Two identical impacts each receive fragility');
      const escape=D.calculateOccultismTargetableChanceDisplay(B);B.stats.HP.current=100;
      const alternative={...other,id:989999,stats:{...other.stats,HP:{current:1000,max:1000}},side:'A'};
      Math.random=()=>.97;check(Focus.sbireFocusEnemy(other,[B,alternative],'gueux','gueux')===alternative,'98% avoidance chooses alternative');
      Math.random=()=>.995;check(Focus.sbireFocusEnemy(other,[B,alternative],'gueux','gueux')===B,'Residual chance still permits targeting');
      check(Focus.sbireFocusEnemy(other,[B],'gueux','gueux')===B&&D.shouldApplyForcedInvisibleTargetAccuracy(other,B),'Last target remains eligible and marked');
      B.stats.HP.current=B.stats.HP.max;
      D.clearOccultismInvisibleState(B);check(R.getSafe(B,'dodge')===20,'Leaving invisibility removes only its dodge');
      D.applyOccultismExitCritBoost(B);check(D.calculateCritTotalChance(B)===35,'Critique de sortie adds 25 percentage points');
      const criticalEntry=H.calculateStatsDisplay('occultism',B).umbraPresentation.entries.find(e=>e.id==='occultismCritChanceBonus');
      check(Math.abs(criticalEntry.value-25)<1e-9&&criticalEntry.total.value===35,'Card keeps its 25-point critical bonus; helper exposes entity total 35');
      D.applyOccultismExitCritBoost(B);check(D.calculateCritTotalChance(B)===35,'Critical boost does not stack');
      D.attemptCriticalHit(B,other,100);check(D.calculateCritTotalChance(B)===10,'A failed critical roll consumes the bonus');
      B.baseStats.occultism=B.baseStats.agility=1500;recalc();D.applyOccultismExitCritBoost(B);
      check(D.calculateCritTotalChance(B)===99,'Total critical chance remains capped at 99');
      D.attemptCriticalHit(B,other,100);check(D.calculateCritTotalChance(B)===10,'High boost is consumed');
      B.baseStats.occultism=0;recalc();check(D.attemptOccultismInvisibility(B).chance===0,'Agility alone cannot activate');
      B.baseStats.occultism=B.baseStats.agility=150;recalc();
      return {escape,dodge:75,critical:25,fragilityDamage:400};
    }finally{Math.random=normalRandom;}
  });
  await writeFile(resolve(output,'combat.json'),JSON.stringify(result,null,2));
  checks.push('Actual buffs: activation, no stacking, cleanup, 25-point critical consumed, 99% total, two fragility impacts and residual targeting');
  await page.evaluate(()=>{
    window.testAttack={...B.attacks[0],functionName:'occultism-test',attackId:'occultism-test',displayName:'Occultisme test',
      combatFunction:'Attaquant',attacknature:['piercingDamage'],attackRange:['melee'],attackTarget:['enemy'],deadTarget:['no'],
      physicalRatio:0,magicalRatio:0,piercingRatio:1,preparationTime:1200,executionTime:300,recoveryTime:100,cooldown:20000,effets:[],selfEffects:[],type:[]};
    G.startGame();
  });
  await page.waitForTimeout(150);assert.equal(await page.evaluate(()=>P.pauseCombat()),true);
  await page.evaluate(()=>{D.applyOccultismExitCritBoost(B);Math.random=()=>0;void X.executeAttack(B,other,testAttack);Clock.notifyCombatAction();});
  const read=()=>page.evaluate(async()=>{
    const E=await import('/js/entities/runtime.js'),R=await import('/js/entities/rules.js'),C=await import('/js/combat/clock.js'),e=E.entites[0],D=await import('/js/combat/statistics.js');
    return{critical:D.calculateCritTotalChance(e),now:C.clockNow(),invisible:e.flags?.occultismInvisible,dodge:R.getSafe(e,'dodge'),action:e._combatAction?.stage,remaining:e.preparationTimeLeft};
  });
  const saved=await read();assert.equal(saved.critical,35);assert.equal(saved.invisible,true);assert.equal(saved.dodge,95);
  await page.waitForTimeout(250);assert.deepEqual(await read(),saved,'Pause freezes invisibility and preparation');
  await page.waitForFunction(()=>!document.querySelector('#combat-pause-control')?.disabled);
  await page.reload();await page.waitForFunction(()=>document.querySelector('#combat-pause-control')?.textContent==='Pause tactique · Espace pour reprendre'&&!document.querySelector('#combat-pause-control').disabled);
  assert.deepEqual(await read(),saved,'Reload restores invisibility and the single dodge bonus');
  assert.equal(await page.evaluate(async()=>{const D=await import('/js/combat/statistics.js'),E=await import('/js/entities/runtime.js');D.attemptCriticalHit(E.entites[0],E.entites[1],100);return D.calculateCritTotalChance(E.entites[0]);}),10,'Restored critical bonus is consumed once');
  await page.evaluate(async()=>{
    window.E=await import('/js/entities/runtime.js');window.B=E.entites[0];window.other=E.entites[1];window.Clock=await import('/js/combat/clock.js');
    window.G=await import('/js/app/state.js');window.R=await import('/js/entities/rules.js');window.hits=[];window.started=Clock.clockNow();
    window.addEventListener('combatLogEntry',e=>{if(e.detail.type==='damage_resolution')hits.push(e.detail.data);});
  });
  await page.keyboard.press('Space');await page.waitForFunction(()=>hits.length>0,{},{timeout:10000});
  const finished=await page.evaluate(()=>({elapsed:Clock.clockNow()-started,invisible:B.flags?.occultismInvisible,dodge:R.getSafe(B,'dodge')}));
  assert.equal(finished.invisible,false);assert.equal(finished.dodge,20);assert.ok(finished.elapsed>=2300,'1200ms preparation takes at least 2400ms with Discretion');
  await page.evaluate(()=>G.StopGame({preserveScene:true}));
  checks.push('Real preparation doubles in duration; pause and F5 preserve invisibility without stacking; completion removes temporary dodge');
  await page.close();
  page=await browser.newPage({viewport:{width:1440,height:1000}});page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/index-14.html`);
  const lab=page.locator('[data-entity-id="entity-1"]'),picker=lab.locator('[data-catalog="umbras"]');
  const settingsBefore=await page.evaluate(()=>JSON.stringify(globalThis.umbraProgression));
  if(!await picker.evaluate(n=>n.open))await picker.locator('summary').click();
  await picker.locator('[data-add="umbra-occultism"]').click();
  assert.equal(await lab.locator('[data-add*="occultism"]').count(),1,'Only the Umbra is offered; no fixed, + or X effect');
  const labIds=['occultismInvisibilityChance','occultismTargetableChance','occultismDodgeBonus','occultismCritChanceBonus'];
  for(const [points,expected] of [[150,[65,98,75,25]],[1500,[96.9285570266819,98.97814530419373,1334,93.60444285202436]]]){
    await lab.locator('[data-ui="limit"]').fill(String(points));
    await lab.locator('input[data-group="attributes"][data-key="agility"]').fill(String(points));
    await lab.locator('input[data-group="umbras"][data-key="occultism"]').fill(String(points));
    for(const [i,id] of labIds.entries()){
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
    const old=await lab.locator('[data-stat-total="occultismCritChanceBonus"]').innerText();
    assert.match(old,/25/,'Historical critical bonus remains capped at +25%');
    await lab.getByRole('tab',{name:'New',exact:true}).click();
  }
  await lab.screenshot({path:resolve(output,'laboratory-1500.png')});
  assert.equal(await page.evaluate(()=>JSON.stringify(globalThis.umbraProgression)),settingsBefore,'Entity limit leaves shared game settings unchanged');
  await page.locator('#add-entity').click();
  assert.equal(await page.locator('[data-entity-id="entity-2"] [data-ui="limit"]').inputValue(),'150','Independent entity retains its default threshold');
  await page.locator('[data-entity-id="entity-2"] [data-remove-entity]').click();
  await lab.locator('input[data-group="umbras"][data-key="occultism"]').fill('0');
  for(const id of labIds)assert.match(await lab.locator(`[data-stat-total="${id}"]`).innerText(),/^0(?:\s|$)/,'Agility alone grants no invisibility');
  checks.push('Laboratory: four live totals and charts at 150/1500, historical comparison, no autonomous acquisitions, zero without Umbra');
  assert.deepEqual(errors,[]);
  await writeFile(resolve(output,'coverage.json'),JSON.stringify(checks,null,2));
  console.log(`Occultism browser: ${checks.length} scenarios passed.`);
} catch(error) {
  if(page&&!page.isClosed())await page.screenshot({path:resolve(output,'failure.png')}).catch(()=>{});
  await writeFile(resolve(output,'failure.json'),JSON.stringify({message:error.message,stack:error.stack,errors},null,2));
  throw error;
} finally { await browser.close(); await new Promise(done=>server.close(done)); }
