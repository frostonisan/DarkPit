import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { resolve, relative } from 'node:path';
import { entitesNest } from '../docs/js/data/entityNest.js';
import { alphaDefaults } from '../docs/js/rendering/alphaAppearance.js';

const root = resolve('docs'), browser = await chromium.launch({channel: 'chrome', headless: true});
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(10000);
  const sangogne = '/media/entites/sangogne-viperine/';
  let outage = false;
  let failPortrait = false;
  await page.route('**/*', async route => {
    const url = new URL(route.request().url()), path = resolve(root, '.' + decodeURIComponent(url.pathname));
    if (url.host !== 'darkpit.test' || relative(root,path).startsWith('..')) return route.abort();
    if ((url.pathname === sangogne + 'sprite.png' && (outage === 'persistent' || (outage && !url.search)))
        || (url.pathname === sangogne + 'portrait.jpg' && failPortrait && !url.search)) {
      return route.fulfill({ status: 503, body: '' });
    }
    await route.fulfill({ path });
  });
  const site = 'https://darkpit.test/';
  await page.goto(site + 'index-21.html');
  await page.waitForSelector('#alpha.alpha-form');
  const species = [...new Set(entitesNest.map(t => t.class))];
  assert.equal(await page.locator('#portraits button').count(), species.length);
  for (const key of species) {
    await page.selectOption('#species',key);
    await page.waitForSelector('.stage[aria-busy=false] #variant');
    for (const id of ['#original', '#variant']) {
      assert.ok(await page.locator(id).evaluate((img, key) =>
        img.complete && img.naturalWidth > 0 && img.currentSrc.includes('/' + key + '/'), key), id + ' ' + key);
    }
    await page.evaluate(() => Promise.all([...document.images].map(img => img.decode())));
  }
  // Repartir sans les sprites déjà décodés pour tester une panne du premier chargement.
  await page.reload();
  await page.waitForSelector('.stage[aria-busy=false] #variant');
  assert.equal(await page.inputValue('#species'),'torche-noire');
  for (const type of ['none','sparks','shards','orbs','runes']) {
    await page.click('[data-mode=' + type + ']');
    assert.equal(await page.locator('.alpha-aura i').count(), type === 'none' ? 0 : alphaDefaults.count);
  }
  await page.click('#pause');
  assert.equal(await page.locator('.alpha-aura i').first().evaluate(n => getComputedStyle(n).animationPlayState), 'paused');
  await page.click('#pause');
  await page.locator('#blend').press('Home');
  await page.locator('#count').press('End');
  await page.locator('#size').press('End');
  assert.equal(await page.locator('feComposite').getAttribute('k3'), '1');
  await page.locator('#blend').press('End');
  await page.click('[aria-label="Améthyste"]');
  const controls = () => page.evaluate(() => ({
    ...Object.fromEntries([...document.querySelectorAll('aside input')].map(input => [input.id, input.value])),
    particles: document.querySelector('[data-mode][aria-pressed=true]').dataset.mode
  }));
  const base = await controls();
  await page.click('#next');
  assert.deepEqual(await controls(), base);
  await page.click('#previous');
  assert.deepEqual(await controls(), base);
  outage = 'transient';
  await page.selectOption('#species','sangogne-viperine');
  await page.waitForSelector('.stage[aria-busy=false] #variant');
  for (const id of ['#original', '#variant']) {
    assert.ok(await page.locator(id).evaluate(img => img.naturalWidth > 0 && img.src.includes('retry=')));
  }
  assert.deepEqual(await controls(), base);
  await page.click('#portraits button[title="Torche Noire"]');
  assert.equal(await page.inputValue('#species'),'torche-noire');
  assert.deepEqual(await controls(), base);
  await page.click('#save');
  await page.click('#next');
  assert.deepEqual(await controls(), base);
  assert.ok(await page.isDisabled('#load'));
  await page.locator('#hue').press('Home');
  const second = await controls();
  assert.notDeepEqual(second, base);
  await page.click('#save');
  await page.click('#previous');
  assert.deepEqual(await controls(), second);
  await page.click('#load');
  assert.deepEqual(await controls(), base);
  failPortrait = true;
  await page.reload();
  await page.waitForFunction(() => [...document.querySelectorAll('#portraits img')].some(
    img => img.src.includes('sangogne-viperine/portrait.jpg?retry=') && img.naturalWidth > 0));
  failPortrait = false;
  assert.deepEqual(await controls(), base);
  await page.click('#next');
  assert.deepEqual(await controls(), base);
  await page.click('#load');
  assert.deepEqual(await controls(), second);
  await page.click('#previous');
  const download = page.waitForEvent('download');
  await page.click('#export');
  const exported = JSON.parse(await readFile(await (await download).path(), 'utf8'));
  assert.equal(Object.keys(exported).length, species.length);
  assert.equal(exported['torche-noire'].particles,'runes');
  assert.equal(exported['torche-noire'].count,32);
  assert.deepEqual(exported['jeune-salamandron'],alphaDefaults);
  assert.deepEqual(exported['sangogne-viperine'],alphaDefaults);
  outage = 'persistent';
  await page.selectOption('#species','sangogne-viperine');
  await page.waitForSelector('#retry');
  outage = false;
  await page.click('#retry');
  await page.waitForSelector('.stage[aria-busy=false] #variant');
  assert.ok(await page.locator('#original').evaluate(img => img.naturalWidth > 0));
  assert.deepEqual(await controls(), second);
  await page.evaluate(() => {
    const select = document.querySelector('#species');
    for (const key of ['mimic','sangogne-viperine','mimic','torche-noire']) {
      select.value = key;
      select.dispatchEvent(new Event('change'));
    }
  });
  await page.waitForSelector('.stage[aria-busy=false] #variant');
  assert.ok(await page.locator('#variant').evaluate(img =>
    img.complete && img.currentSrc.endsWith('/torche-noire/sprite.png')));
  await page.click('#reset');
  await page.click('#next');
  assert.equal(await page.inputValue('#size'),String(alphaDefaults.size));
  await page.click('#previous');
  assert.equal(await page.inputValue('#size'),String(alphaDefaults.size));
  await page.selectOption('#species','sangogne-viperine');
  await page.click('[data-mode=smoke]');
  const wisps = page.locator('.alpha-aura[data-particles=smoke] i');
  assert.equal(await wisps.count(),4);
  assert.equal(await page.inputValue('#count'),'4');
  assert.equal(await wisps.first().evaluate(n => getComputedStyle(n).animationName),'alpha-smoke');
  assert.match(await wisps.first().evaluate(n => getComputedStyle(n,'::after').maskImage),/alpha-smoke\.svg/);
  await page.click('#pause');
  assert.ok(await wisps.evaluateAll(nodes => nodes.every(n => getComputedStyle(n).animationPlayState === 'paused')));
  // À l’intensité de départ, une volute de chaque côté reste lisible sur tout le cycle.
  assert.ok(await wisps.evaluateAll(nodes => {
    const opacity = Number(getComputedStyle(nodes[0].parentElement).opacity);
    for (let t = 0; t < 4800; t += 50) {
      const strongest = [0, 0];
      for (const n of nodes) {
        n.getAnimations()[0].currentTime = t;
        const side = parseFloat(n.style.left) < 50 ? 0 : 1;
        strongest[side] = Math.max(strongest[side], Number(getComputedStyle(n).opacity) * opacity);
      }
      if (Math.min(...strongest) < .5) return false;
    }
    return true;
  }));
  await page.click('#pause');
  await page.click('[data-mode=orbs]');
  assert.equal(await page.locator('.alpha-aura i').count(), alphaDefaults.count);
  assert.equal(await page.locator('.alpha-aura i').first().evaluate(n => getComputedStyle(n).animationName),'alpha-rise');
  await page.click('[data-mode=smoke]');
  assert.equal(await wisps.count(),4);
  await page.locator('#count').press('Home');
  assert.equal(await wisps.count(),0);
  await page.locator('#count').press('End');
  assert.equal(await wisps.count(),8);
  await page.locator('#glow').press('Home');
  assert.equal(await wisps.count(),0);
  await page.locator('#glow').press('End');
  await page.click('#save');
  await page.reload();
  await page.selectOption('#species','sangogne-viperine');
  await page.click('#load');
  assert.equal(await wisps.count(),8);
  await page.click('#next');
  assert.equal(await wisps.count(),8);
  for (const [width,height] of [[390,844],[844,390],[1366,768]]) {
    await page.setViewportSize({width,height});
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.ok(await page.locator('#modes button').evaluateAll(buttons => buttons.every(b => b.scrollWidth <= b.clientWidth)));
    assert.ok(await page.evaluate(() => document.querySelector('#variant').getBoundingClientRect().width > 100));
  }
  await page.goto(site + 'index.html');
  await page.evaluate(async () => {
    const S = await import("/js/storage/gameStorage.js");
    const E = await import("/js/entities/runtime.js");
    const A = await import("/js/debug/admin.js");
    S.setAdminMode(true);
    window.levelRunning = 'admin'; window.currentStageId = 'admin-actions';
    S.setCurrentLevel('admin-actions');
    (await import("/js/storage/sessionStorage.js")).beginAdminSession();
    S.saveToLocalStorage('GameStages', { stages: [{ id: 'admin-actions', level_type: 'admin' }] });
    S.saveToLocalStorage('selectedArmyA', []); S.saveToLocalStorage('ArmyB', { armies: {} });
    S.saveToLocalStorage('equippedItems', []);
    E.entites.length = 0;
    document.body.innerHTML = '<div id="game-shell"><div id="game-container"><div class="Game-UI"></div><div class="AllEntitiesHud"></div><div id="hexGrid" class="hex-grid"></div></div></div>';
    const grid = document.getElementById('hexGrid');
    grid.style.cssText = 'position:fixed;left:500px;top:160px;display:grid;grid-template-columns:repeat(5,120px);gap:10px;transform:none;';
    for (let i = 1; i <= 15; i++) {
      const hex = document.createElement('div'); hex.id = `hex_${i}`;
      Object.assign(hex.dataset, { position: hex.id, row: Math.floor((i - 1) / 5), col: (i - 1) % 5, side: i < 9 ? 'A' : 'B' });
      hex.className = `hex Side${hex.dataset.side}`;
      delete hex.dataset.side;
      hex.style.cssText = 'width:120px;height:120px;position:relative;transform:none;background:#20252a;';
      hex.appendChild(Object.assign(document.createElement('div'), { className: 'socle' }));
      grid.appendChild(hex);
    }
    A.initializeAdminLevel(E.entitesNestUp);
  });
  await page.locator('[aria-label="Stats Torche Noire"]').click();
  const level = page.locator('.admin-level-editor-row');
  await level.locator('[aria-label=Niveau]').fill('50');
  const simulator = page.locator('.admin-wild-simulation');
  await simulator.locator('summary').click();
  await simulator.locator('input').fill('5');
  await simulator.locator('button').click();
  await simulator.getByText('5 individus au niveau 50', {exact:false}).waitFor();
  assert.match(await simulator.innerText(),/Hidden Power/);
  assert.equal(await page.locator('.entite-box').count(),0);
  await simulator.locator('summary').click();
  await level.locator('.admin-wild-alpha input').check();
  await level.locator('.admin-wild-button').click();
  await page.waitForSelector('[data-alpha=true] .alpha-aura i', {state:'attached'});
  await page.waitForFunction(() => !document.querySelector('.admin-wild-button').disabled);
  const state = await page.evaluate(async () => {
    const { entites } = await import('/js/entities/runtime.js');
    const e = entites[0], row = document.querySelector('.admin-level-editor-row');
    const host = document.querySelector('.sprite.alpha-form');
    const aura = host.querySelector('.alpha-aura');
    const before = [e.level.current, e.isAlpha, e.serial, e.attacks.length, e.wild.target];
    const appearance = [getComputedStyle(host).scale, aura.dataset.particles, aura.childElementCount,
      getComputedStyle(aura).pointerEvents, getComputedStyle(host.querySelector('canvas')).filter];
    (await import('/js/rendering/entities.js')).stabilizeDeadEntityVisual(e);
    return { before, appearance, overflow:row.scrollWidth - row.clientWidth, dead:getComputedStyle(aura).display };
  });
  assert.deepEqual(state.before.slice(0,3), [50,true,10]);
  assert.ok(state.before[3] >= 3 && state.before[4]);
  assert.deepEqual(state.appearance.slice(0,4),['1.25','runes',32,'none']);
  assert.match(state.appearance[4],/alpha-tint/);
  assert.equal(state.dead,'none');
  assert.equal(state.overflow,0);
  await page.getByText('< Retour entités',{exact:true}).click();
  await page.locator('[aria-label="Stats Sangogne vipérine"]').click();
  await level.locator('.admin-wild-alpha input').check();
  await level.locator('.admin-wild-button').click();
  await page.waitForSelector('[data-alpha=true] .alpha-aura[data-particles=smoke] i',{state:'attached'});
  assert.equal(await wisps.count(),8);
  assert.equal(await wisps.first().evaluate(n => getComputedStyle(n.parentElement).pointerEvents),'none');
  await page.waitForFunction(() => !document.querySelector('.admin-wild-button').disabled);
  const campaign = await page.evaluate(async () => {
    const { selectRandomEntitiesForSideB } = await import('/js/entities/armies.js');
    const { entitesNestUp } = await import('/js/entities/catalog.js');
    const { difficultyFor } = await import('/js/worldmap/campaign.js');
    const S = await import('/js/storage/gameStorage.js');
    const { displayShopItems } = await import('/js/items/itemManager.js');
    const before = JSON.stringify(entitesNestUp);
    const biomes = ['lande','village','prison','grotte','forest','marecage','zelen','desert','glacier','magma','citadelle','throne'];
    const stages = biomes.map(biome_serial => ({id:'test-' + biome_serial, biome_serial, level_type:'randomized'}));
    S.saveToLocalStorage('GameStages', {stages});
    const results = [];
    for (const stage of stages) {
      window.currentStageId = stage.id;
      const { totalpoints, moyennepower, maxutilisation, variation, difficulte, lord } =
        difficultyFor({combat:stage.biome_serial, bonus:0});
      const draw = () => selectRandomEntitiesForSideB(entitesNestUp,totalpoints,moyennepower,
        maxutilisation,variation,difficulte,lord);
      const units = draw();
      const describe = army => JSON.stringify(army.map(e => [e.id,e.wild,e.isAlpha,e.level,e.baseStats,e.attacks]));
      if (!units.length || !units.every(e => e.spawn.includes('battle') && e.biome[stage.biome_serial] && e.wild?.target)
          || describe(units) !== describe(draw())) throw new Error('Invalid encounter ' + stage.biome_serial);
      results.push(units.length);
    }
    S.setAdminMode(false);
    const shop = document.createElement('div');
    displayShopItems(shop);
    const offers = [...shop.querySelectorAll('.item-wrapper')].map(wrapper => wrapper._shopEntity).filter(Boolean);
    return {results, unmodified:before === JSON.stringify(entitesNestUp),
      shop:offers.length > 0 && offers.every(e => e.spawn.includes('shop') && e.type === 'sbire')};
  });
  assert.equal(campaign.results.length,12);
  assert.ok(campaign.unmodified && campaign.shop);
  assert.deepEqual(errors,[]);
  console.log('PASS: all species, retries, shared controls, saved smoke, particles, export, responsive, wild admin spawn and death.');
} finally { await browser.close(); }
