import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = resolve('docs');
const counts = new Map();
const mime = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.webp': 'image/webp' };
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  counts.set(url.pathname, (counts.get(url.pathname) || 0) + 1);
  const path = resolve(root, '.' + decodeURIComponent(url.pathname));
  if (!path.startsWith(root)) { res.writeHead(403).end(); return; }
  try {
    res.setHeader('Content-Type', mime[extname(path)] || 'text/html');
    res.setHeader('Cache-Control', 'no-store');
    res.end(await readFile(path === root ? resolve(root, 'index.html') : path));
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch({ headless: true, channel: 'msedge' });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', error => errors.push(error.message));

async function checkSettings(view) {
  const wheel = view.locator('#game-shell > .master-menu > .settings-icon');
  assert.equal(await wheel.count(), 1);
  assert.ok(await wheel.evaluate(node => {
    const r = node.getBoundingClientRect();
    return getComputedStyle(node).opacity === '1' &&
      document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === node;
  }), 'The settings wheel stays above the loading artwork even after the initial fade');
  await wheel.click();
  assert.equal(await view.locator('.settings-menu .stage-return-map').count(), 0);
  await view.locator('.settings-menu-close').click();
}

async function checkMapRecovery(view, button) {
  const saved = () => view.evaluate(() => ({
    game: localStorage.getItem('currentGameID'), map: localStorage.getItem('worldmap_id'),
    day: localStorage.getItem('gameDay'), army: JSON.parse(localStorage.getItem('selectedArmyA')).map(e => e.id),
  }));
  const before = await saved();
  await Promise.all([view.waitForEvent('domcontentloaded'), button.click()]);
  await view.locator('.level-button.scripted').first().waitFor();
  assert.deepEqual(await saved(), before);
  assert.equal(await view.evaluate(() => localStorage.getItem('currentLevel')), before.map);
  assert.equal(await view.locator('#loadingScreen, .stage-return-map, #hexGrid').count(), 0);
  await checkSettings(view);
}

async function checkMobileSpriteRecovery() {
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  phone.on('pageerror', error => errors.push(error.message));
  await phone.addInitScript(() => {
    Element.prototype.requestFullscreen = async () => { throw new DOMException('Unavailable', 'NotAllowedError'); };
  });
  await phone.goto(`http://127.0.0.1:${server.address().port}/`);
  await phone.locator('.entity-loot').first().waitFor();
  await phone.evaluate(async () => {
    const { entitesNest } = await import('/js/data/entityNest.js');
    const { enrichEntityStats } = await import('/js/entities/runtime.js');
    const actor = enrichEntityStats({ ...structuredClone(entitesNest.find(e => e.serial === 11)), id: 987127, side: 'A', level: 1 });
    localStorage.setItem('selectedArmyA', JSON.stringify([actor]));
  });
  await phone.reload();
  const stage = phone.locator('.level-button.scripted').first();
  await stage.waitFor();
  assert.equal(await phone.locator('#game-shell').getAttribute('data-rotated'), 'true');
  let attempts = 0;
  const sprite = '**/media/entites/mouche-asticoteuse/sprite.png';
  await phone.route(sprite, route => ++attempts === 1
    ? route.fulfill({ status: 503, body: 'Temporary outage' }) : route.continue());
  await stage.tap();
  await phone.locator('.worldmap .touch-level-info').waitFor();
  assert.equal(await phone.locator('.loading-screen').count(), 0);
  assert.equal(attempts, 0, 'Previewing a stage must not start loading the encounter');
  await stage.tap();
  const ready = phone.locator('.loading-h2.loaded');
  const fallback = phone.locator('.side-B[data-sprite-fallback="portrait"]');
  await ready.waitFor();
  assert.equal(attempts, 2);
  assert.equal(await fallback.count(), 0, 'A successful retry uses the real sprite');

  await phone.unroute(sprite);
  attempts = 0;
  await phone.route(sprite, route => {
    attempts++;
    return route.fulfill({ status: 200, contentType: 'image/png', body: 'Invalid PNG' });
  });
  await phone.reload();
  await ready.waitFor();
  assert.equal(attempts, 2);
  assert.equal(await phone.locator('#loadingProgressBar').evaluate(node => node.style.width), '100%');
  assert.match(await ready.textContent(), /portrait de secours/i);
  assert.ok(await fallback.evaluate(canvas => canvas.getContext('2d').getImageData(250, 250, 1, 1).data[3] === 255));
  await phone.locator('.settings-icon').tap();
  await phone.locator('.settings-menu-close').tap();
  await ready.tap();
  await phone.locator('#startButton').waitFor();
  assert.equal(await phone.locator('.stage-return-map').count(), 0);
  assert.equal(await fallback.count(), 1);
  assert.equal(await phone.evaluate(async () => {
    const { entites } = await import('/js/entities/battleRoster.js');
    return entites.find(e => e.side === 'B').sprite;
  }), './media/entites/mouche-asticoteuse/sprite.png', 'The fallback never replaces the entity asset');

  await phone.route('**/media/entites/mouche-asticoteuse/portrait.jpg', route => route.fulfill({ status: 404 }));
  await phone.reload();
  await phone.locator('.master-menu > .stage-return-map').waitFor();
  assert.equal(await phone.locator('#loadingProgressBar').evaluate(node => node.style.width), '85%');
  assert.match(await phone.locator('.loading-h2').textContent(), /Mouche asticoteuse/);
  assert.equal(await phone.locator('body > .entite-box').count(), 0);
  await phone.locator('.settings-icon').tap();
  await phone.locator('.settings-menu-close').tap();
  await checkMapRecovery(phone, phone.locator('.master-menu > .stage-return-map'));
  await phone.close();
  console.log('PASS: mobile sprite retry, portrait fallback and reachable map exit at 85%');
}

try {
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  const result = await page.evaluate(async () => {
    const { collectLevelResources, prepareLevelResources } = await import('/js/data/loaderList.js');
    const { entitesNest } = await import("/js/data/entityNest.js");
    const { enrichEntityStats } = await import("/js/entities/runtime.js");
    const actor = enrichEntityStats({ ...structuredClone(entitesNest.find(e => e.serial === 11)), id: 987123, side: 'A', level: 1 });
    const sources = collectLevelResources({ entities: [actor], biome: 'prison' });
    const progress = [];
    try { await prepareLevelResources(sources, { onProgress: state => progress.push(state) }); }
    catch (error) { return { errors: (error.errors || [error]).map(e => e.message), count: sources.size }; }
    const cache = await import('/js/data/loaderList.js');
    const img = document.createElement('img'); document.body.append(img);
    await cache.playCachedGif(img, './media/assets/effects/heal-green.gif');
    const first = img.src;
    await cache.playCachedGif(img, './media/assets/effects/heal-green.gif');
    if (first === img.src || !img.src.startsWith('blob:')) throw Error('GIF did not restart from cached bytes');
    await prepareLevelResources(sources);
    return { count: sources.size, progress: progress.at(-1), errors: [] };
  });
  console.log(JSON.stringify(result, null, 2));
  assert.deepEqual(result.errors, []);
  assert.equal(counts.get('/media/assets/effects/heal-green.gif'), 1);
  const launch = await page.evaluate(async () => {
    const { entitesNest } = await import("/js/data/entityNest.js");
    const { enrichEntityStats } = await import("/js/entities/runtime.js");
    const actor = enrichEntityStats({ ...structuredClone(entitesNest.find(e => e.serial === 11)), id: 987124, side: 'A', level: 1 });
    const enemy = enrichEntityStats({ ...structuredClone(entitesNest.find(e => e.serial === 11)), id: 987125, side: 'B', level: 1 });
    localStorage.setItem('selectedArmyA', JSON.stringify([actor]));
    localStorage.setItem('ArmyB', JSON.stringify({ armies: { 'ArmyB_loader-test': { entities: [enemy], ArmyB_id: 'ArmyB_loader-test' } } }));
    localStorage.setItem('GameStages', JSON.stringify({ stages: [{ id: 'loader-test', biome_serial: 'prison', difficulty: 1, level_type: 'scripted' }] }));
    window.currentStageId = 'loader-test'; window.levelRunning = 'scripted';
    const { launchLevel } = await import("/js/app/stages.js");
    return await Promise.race([
      launchLevel({ biome: 'prison', difficulty: 1, levelId: 'loader-test' }).then(loaded => ({ loaded, progress: document.getElementById('loadingProgressBar')?.style.width })),
      new Promise(resolve => setTimeout(() => resolve({ error: document.querySelector('.loading-resource-errors')?.textContent || document.querySelector('.loading-h2')?.textContent || 'timeout' }), 25000))
    ]);
  });
  console.log('Launch:', launch);
  assert.equal(launch.loaded, true);
  assert.equal(launch.progress, '100%');
  assert.equal(await page.locator('.battle-satchel--combat').count(), 0);
  await page.evaluate(() => {
    window.satchelAppearance = null;
    const observer = new MutationObserver(() => {
      const bag = document.querySelector('.battle-satchel--combat');
      if (!bag) return;
      window.satchelAppearance = {
        correctParent: bag.parentElement.classList.contains('Game-UI'),
        hasStartButton: Boolean(document.querySelector('#startButton')),
        loadingScreen: Boolean(document.getElementById('loadingScreen')),
      };
      observer.disconnect();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
  await page.setViewportSize({ width: 1536, height: 900 });
  await page.locator('.loading-h2.loaded').click();
  await page.waitForFunction(() => {
    const hud = document.querySelector('.hud-ingame');
    return !document.querySelector('.loading-screen') && hud
      && hud.style.opacity === '1' && hud.style.transition === '';
  });
  await page.waitForFunction(() => window.satchelAppearance !== null);
  assert.deepEqual(await page.evaluate(() => window.satchelAppearance), {
    correctParent: true, hasStartButton: true, loadingScreen: false,
  });
  const satchel = page.locator('.Game-UI > .battle-satchel--combat');
  assert.equal(await satchel.evaluate(node => getComputedStyle(node).opacity), '0.5');
  await page.evaluate(() => document.querySelectorAll('.entitylootContainer, #black-overlay').forEach(node => node.remove()));
  const commander = page.locator('#roleContainer_987124');
  const hasCrown = async node => {
    const { cachedResourceUrl } = await import('/js/data/loaderList.js');
    const icon = cachedResourceUrl('./media/assets/ui/picto-crown.svg');
    return getComputedStyle(node, '::before').backgroundImage.includes(new URL(icon, document.baseURI).href);
  };
  assert.ok(await commander.evaluate(hasCrown));
  assert.equal(await page.locator('.role-img-container[data-deployment=commander]').count(), 1);
  await page.locator('#Box_Entite_987124 .sprite').click();
  const controls = page.locator('.combat-attack-control-panel');
  await controls.waitFor();
  assert.ok(await controls.locator('.combat-attack-control-portrait').evaluate(hasCrown));
  assert.equal(await page.locator('.headsup-container.A').count(), 0);
  const toggle = controls.locator('.combat-attack-control-toggle').first();
  const key = await toggle.evaluate(node => node.closest('[data-attack-key]').dataset.attackKey);
  await toggle.click();
  assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
  await mkdir('outputs/battle-inventory', { recursive: true });
  await page.screenshot({ path: 'outputs/battle-inventory/real-level-preparation.png' });
  await page.locator('#startButton').click();
  assert.equal(await satchel.evaluate(node => getComputedStyle(node).opacity), '1');
  assert.ok(await commander.evaluate(hasCrown));
  assert.ok(await page.evaluate(async key => {
    const { entites } = await import('/js/entities/battleRoster.js');
    const { loadFromLocalStorage } = await import('/js/storage/valueStorage.js');
    return [entites, loadFromLocalStorage('selectedArmyA', [])].every(army =>
      army.find(entity => entity.id === 987124)?.attackSelection.disabled[key] === true);
  }, key), 'Pre-combat settings persist in both the active roster and the saved army');
  console.log('PASS: commander, satchel preview, attack configuration and unobstructed combat start on the loaded board');
  await page.evaluate(async () => {
    const state = await import("/js/app/state.js");
    const items = await import('/js/items/itemManager.js');
    const { ItemDetails } = await import('/js/data/itemList.js');
    const init = await import("/js/ui/application.js");
    window.levelRunning = 'worldmap'; state.refreshStageAccess();
    for (const [index, serial] of ['i8', 'i4', 'i4', 'i0'].entries()) {
      items.moveBattleItem(items.acquireItem(ItemDetails.find(item => item.serial === serial), 'visual-test').itemId, index);
    }
    window.levelRunning = 'scripted'; state.refreshStageAccess();
    init.closeStagePlayerMenus();
    // Fresh-browser starter selection is unrelated to this loaded-stage fixture.
    document.querySelectorAll('.entitylootContainer, #black-overlay').forEach(node => node.remove());
    const distance = node => {
      const rect = node.getBoundingClientRect();
      return Math.hypot(rect.x + rect.width / 2 - innerWidth * 0.4, rect.y + rect.height / 2 - innerHeight * 0.4);
    };
    const hex = [...document.querySelectorAll('.hex.SideA')]
      .filter(node => !node.querySelector('.entite-box'))
      .sort((a, b) => distance(a) - distance(b))[0];
    if (!items.dropBattleItemOnHex(items.getBattleInventoryState().battleSlots[3], hex)) throw Error('Ground visual setup failed');
  });
  await page.waitForFunction(() => [...document.querySelectorAll('.battle-ground-item, .battle-satchel-item')].every(img => img.complete && img.naturalWidth > 0));
  await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('.battle-satchel--combat')).opacity) > 0.99);
  const ground = page.locator('.battle-ground-item');
  await ground.waitFor({ state: 'visible' });
  const groundBounds = await ground.boundingBox();
  assert.ok(groundBounds.x >= 0 && groundBounds.y >= 0 && groundBounds.x + groundBounds.width <= 1536 && groundBounds.y + groundBounds.height <= 900);
  await page.screenshot({ path: 'outputs/battle-inventory/real-level-ground.png' });
  const groundItemId = await ground.getAttribute('data-drag-item-id');
  // The loot floats continuously; a native drag must not wait for a stable animation frame.
  await ground.dragTo(page.locator('.battle-satchel--combat [data-battle-slot="3"]'), { force: true });
  await page.waitForFunction(id => JSON.parse(localStorage.getItem('PlayerSave')).battleSlots[3] === id, groundItemId);
  assert.equal(await ground.count(), 0);
  console.log('PASS: native ground-to-satchel drag on a loaded level');
  await page.evaluate(async () => (await import('/js/items/itemManager.js')).clearBattleGroundItems());
  const failure = await page.evaluate(async () => {
    const state = await import("/js/app/state.js");
    const { launchLevel } = await import("/js/app/stages.js");
    const createElement = document.createElement;
    document.createElement = function(tag, ...args) {
      if (tag === 'h2') throw Error('Injected loader initialization failure');
      return createElement.call(this, tag, ...args);
    };
    let loaded;
    try { loaded = await launchLevel({ biome: 'prison', difficulty: 1, levelId: 'loader-test' }); }
    finally { document.createElement = createElement; }
    const failedAccess = state.getStageAccess();
    window.levelRunning = 'worldmap'; state.refreshStageAccess();
    const mapAccess = state.getStageAccess();
    return { loaded, failedAccess, mapAccess };
  });
  assert.equal(failure.loaded, false);
  assert.equal(failure.failedAccess.loading, false);
  assert.equal(failure.failedAccess.unavailable, true);
  assert.equal(failure.mapAccess.unavailable, false);
  assert.equal(failure.mapAccess.menusAllowed, true);
  const retryPage = await browser.newPage();
  let attempts = 0;
  await retryPage.route('**/media/assets/effects/heal-green.gif', route => ++attempts === 1
    ? route.fulfill({ status: 503, body: 'Temporary failure' }) : route.continue());
  await retryPage.goto(`http://127.0.0.1:${server.address().port}/`);
  await retryPage.evaluate(async () => {
    (await import("/js/storage/gameStorage.js")).setAdminMode(true);
    window.levelRunning = 'admin';
    const { launchLevel } = await import("/js/app/stages.js");
    window.loaderResult = launchLevel({ biome: 'prison', difficulty: 1, levelId: 'retry-test' });
  });
  assert.equal(await retryPage.evaluate(() => window.loaderResult), true);
  assert.ok(attempts >= 2, 'Failed resources are retried after the other loading work');
  assert.equal(await retryPage.locator('.loading-retry, .loading-resource-errors').count(), 0);
  assert.equal(await retryPage.locator('#loadingProgressBar').evaluate(node => node.style.width), '100%');
  await retryPage.close();

  const ignoredPage = await browser.newPage();
  let failedAttempts = 0;
  await ignoredPage.route('**/media/assets/effects/heal-green.gif', route => {
    failedAttempts += 1;
    return route.fulfill({ status: 404, body: 'Missing asset' });
  });
  await ignoredPage.goto(`http://127.0.0.1:${server.address().port}/`);
  const ignored = await ignoredPage.evaluate(async () => {
    (await import("/js/storage/gameStorage.js")).setAdminMode(true);
    window.levelRunning = 'admin';
    const { launchLevel } = await import("/js/app/stages.js");
    return launchLevel({ biome: 'prison', difficulty: 1, levelId: 'ignored-resource-test' });
  });
  assert.equal(ignored, true);
  assert.ok(failedAttempts >= 2, 'Permanently missing resource was retried before being ignored');
  assert.equal(await ignoredPage.locator('.loading-retry, .loading-resource-errors').count(), 0);
  assert.equal(await ignoredPage.locator('#loadingProgressBar').evaluate(node => node.style.width), '100%');
  await ignoredPage.close();

  // Cold first visit must exercise the actual world-map click and ArmyB factory.
  const firstVisit = await browser.newPage();
  const visitErrors = [];
  firstVisit.on('pageerror', error => visitErrors.push(error.message));
  await firstVisit.goto(`http://127.0.0.1:${server.address().port}/`);
  await firstVisit.waitForFunction(() => getComputedStyle(document.getElementById('game-windows')).opacity === '1');
  await checkSettings(firstVisit);
  const fixture = await firstVisit.evaluate(async () => {
    (await import("/js/storage/gameStorage.js")).setAdminMode(true);
    const { entitesNest } = await import("/js/data/entityNest.js");
    const { enrichEntityStats } = await import("/js/entities/runtime.js");
    const actor = enrichEntityStats({ ...structuredClone(entitesNest.find(entity => entity.serial === 900013)), id: 987126, side: 'A', level: 1 });
    localStorage.setItem('selectedArmyA', JSON.stringify([actor]));
    const map = await import("/js/worldmap/game.js");
    map.rebuildWorldMapLevelButtons();
    const button = document.querySelector('.level-button.scripted');
    const stageId = button.dataset.storageid;
    const data = JSON.parse(localStorage.getItem('GameStages'));
    const other = data.stages.find(stage => stage.id !== stageId && stage.biome_serial === button.dataset.biome);
    data.stages = [other, ...data.stages.filter(stage => stage !== other)];
    localStorage.setItem('GameStages', JSON.stringify(data));
    const otherDifficulty = JSON.stringify(other.difficulty);
    map.rebuildWorldMapLevelButtons();
    map.rebuildWorldMapLevelButtons();
    document.querySelector('.level-button.scripted').click();
    document.querySelector('.level-button.admin').click();
    return { stageId, otherId: other.id, otherDifficulty };
  });
  await checkSettings(firstVisit);
  await firstVisit.locator('.loading-h2.loaded').waitFor();
  await checkSettings(firstVisit);
  assert.equal(await firstVisit.locator('.loading-h2.loaded').count(), 1, 'Opening settings never dismisses the loader');
  const readFirstVisit = () => firstVisit.evaluate(async ({ stageId, otherId }) => {
    const { entites } = await import("/js/entities/runtime.js");
    const army = JSON.parse(localStorage.getItem('ArmyB')).armies[`ArmyB_${stageId}`];
    const other = JSON.parse(localStorage.getItem('GameStages')).stages.find(stage => stage.id === otherId);
    return {
      stageId: window.currentStageId, mode: window.levelRunning,
      army: army.entities.map(entity => ({ id: entity.id, serial: entity.serial, level: entity.level.current })),
      runtimeB: entites.filter(entity => entity.side === 'B').map(entity => ({ id: entity.id, level: entity.level.current, hp: entity.stats.HP.current })),
      spriteReady: [...document.querySelectorAll('.sprite-canvas.side-B')].some(canvas => canvas.width > 0 && canvas.height > 0),
      otherDifficulty: JSON.stringify(other.difficulty),
      mapFetch: performance.getEntriesByType('resource').some(entry => entry.initiatorType === 'fetch' && entry.name.includes('/media/worldmap/')),
      loaders: document.querySelectorAll('.loading-screen').length,
    };
  }, fixture);
  const generated = await readFirstVisit();
  assert.equal(generated.stageId, fixture.stageId);
  assert.equal(generated.mode, 'scripted');
  assert.equal(generated.army.length, 1);
  assert.equal(generated.army[0].serial, 1);
  assert.equal(generated.army[0].level, 5);
  assert.equal(generated.runtimeB[0].level, 5);
  assert.ok(generated.runtimeB[0].hp > 0);
  assert.ok(generated.spriteReady);
  assert.equal(generated.otherDifficulty, fixture.otherDifficulty);
  assert.equal(generated.mapFetch, false);
  assert.equal(generated.loaders, 1);
  await firstVisit.reload();
  await firstVisit.locator('.loading-h2.loaded').waitFor();
  const restored = await readFirstVisit();
  assert.deepEqual(restored.army, generated.army);
  assert.deepEqual(restored.runtimeB, generated.runtimeB);
  await firstVisit.waitForFunction(() => getComputedStyle(document.getElementById('game-windows')).opacity === '1');
  await checkSettings(firstVisit);
  await firstVisit.locator('.loading-h2.loaded').click();
  await firstVisit.locator('#loadingScreen').waitFor({ state: 'detached' });
  await firstVisit.locator('#startButton').waitFor();
  await checkSettings(firstVisit);
  const missingArmy = await firstVisit.evaluate(async () => {
    const data = JSON.parse(localStorage.getItem('GameStages'));
    data.stages.push({ id: 'missing-army-test', biome_serial: 'prison', level_type: 'scripted', difficulty: {}, scripted_entites: { sbires: [{ serial: 1, level: 5 }], lords: [] } });
    localStorage.setItem('GameStages', JSON.stringify(data));
    document.addEventListener('difficultyUpdated', event => event.stopImmediatePropagation(), { capture: true, once: true });
    const { launchLevel } = await import("/js/app/stages.js");
    const loaded = await launchLevel({ levelId: 'missing-army-test', biome: 'prison', difficulty: {} });
    return { loaded, message: [...document.querySelectorAll('.loading-h2')].at(-1).textContent };
  });
  assert.equal(missingArmy.loaded, false);
  assert.match(missingArmy.message, /Armée B.*absente ou incomplète/);
  await checkSettings(firstVisit);
  await checkMapRecovery(firstVisit, firstVisit.locator('.master-menu > .stage-return-map'));
  await firstVisit.locator('.level-button.scripted').first().click();
  await firstVisit.locator('.loading-h2.loaded').click();
  await firstVisit.locator('#loadingScreen').waitFor({ state: 'detached' });
  await firstVisit.locator('#startButton').waitFor();
  // A playable level never offers the loading error shortcut, even if a stale
  // handler invokes recovery directly or the player opens settings in battle.
  const checkNoShortcut = async () => {
    await checkSettings(firstVisit);
    assert.equal(await firstVisit.locator('.stage-return-map, .quit-level-button').count(), 0);
    assert.ok(await firstVisit.evaluate(async () => {
      const { canRecoverWorldMap, recoverWorldMap } = await import('/js/app/state.js');
      const level = localStorage.getItem('currentLevel');
      recoverWorldMap();
      return !canRecoverWorldMap() && localStorage.getItem('currentLevel') === level;
    }));
  };
  await checkNoShortcut();
  await firstVisit.locator('#startButton').click();
  const flee = firstVisit.locator('[data-order="runaway"]');
  await flee.waitFor();
  await checkNoShortcut();
  await flee.click();
  await firstVisit.locator('[data-order="cancelrunaway"]').waitFor();
  console.log('PASS: settings without free exit, recovery only on loading errors, flee order in battle');
  assert.deepEqual(visitErrors, []);
  await firstVisit.close();
  await checkMobileSpriteRecovery();
  console.log('PASS: cold scripted click, level-5 side B, shared-biome isolation, duplicate clicks, reload identity, missing-army guard and no world-map preload');
  assert.deepEqual(errors, []);
  console.log('PASS: level resources and independent cached GIF replay');
} finally { await browser.close(); server.close(); }
