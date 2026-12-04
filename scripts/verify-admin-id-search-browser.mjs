import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, extname, relative, sep } from 'node:path';
import { chromium } from 'playwright';

const root = resolve('docs'), output = resolve('outputs/admin-id-search');
await mkdir(output, { recursive: true });
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  const rel = relative(root, file);
  if (rel === '..' || rel.startsWith('..' + sep)) return res.writeHead(403).end();
  try {
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' })[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ channel: process.env.VERIFY_BROWSER || 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  const checks = await page.evaluate(async () => {
    const A = await import('/js/debug/admin.js'), E = await import('/js/entities/runtime.js');
    const S = await import('/js/storage/gameStorage.js');
    const { ItemDetails } = await import('/js/data/itemList.js');
    const { summons } = await import('/js/data/summons.js');
    const { levelBiome } = await import('/js/biome/level.js');
    const { attackDetails } = await import('/js/data/attackList.js');
    const { listAttackEffects } = await import('/js/data/attackEffects.js');
    const { isBattleConsumable } = await import('/js/items/itemManager.js');
    const checks = [];
    const check = (ok, label) => { if (!ok) throw Error(label); checks.push(label); };
    S.setAdminMode(true);
    S.setCurrentLevel('admin-id-search'); window.currentStageId = 'admin-id-search'; window.levelRunning = 'admin';
    S.saveToLocalStorage('GameStages', { stages: [{ id: 'admin-id-search', level_type: 'admin' }] });
    S.saveToLocalStorage('selectedArmyA', []); S.saveToLocalStorage('ArmyB', { armies: {} });
    E.entites.length = 0;
    document.body.innerHTML = '<div id="game-shell"><div id="game-container"><div class="Game-UI"></div><div id="hexGrid" class="hex-grid"></div></div></div>';
    A.initializeAdminLevel(E.entitesNestUp);
    const form = document.getElementById('admin-entity-form');
    const list = document.getElementById('admin-entity-list');
    const search = document.getElementById('admin-list-search-input');
    const query = value => { search.value = String(value); search.dispatchEvent(new Event('input', { bubbles: true })); };
    const tab = value => { form.querySelector(`[data-admin-tab-key="${value}"]`).click(); query(''); };
    const catalogueBefore = JSON.stringify([E.entitesNestUp, ItemDetails, summons, attackDetails]);
    for (const entity of E.entitesNestUp) {
      for (const key of ['id', 'serial']) {
        if (entity[key] == null) continue;
        const id = String(entity[key]); query(id);
        const names = [...list.querySelectorAll('.admin-entity-catalog-main')].map(node => node.textContent).sort();
        const expected = E.entitesNestUp.filter(other => [other.id, other.serial].some(value => String(value) === id)).map(other => other.name).sort();
        check(JSON.stringify(names) === JSON.stringify(expected), `Entity ${key} ${id} returns every matching variant only`);
      }
    }
    query('999999999');
    check(!list.querySelector('.admin-entity-catalog-row'), 'Unknown numeric ID does not fuzzy-match another entity');
    query('PORC'); check(list.querySelector('.admin-entity-catalog-row'), 'Name search remains available');
    tab('items');
    const items = ItemDetails.filter(isBattleConsumable);
    for (const item of items) {
      for (const id of [item.serial, item.serial.replace(/^i/, '')]) {
        query(id);
        check(list.querySelector(`[data-item-serial="${item.serial}"]`), `Item ${item.serial} found by ${id}`);
        check([...list.querySelectorAll('[data-item-serial]')].every(node => node.dataset.itemSerial === item.serial), `Item ${id} is an exact ID match`);
      }
    }
    for (const summon of summons.filter(entry => entry.summonType === 'consommable')) {
      query(summon.summonId);
      check(list.querySelector(`[data-summon-effect="${summon.summonEffect}"]`), `Ground element found by ID ${summon.summonId}`);
    }
    tab('biome');
    for (const biome of levelBiome) {
      query(biome.serial);
      check(list.children.length === 1 && list.textContent.includes(biome.name), `Biome found by serial ${biome.serial}`);
    }
    tab('spawn'); tab('entity'); query('900013');
    list.querySelector('.admin-entity-stat-button').click();
    form.querySelector('[data-admin-entity-tool="attacks"]').click();
    list.querySelector('.admin-attack-replace-button').click();
    for (const attack of attackDetails) {
      query(attack.attackId.replace(/^[a-z]+/, ''));
      check(list.textContent.includes(attack.displayName) && list.querySelectorAll('.admin-entity-row').length === 1,
        `Attack choice found by ${attack.attackId}`);
    }
    query(''); list.querySelector('.admin-entity-row').click();
    list.querySelector('.admin-attack-pick-button').click();
    form.querySelector('[aria-label="Modifier Effets"]').click();
    for (const effect of listAttackEffects().filter(effect => /^ae\d+$/.test(effect.effectId) && effect.effectName !== 'none')) {
      query(effect.effectId.slice(2));
      check(list.querySelector(`[data-attack-effect="${effect.effectName}"]`), `Attack effect found by ${effect.effectId}`);
    }
    check(JSON.stringify([E.entitesNestUp, ItemDetails, summons, attackDetails]) === catalogueBefore, 'Searching never modifies the catalogues');
    check(E.entites.length === 0, 'Searching does not spawn entities');
    return checks;
  });
  await page.screenshot({ path: resolve(output, 'admin-search.png') });
  await page.close();
  const shopPage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  shopPage.on('pageerror', error => errors.push(error.message));
  await shopPage.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  checks.push(...await shopPage.evaluate(async () => {
    const U = await import('/js/ui/application.js'), inventory = await import('/js/ui/inventory.js');
    const S = await import('/js/storage/gameStorage.js'), State = await import('/js/app/state.js');
    const M = await import('/js/items/itemManager.js');
    const { ItemDetails } = await import('/js/data/itemList.js');
    const checks = [];
    const check = (ok, label) => { if (!ok) throw Error(label); checks.push(label); };
    window.levelRunning = 'worldmap'; State.refreshStageAccess(); S.setAdminMode(true);
    U.createGameContainer(); U.GameUi(); document.querySelector('.starter-select-button')?.click();
    inventory.openShopInterface();
    const shop = document.querySelector('.shop-interface');
    const search = shop.querySelector('.shop-search');
    const query = value => { search.value = value; search.dispatchEvent(new Event('input', { bubbles: true })); };
    const visible = () => [...shop.querySelectorAll('.item-wrapper:not([hidden])')];
    const total = visible().length;
    query('i0');
    check(visible().length === 1 && M.getIngameItemById(visible()[0].dataset.itemId).serial === 'i0', 'Admin shop finds full item ID i0');
    query('0');
    check(visible().some(node => M.getIngameItemById(node.dataset.itemId)?.serial === 'i0'), 'Admin shop accepts bare zero');
    query('900013');
    check(visible().length > 0 && visible().every(node => [node._shopEntity?.id, node._shopEntity?.serial].includes(900013)), 'Admin shop finds entities by their catalogue numbers');
    query('999999999'); check(visible().length === 0, 'Admin shop rejects missing IDs');
    query(''); check(visible().length === total, 'Clearing search restores all offers without rerolling');
    const potion = M.acquireItem(ItemDetails.find(item => item.serial === 'i0'), 'id-search-test');
    const sword = M.acquireItem(ItemDetails.find(item => item.serial === 'i2'), 'id-search-test');
    const mount = document.createElement('div'); document.body.append(mount);
    inventory.createPlayerInventoryView(mount, { codex: true });
    const view = mount.querySelector('.codex-inventory');
    const input = view.querySelector('.inventory-search-input');
    const inventoryQuery = value => { input.value = value; input.dispatchEvent(new Event('input', { bubbles: true })); };
    const cards = () => [...view.querySelectorAll('.inventory-content > .inventory-item')];
    for (const id of ['i0', '0', potion.itemId]) {
      inventoryQuery(id);
      check(cards().length === 1 && cards()[0].dataset.itemId === potion.itemId, `Inventory finds item by ${id}`);
    }
    inventoryQuery('2'); check(cards().length === 1 && cards()[0].dataset.itemId === sword.itemId, 'Inventory numeric ID does not match unrelated bonus values');
    S.setAdminMode(false);
    inventoryQuery(potion.displayName);
    check(cards().some(node => node.dataset.itemId === potion.itemId), 'Normal player inventory keeps name search');
    return checks;
  }));
  assert.deepEqual(errors, []);
  await writeFile(resolve(output, 'checks.json'), JSON.stringify(checks, null, 2));
  console.log(`PASS ${checks.length} ID search checks across admin catalogues, shop and inventory`);
} finally {
  await browser.close(); await new Promise(done => server.close(done));
}
