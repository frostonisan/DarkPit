import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, extname, relative } from 'node:path';
import { chromium } from 'playwright';

const root = resolve('docs'), output = resolve('outputs/ui-retouches-2026-12-04/touch-items');
await mkdir(output, { recursive: true });
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + new URL(req.url, 'http://localhost').pathname);
  if (relative(root, file).startsWith('..')) return res.writeHead(403).end();
  try {
    res.setHeader('Content-Type', ({ '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml' })[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  for (const [label, viewport] of [['portrait', { width: 390, height: 844 }], ['landscape', { width: 844, height: 390 }]]) {
    const page = await browser.newPage({ viewport, isMobile: true, hasTouch: true });
    const errors = []; page.on('pageerror', error => errors.push(error.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
    await page.evaluate(async () => {
      window.S = await import('/js/storage/gameStorage.js');
      window.M = await import('/js/items/itemManager.js');
      window.I = await import('/js/ui/inventory.js');
      window.E = await import('/js/entities/runtime.js');
      const State = await import('/js/app/state.js');
      const U = await import('/js/ui/application.js');
      const V = await import('/js/ui/viewport.js');
      window.levelRunning = 'worldmap'; State.refreshStageAccess(); S.setAdminMode(false);
      S.saveToLocalStorage('PlayerSave', { Playerinventory: [], items: [], equippedItems: [], battleSlots: [], battleGroundItems: [] });
      S.saveToLocalStorage('IngameItems', []); S.saveToLocalStorage('equippedItems', []);
      S.saveToLocalStorage('IngameItemsData', { items: [], Playerinventory: [] });
      S.savePlayerInfo({ battleSlotCount: 3 });
      U.createGameContainer(); U.GameUi();
      document.querySelectorAll('.entitylootContainer, #black-overlay, .loading-screen, .worldmap').forEach(node => node.remove());
      const host = document.createElement('div'); host.id = 'touch-items-fixture';
      host.style.cssText = 'position:absolute;inset:0;z-index:2000000;background:#171514;overflow:hidden';
      V.ensureGameShell().append(host); V.layoutGameShell();
      const style = document.createElement('style');
      style.textContent = `#touch-items-fixture .codex-inventory { position:absolute;left:20px;top:20px;width:700px;height:630px; }
        #touch-items-fixture > .battle-satchel { position:absolute;left:760px;top:450px;width:600px; }
        #touch-items-fixture .inventory-content { min-height:180px; }
        #touch-equipment { position:absolute;left:850px;top:170px;width:550px;height:250px; }
        #touch-shop { position:absolute;left:760px;top:20px;width:740px;height:620px;display:block; }
        #touch-shop .shop-item-mosaic { position:absolute;left:0;top:0;width:400px;height:550px;display:flex;flex-wrap:wrap;overflow:auto; }
        #touch-shop .item-wrapper { width:100px;height:110px;flex:0 0 100px; }
        #touch-shop .item-icon { width:80px;height:80px;object-fit:contain; }
        #touch-shop .seller-button { position:absolute;right:10px;top:180px;width:180px;height:100px;background:#423b28;display:grid;place-items:center; }
        #touch-shop .shop-right { position:static; }
        #touch-items-fixture .game-popup-layer { z-index:2000001; }`;
      document.head.append(style);
      const { ItemDetails } = await import('/js/data/itemList.js');
      window.potion = M.acquireItem(ItemDetails.find(item => item.serial === 'i0'), 'touch-test');
      window.stuff = M.acquireItem(ItemDetails.find(item => item.serial === 'i2'), 'touch-test');
      window.actor = structuredClone(E.entitesNestUp.find(entity => entity.name === 'grouille-doigt-multi-admin'));
    // Synthetic normal-mode fixture: retain the kit without the reserved catalogue identity.
    actor.serial = 0; actor.adminOnly = false;
      actor.id = 998951; actor.side = 'A'; actor.statut = ['alive']; actor.isDEAD = false;
      actor.baseStats.charge = 3;
      E.recomputeEntityStats(actor, { equippedItems: [], persistEquipment: false, skipReverseArchetype: true });
      E.entites.splice(0, E.entites.length, actor); window.selectedArmyA = [actor]; S.saveToLocalStorage('selectedArmyA', [actor]);
      M.setBattleSlotCount(3, { admin: true });
      I.createPlayerInventoryView(host, { codex: true });
      M.moveBattleItem(potion.itemId, 0);
      const preview = I.createBattleSatchelView(true);
      preview.toggleAttribute('data-preview', true);
      host.append(preview);
      const equipment = document.createElement('div'); equipment.id = 'touch-equipment'; host.append(equipment);
      (await import('/js/ui/codex/profile.js')).createStuffDom(actor, equipment);
      window.readItems = () => ({ slots: M.getBattleInventoryState().battleSlots,
        inventory: M.getBattleInventoryState().Playerinventory.map(item => item.itemId || item),
        equipped: S.loadEquippedItems().map(item => item.itemId),
        preview: document.querySelectorAll('.touch-entity-drag-preview').length,
        active: document.body.classList.contains('drag-drop-active'), xp: S.getAvailablePlayerExperience() });
    });
    const cdp = await page.context().newCDPSession(page);
    const center = async selector => {
      const locator = page.locator(selector).first(); await locator.scrollIntoViewIfNeeded();
      const rect = await locator.boundingBox(); assert.ok(rect && rect.width && rect.height, selector);
      return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    };
    const touch = (type, point) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: point ? [{ ...point, id: 1 }] : [] });
    const drag = async (source, target, cancel = false) => {
      const from = await center(source), to = await center(target);
      await touch('touchStart', from);
      const previews = await page.locator('.touch-entity-drag-preview').count();
      if (!previews) {
        await page.screenshot({ path: resolve(output, `${label}-pickup-failure.png`) });
        console.log(await page.evaluate(({ x, y }) => document.elementsFromPoint(x, y).slice(0, 4).map(node => node.outerHTML.slice(0, 500)), from));
      }
      assert.equal(previews, 1, `Touch picks up the item: ${source}`);
      await touch('touchMove', { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 });
      await touch('touchMove', to); await touch(cancel ? 'touchCancel' : 'touchEnd');
      await page.waitForFunction(() => !document.body.classList.contains('drag-drop-active') && !document.querySelector('.touch-entity-drag-preview'));
    };
    const potionId = await page.evaluate(() => potion.itemId);
    const itemSource = `.codex-inventory img[id="${potionId}"]`;
    const previewSlot = '.battle-satchel--combat [data-battle-slot="0"]';
    const warning = page.locator('[data-popup-key="satchel-preview"]');
    const helper = page.locator('.Game-helper .item-description-card [data-item-effect="itemHeal"]');
    await page.locator(previewSlot).tap();
    assert.ok(await helper.isVisible(), 'A tap shows the potion effects before combat');
    assert.equal(await warning.count(), 0, 'Reading the helper does not start a drag');
    await touch('touchStart', await center(previewSlot));
    await touch('touchMove', await center('[data-battle-slot="1"]'));
    await touch('touchEnd');
    assert.ok(await warning.isVisible(), 'Sliding a preview item displays the combat warning');
    assert.equal(await helper.count(), 0);
    assert.equal(await page.evaluate(() => readItems().slots[0]), potionId);
    await page.evaluate(async () => {
      (await import('/js/ui/popups.js')).dismissGamePopups();
      M.moveBattleItem(potion.itemId, null);
      document.querySelector('#touch-items-fixture > .battle-satchel').replaceWith(I.createBattleSatchelView());
    });
    const before = await page.evaluate(() => readItems());
    await drag(itemSource, '[data-battle-slot="0"]', true);
    assert.deepEqual(await page.evaluate(() => readItems()), before, 'Cancelled touch does not move or consume an object');
    await drag(itemSource, '[data-battle-slot="0"]');
    assert.equal(await page.evaluate(() => readItems().slots[0]), potionId, 'Inventory object enters satchel');
    await drag('[data-battle-slot="0"] img', '[data-battle-slot="1"]');
    assert.equal(await page.evaluate(() => readItems().slots[1]), potionId, 'Satchel object moves between slots');
    await drag('[data-battle-slot="1"] img', '.codex-inventory .inventory-content');
    assert.ok((await page.evaluate(() => readItems())).inventory.includes(potionId), 'Satchel object returns to storage');
    const stuffId = await page.evaluate(() => stuff.itemId);
    await drag(`.codex-inventory img[id="${stuffId}"]`, '#touch-equipment .stuff-slot');
    assert.ok((await page.evaluate(() => readItems())).equipped.includes(stuffId), 'Touch equips an item through the normal equipment rule');
    await drag('#touch-equipment .stuff-slot img', '.codex-inventory .inventory-content');
    assert.ok((await page.evaluate(() => readItems())).inventory.includes(stuffId), 'Touch returns equipment to inventory');
    await page.screenshot({ path: resolve(output, `${label}-inventory.png`) });
    await page.evaluate(() => {
      document.getElementById('touch-equipment').remove();
      document.querySelector('#touch-items-fixture > .battle-satchel').remove();
      const shop = document.createElement('section'); shop.id = 'touch-shop'; shop.className = 'shop-interface';
      shop.innerHTML = '<div class="shop-item-mosaic"></div><div class="shop-right"><div class="seller-button">Acheter</div></div>';
      document.getElementById('touch-items-fixture').append(shop);
      S.creditPlayerExperience(1000000);
      M.displayShopItems(shop.querySelector('.shop-item-mosaic'), shop.querySelector('.shop-right'));
    });
    for (const target of ['#touch-shop .seller-button', '.codex-inventory .inventory-content']) {
      const offer = await page.locator('#touch-shop .item-wrapper:not(.entity)').first().evaluate(node => ({ id: node.dataset.itemId, price: Number(node.querySelector('[data-shop-price]').dataset.shopPrice) }));
      const start = await page.evaluate(() => readItems());
      await drag(`#touch-shop [data-item-id="${offer.id}"] img.item-icon`, target);
      const end = await page.evaluate(() => readItems());
      assert.equal(end.xp, start.xp - offer.price, 'Shop touch pays exactly once');
      assert.equal(await page.locator(`#touch-shop [data-item-id="${offer.id}"]`).count(), 0, 'Purchased offer disappears');
      assert.ok(end.inventory.length >= start.inventory.length, 'Purchase preserves existing inventory');
    }
    await page.evaluate(() => S.spendPlayerExperience(S.getAvailablePlayerExperience()));
    const offer = await page.locator('#touch-shop .item-wrapper:not(.entity)').first().getAttribute('data-item-id');
    const emptyWallet = await page.evaluate(() => readItems());
    await drag(`#touch-shop [data-item-id="${offer}"] img.item-icon`, '#touch-shop .seller-button');
    assert.deepEqual(await page.evaluate(() => readItems()), emptyWallet, 'Insufficient XP cannot purchase or duplicate an item');
    assert.equal(await page.locator(`#touch-shop [data-item-id="${offer}"]`).count(), 1);
    assert.deepEqual(errors, []);
    console.log(`PASS ${label}: cancel, inventory, satchel, equipment, shop purchase and insufficient XP`);
    await page.close();
  }
} finally { await browser.close(); await new Promise(done => server.close(done)); }
