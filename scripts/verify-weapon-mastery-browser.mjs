import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import { dismissStarterForFixture } from './browser-test-fixture.mjs';
const root = resolve('docs'), output = resolve('outputs/weapon-mastery-20261201/browser');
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


  const ids=['weaponMasteryChargeBonus','weaponOrfevreBonus','weaponMasteryTrophyChance'];
  for(const width of [1440,1024,390]) for(const admin of [false,true]) {
    const height=width===390?844:width===1024?550:1000;
    await page.setViewportSize({width,height});
    await page.evaluate(admin=>{
      audit.G.setAdminMode(admin);audit.e.baseStats={HP:1000,weaponMastery:150,strength:150};
      audit.e.modifierStats={};audit.e.seuilUmbra=150;
      audit.E.recomputeEntityStats(audit.e,{equippedItems:[],persistEquipment:false,skipReverseArchetype:true});audit.show('weaponMastery');
    },admin);
    await card.waitFor({state:'visible'});
    assert.equal(await page.locator('#game-version').isVisible(),true);
    assert.equal(await card.locator('.umbra-passive-icon').count(),1);
    assert.equal(await card.locator('.umbra-unique-passive [data-umbra-capacity]').count(),1);
    assert.equal(await card.locator('[data-umbra-detail-toggle]').count(),3);
    const entries=await page.evaluate(()=>audit.D.calculateStatsDisplay('weaponMastery',audit.e).umbraPresentation.entries.map(e=>({id:e.id,state:e.state,exclusive:e.exclusive,value:e.value})));
    assert.deepEqual(entries,[{id:ids[0],state:'',exclusive:true,value:9},{id:ids[1],state:'X',exclusive:false,value:41},{id:ids[2],state:'X',exclusive:false,value:40}]);
    const fits=async locator=>{
      const m=await locator.evaluate(n=>{const r=n.getBoundingClientRect(),b=n.querySelector('.stat-hover-body')||n;return{top:r.top,bottom:r.bottom,left:r.left,right:r.right,scroll:b.scrollHeight>b.clientHeight+2||b.scrollWidth>b.clientWidth+2,overflow:getComputedStyle(b).overflowY};});
      assert.equal(m.scroll,false,JSON.stringify(m));assert.notEqual(m.overflow,'auto');
      assert.ok(m.top>=-1&&m.left>=-1&&m.right<=width+1&&m.bottom<=height+1,JSON.stringify(m));
    };
    for(const id of ids){
      await card.locator(`[data-helper-entry="${id}"]`).first().click();await detail.waitFor({state:'visible'});
      if(id===ids[0])assert.match(await detail.locator('.stat-hover-header').innerText(),/Passive exclusive/);
      else assert.doesNotMatch(await detail.locator('.stat-hover-header').innerText(),/Passive exclusive/);
      assert.equal(await detail.locator('[data-helper-close]').count(),0);await fits(detail);
      await card.locator('.umbra-card-ambiance').click();
      await card.locator(`[data-helper-value="${id}"]`).first().click();await detail.waitFor({state:'visible'});await fits(detail);
      await card.locator('.umbra-card-ambiance').click();
    }
    const toggle=card.locator('[data-umbra-info-toggle]');
    if(await toggle.getAttribute('aria-expanded')==='true')await toggle.click();
    await toggle.click();assert.equal(await card.locator('[data-umbra-inline-detail]:visible').count(),3);
    await card.locator('[data-umbra-detail-toggle]').first().click();assert.equal(await card.locator('[data-umbra-inline-detail]:visible').count(),2);
    await toggle.click();assert.equal(await card.locator('[data-umbra-inline-detail]:visible').count(),3);await fits(card);
    await page.evaluate(()=>document.activeElement?.blur());await page.mouse.move(0,0);
    await page.waitForFunction(()=>Number(getComputedStyle(document.querySelector('[data-umbra-pinned]')).opacity)>=.99);
    await card.screenshot({path:resolve(output,`${width}-${admin?'admin':'player'}-calculations.png`)});
    await toggle.click();await fits(card);checks.push(`${width}/${admin?'admin':'player'}: exclusive Charge, 2 X stats, helpers and toggles, no scrolling`);
  }
  await page.setViewportSize({width:1440,height:1000});
  const high=await page.evaluate(()=>{
    audit.e.baseStats.weaponMastery=audit.e.baseStats.strength=1500;audit.e.seuilUmbra=1500;
    audit.E.recomputeEntityStats(audit.e,{equippedItems:[],persistEquipment:false,skipReverseArchetype:true});audit.show('weaponMastery');
    return audit.D.calculateStatsDisplay('weaponMastery',audit.e).umbraPresentation.entries.map(e=>e.value);
  });
  assert.deepEqual(high.map(v=>Math.round(v*100)/100),[18,97.24,96.01]);
  await page.waitForFunction(()=>Number(getComputedStyle(document.querySelector('[data-umbra-pinned]')).opacity)>=.99);
  await card.screenshot({path:resolve(output,'1500.png')});
  await page.goto(`http://127.0.0.1:${server.address().port}/index-14.html`);
  await page.waitForFunction(()=>window.umbraLab);
  const lab=await page.evaluate(()=>[150,1500].map(n=>{
    const state=umbraLab.initialState();state.mode='maj';state.seuilUmbra=n;
    state.umbras={weaponMastery:n};state.attributes={strength:n};
    const result=umbraLab.calculate(state).results;
    return [result.charge.total,result.weaponOrfevre.total,result.weaponCollector.total].map(v=>Math.round(v*100)/100);
  }));
  assert.deepEqual(lab,[[9,41,40],[18,97.24,96.01]]);checks.push('Laboratory and game agree at 150 and 1500');
  assert.deepEqual(errors,[]);
  await writeFile(resolve(output,'report.json'),JSON.stringify({checks},null,2));
  console.log(checks.join('\n'));
} finally { await browser.close(); await new Promise(done=>server.close(done)); }
