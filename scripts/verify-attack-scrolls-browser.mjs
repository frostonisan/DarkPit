import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { chromium } from 'playwright';
import { dismissStarterForFixture } from './browser-test-fixture.mjs';

const root = resolve('docs'), output = 'outputs/attack-scrolls';
const mime = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.gif': 'image/gif' };
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  if (!file.startsWith(root + sep)) return res.writeHead(403).end();
  try { res.setHeader('Content-Type', mime[extname(file)] || 'application/octet-stream'); res.end(await readFile(file)); }
  catch { res.writeHead(404).end(); }
});
await mkdir(output, { recursive: true });
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ headless: true });
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      hasTouch: mobile, isMobile: mobile });
    const errors = [];
    page.setDefaultTimeout(7500);
    page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
    const capture = name => page.screenshot({ path: output + '/' + (mobile ? 'mobile-' : '') + name + '.png' });
    try {
      await page.goto('http://127.0.0.1:' + server.address().port + '/index.html');
      await dismissStarterForFixture(page);
      const fixture = await page.evaluate(async () => {
        const ui = await import('/js/ui/application.js');
        const storage = await import('/js/storage/gameStorage.js');
        const { entites, entitesNestUp } = await import('/js/entities/runtime.js');
        const { getScrollAttack, attackScrolls } = await import('/js/data/attackScrolls.js');
        const { calculateEntityPower, calculateAttackPower } = await import('/js/combat/statCalculations.js');
        const { calculateItemPower } = await import('/js/items/items.js');
        const { refreshStageAccess } = await import('/js/app/stageAccess.js');
        window.levelRunning = 'worldmap';
        storage.setAdminMode(false);
        refreshStageAccess();
        ui.createGameContainer();
        ui.GameUi();
        const host = document.querySelector('.Game-UI');
        document.querySelector('#game-shell').append(host);
        host.style.cssText = 'position:absolute;inset:0';
        const ally = structuredClone(entitesNestUp.find(e => e.serial === 9));
        Object.assign(ally, { id: 974505, side: 'A', statut: ['alive'], isDEAD: false });
        const other = structuredClone(ally);
        other.id++;
        entites.splice(0, entites.length, ally);
        window.selectedArmyA = [ally, other];
        storage.saveToLocalStorage('selectedArmyA', window.selectedArmyA);
        storage.saveToLocalStorage('PlayerSave', { Playerinventory: [], items: [], equippedItems: [], battleSlots: [] });
        storage.saveToLocalStorage('IngameItems', []);
        storage.saveToLocalStorage('IngameItemsData', { items: [], Playerinventory: [] });
        storage.saveToLocalStorage('playerExperience', 0);
        for (const item of attackScrolls) {
          const power = calculateAttackPower(getScrollAttack(item));
          if (item.itemCost !== power.score || calculateItemPower(item).score !== power.score) throw Error(item.displayName);
        }
        const scroll = attackScrolls.find(item => getScrollAttack(item).functionName === 'venin');
        return { count: attackScrolls.length, price: scroll.itemCost, before: ally.attacks,
          score: calculateEntityPower(ally, { equipment: [] }).score };
      });
      assert.ok(!fixture.before.includes('venin'));
      const shop = page.locator('.menu-map-container > .scroll-shop');
      const shortcut = page.getByRole('button', { name: 'Boutique d’attaques', exact: true });
      await page.locator('.essenceur-icon').click();
      assert.deepEqual(await page.locator('.essenceur-tab-button').evaluateAll(tabs => tabs.map(t => t.dataset.essenceurTab)), ['infuse', 'purchase']);
      await shortcut.click();
      assert.equal(await page.locator('.essenceur-interface').count(), 0);
      await shop.locator('.close-button').click();
      assert.equal(await shop.count(), 0);
      await shortcut.click();
      await shop.locator('.scroll-scribe').evaluate(image => image.decode());
      assert.equal(await shop.locator('.seller, .seller-animation, .essenceur-panel').count(), 0);
      assert.ok(await shop.locator('.scroll-scribe').isVisible());
      assert.ok(await shop.locator('.scroll-scribe').evaluate(img => img.src.includes('scroll-scribe') || img.src.startsWith('blob:')));
      await capture('shop');
      assert.equal(await shop.locator('.scroll-offers button').count(), fixture.count);
      await shop.locator('input').fill('zzzz');
      assert.ok(await shop.locator('.scroll-empty').isVisible());
      await shop.locator('input').fill('venin');
      assert.equal(await shop.locator('h2').innerText(), 'Venin');
      await shop.locator('input').fill('');
      const stats = () => page.evaluate(async () => {
        const { loadFromLocalStorage: load } = await import('/js/storage/gameStorage.js');
        const { calculateEntityPower } = await import('/js/combat/statCalculations.js');
        const [entity, other] = load('selectedArmyA');
        const power = calculateEntityPower(entity, { equipment: [] });
        return { xp: load('playerExperience'), items: load('PlayerSave').Playerinventory.map(item => item.itemId),
          attacks: entity.attacks, other: other.attacks, score: power.score, owned: power.details.filter(x => x.stat === 'ownedAttack').length };
      });
      const buy = shop.locator('.scroll-buy');
      await buy.click();
      assert.equal((await stats()).items.length, 0);
      const dismissFeedback = () => page.evaluate(async () => (await import('/js/ui/popups.js')).dismissGamePopups());
      await dismissFeedback();
      await page.evaluate(async xp => (await import('/js/storage/playerState.js')).creditPlayerExperience(xp), fixture.price * 2);
      await buy.click();
      const bought = await stats();
      assert.equal(bought.xp, fixture.price);
      assert.equal(bought.items.length, 1);
      assert.equal(bought.score, fixture.score);
      assert.equal(await shop.locator('.scroll-owned img').getAttribute('data-drag-item-id'), bought.items[0]);
      await shop.locator('.scroll-owned button').click();
      const ally = page.locator('.army-codex-list [data-army-id="974505"]');
      await ally.waitFor();
      await capture('merchant');
      const drag = async (icon, target) => {
        if (!mobile) return icon.dragTo(target);
        const session = await page.context().newCDPSession(page);
        const center = async locator => {
          const r = await locator.boundingBox();
          return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
        };
        const start = await center(icon), end = await center(target);
        for (const [type, touchPoints] of [['touchStart', [start]], ['touchMove', [end]], ['touchEnd', []]]) {
          await session.send('Input.dispatchTouchEvent', { type, touchPoints });
        }
        await session.detach();
      };
      await drag(shop.locator('.scroll-owned img'), ally);
      await page.waitForFunction(() => !document.querySelector('.scroll-owned img'));
      assert.equal(await shop.locator('.scroll-status').textContent(), 'Parchemin utilisé.');
      const learned = await stats();
      assert.deepEqual(learned.attacks, [...fixture.before, 'venin']);
      assert.equal(learned.owned, learned.attacks.length);
      assert.notEqual(learned.score, fixture.score);
      assert.deepEqual(learned.other, fixture.before);
      assert.equal(learned.items.length, 0);
      await dismissFeedback();
      // Touch release suppresses the following synthetic click for 600 ms.
      if (mobile) await page.waitForTimeout(650);
      await page.locator('.essenceur-icon').click();
      assert.equal(await shop.count(), 0);
      assert.equal(await page.locator('[data-essenceur-attack] option[value="venin"]').count(), 1);
      await shortcut.click();
      await shop.locator('input').fill('venin');
      const merchant = page.locator('.shop-interface .shop-right');
      if (!mobile) {
        await page.locator('.shop-icon').click({ modifiers: ['Control'] });
        await merchant.evaluate(el => el.addEventListener('shopPurchase', () => { el.dataset.sold = 'true'; }));
        await capture('both-shops');
      }
      await buy.click();
      if (!mobile) {
        assert.equal(await merchant.getAttribute('data-sold'), null);
        await page.locator('.shop-icon').click();
      }
      const second = await stats();
      assert.equal(second.xp, 0);
      assert.notEqual(second.items[0], bought.items[0]);
      const checks = await page.evaluate(async id => {
        const M = await import('/js/items/itemManager.js');
        const { loadFromLocalStorage: load } = await import('/js/storage/gameStorage.js');
        const [a, b] = load('selectedArmyA');
        const refused = await M.useConsumableItem(id, a, { silent: true });
        return [refused.ok, M.previewConsumableItemUse(id, { ...b, side: 'B' }).ok,
          M.previewConsumableItemUse(id, { ...b, id: -1 }).ok, M.isBattleConsumable(M.getIngameItemById(id))];
      }, second.items[0]);
      assert.deepEqual(checks, [false, false, false, false]);
      assert.deepEqual(await stats(), second);
      await page.locator('.player-inventory-icon').click();
      const icon = page.locator('.inventory-interface img.attackScroll');
      await icon.waitFor();
      await capture('inventory');
      await drag(icon, page.locator('.army-codex-list [data-army-id="974506"]'));
      await icon.waitFor({ state: 'detached' });
      assert.deepEqual((await stats()).other, learned.attacks);
      await dismissFeedback();
      if (mobile) await page.waitForTimeout(650);
      await shortcut.click();
      await shop.locator('input').fill('regard vide');
      assert.equal(await shop.locator('h2').innerText(), 'Regard vide');
      assert.equal(await buy.innerText(), 'Acheter · 100 XP');
      await page.evaluate(async () => (await import('/js/storage/playerState.js')).creditPlayerExperience(100));
      await buy.click();
      const gaze = await stats();
      assert.equal(gaze.xp, 0);
      assert.equal(gaze.items.length, 1);
      assert.equal(gaze.score, learned.score);
      await capture('regard-vide');
      await drag(shop.locator('.scroll-owned img'), ally);
      await page.waitForFunction(() => !document.querySelector('.scroll-owned img'));
      const withGaze = await stats();
      assert.deepEqual(withGaze.attacks, [...learned.attacks, 'regard-vide']);
      assert.equal(withGaze.owned, learned.owned + 1);
      assert.equal(withGaze.items.length, 0);
      await page.reload();
      await dismissStarterForFixture(page);
      const reloaded = await stats();
      assert.deepEqual(reloaded.attacks, withGaze.attacks);
      assert.deepEqual(reloaded.other, learned.attacks);
      assert.equal(reloaded.items.length, 0);
      if (!mobile) {
        const tested = await page.evaluate(async () => {
          const M = await import('/js/items/itemManager.js');
          const { attackScrolls, getScrollAttack } = await import('/js/data/attackScrolls.js');
          const { loadFromLocalStorage: load, saveToLocalStorage: save } = await import('/js/storage/valueStorage.js');
          const { entitesNestUp } = await import('/js/entities/runtime.js');
          const { updateBattleState } = await import('/js/combat/battleState.js');
          const { readAttackDefinitionsForEntity } = await import('/js/combat/attackResolution.js');
          const { calculateEntityPower } = await import('/js/combat/statCalculations.js');
          const [first, second] = load('selectedArmyA').map(e => e.attackDetails.find(a => a.functionName === 'venin'));
          if (first.entityAttackId === second.entityAttackId) throw Error('Shared learned attack');
          window.levelRunning = 'worldmap';
          const ids = new Set();
          for (const scroll of attackScrolls) {
            const attack = getScrollAttack(scroll);
            const template = entitesNestUp.find(e => !e.adminOnly && !e.attacks.includes(attack.functionName));
            const ally = { ...structuredClone(template), id: 700000 + ids.size, side: 'A', statut: ['alive'], isDEAD: false };
            const item = M.acquireItem(scroll, 'test');
            save('selectedArmyA', [{ ...ally, isDEAD: true }]);
            if (M.previewConsumableItemUse(item.itemId, ally).ok) throw Error('Dead target');
            save('selectedArmyA', [ally]);
            window.levelRunning = 'fixture';
            updateBattleState({ gameStarted: true });
            if (M.previewConsumableItemUse(item.itemId, ally).ok) throw Error('Battle target');
            updateBattleState({ gameStarted: false });
            window.levelRunning = 'worldmap';
            const result = await M.useConsumableItem(item.itemId, ally, { silent: true });
            if (!result.ok || result.attack?.attackId !== attack.attackId || result.attack.mastery?.points !== 0) {
              throw Error('Unexpected learned attack ' + attack.functionName);
            }
            const [saved] = load('selectedArmyA');
            if (!readAttackDefinitionsForEntity(saved).some(a => a.entityAttackId === result.attack.entityAttackId)
                || !calculateEntityPower(saved, { equipment: [] }).eligibleForGeneration
                || saved.nativeAttacks.some(a => a.attackId === attack.attackId)
                || saved.attacks.length !== template.attacks.length + 1) throw Error(attack.functionName);
            ids.add(result.attack.entityAttackId);
          }
          return ids.size;
        });
        assert.equal(tested, fixture.count);
      }
      assert.deepEqual(errors, []);
      console.log({ mobile, scrolls: fixture.count, before: fixture.score, after: learned.score });
    } catch (error) {
      await capture('failure');
      throw error;
    } finally { await page.close(); }
  }
} finally { await browser.close(); server.close(); }
