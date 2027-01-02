import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { resolve, relative } from 'node:path';
import { entitesNest } from '../docs/js/data/entityNest.js';
import { alphaDefaults, normalizeAlphaAppearance, DEFAULT_PARTICLE_COUNT } from '../docs/js/rendering/alphaAppearance.js';

assert.equal(normalizeAlphaAppearance({ particles:'fireflies' }).count,4);
assert.equal(normalizeAlphaAppearance({ particles:'fireflies-mythic', count:123 }).count,8);
const tuningKeys = ['fireflySize','fireflySpeed','fireflyDistance'];
const tuning = value => tuningKeys.map(key => value[key]);
const flightDefaults = ['25','90','57'];
assert.deepEqual(normalizeAlphaAppearance(),alphaDefaults);
assert.deepEqual(tuning(normalizeAlphaAppearance({particles:'fireflies'})),flightDefaults.map(Number));
assert.deepEqual(tuning(normalizeAlphaAppearance({fireflySize:-1,fireflySpeed:999,fireflyDistance:500})),[25,300,160]);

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
  // Échantillon de LuciolesShiny à phase nulle, sur un sprite de 100 × 80.
  const sample = await page.evaluate(async () => {
    const { LuciolesShiny } = await import('/js/rendering/alphaFireflies.js');
    const effect = new LuciolesShiny(1);
    const [fly] = effect.lucioles;
    Object.assign(fly, { phase:0, vitesse:1, taille:1 });
    const ctx = document.createElement('canvas').getContext('2d');
    const draw = t => effect.draw(ctx,150,90,100,80,t,{hues:[42], strength:1});
    draw(0);
    draw(100);
    const position = [fly.x, fly.y];
    for (let t = 101; t <= 300; t++) draw(t);
    const trail = fly.trace.map(point => point.time);
    draw(551);
    return { position, trail, afterDelay:fly.trace.map(point => point.time) };
  });
  assert.ok(Math.abs(sample.position[0] - 258.431636) < .000001);
  assert.ok(Math.abs(sample.position[1] - 132.452493) < .000001);
  assert.deepEqual(sample.trail,[125,150,175,200,225,250,275,300]);
  assert.deepEqual(sample.afterDelay,[551]);
  // Mesurer la lumière peinte après projection, indépendamment de la taille du canvas.
  const calibration = await page.evaluate(async () => {
    const { LuciolesShiny } = await import('/js/rendering/alphaFireflies.js');
    const effect = new LuciolesShiny(1);
    const [fly] = effect.lucioles;
    Object.assign(fly, { phase:0, vitesse:1, taille:1 });
    const canvas = document.createElement('canvas');
    canvas.width = 500;
    canvas.height = 300;
    const ctx = canvas.getContext('2d',{willReadFrequently:true});
    const draw = (t, options) => {
      ctx.clearRect(0,0,500,300);
      effect.draw(ctx,150,50,200,200,t,{hues:[42], strength:1, ...options});
    };
    const measure = options => {
      draw(0,options);
      const pixels = ctx.getImageData(0,150,500,1).data;
      const lit = [];
      for (let x=0;x<500;x++) if (pixels[4*x+3] > 15) lit.push(x);
      return { radius:(lit[0] + lit.at(-1) + 1)/2 - 250, width:lit.length };
    };
    const sizes = [measure({}), measure({scale:2}), measure({distance:1.5})];
    draw(100,{speed:2});
    const moving = [fly.x,fly.y];
    draw(500,{speed:0});
    const stopped = [fly.x,fly.y];
    draw(600,{speed:.5});
    return { sizes, moving, stopped, flightTime:effect.flightTime };
  });
  const [normal, bigger, farther] = calibration.sizes;
  assert.equal(bigger.radius,normal.radius);
  assert.ok(Math.abs(bigger.width - 2*normal.width) <= 2);
  assert.equal(farther.radius,normal.radius*1.5);
  assert.equal(farther.width,normal.width);
  assert.deepEqual(calibration.stopped,calibration.moving);
  assert.equal(calibration.flightTime,250);
  const species = [...new Set(entitesNest.map(t => t.class))];
  assert.equal(await page.locator('#portraits button').count(), species.length);
  // Réglage initial demandé aussi pour les espèces déjà calibrées, une seule fois.
  const stored = Object.fromEntries(species.map((key,i) => [key, {
    ...alphaDefaults, size:110, hue:i+12, color:i%2 ? '#fbb441' : '#654321', glow:50,
    particles:i%2 ? 'smoke':'orbs', count:12, fireflySize:130, fireflySpeed:35, fireflyDistance:115
  }]));
  await page.evaluate(async stored => {
    const { ALPHA_PALETTES } = await import('/js/rendering/alphaAppearance.js');
    (await import('/js/storage/valueStorage.js')).saveToLocalStorage(ALPHA_PALETTES,stored);
  },stored);
  await page.reload();
  await page.waitForSelector('.stage[aria-busy=false] #variant');
  const actual = await page.evaluate(async () => {
    const { ALPHA_PALETTES } = await import('/js/rendering/alphaAppearance.js');
    return (await import('/js/storage/valueStorage.js')).loadFromLocalStorage(ALPHA_PALETTES);
  });
  for (const key of species) assert.deepEqual(actual[key], {
    ...stored[key], particles:'fireflies-custom', count:5, fireflySize:25, fireflySpeed:90, fireflyDistance:57
  });
  // Reprendre la suite dans un atelier vierge du profil Playwright.
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('.stage[aria-busy=false] #variant');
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
  const controls = () => page.evaluate(() => ({
    ...Object.fromEntries([...document.querySelectorAll('aside input')].map(input => [input.id, input.value])),
    particles: document.querySelector('[data-mode][aria-pressed=true]').dataset.mode,
    palette: document.getElementById('firefly-palette').value
  }));
  const defaults = await controls();
  assert.ok(await page.isVisible('#fireflySize'));
  assert.equal(defaults.particles,'fireflies');
  assert.equal(defaults.palette,'fireflies-custom');
  assert.equal(defaults.count,'5');
  assert.deepEqual(tuning(defaults),flightDefaults);
  for (const type of ['none','sparks','shards','orbs','runes']) {
    await page.click('[data-mode=' + type + ']');
    assert.equal(await page.locator('.alpha-aura i').count(), type === 'none' ? 0 : DEFAULT_PARTICLE_COUNT);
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
  const base = await controls();
  await page.click('#next');
  assert.deepEqual(await controls(), defaults);
  await page.click('#previous');
  assert.deepEqual(await controls(), base);
  outage = 'transient';
  await page.selectOption('#species','sangogne-viperine');
  await page.waitForSelector('.stage[aria-busy=false] #variant');
  for (const id of ['#original', '#variant']) {
    assert.ok(await page.locator(id).evaluate(img => img.naturalWidth > 0 && img.src.includes('retry=')));
  }
  assert.deepEqual(await controls(), defaults);
  await page.click('#portraits button[title="Torche Noire"]');
  assert.equal(await page.inputValue('#species'),'torche-noire');
  assert.deepEqual(await controls(), base);
  await page.click('#save');
  await page.click('#next');
  assert.deepEqual(await controls(), defaults);
  assert.ok(await page.isDisabled('#load'));
  await page.locator('#hue').press('Home');
  const second = await controls();
  assert.notDeepEqual(second, base);
  await page.click('#save');
  await page.click('#previous');
  assert.deepEqual(await controls(), base);
  await page.click('#reset');
  assert.deepEqual(await controls(), defaults);
  await page.click('#load');
  assert.deepEqual(await controls(), base);
  failPortrait = true;
  await page.reload();
  await page.waitForFunction(() => [...document.querySelectorAll('#portraits img')].some(
    img => img.src.includes('sangogne-viperine/portrait.jpg?retry=') && img.naturalWidth > 0));
  failPortrait = false;
  assert.deepEqual(await controls(), base);
  await page.click('#next');
  assert.deepEqual(await controls(), second);
  await page.click('#load');
  assert.deepEqual(await controls(), second);
  await page.click('#previous');
  const download = page.waitForEvent('download');
  await page.click('#export');
  const exportPath = await (await download).path();
  const exported = JSON.parse(await readFile(exportPath, 'utf8'));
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
  assert.deepEqual(await controls(), defaults);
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
  assert.deepEqual(await controls(), second);
  await page.click('#previous');
  assert.deepEqual(await controls(), defaults);
  const upload = async data => {
    const chooser = page.waitForEvent('filechooser');
    await page.click('#import');
    await (await chooser).setFiles(typeof data === 'string' ? data : {
      name:'apparences-alpha.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(data))
    });
  };
  await upload(exportPath);
  await page.click('#import-dialog [value=cancel]');
  assert.deepEqual(await controls(), defaults);
  await upload(exportPath);
  await page.click('#apply-import');
  await page.waitForFunction(() => document.getElementById('status').textContent.includes('importées'));
  assert.deepEqual(await controls(), base);
  await upload({'torche-noire':alphaDefaults, mimic:{...alphaDefaults, count:-1}});
  await page.waitForSelector('#status[data-kind=error]');
  assert.deepEqual(await controls(), base);
  assert.ok(!await page.isVisible('#import-dialog'));
  await upload({mimic:{...alphaDefaults, fireflySpeed:301}});
  await page.waitForSelector('#status[data-kind=error]');
  assert.ok(!await page.isVisible('#import-dialog'));
  await upload({mimic:{...alphaDefaults, size:121}, unknown:alphaDefaults});
  await page.click('#apply-import');
  await page.waitForFunction(() => document.getElementById('status').textContent.includes('importée'));
  assert.deepEqual(await controls(), base);
  await page.reload();
  await page.selectOption('#species','mimic');
  assert.equal(await page.inputValue('#size'),'121');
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
  assert.equal(await page.locator('.alpha-aura i').count(), DEFAULT_PARTICLE_COUNT);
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
  assert.equal(await wisps.count(),8);
  await page.click('#next');
  assert.equal(await wisps.count(),0);
  await page.click('#previous');
  assert.equal(await wisps.count(),8);
  await page.selectOption('#species','jeune-salamandron');
  await page.click('[data-mode=fireflies]');
  for (const id of tuningKeys) assert.ok(await page.isVisible('#' + id));
  assert.deepEqual(tuning(await controls()),flightDefaults);
  const flies = page.locator('.alpha-aura[data-particles^=fireflies] canvas');
  const picture = () => flies.evaluate(c => c.toDataURL());
  const rendered = () => page.waitForFunction(() => {
    const c = document.querySelector('.alpha-aura canvas');
    return c && c.width && c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(value => value > 0);
  });
  const nextPicture = previous => page.waitForFunction(previous =>
    document.querySelector('.alpha-aura canvas').toDataURL() !== previous, previous);
  await rendered();
  assert.equal(await page.inputValue('#count'),'5');
  assert.equal(await page.inputValue('#firefly-palette'),'fireflies-custom');
  assert.equal(await flies.count(),1);
  assert.equal(await flies.evaluate(c => getComputedStyle(c.parentElement).zIndex),'-1');
  await nextPicture(await picture());
  await page.click('#pause');
  const paused = await picture();
  await page.waitForTimeout(140);
  assert.equal(await picture(),paused);
  await page.locator('#fireflySize').press('End');
  const enlarged = await picture();
  assert.notEqual(enlarged,paused);
  await page.locator('#fireflyDistance').press('End');
  const distant = await picture();
  assert.notEqual(distant,enlarged);
  await page.locator('#fireflySpeed').press('End');
  assert.equal(await picture(),distant);
  for (const [mode, count] of [['ultra',5],['mythic',7],['custom',5],['legendary',6]]) {
    const previous = await picture();
    await page.selectOption('#firefly-palette','fireflies-' + mode);
    assert.equal(await page.inputValue('#count'),String(count));
    assert.equal(await flies.count(),1);
    assert.notEqual(await picture(), previous);
    const frozen = await picture();
    await page.waitForTimeout(60);
    assert.equal(await picture(), frozen);
  }
  await page.click('#pause');
  await nextPicture(await picture());
  await page.locator('#count').press('Home');
  assert.equal(await flies.count(),0);
  await page.locator('#count').press('End');
  await rendered();
  assert.equal(await page.inputValue('#count'),'8');
  const values = ['250','300','160'];
  assert.deepEqual(tuning(await controls()),values);
  const tunedDownload = page.waitForEvent('download');
  await page.click('#export');
  const tunedPath = await (await tunedDownload).path();
  const tunedData = JSON.parse(await readFile(tunedPath,'utf8'));
  assert.deepEqual(tuning(tunedData['jeune-salamandron']),values.map(Number));
  const initial = {...tunedData['jeune-salamandron']};
  for (const key of tuningKeys) delete initial[key];
  await upload({'jeune-salamandron':initial});
  await page.click('#apply-import');
  await page.waitForFunction(() => document.getElementById('fireflySize').value === '25');
  assert.deepEqual(tuning(await controls()),flightDefaults);
  await upload(tunedPath);
  await page.click('#apply-import');
  await page.waitForFunction(() => document.getElementById('fireflySize').value === '250');
  assert.deepEqual(tuning(await controls()),values);
  await page.click('#save');
  await page.reload();
  await page.selectOption('#species','sangogne-viperine');
  assert.ok(!await page.isVisible('#fireflySpeed'));
  assert.deepEqual(tuning(await controls()),flightDefaults);
  assert.equal(await flies.count(),0);
  assert.equal(await wisps.count(),8);
  assert.equal(await wisps.first().evaluate(n => getComputedStyle(n).animationName),'alpha-smoke');
  await page.selectOption('#species','jeune-salamandron');
  await rendered();
  assert.deepEqual(tuning(await controls()),values);
  assert.equal(await page.inputValue('#count'),'8');
  assert.equal(await page.inputValue('#firefly-palette'),'fireflies-legendary');
  await page.waitForFunction(() => {
    const sprite = document.getElementById('variant');
    const aura = document.querySelector('.alpha-aura').getBoundingClientRect();
    return Math.abs(aura.width / aura.height - sprite.naturalWidth / sprite.naturalHeight) < .001;
  });
  await page.locator('#size').press('End');
  for (const [width,height] of [[320,720],[390,844],[844,390],[1366,768],[1536,940]]) {
    await page.setViewportSize({width,height});
    assert.ok(await page.evaluate(() => {
      const aura = document.querySelector('.alpha-aura').getBoundingClientRect();
      const scene = document.querySelector('.scene').getBoundingClientRect();
      const size = Math.max(aura.width,aura.height);
      const edgeX = (.58*aura.width+.07*size)*1.6 + .018*1.2*6*size*2.5;
      const edgeY = (.55*aura.height+.11*size)*1.6 + .018*1.2*6*size*2.5;
      return document.documentElement.scrollWidth <= innerWidth && aura.x+aura.width/2+edgeX <= scene.right+1
        && aura.y+aura.height/2+edgeY <= scene.bottom+1 && aura.y+aura.height/2-edgeY >= scene.top-1;
    }), 'Lucioles aux réglages maximaux à ' + width + ' px');
  }
  await page.locator('#reset').click();
  assert.deepEqual(tuning(await controls()),flightDefaults);
  await page.click('[data-mode=fireflies]');
  for (const key of tuningKeys) await page.locator('#' + key).evaluate(input => {
    input.value = '100';
    input.dispatchEvent(new Event('input'));
  });
  await page.locator('#size').press('End');
  for (const [width,height] of [[390,844],[844,390],[1366,768]]) {
    await page.setViewportSize({width,height});
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.ok(await page.locator('#modes button').evaluateAll(buttons => buttons.every(b => b.scrollWidth <= b.clientWidth)));
    assert.ok(await page.evaluate(() => document.querySelector('#variant').getBoundingClientRect().width > 100));
    assert.ok(await page.evaluate(() => {
      const aura = document.querySelector('.alpha-aura').getBoundingClientRect();
      const scene = document.querySelector('.scene').getBoundingClientRect();
      // Rayon horizontal maximal et halo de la plus grande luciole.
      const edge = aura.x + 1.08 * aura.width + .20 * Math.max(aura.width, aura.height);
      return edge <= scene.right + 1;
    }), 'L’orbite entière tient dans la scène à ' + width + ' px');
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
  await page.getByText('< Retour entités',{exact:true}).click();
  await page.locator('[aria-label="Stats Jeune Salamandron"]').click();
  await level.locator('.admin-wild-alpha input').check();
  await level.locator('.admin-wild-button').click();
  await page.waitForSelector('[data-alpha=true] .alpha-aura[data-particles=fireflies-legendary] canvas');
  await rendered();
  assert.equal(await flies.count(),1);
  assert.equal(await flies.evaluate(n => getComputedStyle(n).pointerEvents),'none');
  await nextPicture(await picture());
  const flight = await page.evaluate(async () => {
    const clock = await import('/js/combat/clock.js');
    clock.freezeCombatClock();
    return clock.captureCombatState()['alpha-fireflies'];
  });
  assert.equal(flight.length,1);
  assert.equal(flight[0].effect.lucioles.length,8);
  assert.deepEqual(flight[0].palette.hues,[270,285,45]);
  assert.deepEqual([flight[0].palette.scale,flight[0].palette.speed,flight[0].palette.distance],[2.5,3,1.6]);
  const frozen = await picture();
  await page.waitForTimeout(120);
  assert.equal(await picture(),frozen);
  await page.evaluate(async saved => {
    const clock = await import('/js/combat/clock.js');
    const host = document.getElementById(saved[0].id);
    const aura = host.querySelector('.alpha-aura');
    aura.replaceWith(aura.cloneNode(true));
    await clock.restoreCombatState({ 'alpha-fireflies': saved }, {});
  },flight);
  await rendered();
  assert.equal(await picture(),frozen);
  await page.evaluate(async () => (await import('/js/combat/clock.js')).resumeCombatClock());
  await nextPicture(frozen);
  await page.evaluate(async id => {
    const { entites } = await import('/js/entities/runtime.js');
    const entity = entites.find(e => 'DragSprite_' + e.id === id);
    (await import('/js/rendering/entities.js')).stabilizeDeadEntityVisual(entity);
  },flight[0].id);
  await page.waitForFunction(async () =>
    (await import('/js/combat/clock.js')).captureCombatState()['alpha-fireflies'].length === 0);
  assert.ok(!await flies.isVisible());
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
  console.log('PASS: all species, retries, independent controls, import/export, smoke, fireflies, responsive, wild admin spawn and death.');
} finally { await browser.close(); }
