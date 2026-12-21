import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, extname, relative, sep } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = resolve('docs');
const output = 'outputs/codex-inventory-tests';
const gameVersion = JSON.parse(await readFile('package.json', 'utf8')).gameVersion;
const mime = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.gif': 'image/gif' };
const server = createServer(async (req, res) => {
  let path = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  const rel = relative(root, path);
  if (rel === '..' || rel.startsWith('..' + sep)) { res.writeHead(403).end(); return; }
  if (path === root) path = resolve(root, 'index.html');
  try { res.setHeader('Content-Type', mime[extname(path)] || 'application/octet-stream'); res.end(await readFile(path)); }
  catch { res.writeHead(404).end(); }
});
await mkdir(output, { recursive: true });
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1536, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'load' });
  await page.waitForFunction(version => document.querySelector('#game-version')?.textContent.includes(version), gameVersion);
  const exerciseInventory = async () => {
    const ui = await import('/js/ui/codex/index.js');
    const inventory = await import('/js/ui/inventory.js');
    const items = await import('/js/items/itemManager.js');
    const { registerIngameItem } = await import('/js/items/items.js');
    const { equip, unequip } = await import('/js/items/equipement.js');
    const store = await import('/js/storage/gameStorage.js');
    const { ItemDetails } = await import('/js/data/itemList.js');
    const { entites, entitesNestUp, recomputeEntityStats } = await import('/js/entities/runtime.js');
    const reports = [];
    const check = (ok, label) => { if (!ok) throw Error(label); reports.push(label); };
    const settle = () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    window.levelRunning = 'worldmap';
    const entity = structuredClone(entitesNestUp.find(e => e.name === 'grouille-doigt-multi-admin'));
    // Synthetic normal-mode fixture: retain the kit without the reserved catalogue identity.
    entity.serial = 0; entity.adminOnly = false;
    Object.assign(entity, { id: 974505, side: 'A', statut: ['alive'], isDEAD: false });
    entity.baseStats = { ...entity.baseStats, charge: 8 };
    recomputeEntityStats(entity, { equippedItems: [], persistEquipment: false, skipReverseArchetype: true });
    entites.splice(0, entites.length, entity);
    store.saveToLocalStorage('selectedArmyA', [entity]);
    store.saveToLocalStorage('PlayerSave', { Playerinventory: [], items: [], equippedItems: [], battleSlots: [], battleGroundItems: [] });
    store.saveToLocalStorage('IngameItems', []);
    store.saveToLocalStorage('IngameItemsData', { items: [], Playerinventory: [] });
    store.saveToLocalStorage('PlayerInventoryState', { activeTab: 'essences' });
    store.savePlayerInfo({ battleSlotCount: 4 });
    document.querySelectorAll('.entitylootContainer, #black-overlay').forEach(node => node.remove());
    const host = document.querySelector('#game-windows .Game-UI');
    host.style.cssText = 'position:fixed;inset:0;z-index:2000000;display:block;background:#191414;';
    const menu = document.createElement('div'); menu.className = 'menu-map-container';
    host.replaceChildren(menu);
    let codex = ui.createCodexEntityScan(entity, menu, `codex-entity_${entity.id}`);
    codex.querySelector('.codex-profil').parentElement.click();
    const portrait = codex.querySelector('.codex-entity-view');
    codex.querySelector('.codex-inventory-icon').parentElement.click();
    await settle();
    let view = codex.querySelector('.codex-inventory');
    check(view && codex.querySelector('.codex-entity-view') === portrait, 'Inventory keeps the profile portrait and equipment mounted');
    check(view.closest('.codex-colomn-4') && !view.classList.contains('inventory-interface'), 'Inventory is embedded in the right pane, not a second floating window');
    check([...view.querySelectorAll('[data-inventory-tab]')].map(tab => tab.textContent).join('|') === 'Tout|Consommables|Équipement', 'Only the requested category filters are available');
    check(view.querySelector('.inventory-tools > .inventory-tabs'), 'Category tabs share the inventory toolbar');
    check(view.dataset.inventoryTab === 'all' && view.querySelector('.empty-msg'), 'Saved Essence tab safely falls back to the empty item inventory');
    check(!view.querySelector('.battle-satchel, .close-button'), 'Embedded inventory has no separate window controls or satchel');
    const acquire = serial => items.acquireItem(ItemDetails.find(item => item.serial === serial), 'codex-inventory-test');
    const potion = acquire('i0'), sword = acquire('i2');
    const quest = registerIngameItem({ ...ItemDetails.find(item => item.serial === 'i0'), itemType: ['quest'], displayName: 'Objet de quête test' }, 'codex-inventory-test');
    items.addItemToInventory(quest.itemId);
    const cards = () => [...view.querySelectorAll('.inventory-content > .inventory-item')];
    check(cards().length === 2 && !view.querySelector(`[data-item-id="${quest.itemId}"]`), 'Live acquisitions display only consumables and equipment, including in Tout');
    view.querySelector('[data-inventory-tab="objects"]').click();
    check(cards().length === 1 && cards()[0].dataset.itemId === potion.itemId, 'Consumables filter excludes equipment and other item types');
    items.moveBattleItem(potion.itemId, 0);
    check(cards().length === 0, 'A consumable moved to the satchel disappears from free items');
    check(view.querySelector('.empty-msg')?.textContent === '(Aucun consommable pour le moment)', 'Empty consumable tab names its category');
    view.querySelector('[data-inventory-show-used]').click();
    check(cards().length === 1 && cards()[0].classList.contains('inventory-item--used'), 'Equipped filter includes the satchel consumable without duplicating it');
    const drop = new DataTransfer(); drop.setData('application/x-game-item', potion.itemId);
    view.querySelector('.inventory-content').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: drop }));
    check(!items.getBattleInventoryState().battleSlots.includes(potion.itemId) && cards().length === 1, 'Dropping a satchel item into the embedded inventory returns it to storage');
    view.querySelector('[data-inventory-tab="equipment"]').click();
    const slot = codex.querySelector('.stuff-slot:not(.equiped)');
    check(slot && equip({ item: sword, targetEntity: entity, slotId: slot.id }), 'Equipment can be equipped onto the retained portrait');
    check(cards().length === 0, 'Equipping refreshes the embedded inventory immediately');
    view.querySelector('[data-inventory-show-used]').click();
    check(cards().length === 1 && cards()[0].classList.contains('inventory-item--used'), 'Equipped equipment can be displayed by the shared filter');
    cards()[0].dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await settle(); await settle();
    codex = document.getElementById(`codex-entity_${entity.id}`);
    check(codex.classList.contains('section-profil')
      && codex.querySelector('.codex-profile-resources') && !codex.querySelector('.codex-profile-tabs'),
      'An equipped item opens its owner’s Profile with resources and visible slots, without the removed submenu');
    codex.querySelector('.codex-inventory-icon').parentElement.click(); await settle();
    view = codex.querySelector('.codex-inventory');
    unequip({ slotId: slot.id, targetEntity: entity });
    check(cards().length === 1 && !cards()[0].classList.contains('inventory-item--used'), 'Unequipping restores exactly one free item');
    view.querySelector('[data-inventory-tab="all"]').click();
    const search = view.querySelector('.inventory-search-input');
    search.value = sword.displayName; search.dispatchEvent(new Event('input', { bubbles: true }));
    check(cards().length === 1 && cards()[0].dataset.itemId === sword.itemId, 'Search filters the shared item names');
    const sort = view.querySelector('.inventory-sort-select'); sort.value = 'alpha'; sort.dispatchEvent(new Event('change', { bubbles: true }));
    view.querySelector('.inventory-sort-direction').click();
    codex.querySelector('.codex-attacks').parentElement.click(); await settle();
    codex.querySelector('.codex-inventory-icon').parentElement.click(); await settle();
    view = codex.querySelector('.codex-inventory');
    check(view.dataset.searchQuery === sword.displayName && view.dataset.sortKey === 'alpha' && view.dataset.sortDirection === 'desc', 'Search and sort survive Codex tab navigation');
    codex.remove();
    codex = ui.createCodexEntityScan(entity, menu, `codex-entity_${entity.id}`); await settle();
    view = codex.querySelector('.codex-inventory');
    check(view && cards().length === 1, 'Reopening the Codex restores Inventory and its filters');
    const input = view.querySelector('.inventory-search-input'); input.value = ''; input.dispatchEvent(new Event('input', { bubbles: true }));
    entity.stats.HP.current = Math.max(1, entity.stats.HP.max - 10);
    store.saveToLocalStorage('selectedArmyA', [entity]);
    await items.useConsumableItem(potion.itemId, entity);
    check(!view.querySelector(`[data-item-id="${potion.itemId}"]`), 'Consuming an item refreshes the embedded inventory');
    inventory.createInventory();
    const standalone = document.querySelector('.inventory-interface');
    check(standalone.querySelector('[data-inventory-tab="objects"]').textContent === 'Consommable', 'Standalone inventory labels the consumable filter');
    standalone.querySelector('[data-inventory-tab="all"]').click();
    check(standalone.querySelector('[data-inventory-tab="essences"]') && standalone.querySelector(`[data-item-id="${quest.itemId}"]`), `Standalone inventory retains all its categories and other objects: ${JSON.stringify({ state: { ...standalone.dataset }, ids: [...standalone.querySelectorAll('.inventory-content > [data-item-id]')].map(node => node.dataset.itemId), expected: quest.itemId })}`);
    const extra = acquire('i0');
    check(view.querySelector(`[data-item-id="${extra.itemId}"]`) && standalone.querySelector(`[data-item-id="${extra.itemId}"]`), 'Both visible inventories update from the same acquisition');
    standalone.querySelector('.close-button').click(); await settle();
    check(codex.isConnected && menu.children.length === 1, 'Closing standalone inventory preserves the Codex');
    for (let i = 0; i < 12; i++) acquire(i % 2 ? 'i2' : 'i0');
    // Create new slots through a real equipment transaction, including the switch
    // from two to four columns. Their drop feedback must never move the hitboxes.
    const capacityItem = registerIngameItem({ ...ItemDetails.find(item => item.serial === 'i2'),
      Stuffeffets: [{ type: 'stat-buff', stat: 'charge', value: 4 }] }, 'codex-slot-drag-test');
    items.addItemToInventory(capacityItem.itemId);
    check(equip({ item: capacityItem, targetEntity: entity, slotId: `slot1-${entity.id}` }), 'Capacity equipment creates additional slots while Inventory stays open');
    check(codex.querySelectorAll('.stuff-slot').length === 12 && codex.querySelector('.codex-profile-portrait--double'),
      'New slots are distributed across four columns');
    const source = view.querySelector('.inventory-item.stuff:not(.inventory-item--used) img');
    const transfer = new DataTransfer();
    source.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: transfer }));
    for (const key of ['slot2', 'slot9', 'slot10', 'slot11', 'slot12']) {
      const target = document.getElementById(`${key}-${entity.id}`);
      const initial = target.getBoundingClientRect();
      target.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: transfer }));
      check(target.classList.contains('drop-can-equip'), `${key}: current and newly created slots accept equipment`);
      for (const time of [0, 600, 1999]) {
        target.getAnimations().forEach(animation => { animation.pause(); animation.currentTime = time; });
        const current = target.getBoundingClientRect();
        check(['left', 'top', 'width', 'height'].every(key => Math.abs(current[key] - initial[key]) < .1),
          `${key}: drop feedback preserves the slot position and dimensions at ${time} ms`);
        check(document.elementFromPoint(initial.left + initial.width / 2, initial.top + initial.height / 2)?.closest('.stuff-slot') === target,
          `${key}: the original cursor position keeps hitting the same slot`);
      }
      target.dispatchEvent(new DragEvent('dragleave', { bubbles: true, dataTransfer: transfer }));
    }
    source.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: transfer }));
    return reports;
  };
  const reports = await page.evaluate(exerciseInventory);
  const checkProfileControls = async (target, touch = false) => {
    assert.equal(await target.locator('.codex-profile-tabs').count(), 0);
    assert.ok(await target.locator('.codex-profile-resources').isVisible());
    assert.match(await target.locator('.codex-inner-menu .codex-profil').evaluate(node => getComputedStyle(node).backgroundImage), /picto-entity\.svg/);
    const movement = target.locator('.codex-profile-resources .movement-charge-display');
    const movementStates = await movement.evaluate(node => {
      const original = node.className;
      const states = ['', 'full', 'empty'].map(state => {
        node.classList.remove('full', 'empty');
        if (state) node.classList.add(state);
        const style = getComputedStyle(node);
        return { background: style.backgroundColor, shadow: style.boxShadow, radius: style.borderRadius };
      });
      node.className = original;
      return states;
    });
    assert.ok(movementStates.every(state => state.background === 'rgba(0, 0, 0, 0)' && state.shadow === 'none' && state.radius === '0px'),
      'Movement counters stay plain when partially filled, full or empty');
    const name = target.locator('.codex-entity-view .codex-scan-name');
    const prompt = target.locator('.codex-entity-view .new-nickname');
    const input = target.locator('.codex-entity-view .nickname-input');
    await target.mouse.move(0, 0);
    assert.equal(await prompt.isVisible(), false, 'Nickname prompt is absent at rest');
    const before = await target.evaluate(async () => {
      window.__nicknamePower = document.querySelector('.codex-scan-name').lastElementChild;
      return (await import('/js/storage/gameStorage.js')).loadFromLocalStorage('selectedArmyA')[0];
    });
    if (touch) await name.tap();
    else {
      await name.hover();
      assert.ok(await prompt.isVisible(), 'Hovering the entity name reveals the prompt');
      await prompt.click();
    }
    await input.fill('luciole');
    await input.press('Enter');
    assert.equal(await input.isVisible(), false);
    assert.match(await name.textContent(), /luciole/);
    const saved = await target.evaluate(async () => (await import('/js/storage/gameStorage.js')).loadFromLocalStorage('selectedArmyA')[0]);
    assert.equal(saved.nickname, 'luciole');
    assert.deepEqual(saved.stats, before.stats, 'Renaming preserves the latest resources and equipment stats');
    assert.deepEqual(saved.stuff, before.stuff);
    assert.ok(await target.evaluate(() => window.__nicknamePower === document.querySelector('.codex-scan-name').lastElementChild),
      'The power indicator survives renaming');
    if (touch) await name.tap(); else await name.click();
    await input.fill('123');
    await input.press('Enter');
    assert.ok(await input.isVisible(), 'Invalid names keep the editor open');
    assert.equal(await target.evaluate(async () => (await import('/js/storage/gameStorage.js')).loadFromLocalStorage('selectedArmyA')[0].nickname), 'luciole');
    await input.press('Escape');
    if (touch) await name.tap(); else { await name.focus(); await name.press('Enter'); }
    await input.fill('etoile');
    await target.locator('.codex-profile-resources').click();
    assert.equal(await input.isVisible(), false, 'Clicking outside validates a valid name');
    assert.match(await name.textContent(), /etoile/);
    if (touch) await name.tap(); else await name.click();
    await target.locator('.nickname-editor .clear-icon').click();
    assert.match(await name.textContent(), new RegExp(before.name));
    assert.equal(await target.evaluate(async () => (await import('/js/storage/gameStorage.js')).loadFromLocalStorage('selectedArmyA')[0].nickname), null);
    await target.locator('.codex-profile-resources').click();
    await target.mouse.move(0, 0);
    assert.equal(await prompt.isVisible(), false);
  };
  await checkProfileControls(page);
  const nativeItem = page.locator('.codex-inventory .inventory-item.stuff:not(.inventory-item--used) img').first();
  const nativeItemId = await nativeItem.getAttribute('id');
  const nativeSlot = page.locator('#slot9-974505');
  await nativeItem.dragTo(nativeSlot);
  await page.waitForFunction(itemId => document.querySelector('#slot9-974505 img')?.id === `e${itemId}`, nativeItemId);
  assert.equal(await page.locator(`.codex-inventory .inventory-item:not(.inventory-item--used)[data-item-id="${nativeItemId}"]`).count(), 0,
    'A real pointer drag equips the exact newly created slot and removes the free inventory copy');
  const checkToolbarLine = async target => {
    const toolbar = await target.locator('.codex-inventory .inventory-tools').evaluate(async node => {
      const { screenEffectRect } = await import('/js/ui/viewport.js');
      const bounds = screenEffectRect(node.getBoundingClientRect());
      return [...node.querySelectorAll('[data-inventory-tab], .inventory-search-input, .inventory-sort-select, .inventory-sort-direction')].map(control => {
        const rect = screenEffectRect(control.getBoundingClientRect());
        return { centerY: rect.top + rect.height / 2, fits: rect.left >= bounds.left - 1 && rect.right <= bounds.right + 1 };
      });
    });
    assert.ok(toolbar.length === 6 && toolbar.every(control => control.fits && Math.abs(control.centerY - toolbar[0].centerY) < 1),
      `Categories, search and sorting stay on one row: ${JSON.stringify(toolbar)}`);
  };
  for (const viewport of [{ width: 1536, height: 900 }, { width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    const geometry = await page.evaluate(async () => {
      const { screenEffectRect } = await import('/js/ui/viewport.js');
      const codex = document.querySelector('.codex-entity-scan');
      const left = screenEffectRect(codex.querySelector(':scope > .codex-colomn-1').getBoundingClientRect());
      const right = screenEffectRect(codex.querySelector(':scope > .codex-colomn-4').getBoundingClientRect());
      const inventory = screenEffectRect(codex.querySelector('.codex-inventory').getBoundingClientRect());
      const nodes = [...codex.querySelectorAll('.codex-inventory, .inventory-header, .inventory-tools, .inventory-tabs, .inventory-content, :scope > .codex-colomn-2')];
      return { left, right, inventory, overflow: nodes.map(node => node.scrollWidth - node.clientWidth) };
    });
    assert.ok(geometry.left.right <= geometry.right.left + 2 && geometry.inventory.left >= geometry.right.left, JSON.stringify({ viewport, geometry }));
    assert.ok(geometry.overflow.every(value => value <= 1), JSON.stringify({ viewport, geometry }));
    await checkToolbarLine(page);
    assert.ok(await page.locator('#game-version').isVisible());
    await page.screenshot({ path: `${output}/inventory-${viewport.width}.png` });
  }
  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  mobile.on('pageerror', error => errors.push(error.message));
  await mobile.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'load' });
  await mobile.waitForFunction(version => document.querySelector('#game-version')?.textContent.includes(version), gameVersion);
  await mobile.evaluate(exerciseInventory);
  await checkProfileControls(mobile, true);
  assert.equal(await mobile.locator('#game-shell').getAttribute('data-rotated'), 'true', 'Touch portrait uses automatic landscape');
  await mobile.locator('.codex-inventory [data-inventory-tab="equipment"]').tap();
  assert.equal(await mobile.locator('.codex-inventory .inventory-content > .consumable').count(), 0, 'Category filters work by touch');
  assert.ok(await mobile.locator('.codex-inventory .inventory-content > .stuff').count() > 0);
  assert.ok(await mobile.locator('.codex-inventory').evaluate(node => node.scrollWidth <= node.clientWidth + 1));
  await checkToolbarLine(mobile);
  await mobile.screenshot({ path: `${output}/inventory-touch-portrait.png` });
  await mobile.close();
  assert.deepEqual(errors, [], 'No browser runtime errors');
  console.log(reports.join('\n'));
  console.log('PASS: Codex inventory categories, filters, live item actions, navigation and desktop/mobile layout');
} finally {
  await browser.close();
  await new Promise(done => server.close(done));
}
