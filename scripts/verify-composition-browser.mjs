import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = resolve('docs'), output = resolve('outputs/composition');
await mkdir(output, { recursive: true });
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  if (!file.startsWith(root + sep)) return res.writeHead(403).end();
  try {
    res.setHeader('Content-Type', ({ '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' })[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ channel: process.env.VERIFY_BROWSER || 'chrome', headless: true });

const url = `http://127.0.0.1:${server.address().port}/index.html`;
const errors = [];
async function setup(page) {
  page.on('pageerror', error => { console.log(error); errors.push(error.message); });
  page.on('console', message => {
    if (message.type() === 'error') console.log(message.text());
  });
  page.setDefaultTimeout(7500);
  await page.goto(url);
  await page.evaluate(async () => {
    const S = await import('/js/storage/gameStorage.js');
    const E = await import('/js/entities/runtime.js');
    const UI = await import('/js/ui/application.js');
    const { entitesNest } = await import('/js/data/entityNest.js');
    window.levelRunning = 'worldmap';
    const army = [11, 9, 10, 12, 4].map((serial, i) => {
      const template = entitesNest.find(unit => unit.serial === serial);
      return E.enrichEntityStats({ ...structuredClone(template), id: 501 + i, side: 'A', level: i + 1,
        attacks: ['shot-p-r'], stats: {}, baseStats: { ...template.baseStats, HP: 100, physicalDamage: 55, shift: 10, speed: 500 },
        statut: ['alive'], stuff: {}, resourceStocks: {} });
    });
    S.saveToLocalStorage('selectedArmyA', army);
    window.selectedArmyA = army;
    E.entites.splice(0, E.entites.length, ...army);
    UI.createGameContainer();
    UI.GameUi();
    document.querySelectorAll('.entitylootContainer, #black-overlay').forEach(node => node.remove());
    document.getElementById('game-windows').style.opacity = '1';
  });
  await page.locator('.composition-icon').click();
}
try {
  const page = await browser.newPage({ viewport: { width: 1536, height: 676 } });
  await setup(page);
  const cell = key => page.locator(`[data-cell="${key}"]`);
  const unit = id => page.locator(`.composition-army [data-unit="${id}"]`);
  const choice = role => page.locator(`.composition-choices [data-role="${role}"]`);
  const counts = () => page.locator('.composition-counts b').allTextContents();
  const badges = () => page.locator('.composition-choices button span').allTextContents();
  const play = page.locator('.composition-play');
  assert.equal(await page.locator('[data-cell]').count(), 30);
  assert.deepEqual(await counts(), ['3 / 3', '3 / 3', '3 / 3']);
  for (const [key, role] of [['1:3','mage'], ['2:4','tank'], ['3:4','tank'], ['4:4','tank'], ['4:3','fantassin']]) {
    await cell(key).click();
    assert.equal(await page.locator('.composition-choices button').count(), 3);
    assert.equal(await choice('gueux').count(), 0);
    await choice(role).click();
  }
  await cell('5:0').click();
  assert.ok(await choice('tank').isDisabled());
  assert.deepEqual(await counts(), ['0 / 3', '2 / 3', '2 / 3']);
  assert.deepEqual(await badges(), ['0', '2', '2']);
  await page.keyboard.press('Escape');
  await unit(501).dragTo(cell('2:4'));
  assert.equal(await cell('2:4').getAttribute('data-unit'), '501');
  await unit(502).click();
  await cell('1:3').click();
  await unit(503).dragTo(cell('4:3'));
  await cell('2:4').click();
  assert.equal(await choice('tank').count(), 0);
  assert.deepEqual(await badges(), ['∞', '2', '2']);
  await page.screenshot({path:resolve(output, 'composition.png')});
  await choice('gueux').click();
  assert.deepEqual(await counts(), ['1 / 3', '2 / 3', '2 / 3']);
  await cell('2:4').click();
  assert.deepEqual(await badges(), ['1', '2', '2']);
  assert.ok(await choice('tank').isEnabled());
  await page.screenshot({path:resolve(output, 'available.png')});
  await choice('tank').click();
  await page.locator('.composition-save').click();
  const snapshot = () => page.evaluate(() => JSON.stringify([localStorage, sessionStorage].map(store => Object.entries(store).sort())));
  const saved = await snapshot();
  await cell('4:3').dragTo(cell('3:4'));
  await play.click();
  await page.waitForFunction(() => document.querySelector('#composition-menu [role=status]').textContent.startsWith('Dégâts infligés · ')
    && !document.querySelector('#composition-menu [role=status]').textContent.endsWith('· 0'), null, { timeout: 35000 });
  await page.screenshot({path:resolve(output, 'trial.png')});
  const practice = page.frames().find(f => f.url() === 'about:srcdoc');
  assert.ok(practice);
  const trial = await practice.evaluate(async () => {
    const { entites } = await import('/js/entities/battleRoster.js');
    const { LifeandDeath } = await import('/js/combat/vitals.js');
    const dummy = entites.find(unit => unit.side === 'B');
    const living = [];
    for (let i = 0; i < 2; i++) {
      dummy.stats.HP.current = -100;
      LifeandDeath(dummy, entites[0]);
      living.push(!dummy.isDEAD && dummy.stats.HP.current === dummy.stats.HP.max);
    }
    return { living, passive: !dummy.turnCount && !dummy.totalDamage, unitCount: entites.length,
      unsaved: entites.find(unit => unit.id === 503).position, role: entites.find(unit => unit.id === 503).role };
  });
  assert.deepEqual(trial, { living:[true,true], passive:true, unitCount:4, unsaved:'hex_44', role:'tank' });
  await play.click();
  assert.equal(await snapshot() === saved, true, 'Training must preserve the entire campaign');
  assert.equal(await cell('3:4').getAttribute('data-unit'), '503');
  await play.click();
  await page.waitForFunction(() => document.querySelector('#composition-menu [role=status]').textContent.includes('invincible'));
  const secondTrial = page.frames().find(frame => frame.url() === 'about:srcdoc');
  assert.ok(await secondTrial.evaluate(async () => {
    const { entites } = await import('/js/entities/battleRoster.js');
    const game = await import('/js/app/state.js');
    for (const unit of entites) if (unit.side === 'A') unit.stats.HP.current = 0;
    game.resolveBattleOutcome();
    return game.battleOutcome === 'defeat' && !sessionStorage.getItem('globalGameOverScreen');
  }));
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#composition-menu iframe').count(), 0);
  assert.equal(await snapshot() === saved, true);
  await page.locator('.composition-clear').click();
  assert.ok(await play.isDisabled());
  assert.deepEqual(await counts(), ['3 / 3', '3 / 3', '3 / 3']);
  await page.locator('.composition-close').click();
  await page.reload();
  await page.evaluate(async () => {
    const UI = await import('/js/ui/application.js');
    window.levelRunning = 'worldmap';
    UI.createGameContainer();
    UI.GameUi();
    document.querySelectorAll('.entitylootContainer, #black-overlay').forEach(node => node.remove());
    document.getElementById('game-windows').style.opacity = '1';
  });
  await page.locator('.composition-icon').click();
  assert.equal(await cell('4:3').getAttribute('data-unit'), '503');
  assert.equal(await cell('2:4').getAttribute('data-role'), 'tank');
  assert.deepEqual(await counts(), ['0 / 3', '2 / 3', '2 / 3']);
  await page.keyboard.press('Escape');
  const deployment = await page.evaluate(async () => {
    const S = await import('/js/storage/gameStorage.js');
    const { enrichEntityStats } = await import('/js/entities/runtime.js');
    const { entitesNest } = await import('/js/data/entityNest.js');
    const { launchLevel } = await import('/js/app/stages.js');
    const enemy = enrichEntityStats({ ...structuredClone(entitesNest.find(unit => unit.serial === 2)), id: 901, side: 'B', level: 1 });
    S.saveToLocalStorage('ArmyB', { armies: { ArmyB_trainingtest: { entities: [enemy], ArmyB_id: 'ArmyB_trainingtest' } } });
    S.saveToLocalStorage('GameStages', { stages: [{ id: 'trainingtest', biome_serial: 'prison', difficulty: 1, level_type: 'scripted' }] });
    window.currentStageId = 'trainingtest';
    window.levelRunning = 'scripted';
    const loaded = await launchLevel({ biome: 'prison', difficulty: 1, levelId: 'trainingtest' });
    if (!loaded) throw Error('Level not loaded');
    const { entites } = await import('/js/entities/battleRoster.js');
    const { setupBoard } = await import('/js/board/controller.js');
    function inspect() {
      const tiles = document.querySelectorAll('#hexGrid .SideA');
      const result = entites.filter(unit => unit.side === 'A').map(unit => {
        const node = document.getElementById('Box_Entite_' + unit.id).closest('.hex');
        return [unit.id, node.dataset.coordinate, node.dataset.role, unit.role, node.classList.contains('SideA')];
      });
      return { result, count: tiles.length, tanks: document.querySelectorAll('#hexGrid .SideA.tank-role').length };
    }
    const small = inspect();
    const boards = [];
    for (const size of [11, 26, 11]) {
      for (const unit of entites) if (unit.side === 'A') unit.position = 'hex_1';
      setupBoard(size);
      boards.push(inspect());
    }
    const { commitEntityPlacements } = await import('/js/board/placement.js');
    const { planEntityPlacements } = await import('/js/board/occupancy.js');
    const { updateBattleState } = await import('/js/combat/battleState.js');
    const game = await import('/js/app/state.js');
    const entity = entites.find(unit => unit.id === 501);
    const hex = document.querySelector('#hexGrid .SideA[data-coordinate="A6"]');
    if (!commitEntityPlacements(planEntityPlacements([{ entity, hex }]))) throw Error('Move failed');
    updateBattleState({ battleOutcome:'victory', gameOver:true, gameStarted:false });
    game.startGame();
    const nextFight = inspect();
    game.StopGame();
    return [small, ...boards, nextFight];
  });
  console.log(JSON.stringify(deployment));
  assert.deepEqual(deployment.map(board => board.count), [20, 30, 42, 30, 30]);
  for (const { result, tanks } of deployment) {
    assert.equal(tanks, 3);
    assert.ok(result.every(row => row[4]));
    assert.equal(new Set(result.map(row => row[1])).size, 5);
    for (const [id, role] of [[501, 'tank'], [502, 'mage'], [503, 'fantassin']]) {
      const row = result.find(entry => entry[0] === id);
      assert.equal(row[2], role);
      assert.equal(row[3], role);
    }
  }
  for (const index of [1,3,4]) {
    const coordinates = Object.fromEntries(deployment[index].result.map(([id, coord]) => [id, coord]));
    assert.equal(coordinates[501], 'E3');
    assert.equal(coordinates[502], 'D2');
    assert.equal(coordinates[503], 'D5');
  }
  await page.close();

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await setup(mobile);
  assert.equal(await mobile.locator('#game-shell').getAttribute('data-rotated'), 'true');
  await mobile.locator('[data-cell="5:0"]').tap();
  assert.deepEqual(await mobile.locator('.composition-choices button span').allTextContents(), ['3', '3', '3']);
  await mobile.locator('.composition-choices [data-role="mage"]').tap();
  assert.equal(await mobile.locator('[data-count="mage"] b').textContent(), '2 / 3');
  const finger = await mobile.context().newCDPSession(mobile);
  const start = await mobile.locator('.composition-army [data-unit="501"] .codex-entity-sprite-container').boundingBox();
  const end = await mobile.locator('[data-cell="5:0"]').boundingBox();
  for (const [type, box] of [['touchStart', start], ['touchMove', end], ['touchEnd', null]]) {
    await finger.send('Input.dispatchTouchEvent', { type, touchPoints: box ? [{ x:box.x + box.width/2, y:box.y + box.height/2 }] : [] });
  }
  assert.equal(await mobile.locator('[data-cell="5:0"]').getAttribute('data-unit'), '501');
  assert.equal(await mobile.locator('[data-cell="5:0"]').getAttribute('data-role'), 'mage');
  await mobile.screenshot({path:resolve(output, 'portrait.png')});
  assert.ok(await mobile.locator('#game-version').isVisible());
  assert.deepEqual(errors, []);
  console.log('PASS Composition, isolated combat, formation deployment and portrait touch drag');
} finally {
  await browser.close();
  server.close();
}
