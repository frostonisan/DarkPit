import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import { dismissStarterForFixture } from './browser-test-fixture.mjs';
const root = resolve('docs'), output = resolve('outputs/haste-attributes-20261201/browser');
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
  const ids = ['hastePreparation', 'hasteCDReduc', 'hasteExecutionReduc', 'hasteProjectilSpeed', 'hasteRecupReduc'];
  for (const width of [1440, 1024, 390]) for (const admin of [false, true]) {
    await page.setViewportSize({ width, height: width === 1024 ? 550 : width === 390 ? 844 : 1000 });
    await page.evaluate(admin => {
      audit.G.setAdminMode(admin);
      audit.e.baseStats = { HP: 1000, haste: 150, intelligence: 150, strength: 150, agility: 150, attackPreparationReduc: 3, attackProjectileSpeed: 10 };
      audit.e.modifierStats = {}; audit.e.seuilUmbra = 150;
      audit.E.recomputeEntityStats(audit.e, { equippedItems: [], persistEquipment: false, skipReverseArchetype: true }); audit.show('haste');
    }, admin);
    await card.waitFor({ state: 'visible' });
    assert.equal(await page.locator('#game-version').isVisible(), true);
    assert.equal(await card.locator('.umbra-passive-icon').count(), 0);
    const entries = await page.evaluate(() => audit.D.calculateStatsDisplay('haste', audit.e).umbraPresentation.entries);
    assert.deepEqual(entries.map(e => e.state), ['X', 'X', 'X', 'X', 'X']);
    assert.equal(entries[0].value, 61.1); assert.equal(entries[0].total.value, 64.1);
    for (const id of ids) {
      await card.locator(`[data-helper-value="${id}"]`).first().click(); await detail.waitFor({ state: 'visible' });
      assert.match(await detail.innerText(), /Total de l’entité/);
      assert.doesNotMatch(await detail.innerText(), /NaN|undefined/);
      await card.locator('.stat-hover-header').first().click();
    }
    await page.evaluate(() => document.activeElement?.blur()); await page.mouse.move(0, 0);
    await page.waitForFunction(() => [...document.querySelectorAll('[data-umbra-pinned]')].every(n => Number(getComputedStyle(n).opacity) >= .99));
    const bounds = await card.boundingBox(), viewport = page.viewportSize();
    assert.ok(bounds.x >= -1 && bounds.y >= -1 && bounds.x + bounds.width <= viewport.width + 1 && bounds.y + bounds.height <= viewport.height + 1, JSON.stringify(bounds));
    await card.screenshot({ path: resolve(output, `${width}-${admin ? 'admin' : 'player'}.png`) });
    checks.push(`${width}: five X stats, own contribution, entity helpers, ${admin ? 'admin' : 'player'}, visible version and responsive bounds`);
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await card.locator('[data-umbra-detail-toggle="hasteCDReduc"]').click();
  assert.equal(await card.locator('[data-umbra-inline-detail]:visible').count(), 1);
  await page.evaluate(() => audit.show('haste'));
  assert.equal(await card.locator('[data-umbra-inline-detail="hasteCDReduc"]:visible').count(), 1);
  assert.doesNotMatch(await card.innerText(), /Détail des calculs/i);
  assert.equal(await card.locator('[data-umbra-inline-detail="hasteCDReduc"]').evaluate(n => getComputedStyle(n).textAlign), 'center');
  await page.evaluate(() => document.activeElement?.blur()); await page.mouse.move(0, 0);
  await page.waitForFunction(() => [...document.querySelectorAll('[data-umbra-pinned]')].every(n => Number(getComputedStyle(n).opacity) >= .99));
  await card.screenshot({ path: resolve(output, 'calculations.png') });
  checks.push('Calculation choice survives reopening independently');
  await page.evaluate(() => {
    audit.e.baseStats = { HP: 1000, haste: 1, intelligence: 6, strength: 17, agility: 23 };
    audit.e.modifierStats = {}; audit.e.seuilUmbra = 150;
    audit.E.recomputeEntityStats(audit.e, { equippedItems: [], persistEquipment: false, skipReverseArchetype: true }); audit.show('haste');
  });
  const expectedSources = { hastePreparation: ['intelligence', 6], hasteCDReduc: ['intelligence', 6],
    hasteExecutionReduc: ['strength', 17], hasteProjectilSpeed: ['strength', 17], hasteRecupReduc: ['agility', 23] };
  for (const id of ids) {
    const [attribute, points] = expectedSources[id];
    const formula = card.locator(`[data-umbra-inline-detail="${id}"]`);
    if (!await formula.isVisible()) await card.locator(`[data-umbra-detail-toggle="${id}"]`).click();
    assert.ok(await formula.locator('.picto-stat.haste').count() > 0, `${id}: Haste pictogram`);
    assert.ok(await formula.locator(`.picto-stat.${attribute}`).count() > 0, `${id}: ${attribute} pictogram`);
    for (const other of ['intelligence', 'strength', 'agility'].filter(key => key !== attribute))
      assert.equal(await formula.locator(`.picto-stat.${other}`).count(), 0, `${id}: no unrelated ${other} pictogram`);
    assert.match(await formula.innerText(), new RegExp(String(points)), `${id}: actual ${attribute} points`);
  }
  await page.evaluate(() => document.activeElement?.blur()); await page.mouse.move(0, 0);
  await page.waitForFunction(() => [...document.querySelectorAll('[data-umbra-pinned]')].every(n => Number(getComputedStyle(n).opacity) >= .99));
  await card.screenshot({ path: resolve(output, 'restored-identities.png') });
  checks.push('All five calculations show their original attribute: Intelligence 6, Force 17 or Agility 23');

  const engine = await page.evaluate(async () => {
    const D = await import('/js/combat/statistics.js'), X = await import('/js/combat/attackExecution.js');
    const checks = [];
    for (const n of [0, 1, 150, 1500]) {
      audit.e.baseStats = { HP: 1000, haste: n, intelligence: n, strength: n, agility: n }; audit.e.seuilUmbra = Math.max(150, n);
      audit.E.recomputeEntityStats(audit.e, { equippedItems: [], persistEquipment: false, skipReverseArchetype: true });
      const attack = { attackRange: ['range'], attacknature: ['physicalDamage'], preparationTime: 1000, executionTime: 1600, cooldown: 1000, recoveryTime: 1000 };
      const preview = D.getEffectiveAttackTimings(attack, audit.e).effective;
      const actual = X.buildAttackTimingsWithHaste(audit.e, attack).timings;
      for (const key of Object.keys(preview)) if (preview[key] !== actual[key]) throw Error(key + ': engine/preview mismatch');
      checks.push({ n, actual });
    }
    audit.show('haste'); return checks;
  });
  assert.equal(engine.find(x => x.n === 150).actual.executionTime, 900);
  assert.equal(engine.find(x => x.n === 1500).actual.executionTime, 80);
  await card.screenshot({ path: resolve(output, '1500.png') });
  checks.push('Engine and preview agree at 0/1/150/1500; projectile conversion and 95% combined cap');
  await page.close();

  const combatSource = await readFile('scripts/verify-indestructibility-browser.mjs', 'utf8');
  const a = combatSource.indexOf('async function fixture('), b = combatSource.indexOf('const checks =', a);
  const combatFixture = await new (Object.getPrototypeOf(async function(){}).constructor)('browser', 'server', 'errors', combatSource.slice(a, b) + '\nreturn fixture;')(browser, server, errors);
  page = await combatFixture();
  await page.evaluate(async () => {
    window.X = await import('/js/combat/attackExecution.js');
    for (const [i, e] of E.entites.entries()) {
      e.baseStats = { HP: 10000, haste: i ? 0 : 150, intelligence: i ? 0 : 150, strength: i ? 0 : 150, agility: i ? 0 : 150, physicalDamage: 40, speed: 60000 };
      e.modifierStats = {}; E.recomputeEntityStats(e, { equippedItems: [], persistEquipment: false, skipReverseArchetype: true });
    }
    window.testAttack = { ...E.entites[0].attacks[0], functionName: 'haste-test', attackId: 'haste-test', displayName: 'Hâte test',
      combatFunction: 'Attaquant', attackRange: ['range'], attacknature: ['physicalDamage'], attackTarget: ['enemy'], deadTarget: ['no'],
      physicalRatio: 1, magicalRatio: 0, piercingRatio: 0, effets: [], selfEffects: [], type: [],
      preparationTime: 4000, executionTime: 1600, recoveryTime: 400, cooldown: 20000 };
    G.startGame();
  });
  await page.waitForTimeout(150); assert.equal(await page.evaluate(() => P.pauseCombat()), true);
  await page.evaluate(() => { void X.executeAttack(E.entites[0], E.entites[1], testAttack); Clock.notifyCombatAction(); });
  const read = () => page.evaluate(async () => {
    const E = await import('/js/entities/runtime.js'), D = await import('/js/combat/statistics.js'), C = await import('/js/combat/clock.js');
    const e = E.entites[0]; return { now: C.clockNow(), stage: e._combatAction?.stage, remaining: e.preparationTime,
      preparation: D.getFinalAttackPreparationReduc(e), speed: D.getFinalAttackProjectileSpeed(e) };
  });
  const saved = await read(); await writeFile(resolve(output, 'paused.json'), JSON.stringify(saved, null, 2)); assert.equal(saved.preparation, 61.1); assert.ok(saved.remaining > 1500 && saved.remaining <= 1556);
  await page.waitForTimeout(250); assert.deepEqual(await read(), saved, 'Pause freezes corrected preparation');
  await page.waitForFunction(() => !document.querySelector('#combat-pause-control')?.disabled);
  await page.reload(); await page.waitForFunction(() => document.querySelector('#combat-pause-control')?.textContent === 'Pause tactique · Espace pour reprendre' && !document.querySelector('#combat-pause-control').disabled);
  assert.deepEqual(await read(), saved, 'F5 restores the same Haste values and remaining duration');
  await page.evaluate(() => { window.hasteHits = []; window.addEventListener('combatLogEntry', e => { if (e.detail.type === 'damage_resolution') hasteHits.push(e.detail.data); }); });
  await page.keyboard.press('Space'); await page.waitForFunction(() => hasteHits.length > 0, {}, { timeout: 10000 });
  await page.evaluate(async () => (await import('/js/app/state.js')).StopGame({ preserveScene: true }));
  checks.push('Real ranged attack: corrected preparation, pause, reload and resumed impact');
  await page.close();
  page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/index-14.html`);
  const lab = page.locator('[data-entity-id="entity-1"]'), picker = lab.locator('[data-catalog="umbras"]');
  const settingsBefore = await page.evaluate(() => JSON.stringify(globalThis.umbraProgression));
  if (!await picker.evaluate(n => n.open)) await picker.locator('summary').click();
  await picker.locator('[data-add="umbra-haste"]').click();
  for (const [points, expected] of [[150, [61.1, 25, 25, 100 / 3, 25]], [1500, [93.98453951321027, 90.0878418846077, 90.0878418846077, 908.862034239677, 90.0878418846077]]]) {
    await lab.locator('[data-ui="limit"]').fill(String(points));
    for (const attribute of ['intelligence', 'strength', 'agility'])
      await lab.locator(`input[data-group="attributes"][data-key="${attribute}"]`).fill(String(points));
    await lab.locator('input[data-group="umbras"][data-key="haste"]').fill(String(points));
    for (const [i, id] of ['attackPreparationReduc', 'attackCooldownReduc', 'attackExecutionReduc', 'attackProjectileSpeed', 'attackRecoveryReduc'].entries()) {
      const text = await lab.locator(`[data-stat-total="${id}"]`).innerText();
      const value = Number(text.replace(/[^0-9.,-]/g, '').replace(',', '.'));
      assert.ok(Math.abs(value - expected[i]) < .01, `${id} New at ${points}: ${value}`);
      await lab.locator('[data-ui="curve-effect"]').selectOption(id);
      await lab.locator('[data-ui="curve-view"]').selectOption('total');
      assert.match(await lab.locator('[data-ui="curve-attribute"]').innerText(), id === 'attackRecoveryReduc' ? /Agilité/ : ['attackExecutionReduc', 'attackProjectileSpeed'].includes(id) ? /Force/ : /Intelligence/);
      assert.doesNotMatch(await lab.locator('[data-ui="curve-native"]').innerText(), /undefined|NaN/);
      const chart = Number(await lab.locator('[data-ui="curve-chart"]').getAttribute('data-current'));
      assert.ok(Math.abs(chart - expected[i]) < 1e-8, `${id}: chart uses shared value`);
    }
    await lab.getByRole('tab', { name: 'Old', exact: true }).click();
    await lab.locator('[data-ui="curve-effect"]').selectOption('attackExecutionReduc');
    assert.match(await lab.locator('[data-ui="curve-attribute"]').innerText(), /Force/);
    await lab.getByRole('tab', { name: 'New', exact: true }).click();
  }
  assert.equal(await page.evaluate(() => JSON.stringify(globalThis.umbraProgression)), settingsBefore);
  await lab.screenshot({ path: resolve(output, 'laboratory.png') });
  checks.push('Laboratory New: shared values at 150/1500, original supporting attributes, matching chart; Old remains historical');
  assert.deepEqual(errors, []);
  await writeFile(resolve(output, 'coverage.json'), JSON.stringify({ checks, engine, errors }, null, 2));
  console.log(`PASS Hâte browser: ${checks.length} groups`);
} catch (error) {
  await writeFile(resolve(output, 'failure.json'), JSON.stringify({ error: error.stack, checks, errors }, null, 2));
  if (page && !page.isClosed()) await page.screenshot({ path: resolve(output, 'failure.png') });
  throw error;
} finally { await browser.close(); await new Promise(done => server.close(done)); }
