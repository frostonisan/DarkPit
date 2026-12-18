import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright';

const root = resolve('docs');
const mime = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.gif': 'image/gif', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  if (!file.startsWith(root + sep)) return res.writeHead(403).end();
  try {
    res.setHeader('Content-Type', mime[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
let browser;
try {
  browser = await chromium.launch({ channel: process.env.VERIFY_BROWSER || 'chrome' });
  const errors = [];
  for (const mobile of [false, true]) {
    const page = await browser.newPage({ hasTouch: mobile,
      viewport: mobile ? { width: 390, height: 844 } : { width: 1920, height: 840 } });
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
    await page.waitForSelector('#game-version');
    const scene = await page.evaluateHandle(async () => {
      const entities = await import('/js/entities/runtime.js');
      const storage = await import('/js/storage/gameStorage.js');
      const { loadQuestState, loadPlayerInfo } = await import('/js/storage/playerState.js');
      const { getStageAccess } = await import('/js/app/stageAccess.js');
      const { layoutGameShell } = await import('/js/ui/viewport.js');
      const events = await import('/js/events/runtime.js');
      const loot = await import('/js/items/loot.js');
      const levelId = 'event-test', key = 'cockRoachHunt';
      window.currentStageId = levelId;
      window.levelRunning = 'scripted';
      storage.setCurrentLevel(levelId);
      storage.saveToLocalStorage('GameStages', { stages: [{ id: levelId, level_type: 'scripted' }] });
      storage.saveToLocalStorage('playerInfo.json', { cockroaches: 0, battleSlotCount: 4 });
      document.body.innerHTML = `<div id="game-shell"><div id="game-windows" class="fade-in">
        <div id="game-container"><div class="Game-UI"></div><div class="board-ui"></div>
        <div id="hexGrid" class="hex-grid"></div></div></div><div class="Game-helper"></div></div>`;
      layoutGameShell();
      const grid = document.getElementById('hexGrid');
      grid.style.cssText = 'position:absolute;left:300px;top:450px;display:grid;grid-template-columns:repeat(3,360px);transform:none;width:1100px;height:110px';
      for (const [i, side] of ['SideA', 'Neutral', 'SideB'].entries()) {
        const hex = document.createElement('div');
        hex.id = 'hex_' + (i + 1);
        Object.assign(hex.dataset, { position: hex.id, row: 0, col: i });
        hex.className = 'hex ' + side;
        hex.style.cssText = 'width:150px;height:120px;position:relative;transform:none;left:0;top:0';
        hex.innerHTML = '<div class="socle"></div>';
        grid.append(hex);
      }
      const actor = entities.enrichEntityStats({ id: 990011, side: 'A', name: 'Agile', type: 'sbire', level: 1,
        role: 'gueux', position: 'hex_1', attacks: ['autoAttack'], baseStats: { HP: 100, agility: 80, shift: 10 }, stuff: {} });
      actor.statut = ['alive'];
      entities.entites.splice(0, entities.entites.length, actor);
      storage.saveToLocalStorage('selectedArmyA', [actor]);
      grid.children[0].insertAdjacentHTML('beforeend', '<div id="Box_Entite_990011" class="battle-element side-A"><div class="sprite" draggable="true"></div></div>');
      grid.children[2].insertAdjacentHTML('beforeend', '<div id="Box_Entite_990012" style="position:relative;width:110px;height:110px;pointer-events:auto"><div class="dead-sprite"></div></div>');
      const chest = { id: 'test-chest', stageId: levelId, sourceType: 'chest', statut: 'opened', battlePosition: 'hex_2',
        durabilityVersion: 3, openingCount: 10, durabilityState: 'critical', openedAt: new Date().toISOString() };
      storage.saveToLocalStorage('ChestLoot', { chests: [chest] });
      const container = loot.createChestLoot(chest);
      loot.createCorpseLoot({ id: 990012, side: 'B', name: 'Test', statut: ['dead'], position: 'hex_3' });
      const corpse = document.querySelector('[data-corpse-loot-id]');
      const source = () => container.querySelector('.chest-loot');
      const openCrackedChest = () => {
        const random = Math.random;
        try {
          Math.random = () => { Math.random = random; return .99; };
          source().click();
        } finally { Math.random = random; }
      };
      const snapshot = () => ({
        chest: storage.getChestStorage().chests[0],
        corpse: storage.loadFromLocalStorage('PersistentCorpseLootSources', {}).corpses[0],
        count: loadPlayerInfo().cockroaches
      });
      const quest = () => loadQuestState().inProgress[key];
      await events.initializeEvents({ levelId });
      return { key, events, loot, grid, actor, container, corpse, source, openCrackedChest, snapshot, quest, getStageAccess };
    });

    // Interrupt a real opening, release control before the timer would expire.
    await scene.evaluate(({ openCrackedChest }) => openCrackedChest());
    await page.waitForSelector('.chest-loot.is-opened');
    assert.equal(await scene.evaluate(({ events, container }) => {
      events.setEventCinematicMode('soft');
      events.resetActiveEventsImmediately();
      return container.dataset.opening;
    }), 'false');
    await page.waitForTimeout(1100);
    assert.equal(await page.locator('.loot-interface').count(), 0);

    // Use the real cockroach trigger and force the Agile success roll.
    await scene.evaluate(({ loot }) => {
      const random = Math.random;
      try {
        Math.random = () => { Math.random = random; return .32; };
        const ui = loot.openChestLootInterface('test-chest');
        ui.querySelector('.chest-cockroach-fx').click();
      } finally { Math.random = random; }
    });
    await page.waitForSelector('.dialogue-window.active');
    const start = await scene.evaluate(async ({ events, key, quest }) => {
      await events.advanceEvent(key, '78954-d1');
      await events.advanceEvent(key, '78954-d2');
      const random = Math.random;
      try {
        Math.random = () => { Math.random = random; return 0; };
        await events.selectEventChoice(key, '78954-d3', '78954-c1');
      } finally { Math.random = random; }
      return quest();
    });
    assert.equal(start.currentNodeId, '78954-c1-success-outcome');
    const before = await scene.evaluate(({ snapshot }) => snapshot());
    const next = page.locator('.dialogue-continue');
    if (await next.evaluate(el => el.classList.contains('cut'))) await next.click();
    await next.click();
    await page.waitForFunction(() => document.getElementById('Box_Entite_990011')?.style.translate.startsWith('-'));
    const points = await scene.evaluate(({ corpse, source, getStageAccess, grid, loot }) => {
      if (getStageAccess().passive || !grid.closest('[inert]')) throw Error('Board unlocked during flight');
      const targets = [source(), corpse];
      const points = targets.map(node => {
        const rect = node.getBoundingClientRect();
        return [rect.x + rect.width / 2, rect.y + rect.height / 2];
      });
      // Synthetic events and direct calls bypass the browser's inert hit testing.
      for (const node of targets) node.click();
      loot.openChestLootInterface(corpse.dataset.corpseLootId);
      const transfer = new DataTransfer();
      const sprite = grid.querySelector('.sprite');
      if (sprite.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: transfer }))) {
        throw Error('Drag started during flight');
      }
      return points;
    });
    for (const [x, y] of points) {
      if (mobile) await page.touchscreen.tap(x, y);
      else await page.mouse.click(x, y);
    }
    await page.waitForFunction(({ quest }) => quest()?.currentNodeId === '78954-c1-success-d1', scene);
    assert.deepEqual(await scene.evaluate(({ snapshot }) => snapshot()), before);
    assert.deepEqual(await scene.evaluate(({ actor, quest, getStageAccess }) =>
      [actor.hasFled, quest().startedAt, quest().executedActions.length, getStageAccess().passive]),
      [true, start.startedAt, 1, false]);
    assert.equal(await page.locator('.loot-interface').count(), 0);
    await scene.evaluate(({ events, key }) => { events.finishEvent(key); });
    await page.waitForFunction(({ getStageAccess }) => getStageAccess().passive && document.querySelector('.Game-UI'), scene);
    assert.equal(await scene.evaluate(({ corpse }) => {
      corpse.click();
      return !!document.querySelector('.loot-interface.corpse');
    }), true);
    await scene.evaluate(({ loot, openCrackedChest }) => { loot.closeOpenLootInterfaces(); openCrackedChest(); });
    await page.waitForSelector('.loot-interface.chest');
    assert.deepEqual(await scene.evaluate(async ({ events, getStageAccess, grid, corpse }) => {
      const access = () => getStageAccess().passive && !grid.closest('[inert]');
      const definition = { key: 'exception', id: 'exception', startNodeId: 'start', nodes: {
        start: { id: 'start', type: 'dialogue', cinematic: 'soft', text: 'Début', next: 'free' },
        free: { id: 'free', type: 'dialogue', cinematic: 'soft', text: 'Fouille', next: 'end', allowBoardInteraction: true },
        end: { id: 'end', type: 'dialogue', cinematic: 'soft', text: 'Fin' }
      } };
      await events.startEvent(definition);
      const initial = access();
      await events.advanceEvent(definition.key, 'start');
      corpse.click();
      const exception = access() && !!document.querySelector('.loot-interface.corpse');
      await events.advanceEvent(definition.key, 'free');
      const lockedAgain = !access() && !document.querySelector('.loot-interface');
      events.resetActiveEventsImmediately();
      return [initial, exception, lockedAgain, access()];
    }), [false, true, true, true], 'An explicit permission is scoped to one screen');
    await page.close();
    console.log('Agile escape, interrupted opening, protected loot and return to play:', mobile ? 'portrait' : 'desktop');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await new Promise(done => server.close(done));
}
