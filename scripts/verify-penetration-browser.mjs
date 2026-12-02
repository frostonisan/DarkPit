import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import { dismissStarterForFixture } from './browser-test-fixture.mjs';
const root = resolve('docs'), output = resolve('outputs/penetration-20261202/browser');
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
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on('pageerror', error => errors.push(error.message));
  const origin = `http://127.0.0.1:${server.address().port}`;
  await page.goto(origin + '/index.html'); await dismissStarterForFixture(page);
  const fixture = await readFile('scripts/verify-umbra-helper-structure-browser.mjs', 'utf8');
  const start = fixture.indexOf('const keys = await page.evaluate(async () => {');
  const end = fixture.indexOf('  const card = page.locator', start);
  assert.ok(start >= 0 && end > start);
  await new (Object.getPrototypeOf(async function(){}).constructor)('page', fixture.slice(start, end))(page);
  const card = page.locator('.stat-hover[data-umbra-pinned="true"]:not([data-umbra-detail])');
  const helper = page.locator('[data-umbra-detail]').last();
  const specs = [['brutality', 'physicalPen', 'strength'], ['inflexion', 'magicalPen', 'intelligence']];
  for (const width of [1440, 1024, 390]) for (const admin of [false, true]) for (const [source, key, attribute] of specs) {
    await page.setViewportSize({ width, height: width === 1024 ? 550 : width === 390 ? 844 : 1000 });
    await page.evaluate(({source,key,attribute,admin}) => {
      audit.G.setAdminMode(admin); audit.e.baseStats = { HP: 1000, [source]: 150, [attribute]: 150, [key]: 3, [key+'Plus']: 5 };
      audit.e.modifierStats = {}; audit.e.seuilUmbra = 150;
      audit.E.recomputeEntityStats(audit.e, { equippedItems: [], persistEquipment: false, skipReverseArchetype: true }); audit.show(source);
    }, {source,key,attribute,admin});
    await card.waitFor({state:'visible'});
    const [entry] = await page.evaluate(source => audit.D.calculateStatsDisplay(source,audit.e).umbraPresentation.entries, source);
    const expected = 99 * 416.25 / 514.25;
    assert.equal(entry.state, 'X'); assert.ok(Math.abs(entry.value - expected) < 1e-6);
    assert.ok(Math.abs(entry.total.value - expected - 8) < 1e-6);
    assert.equal(await card.locator('.umbra-passive-icon, [data-umbra-combined-total]').count(), 0);
    const value = card.locator(`[data-helper-value="${key}UmbraGrant"]`).first();
    assert.match(await value.innerText(), /80[.,]13/);
    await value.click(); await helper.waitFor({state:'visible'});
    assert.match(await helper.innerText(), /Total de l’entité/);
    assert.doesNotMatch(await helper.innerText(), /NaN|undefined/);
    await card.locator('.stat-hover-header').first().click();
    await page.evaluate(() => document.activeElement?.blur()); await page.mouse.move(0,0);
    const rect = await card.boundingBox(), viewport = page.viewportSize();
    assert.ok(rect.x >= -1 && rect.y >= -1 && rect.x + rect.width <= viewport.width + 1 && rect.y + rect.height <= viewport.height + 1);
    assert.equal(await page.locator('#game-version').isVisible(), true);
    await card.screenshot({path:resolve(output,`${source}-${width}-${admin?'admin':'player'}.png`)});
    checks.push(`${source}/${width}/${admin}: X, own bonus, total helper, responsive and version`);
  }
  await page.setViewportSize({width:1440,height:1000});
  for (const [source,key,attribute] of specs) {
    await page.evaluate(source => { audit.e.baseStats = {HP:1000,brutality:150,inflexion:150,strength:150,intelligence:150};
      audit.E.recomputeEntityStats(audit.e,{equippedItems:[],persistEquipment:false,skipReverseArchetype:true});audit.show(source); }, source);
    const formula = card.locator(`[data-umbra-inline-detail="${key}Ratio"]`);
    if (!await formula.isVisible()) await card.locator(`[data-umbra-detail-toggle="${key}UmbraGrant"]`).click();
    assert.equal(await formula.isVisible(),true);
    assert.ok(await formula.locator('.picto-stat.'+attribute).count()>0);
    assert.ok(await formula.locator('.picto-stat.'+source).count()>0);
    assert.equal(await formula.evaluate(n=>getComputedStyle(n).textAlign),'center');
    await card.screenshot({path:resolve(output,source+'-calculation.png')});
  }
  await page.evaluate(() => audit.show('brutality'));
  assert.equal(await card.locator('[data-umbra-inline-detail="physicalPenRatio"]').isVisible(),true);
  await card.locator('[data-umbra-detail-toggle="physicalPenUmbraGrant"]').click();
  await page.evaluate(() => audit.show('inflexion'));
  assert.equal(await card.locator('[data-umbra-inline-detail="magicalPenRatio"]').isVisible(),true);
  checks.push('Independent remembered centered calculations with correct source and attribute icons');
  await page.goto(origin+'/index-14.html');
  const lab = await page.evaluate(() => {
    const L=window.umbraLab;
    return [150,1500].map(points=>L.calculate({...L.initialState(),mode:'maj',seuilUmbra:points,limit:points,
      umbras:{brutality:points,inflexion:points},attributes:{strength:points,intelligence:points}}).results);
  });
  for (const result of lab) assert.equal(result.physicalPen.total,result.magicalPen.total);
  assert.ok(lab[1].physicalPen.total>lab[0].physicalPen.total && lab[1].physicalPen.total<99);
  checks.push('New laboratory exposes both progressive penetrations');
  for (const [source,key,attribute] of specs) {
    await page.locator('#conversion-stat').selectOption(key);
    assert.match(await page.locator('#conversion-points-label').innerText(), new RegExp(source==='brutality'?'Brutalité':'Inflexion'));
    assert.match(await page.locator('#conversion-agility-field').innerText(), new RegExp(attribute==='strength'?'Force':'Intelligence'));
    assert.equal(await page.locator('#conversion-seuilUmbra').isVisible(),true);
    await page.locator('#conversion-points').fill('1500');
    await page.locator('#conversion-agility').fill('1500');
    await page.locator('#conversion-seuilUmbra').fill('1500');
    assert.ok(Math.abs(Number(await page.locator('#conversion-chart').getAttribute('data-percent')) - lab[1][key].total) < 1e-6);
    assert.doesNotMatch(await page.locator('#conversion-formula').innerText(), /Puissance critique|Agilité/);
    checks.push(`${key}: converter names its own Umbra, attribute and owner limit`);
  }
  assert.deepEqual(errors,[]);
  await writeFile(resolve(output,'coverage.json'),JSON.stringify({checks,errors},null,2));
  console.log(`PASS Brutalité / Inflexion browser: ${checks.length} groups`);
} finally { await browser.close(); await new Promise(done=>server.close(done)); }
