import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { chromium } from 'playwright';

const root = resolve('docs'), output = resolve('outputs/admin-current-resources');
await mkdir(output, { recursive: true });
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  if (!file.startsWith(root + sep)) return res.writeHead(403).end();
  try {
    res.setHeader('Content-Type', ({ '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml' })[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const checks = [], errors = [];
const equal = (actual, expected, label) => { assert.deepEqual(actual, expected, label); checks.push(label); };
try {
 for (const mobile of [false, true]) {
  const context = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }, hasTouch: mobile, isMobile: mobile });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  await page.evaluate(async () => {
    const S = await import('/js/storage/gameStorage.js');
    const E = await import('/js/entities/runtime.js');
    const A = await import('/js/debug/admin.js');
    S.setAdminMode(true);
    window.levelRunning = 'admin'; window.currentStageId = 'admin-current-resources';
    S.setCurrentLevel('admin-current-resources');
    (await import('/js/storage/sessionStorage.js')).beginAdminSession();
    window.__persistent = JSON.stringify(Object.entries(localStorage).sort());
    S.saveToLocalStorage('GameStages', { stages: [{ id: 'admin-current-resources', level_type: 'admin' }] });
    S.saveToLocalStorage('selectedArmyA', []); S.saveToLocalStorage('ArmyB', { armies: {} });
    S.saveToLocalStorage('equippedItems', []);
    E.entites.length = 0;
    document.body.innerHTML = '<div id="game-shell"><div id="game-container"><div class="Game-UI"></div><div class="AllEntitiesHud"></div><div id="hexGrid" class="hex-grid"></div></div></div>';
    const grid = document.getElementById('hexGrid');
    grid.style.cssText = 'position:fixed;left:520px;top:160px;display:flex;gap:30px;';
    for (let i = 1; i <= 2; i++) {
      const hex = document.createElement('div'); hex.id = `hex_${i}`;
      Object.assign(hex.dataset, { position: hex.id, row: 0, col: i - 1 });
      hex.className = 'hex SideA';
      hex.style.cssText = 'width:120px;height:120px;position:relative;background:#20252a;';
      hex.appendChild(Object.assign(document.createElement('div'), { className: 'socle' }));
      grid.appendChild(hex);
    }
    (await import('/js/board/controller.js')).invalidateFootprintGeometry(grid);
    const template = (await import('/js/data/entityTemplates.js')).entitesNest.find(row => row.serial === 900013);
    const gear = { itemId: 'test-current-gear', equippedId: 'e-current-gear', equippedTo: 991860, slot: 'slot1', name: 'Réserves',
      Stuffeffets: [{ type: 'stat-buff', stat: 'armor', value: 60 },
        { type: 'stat-buff', stat: 'shift', value: { current: 5, max: 3 } }] };
    S.addToEquippedItemsStorage(gear.equippedId, gear);
    S.saveToLocalStorage('IngameItems', [{ ...gear, itemId: 'spare-current-gear', equippedId: undefined, equippedTo: undefined }]);
    S.saveToLocalStorage('PlayerSave', { Playerinventory: ['spare-current-gear'], equippedItems: S.loadEquippedItems() });
    for (let i = 0; i < 2; i++) {
      const actor = E.enrichEntityStats({ ...structuredClone(template), id: 991860 + i, name: `Réserves ${i}`, side: 'A', position: `hex_${i + 1}`,
        level: 1, awakening: 1, attacks: ['shot-p-r'], stats: {}, modifierStats: {},
        baseStats: { HP: 100, speed: 10000, armor: 40, shift: 6, charge: 1, strength: 10, agility: 5, intelligence: 3 },
        stuff: i === 0 ? { slot1: [gear.equippedId] } : {} });
      await (await import('/js/entities/spawn.js')).spawnEntiteIngame(actor);
    }
    window.__actor = E.entites[0]; window.__other = E.entites[1];
    window.__otherBefore = JSON.stringify(window.__other);
    S.saveToLocalStorage('selectedArmyA', [JSON.parse(JSON.stringify(window.__actor))]);
    const { createLifeBars, createMovementCounter } = await import('/js/rendering/entities.js');
    const mirror = document.createElement('div'); mirror.id = 'resource-mirror';
    mirror.style.cssText = 'position:fixed;left:700px;top:80px;width:300px;height:20px;pointer-events:none;';
    mirror.append(createLifeBars(window.__actor), createMovementCounter(window.__actor)); document.body.append(mirror);
    A.initializeAdminLevel(E.entitesNestUp);
  });
  const form = page.locator('#admin-entity-form');
  const open = async (id = 991860) => {
    await page.locator(`#Box_Entite_${id}`).dispatchEvent('click', { detail: 1 });
    await page.waitForFunction(id => window.__adminActiveLiveEntityId === String(id), id);
    await form.getByRole('tab', { name: 'Statut', exact: true }).click();
  };
  const row = key => form.locator(`[data-admin-resource-current="${key}"]`);
  const field = key => row(key).locator('input');
  const read = () => page.evaluate(async () => {
    const S = await import('/js/storage/gameStorage.js');
    const values = e => [e.stats.HP.current, e.stats.armor?.current || 0, e.stats.shift.current];
    return { live: values(window.__actor), draft: values(window.__adminActiveLiveEntityDraft),
      max: window.__actor.stats.HP.max, base: window.__actor.baseStats,
      draftArmor: window.__adminActiveLiveEntityDraft.armorLayers,
      items: S.loadEquippedItems(), inventory: S.loadFromLocalStorage('PlayerSave', {}).Playerinventory,
      saved: S.loadFromLocalStorage('selectedArmyA', []) };
  });
  await open();
  const initial = await read();
  for (const [index, key] of ['HP', 'armor', 'shift'].entries()) {
    equal(Number(await field(key).inputValue()), initial.live[index], `${key}: current value is prefilled`);
    equal(await row(key).locator(`.picto-stat.${key}`).count(), 1, `${key}: shared pictogram`);
  }
  await field('armor').fill('');
  await field('armor').pressSequentially(String(initial.live[1]));
  await field('armor').press('Enter');
  equal((await read()).draftArmor, initial.draftArmor, 'Typing a complete number never consumes reserves through its intermediate digits');
  equal(await page.getByText('Utilisation impossible', { exact: true }).count(), 0, 'Entering a resource value never triggers a game item shortcut');
  await field('HP').fill('11'); await field('armor').fill('23'); await field('shift').fill('1');
  await field('shift').blur();
  equal((await read()).draft, [11, 23, 1], 'All three current reserves change in the draft');
  equal((await read()).live, initial.live, 'Typing does not change the live entity before validation');
  equal((await read()).items, initial.items, 'Typing does not drain stored equipment');
  await form.getByRole('tab', { name: 'Carac', exact: true }).click();
  await form.getByRole('tab', { name: 'All', exact: true }).click();
  await form.locator('.admin-stat-editor-row[data-stat-key="strength"] input').fill('1');
  await form.getByRole('tab', { name: 'Statut', exact: true }).click();
  equal((await read()).draft, [11, 23, 1], 'Stat recalculation preserves current reserves, including equipment');
  equal(Number(await field('HP').inputValue()), 11, 'Returning to Status shows the current HP');
  await form.locator('.admin-validate-live-entity-button').click();
  equal((await read()).live, [11, 23, 1], 'Validate commits all three resources');
  equal((await read()).inventory, initial.inventory, 'Saving equipped reserves preserves other items in the inventory');
  equal((await read()).base, initial.base, 'Current editing preserves base stats and capacities');
  await page.waitForFunction(() => document.querySelector('#resource-mirror .HP-counter')?.textContent === 'HP : 11 / 100');
  checks.push('Shared HP display updates immediately after validation');
  await page.waitForFunction(() => document.querySelector('#resource-mirror .movement-counter .current')?.textContent === '1');
  checks.push('Shared movement display updates after validation');
  const reloaded = await page.evaluate(async () => {
    const S = await import('/js/storage/gameStorage.js'), E = await import('/js/entities/runtime.js');
    const e = S.loadFromLocalStorage('selectedArmyA', [])[0];
    E.recomputeEntityStats(e);
    return [e.stats.HP.current, e.stats.armor.current, e.stats.shift.current];
  });
  equal(reloaded, [11, 23, 1], 'Saved entity and equipment keep current values after reload/recalculation');
  await page.screenshot({ path: resolve(output, `${mobile ? 'portrait' : 'desktop'}.png`) });
  await field('HP').fill('999'); await field('HP').blur();
  equal(Number(await field('HP').inputValue()), 100, 'HP input clamps to the actual maximum');
  await field('HP').fill('-5'); await field('HP').blur();
  equal(Number(await field('HP').inputValue()), 0, 'HP input clamps at zero');
  await field('HP').fill('37'); await field('armor').fill('200'); await field('shift').fill('20');
  await row('shift').getByRole('button', { name: 'Retirer 1 Déplacements actuels', exact: true }).click();
  await row('shift').getByRole('button', { name: 'Ajouter 1 Déplacements actuels', exact: true }).click();
  await form.locator('.admin-validate-live-entity-button').click();
  equal((await read()).live, [37, 200, 20], 'Resource increases and steppers work, including temporary over-capacity reserves');
  await field('armor').fill('0'); await field('shift').fill('-1');
  await form.locator('.admin-validate-live-entity-button').click();
  equal((await read()).live, [37, 0, -1], 'Armor can be emptied and existing movement debt remains editable');
  await field('HP').fill('5'); await field('armor').fill('50'); await field('shift').fill('9');
  await open(991861); await open();
  equal((await read()).draft, [37, 0, -1], 'Switching entity discards unvalidated resource edits');
  equal(await page.evaluate(() => JSON.stringify(window.__other)), await page.evaluate(() => window.__otherBefore), 'Other entity is unchanged');
  equal(await page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort())), await page.evaluate(() => window.__persistent), 'Admin session never alters the player save');
  if (mobile) await page.setViewportSize({ width: 915, height: 412 });
  await field('HP').fill('25'); await form.locator('.admin-validate-live-entity-button').click();
  equal((await read()).live[0], 25, 'Resource inputs remain usable after repeated edits and viewport changes');
  if (mobile) await page.screenshot({ path: resolve(output, 'landscape.png') });
  await form.getByRole('tab', { name: 'Général', exact: true }).click();
  equal(await form.locator('[data-admin-resource-current]').count(), 0, 'General no longer contains current resources');
  equal(await form.locator('#admin-list-search').evaluate(n => Boolean(n.previousElementSibling?.matches('.admin-entity-editor-tabs'))), true, 'Search sits directly below General / Carac / Status');
  await form.getByRole('tab', { name: 'Statut', exact: true }).click();
  await form.getByRole('tab', { name: 'Ressources', exact: true }).click();
  await field('HP').fill('100'); await field('armor').fill('40'); await field('shift').fill('3');
  await form.locator('.admin-validate-live-entity-button').click();
  const action = key => form.locator(`[data-admin-status-action="${key}"]`);
  const run = key => action(key).locator('.admin-status-trigger').click();
  const settings = async (key, parameter, value) => {
    const root = action(key);
    if (!await root.locator('.admin-status-options').isVisible()) await root.locator('.admin-status-options-toggle').click();
    const input = root.locator(`[data-status-parameter="${parameter}"]`);
    await input.fill(String(value)); await input.blur();
  };
  await form.getByRole('tab', { name: 'Dégâts', exact: true }).click();
  await run('pure');
  equal((await read()).live.slice(0, 2), [90, 40], 'Default pure damage removes 10% max HP, keeping armor');
  await run('pure');
  equal((await read()).live[0], 80, 'Two identical clicks both apply');
  await settings('pure', 'amount', 7); await run('pure');
  equal((await read()).live[0], 73, 'Damage options set the exact HP amount');
  await form.getByRole('tab', { name: 'Soins', exact: true }).click(); await run('heal');
  equal((await read()).live[0], 83, 'Heal defaults to 10% max HP');
  await settings('heal', 'amount', 5); await run('heal');
  equal((await read()).live[0], 88, 'Custom heal amount applies once');
  await form.getByRole('tab', { name: 'Dégâts', exact: true }).click(); await run('pure');
  equal((await read()).live[0], 81, 'Damage remembers its own last amount after tab changes');
  await run('physical');
  equal((await read()).live.slice(0, 2), [81, 30], 'Physical hit uses combat armor absorption');
  await form.locator('.admin-validate-live-entity-button').click();
  equal((await read()).live.slice(0, 2), [81, 30], 'Validate never restores resources from before an impact');
  await form.getByRole('tab', { name: 'Entraves', exact: true }).click(); await run('exaust');
  equal((await read()).live[2], 2, 'Exaust uses the real movement loss');
  await settings('immobilisation', 'effectDuration', 1);
  await run('immobilisation');
  equal(await page.evaluate(async () => (await import('/js/combat/effects.js')).getActiveEffectStates(window.__actor).some(e => e.kind === 'immobilisation')), true, 'Hindrance starts its combat timer');
  const remaining = await page.evaluate(async () => {
    const C = await import('/js/combat/clock.js'); C.freezeCombatClock();
    return (await import('/js/combat/effects.js')).getActiveEffectStates(window.__actor).find(e => e.kind === 'immobilisation').expiresAt - C.clockNow();
  });
  await page.waitForTimeout(200);
  equal(await page.evaluate(async () => {
    const C = await import('/js/combat/clock.js');
    return (await import('/js/combat/effects.js')).getActiveEffectStates(window.__actor).find(e => e.kind === 'immobilisation').expiresAt - C.clockNow();
  }), remaining, 'Admin effects freeze with the combat clock');
  equal(await page.evaluate(async () => {
    const C = await import('/js/combat/clock.js'), E = await import('/js/entities/runtime.js');
    const alterations = JSON.parse(JSON.stringify(C.captureCombatState().alterations));
    const removed = JSON.parse(JSON.stringify(E.removedEntities));
    await C.restoreCombatState({ alterations }, { removed });
    return (await import('/js/combat/effects.js')).getActiveEffectStates(window.__actor).some(e => e.kind === 'immobilisation');
  }), true, 'Admin effect sources survive serialization and restore through the existing combat snapshot');
  await page.evaluate(async () => (await import('/js/combat/clock.js')).resumeCombatClock());
  await page.waitForFunction(async () => !(await import('/js/combat/effects.js')).getActiveEffectStates(window.__actor).some(e => e.kind === 'immobilisation'));
  await form.getByRole('tab', { name: 'Altérations', exact: true }).click();
  await settings('poison', 'effectDuration', 2); await settings('poison', 'effectDot', 8);
  await run('poison');
  equal(await page.evaluate(async () => (await import('/js/combat/effects.js')).getActiveEffectStates(window.__actor).some(e => e.kind === 'poison')), true, 'Poison uses the shared alteration state');
  await page.screenshot({path: resolve(output, `${mobile ? 'mobile' : 'desktop'}-status.png`)});
  await page.waitForTimeout(2300);
  const afterPoison = (await read()).live;
  assert.ok(afterPoison[1] < 30 || afterPoison[0] < 81, 'Poison ticks deal real damage');
  await run('poison');
  await form.locator('.admin-validate-live-entity-button').click();
  equal((await read()).live, afterPoison, 'A second command and validation keep the damage from intervening ticks');
  await page.waitForTimeout(2300);
  await settings('charme', 'effectDuration', 1); await run('charme');
  equal(await page.evaluate(() => window.__actor.side), 'B', 'Charm changes side even when the only other entity is allied');
  await page.waitForFunction(() => window.__actor.side === 'A');
  await form.locator('.admin-validate-live-entity-button').click();
  equal(await page.evaluate(() => window.__actor.side), 'A', 'Expired charm is not restored by validation');
  await form.getByRole('tab', { name: 'Dégâts', exact: true }).click();
  await settings('pure', 'amount', 10000); await run('pure');
  await page.waitForFunction(() => window.__actor.isDEAD);
  equal(await form.locator('.admin-resurrect-entity-button').isEnabled(), true, 'A fatal command enables the existing resurrection action');
  await form.locator('.admin-resurrect-entity-button').click();
  await page.waitForFunction(() => !window.__actor.isDEAD && window.__actor.stats.HP.current === window.__actor.stats.HP.max);
  await form.getByRole('tab', { name: 'Ressources', exact: true }).click();
  await field('armor').fill('100'); await form.locator('.admin-validate-live-entity-button').click();
  await form.getByRole('tab', { name: 'Dégâts', exact: true }).click();
  for (const [index, kind] of ['magical', 'piercingDamage', 'hybridalDamage'].entries()) {
    await run(kind);
    equal((await read()).live.slice(0, 2), [100, 100 - 10 * (index + 1)], `${kind} dispatches a real damage impact`);
  }
  equal(await page.evaluate(() => JSON.stringify(window.__other)), await page.evaluate(() => window.__otherBefore), 'Manual impacts and effects never credit or overwrite another entity');
  await form.locator('.admin-entity-row').filter({ hasText: /^< Retour entités/ }).click();
  await form.locator('.admin-entity-stat-button').first().click();
  equal(await form.getByRole('tab', { name: 'Statut', exact: true }).count(), 0, 'Catalog templates do not offer commands for live entities');
  equal(await form.getByRole('tab', { name: 'Général', exact: true }).getAttribute('aria-selected'), 'true', 'A remembered Status tab falls back to General for a template');
  equal(await page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort())), await page.evaluate(() => window.__persistent), 'Status commands stay isolated from player saves');
  equal(errors, [], 'No browser exceptions');
  await context.close();
 }
  await writeFile(resolve(output, 'report.json'), JSON.stringify({ checks, errors }, null, 2));
  console.log(`PASS: ${checks.length} current resource editor checks`);
} finally { await browser.close(); await new Promise(done => server.close(done)); }
