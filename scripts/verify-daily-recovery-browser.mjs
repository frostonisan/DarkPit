import assert from 'node:assert/strict';
import { resolve, relative } from 'node:path';
import { chromium } from 'playwright';

const root = resolve('docs');
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    const path = resolve(root, '.' + decodeURIComponent(url.pathname));
    if (url.host !== 'darkpit.test' || relative(root, path).startsWith('..')) return route.abort();
    await route.fulfill({ path }).catch(() => route.fulfill({ status: 404 }));
  });
  await page.goto('https://darkpit.test/index.html');
  await page.locator('#game-container').waitFor({ state: 'attached' });
  const result = await page.evaluate(async () => {
    const { nextDay, QuitCurrentLevel } = await import('/js/app/stages.js');
    const { saveToLocalStorage, loadFromLocalStorage } = await import('/js/storage/valueStorage.js');
    const { saveArmyComposition, getOrCreateWorldMapID } = await import('/js/storage/gameSession.js');
    const { readStages, writeStages, resolveArrival } = await import('/js/worldmap/campaign.js');
    const { entites, enrichEntityStats } = await import('/js/entities/runtime.js');
    const { consumeEntityArmor } = await import('/js/items/armor.js');
    const { consumeRechargeableLife, getLifeSlots,
      syncEntityResourceStocks, applyResourceStocksToEquippedItems } = await import('/js/items/resourceStocks.js');
    const { fledEntities } = await import('/js/combat/orderState.js');
    const { updateBattleState } = await import('/js/combat/battleState.js');
    const unit = (id, hp, rate = 5, max = 100, side = 'A') => {
      const entity = enrichEntityStats({ id, name: 'Recovery ' + id, type: 'sbire', side, level: 1,
        baseStats: { HP: max, dayHpRegen: rate, shift: 10, robustness: 10, extraLife: 1, eternalLife: 1 },
        attacks: ['autoAttack'] });
      entity.stats.HP.current = hp;
      entity.stats.shift.current = 1;
      entity.isDEAD = !hp;
      entity.statut = [hp ? 'alive' : 'dead'];
      consumeEntityArmor(entity, entity.stats.armor.max);
      consumeRechargeableLife(entity, 'extraLife');
      consumeRechargeableLife(entity, 'eternalLife');
      return entity;
    };
    const readArmy = () => loadFromLocalStorage('selectedArmyA', []);
    const resources = e => [e.stats.HP.current, e.stats.armor.current, e.stats.shift.current,
      getLifeSlots(e, 'extraLife')[0].slot.currentRegen, e.stats.eternalLife.current];
    const enemy = () => loadFromLocalStorage('ArmyB').armies.other.entities[0];
    const arrival = (point, won) => {
      const data = readStages();
      const stage = data.stages.find(entry => String(entry.id) === data.campaign.ids[point]);
      window.currentStageId = String(stage.id);
      stage.victory = won;
      data.campaign.light = 0;
      data.campaign.pending = { point, replay: false, refuge: false };
      writeStages(data);
    };
    getOrCreateWorldMapID();
    const team = [unit(990001, 10), unit(990002, 10), unit(990003, 9, 3, 40),
      unit(990004, 0), unit(990005, 99), unit(990006, 10)];
    const wearer = team[2];
    const charm = { serial: 'i51', itemId: 'i-life', equippedId: 'ei-life', equippedTo: wearer.id,
      itemType: ['stuff'], Stuffeffets: [{ type: 'stat-buff', stat: 'extraLife', value: 1, rechargeDays: 6 }] };
    wearer.stuff = { slot1: [charm.equippedId] };
    syncEntityResourceStocks(wearer, [charm]);
    consumeRechargeableLife(wearer, 'extraLife');
    saveToLocalStorage('equippedItems', applyResourceStocksToEquippedItems(wearer, [charm]));
    const gearProgress = () => loadFromLocalStorage('equippedItems')[0].resourceStocks.extraLife.regen['001'].currentRegen;
    saveArmyComposition({ name: 'Repos', lordId: 990001, positions: { 990001: '1:2', 990006: '3:2' }, roles: {} });
    saveToLocalStorage('selectedArmyA', team);
    saveToLocalStorage('ArmyB', { armies: { other: { entities: [unit(990007, 10, 5, 100, 'B')] } } });
    entites.splice(0, entites.length, team[0]);
    const before = resources(team[1]);
    arrival(2, false);
    const day = resolveArrival(window.currentStageId, true);
    nextDay(1, { animate: false, ...day });
    const fogGear = gearProgress();
    const fog = resources(readArmy()[1]);
    const opponent = resources(enemy());
    const liveShift = team[0].stats.shift.current;
    arrival(1, true);
    window.levelRunning = 'scripted';
    team[5].hasFled = true;
    fledEntities.push(team[5]);
    updateBattleState({ battleOutcome: 'victory' });
    QuitCurrentLevel();
    const after = readArmy();
    return { before, fog, fogGear, clearGear: gearProgress(), opponent, liveShift, rested: resources(after[1]),
      hp: after.map(u => u.stats.HP.current), recovered: after.map(u => u.combatDetails.dailyHpRecovered) };
  });
  assert.deepEqual(result.before, [10, 0, 1, 0, 0]);
  assert.deepEqual(result.fog, result.before, 'Fog preserves remaining allied resources');
  assert.deepEqual([result.fogGear, result.clearGear], [0, 1], 'Equipped lives pause and resume at normal speed');
  assert.equal(result.liveShift, result.before[2]);
  assert.equal(result.opponent[0], 15);
  assert.ok(result.opponent[1] > 0 && result.opponent[2] > result.before[2]);
  assert.deepEqual(result.opponent.slice(3), [1, 1]);
  assert.deepEqual(result.hp, [15, 35, 24, 0, 100, 15],
    'Victory clears fog before healing, including the manual example and an escaped ally');
  assert.deepEqual(result.recovered, [5, 25, 15, 0, 1, 5], 'Career records count only recovered HP');
  assert.deepEqual(result.rested.slice(1), result.opponent.slice(1), 'Only HP benefit from rest, with no catch-up for fog');
  await page.waitForFunction(() => window.levelRunning === 'worldmap' && !window.__QUIT_LEVEL_LOCK__);
  const visible = await page.evaluate(() => window.selectedArmyA.map(e => e.stats.HP.current));
  assert.deepEqual(visible, result.hp, 'World map army stays in sync after combat');
  await page.reload();
  const resolveRetry = async outcome => {
    const { QuitCurrentLevel } = await import('/js/app/stages.js');
    const { entites } = await import('/js/entities/battleRoster.js');
    const { fledEntities } = await import('/js/combat/orderState.js');
    const { loadFromLocalStorage } = await import('/js/storage/valueStorage.js');
    const { readStages, writeStages, resolveArrival } = await import('/js/worldmap/campaign.js');
    const { updateBattleState } = await import('/js/combat/battleState.js');
    const data = readStages();
    const stage = data.stages.find(s => s.id === data.campaign.ids[2]);
    const previous = stage.statut;
    const read = () => {
      const army = loadFromLocalStorage('selectedArmyA');
      return { day: Number(localStorage.getItem('gameDay')), hp: army.map(u => u.stats.HP.current),
        extra: army[1].extraLifeRegen, lifetime: army[1].combatDetails.lifetime,
        enemy: loadFromLocalStorage('ArmyB').armies.other.entities[0].stats.HP.current };
    };
    const before = read();
    window.currentStageId = stage.id;
    window.levelRunning = 'scripted';
    data.campaign.pending = { point: 2, replay: Boolean(stage.victory), refuge: false };
    const unit = loadFromLocalStorage('selectedArmyA')[0];
    entites.splice(0, entites.length);
    if (outcome === 'escape') {
      data.campaign.light = 1;
      unit.hasFled = true;
      fledEntities.push(unit);
    } else if (outcome === 'victory') {
      entites.push(unit);
      stage.victory = true;
      stage.statut = 'finished';
    }
    writeStages(data);
    updateBattleState({ battleOutcome: outcome });
    QuitCurrentLevel();
    return { previous, before, after: read(), here: readStages().campaign.here,
      duplicate: resolveArrival(stage.id, true) };
  };
  const retry = async outcome => {
    const result = await page.evaluate(resolveRetry, outcome);
    await page.waitForFunction(() => window.levelRunning === 'worldmap' && !window.__QUIT_LEVEL_LOCK__);
    assert.equal(result.duplicate, null, 'Resolving the same arrival twice cannot spend a day');
    return result;
  };
  const escape = await retry('escape');
  assert.equal(escape.previous, 'visited');
  assert.equal(escape.before.day, 3);
  assert.deepEqual(escape.before.hp, result.hp);
  assert.equal(escape.before.enemy, 20);
  assert.equal(escape.here, 1, 'Escaping leaves the stage unconquered');
  assert.equal(escape.after.day, 4, 'Escaping again costs one day on return');
  assert.equal(escape.after.enemy, 25);
  assert.deepEqual(escape.after.hp, result.hp, 'The retreat into fog suspends allied HP recovery');
  assert.equal(escape.after.lifetime.daysAlive, escape.before.lifetime.daysAlive + 1);
  await page.reload();
  const win = await retry('victory');
  assert.equal(win.previous, 'visited');
  assert.equal(win.here, 2);
  assert.equal(win.after.day, 5, 'Winning a retry costs one more day');
  assert.equal(win.after.enemy, 30);
  assert.deepEqual(win.after.hp, [20, 60, 39, 0, 100, 40], 'Victory clears fog before the new daily recovery');
  const visit = await retry(null);
  assert.equal(visit.previous, 'finished');
  assert.deepEqual(visit.after, win.after, 'Returning to a conquered stage costs nothing');
  assert.deepEqual(errors, []);
  console.log('PASS daily recovery, rest, retreat, fog, victory, retry and reload');
} finally {
  await browser.close();
}
