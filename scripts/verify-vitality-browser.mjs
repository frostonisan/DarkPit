import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import { dismissStarterForFixture } from './browser-test-fixture.mjs';
const root = resolve('docs'), output = resolve('outputs/vitality-20261202/browser');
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
  const fixtureSource = await readFile('scripts/verify-umbra-helper-structure-browser.mjs', 'utf8');
  const start = fixtureSource.indexOf('const keys = await page.evaluate(async () => {');
  const end = fixtureSource.indexOf('  const card = page.locator', start);
  assert.ok(start >= 0 && end > start);
  await new (Object.getPrototypeOf(async function(){}).constructor)('page', fixtureSource.slice(start, end))(page);
  const card = page.locator('.stat-hover[data-umbra-pinned="true"]:not([data-umbra-detail])');
  const detail = page.locator('[data-umbra-detail]').last();

  const ids=['vitalityBonus','HpRegenAmount'];
  for(const width of [1440,1024,390]) for(const admin of [false,true]) {
    await page.setViewportSize({width,height:width===1024?550:width===390?844:1000});
    await page.evaluate(admin=>{
      audit.G.setAdminMode(admin);audit.e.baseStats={HP:1000,vitality:150,strength:150,HPPlus:5,dayHpRegen:3,dayHpRegenPlus:5};
      audit.e.modifierStats={};audit.e.seuilUmbra=150;
      audit.E.recomputeEntityStats(audit.e,{equippedItems:[],persistEquipment:false,skipReverseArchetype:true});audit.show('vitality');
    },admin);
    await card.waitFor({state:'visible'});
    const entries=await page.evaluate(()=>audit.D.calculateStatsDisplay('vitality',audit.e).umbraPresentation.entries);
    assert.deepEqual(entries.map(e=>e.state),['X','X']);assert.equal(entries[0].value,567);assert.equal(entries[0].total.value,1572);
    assert.equal(entries[1].value,79);assert.equal(entries[1].total.value,87);
    assert.equal(await card.locator('.umbra-passive-icon').count(),0);
    for(const id of ids){
      await card.locator(`[data-helper-value="${id}"]`).first().click();await detail.waitFor({state:'visible'});
      assert.match(await detail.innerText(),/Total de l’entité/);assert.doesNotMatch(await detail.innerText(),/NaN|undefined/);
      await card.locator('.stat-hover-header').first().click();
    }
    await page.evaluate(()=>document.activeElement?.blur());await page.mouse.move(0,0);
    await page.waitForFunction(()=>[...document.querySelectorAll('[data-umbra-pinned]')].every(n=>Number(getComputedStyle(n).opacity)>=.99));
    const rect=await card.boundingBox(),vp=page.viewportSize();
    assert.ok(rect.x>=-1&&rect.y>=-1&&rect.x+rect.width<=vp.width+1&&rect.y+rect.height<=vp.height+1,JSON.stringify(rect));
    assert.equal(await page.locator('#game-version').isVisible(),true);
    await card.screenshot({path:resolve(output,`${width}-${admin?'admin':'player'}.png`)});
    checks.push(`${width}/${admin}: X names, own bonuses, entity totals, responsive and version`);
  }
  await page.setViewportSize({width:1440,height:1000});
  for(const [id,scope] of [['HPRatio','vitalityBonus'],['dayHpRegenRatio','HpRegenAmount']]) {
    await card.locator(`[data-umbra-detail-toggle="${scope}"]`).click();
    const formula=card.locator(`[data-umbra-inline-detail="${id}"]`);
    assert.equal(await formula.isVisible(),true);assert.ok(await formula.locator('.picto-stat.strength').count()>0);
    assert.equal(await formula.evaluate(n=>getComputedStyle(n).textAlign),'center');
  }
  await page.evaluate(()=>audit.show('vitality'));
  assert.equal(await card.locator('[data-umbra-inline-detail]:visible').count(),2);
  assert.doesNotMatch(await card.innerText(),/Détail des calculs/i);
  await card.screenshot({path:resolve(output,'calculations.png')});
  checks.push('Force icons and individually remembered centered calculations');
  const daily=await page.evaluate(async()=>{
    const {bumpDayHpRegenInStorage}=await import('/js/app/stages.js');
    const e=audit.e;
    e.baseStats={HP:1000,vitality:150,strength:150};e.modifierStats={};
    audit.E.recomputeEntityStats(e,{equippedItems:[],persistEquipment:false,skipReverseArchetype:true});
    const save=()=>audit.G.saveToLocalStorage('selectedArmyA',[e]);
    e.stats.HP.current=100;save();bumpDayHpRegenInStorage(1);const healed=e.stats.HP.current;
    const stored=audit.G.loadFromLocalStorage('selectedArmyA',[])[0].stats.HP.current;
    bumpDayHpRegenInStorage(2);const twice=e.stats.HP.current;
    e.stats.HP.current=e.stats.HP.max-1;save();bumpDayHpRegenInStorage(1);const full=e.stats.HP.current;
    e.stats.HP.current=0;save();bumpDayHpRegenInStorage(1);const dead=e.stats.HP.current;
    return {healed,stored,twice,full,dead,max:e.stats.HP.max,regen:e.stats.dayHpRegen};
  });
  assert.equal(daily.regen,79);assert.equal(daily.healed,179);assert.equal(daily.stored,179);
  assert.equal(daily.twice,337);assert.equal(daily.full,daily.max);assert.equal(daily.dead,0);
  checks.push('Daily healing applies once per day, persists, clamps missing HP and never resurrects');
  await page.close();page=await browser.newPage({viewport:{width:1440,height:1000}});
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/index-14.html`);
  const lab=page.locator('[data-entity-id="entity-1"]'),picker=lab.locator('[data-catalog="umbras"]');
  if(!await picker.evaluate(n=>n.open))await picker.locator('summary').click();
  await picker.locator('[data-add="umbra-vitality"]').click();
  for(const n of [150,1500]){
    await lab.locator('[data-ui="limit"]').fill(String(n));
    await lab.locator('input[data-group="attributes"][data-key="strength"]').fill(String(n));
    await lab.locator('input[data-group="umbras"][data-key="vitality"]').fill(String(n));
    for(const id of ['HP','dayHpRegen']) {
      await lab.locator('[data-ui="curve-effect"]').selectOption(id);
      await lab.locator('[data-ui="curve-view"]').selectOption('total');
      assert.match(await lab.locator('[data-ui="curve-attribute"]').innerText(),/Force/);
      assert.doesNotMatch(await lab.innerText(),/NaN|undefined/);
    }
    const amount=Number((await lab.locator('[data-stat-total="HP"]').innerText()).replace(/[^0-9.,-]/g,'').replace(',','.'));
    assert.equal(amount,n===150?567:22875);
  }
  await lab.screenshot({path:resolve(output,'laboratory.png')});
  checks.push('Laboratory New and charts support 150/1500 with Force');
  assert.deepEqual(errors,[]);
  await writeFile(resolve(output,'coverage.json'),JSON.stringify({checks,daily,errors},null,2));
  console.log(`PASS Vitalité browser: ${checks.length} groups`);
} catch(error){
  await writeFile(resolve(output,'failure.json'),JSON.stringify({error:error.stack,checks,errors},null,2));
  if(page&&!page.isClosed())await page.screenshot({path:resolve(output,'failure.png')});throw error;
} finally {await browser.close();await new Promise(done=>server.close(done));}
