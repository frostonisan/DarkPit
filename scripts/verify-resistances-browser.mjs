import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import { dismissStarterForFixture } from './browser-test-fixture.mjs';
const root = resolve('docs'), output = resolve('outputs/resistances-rationalisees-20261203/browser');
const expectedVersion = JSON.parse(await readFile('package.json', 'utf8')).gameVersion;
await mkdir(output, { recursive: true });
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  if (!file.startsWith(root + sep)) return res.writeHead(403).end();
  try {
    res.setHeader('Content-Type', ({ '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml' })[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome', headless: true });
const checks = [], errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on('pageerror', e => errors.push(e.message));
  const origin = `http://127.0.0.1:${server.address().port}`;
  await page.goto(origin + '/index.html'); await dismissStarterForFixture(page);
  const fixture = await readFile('scripts/verify-umbra-helper-structure-browser.mjs', 'utf8');
  const start = fixture.indexOf('const keys = await page.evaluate(async () => {');
  const end = fixture.indexOf('  const card = page.locator', start);
  assert.ok(start >= 0 && end > start);
  await new (Object.getPrototypeOf(async function(){}).constructor)('page', fixture.slice(start, end))(page);
  const card = page.locator('.stat-hover[data-umbra-pinned="true"]:not([data-umbra-detail])');
  const helper = page.locator('[data-umbra-detail]').last();
  const families = [['constitution', 'strength', 'physicalResistance'], ['integrite', 'intelligence', 'magicalResistance']];
  for (const width of [1440, 1024, 390]) for (const admin of [false, true]) for (const [source, attribute, stat] of families) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
    await page.evaluate(({source, attribute, stat, admin}) => {
      audit.G.setAdminMode(admin); audit.e.baseStats = { HP: 1000, [source]: 150, [attribute]: 150, [stat]: 20, [stat+'Plus']: 10 };
      audit.e.modifierStats = {}; audit.e.seuilUmbra = 150;
      audit.E.recomputeEntityStats(audit.e, { equippedItems: [], persistEquipment: false, skipReverseArchetype: true }); audit.show(source);
    }, {source, attribute, stat, admin});
    await card.waitFor({state:'visible'});
    assert.match(await card.innerText(), /Total fourni par l’Umbra/);
    assert.doesNotMatch(await card.innerText(), /Total de l’entité|\b597\b|NaN|Infinity|MAX/);
    assert.match(await card.locator('[data-umbra-combined-total]').innerText(), /567/);
    assert.equal(await card.locator('[data-stat-state="X"]').count() > 0, true);
    assert.equal(await card.locator('[data-umbra-passives]').count(), 0);
    await card.locator(`[data-helper-value="${stat}UmbraGrant"]`).last().click();
    await helper.waitFor({state:'visible'});
    assert.match(await helper.innerText(), /Total de l’entité/);
    assert.match(await helper.innerText(), /597/);
    assert.match(await helper.innerText(), /88[.,]61/);
    assert.doesNotMatch(await helper.innerText(), /NaN|Infinity|undefined/);
    await card.locator('.stat-hover-header').first().click();
    const box = await card.boundingBox(), viewport = page.viewportSize();
    assert.ok(box.x >= -1 && box.y >= -1 && box.x + box.width <= viewport.width + 1 && box.y + box.height <= viewport.height + 1);
    assert.equal(await page.locator('#game-version').isVisible(), true);
    assert.ok((await page.locator('#game-version').innerText()).includes(expectedVersion));
    await card.screenshot({path:resolve(output,`${source}-${width}-${admin?'admin':'player'}.png`)});
    checks.push(`${source}/${width}/${admin}: own points, total helper, shared percent, X, responsive and version`);
  }
  await page.setViewportSize({width:1440,height:1000});
  await page.evaluate(() => {
    audit.e.baseStats = {HP:1000,constitution:150,strength:150,integrite:150,intelligence:150};
    audit.E.recomputeEntityStats(audit.e,{equippedItems:[],persistEquipment:false,skipReverseArchetype:true});
  });
  for (const [source, attribute, stat] of families) {
    await page.evaluate(source => audit.show(source), source);
    const formula = card.locator(`[data-umbra-inline-detail="${stat}Ratio"]`);
    if (!await formula.isVisible()) await card.locator(`[data-umbra-detail-toggle="${stat}UmbraGrant"]`).click();
    assert.equal(await formula.isVisible(), true);
    assert.equal(await formula.evaluate(n => getComputedStyle(n).textAlign), 'center');
    assert.ok(await formula.locator('.picto-stat.'+attribute).count() > 0);
    await page.evaluate(source => audit.show(source), source === 'constitution' ? 'integrite' : 'constitution');
    await page.evaluate(source => audit.show(source), source);
    assert.equal(await formula.isVisible(), true);
  }
  checks.push('Per-Umbra calculations stay centered and remembered');
  const displays = await page.evaluate(async () => {
    const C = await import('/js/ui/statistics/components.js');
    const P = globalThis.umbraProgression;
    const saved = P.resistanceCurve.magicalConstant;
    const results = [];
    audit.H.closeOpenHelpers(); audit.host.replaceChildren();
    try {
      P.resistanceCurve.magicalConstant = 140;
      for (const stat of ['physicalResistance', 'magicalResistance']) {
        const e = { id: stat === 'physicalResistance' ? 996713 : 996714, stats: { [stat]: 567 } };
        const points = C.createValideStatDom({stat,label:'Points',value:'${value}',entite:e});
        const percent = C.createValideStatDom({stat,label:'Réduction',value:'${value} %',entite:e});
        audit.host.append(points, percent);
        const initial = { points:points.textContent,percent:percent.textContent };
        e.stats[stat] = 150;
        C.updateStatsInDOM({id:e.id,[stat]:150},{id:e.id,[stat]:567},e);
        results.push({stat,initial,updated:{points:points.textContent,percent:percent.textContent}});
      }
      P.resistanceCurve.magicalConstant = saved;
      const e = {stats:{physicalResistance:1e12}};
      const points = C.createValideStatDom({stat:'physicalResistance',label:'Points',value:'${value}',entite:e});
      const percent = C.createValideStatDom({stat:'physicalResistance',label:'Réduction',value:'${value} %',entite:e});
      results.push({pointMax:!!points.querySelector('.stat-maximum'),percentMax:!!percent.querySelector('.stat-maximum')});
    } finally { P.resistanceCurve.magicalConstant = saved; }
    return results;
  });
  for (const row of displays.slice(0,2)) {
    assert.match(row.initial.points,/567/);
    assert.match(row.updated.points,/150/);
    assert.match(row.initial.percent,row.stat==='physicalResistance'?/88[.,]12/:/79[.,]4/);
    assert.match(row.updated.percent,row.stat==='physicalResistance'?/67[.,]5/:/51[.,]21/);
  }
  assert.equal(displays[2].pointMax, false); assert.equal(displays[2].percentMax, true);
  checks.push('Bare entity initial/updated DOM preserves units, per-nature conversion and asymptotic MAX');
  assert.deepEqual(errors, []);
  await writeFile(resolve(output,'coverage.json'),JSON.stringify({checks,displays,errors},null,2));
  console.log(`PASS rationalized resistance browser: ${checks.length} groups`);
} finally { await browser.close(); await new Promise(done=>server.close(done)); }
