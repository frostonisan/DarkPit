import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = resolve('docs'), output = resolve('outputs/composition/mannequins');
const version = require('../package.json').gameVersion;
await mkdir(output, { recursive: true });
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  if (!file.startsWith(root + sep)) return res.writeHead(403).end();
  try {
    res.setHeader('Content-Type', ({ '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' })[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ channel: process.env.VERIFY_BROWSER || 'chrome', headless: true });

const url = `http://127.0.0.1:${server.address().port}/index.html`;
const errors = [];
async function setup(page, { allyCount = 6, allShots = false } = {}) {
  page.on('pageerror', error => { console.log(error); errors.push(error.message); });
  page.on('console', message => {
    if (message.type() === 'error') console.log(message.text());
  });
  page.setDefaultTimeout(7500);
  await page.goto(url);
  await page.evaluate(async ({ count, allShots }) => {
    const S = await import('/js/storage/gameStorage.js');
    const E = await import('/js/entities/runtime.js');
    const UI = await import('/js/ui/application.js');
    const { entitesNest } = await import('/js/data/entityNest.js');
    window.levelRunning = 'worldmap';
    const serials = [11, 9, 10, 12, 1, 716];
    // Exercise every nature through the same training button as a regular army.
    async function shooters() {
      S.setAdminMode(true);
      const { ATTACK_ESSENCE_COLORS, attackDetails } = await import('/js/data/attackList.js');
      const { updateEntityAttackDefinition } = await import('/js/combat/attackResolution.js');
      const template = entitesNest.find(unit => unit.serial === 8);
      const combinations = Object.values(ATTACK_ESSENCE_COLORS).reduce(
        (sets, color) => sets.concat(sets.map(set => [...set, color])), [[]]);
      return combinations.map((essences, index) => {
        const unit = E.enrichEntityStats({ ...structuredClone(template), id: 'training-shooter-' + index,
          side: 'A', level: 5, statut: ['alive'], stats: {}, stuff: {}, resourceStocks: {} });
        const essenceSlots = (essences.length ? essences : [null]).map(color => ({ kind: 'open', color }));
        updateEntityAttackDefinition(unit, unit.attackDetails[0], { essences, essenceSlots }, attackDetails);
        return unit;
      });
    }
    const army = allShots ? await shooters() : Array.from({ length: count }, (_, i) => {
      const serial = serials[i] ?? 9;
      const template = entitesNest.find(unit => unit.serial === serial);
      return E.enrichEntityStats({ ...structuredClone(template), id: 501 + i, side: 'A', level: i + 1,
        attackDetails: undefined, attacks: ['boulassefeu'], stats: {}, baseStats: { ...template.baseStats, HP: 100, physicalDamage: 55, shift: 10, speed: 500 },
        statut: ['alive'], stuff: {}, resourceStocks: {} });
    });
    S.saveToLocalStorage('selectedArmyA', army);
    window.selectedArmyA = army;
    E.entites.splice(0, E.entites.length, ...army);
    UI.createGameContainer();
    UI.GameUi();
    document.querySelectorAll('.entitylootContainer, #black-overlay').forEach(node => node.remove());
    document.getElementById('game-windows').style.opacity = '1';
  }, { count: allyCount, allShots });
  await page.locator('.composition-icon').click();
}

async function checkCampImages(view) {
  const sources = await view.evaluate(async () => {
    const { cachedResourceUrl } = await import('/js/data/loaderList.js');
    return Promise.all(['background.jpg', 'ground.jpg', 'foreground.png'].map(async file => {
      const cls = file.split('.')[0];
      const foreground = cls === 'foreground';
      const node = document.querySelector(foreground ? '.foreground-img.homecamp' : '.' + cls + '.homecamp');
      const path = new URL(cachedResourceUrl('./media/decors/homecamp/' + file), document.baseURI).href;
      const image = foreground ? node : new Image();
      if (!foreground) {
        if (!getComputedStyle(node).backgroundImage.includes(path)) return false;
        image.src = path;
      }
      await image.decode();
      return image.src === path && image.naturalWidth > 0;
    }));
  });
  assert.deepEqual(sources, [true, true, true]);
}

async function checkAdminCamp() {
  const page = await browser.newPage({ viewport: { width:1536, height:676 } });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url);
  await page.evaluate(async () => {
    const Admin = await import('/js/debug/admin.js');
    const E = await import('/js/entities/runtime.js');
    const S = await import('/js/storage/gameStorage.js');
    const B = await import('/js/board/controller.js');
    const U = await import('/js/ui/display.js');
    const V = await import('/js/ui/viewport.js');
    S.setAdminMode(true);
    window.levelRunning = 'admin';
    window.currentStageId = 'admin-homecamp';
    S.setCurrentLevel(window.currentStageId);
    S.saveToLocalStorage('GameStages', { stages: [{ id: window.currentStageId, level_type: 'admin' }] });
    const game = document.querySelector('#game-windows');
    document.getElementById('game-shell').replaceChildren(document.getElementById('game-version'), game);
    game.innerHTML = '<div id="game-container"><div class="Game-UI"></div><div class="Game-helper"></div></div>';
    game.style.opacity = '1';
    V.layoutGameShell();
    document.dispatchEvent(new CustomEvent('biomeUpdated', {detail:'prison'}));
    B.StageLoading();
    U.restoreParallaxViewAndControls();
    B.applyBiomeRealtime('prison', {size:'medium'});
    Admin.initializeAdminLevel(E.entitesNestUp);
  });
  const panel = page.locator('#admin-entity-form');
  await panel.locator('[data-admin-tab-key="biome"]').click();
  const camp = panel.locator('.admin-biome-row').filter({hasText:'Homecamp'});
  const cells = page.locator('#hexGrid > .hex');
  const before = await cells.count();
  await camp.locator('span').first().click();
  await page.locator('.background.homecamp.medium').waitFor();
  assert.equal(await cells.count(), before);
  assert.equal(await page.locator('.background.prison, .ground.prison, .foreground.prison').count(), 0);
  await checkCampImages(page);
  await page.screenshot({path:resolve(output, 'homecamp-admin.png')});
  await panel.getByRole('button', {name:'Tailles Homecamp', exact:true}).click();
  for (const size of ['Small', 'Medium', 'Large']) {
    await panel.getByText(size, {exact:true}).click();
    const key = size.toLowerCase();
    await page.locator('.background.homecamp.' + key).waitFor();
    for (const layer of ['.ground', '.foreground', '.foreground-img']) {
      assert.equal(await page.locator(layer + '.homecamp.' + key).count(), 1);
    }
    await checkCampImages(page);
    await page.screenshot({path:resolve(output, 'homecamp-admin-' + key + '.png')});
  }
  await panel.getByText('< Retour biomes', {exact:true}).click();
  await panel.locator('.admin-biome-row').filter({hasText:'Prison'}).locator('span').first().click();
  await page.locator('.background.prison.large').waitFor();
  assert.equal(await page.locator('.homecamp').count(), 0);
  await page.close();
}

async function checkPracticeDecor(page, count, size) {
  assert.ok(await page.locator('#composition-menu iframe.ready').isVisible());
  const frame = page.frames().find(f => f.url() === 'about:srcdoc');
  const result = await frame.evaluate(async () => {
    const { entites } = await import('/js/entities/battleRoster.js');
    const { getScenario } = await import('/js/data/boardList.js');
    const scenario = getScenario(entites.length);
    const scene = document.querySelector('.board-global').style;
    const layers = ['.background.homecamp', '.ground.homecamp', '.foreground.homecamp', '.foreground-img.homecamp'];
    const background = document.querySelector(layers[0]).style;
    const grid = document.getElementById('hexGrid');
    const cells = grid.querySelectorAll(':scope > .hex');
    const visible = node => {
      const r = node.getBoundingClientRect();
      return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight;
    };
    const sprites = [...grid.querySelectorAll('.sprite-canvas')];
    const dummy = grid.querySelector('.training-dummy.sprite-canvas');
    const shifts = side => [...new Set([...grid.querySelectorAll('.' + side)]
      .map(hex => parseFloat(getComputedStyle(hex).translate) || 0))];
    const step = parseFloat(cells[1].style.left) - parseFloat(cells[0].style.left);
    const a = shifts('SideA'), b = shifts('SideB');
    return {
      count: entites.length,
      rigid: a.length === 1 && b.length === 1 && a[0] >= 0 && a[0] === -b[0],
      closerBy: (a[0] - b[0]) / step,
      sceneScale: getComputedStyle(grid.closest('.board-global')).scale,
      instant: [...document.querySelectorAll('.board-global, .board, .background, .ground, .foreground, #hexGrid')]
        .every(node => getComputedStyle(node).transitionDuration === '0s' && !node.getAnimations().length),
      sizes: layers.map(selector => [...document.querySelector(selector).classList]
        .filter(key => ['small', 'medium', 'large'].includes(key)).join()),
      layout: scene.transform === scenario.boardGlobalTransform && scene.left === scenario.boardGlobalLeft
        && scene.top === scenario.boardGlobalTop && background.backgroundSize.replace(/ auto$/, '') === scenario.backgroundSize
        && background.top === scenario.backgroundTop,
      cells: cells.length, sprites: sprites.length,
      visible: [...grid.querySelectorAll('.hex.occupied, .sprite-canvas, .hud-ingame, .practice-damage')].every(visible),
      zoom: Number(getComputedStyle(grid).scale),
      dummyHeight: dummy.getBoundingClientRect().height / innerWidth
    };
  });
  const { zoom, dummyHeight, closerBy, rigid, sceneScale, ...board } = result;
  await checkCampImages(frame);
  assert.ok(rigid, 'Chaque camp conserve tous ses écarts et ses diagonales');
  assert.equal(sceneScale, size === 'small' ? '1.5' : 'none');
  if (size !== 'small') assert.equal(closerBy, 0);
  assert.deepEqual(board, { count, instant:true, sizes: Array(4).fill(size), layout:true, cells:78, sprites:count, visible:true });
  return { zoom, dummyHeight, closerBy };
}

async function checkRoleBadges(page) {
  const aligned = await page.locator('.composition-piece').evaluateAll(async pieces => {
    const { screenEffectRect } = await import('/js/ui/viewport.js');
    const rect = node => screenEffectRect(node.getBoundingClientRect());
    const centerX = box => box.left + box.width / 2;
    return pieces.length > 0 && pieces.every(piece => {
      const token = rect(piece.querySelector('.composition-token'));
      const badge = rect(piece.querySelector('.composition-badge'));
      const crown = piece.querySelector('.composition-crown');
      const y = (badge.top + badge.height / 2 - token.top) / token.height;
      return Math.abs(centerX(badge) - centerX(token)) < token.width * .02
        && y >= .86 && y <= .94 && (!crown || Math.abs(centerX(badge) - centerX(rect(crown))) < 1);
    });
  });
  assert.ok(aligned, 'Role badges sit at the bottom center of portraits, aligned with the crown');
}

async function checkFormationTokens() {
  const page = await browser.newPage({ viewport: { width: 1536, height: 676 } });
  await setup(page);
  await page.locator('.composition-close').click();
  await page.evaluate(async () => {
    const { entitesNest } = await import('/js/data/entityNest.js');
    const { enrichEntityStats } = await import('/js/entities/model.js');
    const { saveToLocalStorage } = await import('/js/storage/valueStorage.js');
    const { saveArmyComposition } = await import('/js/storage/gameSession.js');
    // Cover a left-facing pair and a triangle independently of catalogue balance.
    const army = [666, 1, 10, 9].map((serial, i) => enrichEntityStats({
      ...structuredClone(entitesNest.find(unit => unit.serial === serial)), id: 901 + i,
      side: 'A', level: 1, ...(i === 1 ? { footprint: [[0, 0], [-1, 0]] } : {}),
      ...(i === 3 ? { sizeInCells: 3 } : {})
    }));
    saveToLocalStorage('selectedArmyA', army);
    saveArmyComposition({ name: 'Jetons', lordId: 901, roles: { '4:5': 'fantassin' },
      positions: { 901: '2:5', 902: '4:5', 903: '3:2', 904: '1:7' } });
  });
  await page.locator('.composition-icon').click();
  const cells = id => page.locator(`.composition-hex[data-unit="${id}"]`);
  const token = id => cells(id).locator('.composition-token');
  const checkShape = async (id, count, edges) => {
    await page.mouse.move(0, 0);
    assert.equal(await cells(id).count(), count);
    assert.equal(await token(id).count(), 1);
    assert.equal(await cells(id).locator('.composition-size b').innerText(), String(count));
    const path = cells(id).locator('.composition-outline path');
    assert.equal(await path.evaluate(p => getComputedStyle(p).stroke), 'rgb(255, 218, 111)');
    assert.equal((await path.getAttribute('d')).match(/[ML]/g).length, edges, 'No internal hex edges');
    assert.ok(await cells(id).evaluateAll(tiles => {
      const center = el => {
        const r = el.getBoundingClientRect();
        return [r.left + r.width / 2, r.top + r.height / 2];
      };
      const anchor = tiles.find(tile => tile.querySelector('.composition-token'));
      const [x, y] = center(anchor.querySelector('.composition-token'));
      const mean = axis => tiles.reduce((n, tile) => n + center(tile)[axis] / tiles.length, 0);
      return Math.hypot(x - mean(0), y - mean(1)) < 1
        && tiles.includes(document.elementFromPoint(x, y)?.closest('.composition-hex'));
    }), 'The portrait is centered and the area between occupied cells accepts input');
  };
  await checkShape(901, 3, 14);
  await checkShape(902, 2, 10);
  await checkShape(904, 3, 12);
  await checkRoleBadges(page);
  assert.ok(await token(901).locator('.composition-unit').evaluate(async img => {
    await img.decode();
    const { cachedResourceUrl } = await import('/js/data/loaderList.js');
    return img.src === new URL(cachedResourceUrl('./media/entites/cockroach-king/portrait.jpg'), document.baseURI).href;
  }));
  assert.equal(await token(901).locator('.sbire.A').count(), 1);
  assert.equal(await token(903).locator('.lord.A').count(), 1);
  assert.equal(await page.locator('.enemy .composition-token .sbire.B').count(), 1);
  await token(901).locator('.composition-crown').dragTo(cells(903));
  assert.equal(await token(903).locator('.composition-crown').count(), 1);
  assert.equal(await token(901).locator('.sbire.A').count(), 1);
  await cells(901).first().hover();
  assert.equal(await cells(901).locator('.composition-piece.inspected').count(), 1);
  assert.match(await page.locator('#composition-menu footer small').innerText(), /3 cases.*D3.*E3.*F3/);
  await cells(901).first().dragTo(page.locator('[data-cell="0:4"]'));
  assert.deepEqual(await cells(901).evaluateAll(tiles => tiles.map(t => t.dataset.cell)), ['0:2', '0:3', '0:4']);
  await checkShape(901, 3, 14);
  await checkRoleBadges(page);
  await page.locator('.composition-clear').click();
  assert.equal(await page.locator('.composition-outline').count(), 0);
  assert.equal(await page.locator('.multiple').count(), 0);
  assert.equal(await token(903).locator('.lord.A').count(), 1);
  await page.close();
}

async function checkProjectileSheets() {
  const page = await browser.newPage({ viewport: { width: 1536, height: 676 } });
  // The practice iframe imports the whole game before recording the eight
  // projectile sheets. Chrome's default 250 resource entries can fill first.
  await page.addInitScript(() => performance.setResourceTimingBufferSize(1024));
  await setup(page, { allShots: true });
  const menu = page.locator('#composition-menu');
  const play = menu.locator('.composition-play');
  const clear = menu.locator('.composition-clear');
  const notice = menu.locator('footer [role=status]');
  // Hold back one sheet while the units and other seven textures load.
  const slowSheet = '**/projectiles/nature-red.webp';
  const gate = Promise.withResolvers();
  await page.route(slowSheet, async route => {
    await gate.promise;
    await route.continue();
  }, { times: 1 });
  const requested = page.waitForRequest(slowSheet);
  await play.click();
  await requested;
  const demonstration = page.frames().find(frame => frame.url() === 'about:srcdoc');
  try {
    await demonstration.waitForFunction(() =>
      performance.getEntriesByType('resource').filter(entry => entry.name.includes('/projectiles/nature-')).length === 7
      && document.querySelectorAll('.sprite-canvas').length >= 9);
    assert.equal(await menu.locator('iframe.ready').count(), 0);
    assert.match(await notice.textContent(), /Préparation du combat/);
    assert.equal(await demonstration.locator('.projectile-parent').count(), 0);
  } finally { gate.resolve(); }
  await menu.locator('iframe.ready').waitFor();
  await checkCampImages(demonstration);
  assert.equal(await demonstration.evaluate(() =>
    performance.getEntriesByType('resource').filter(entry => entry.name.includes('/projectiles/nature-')).length), 8);
  assert.equal(await notice.locator('small').textContent(), '');
  await demonstration.waitForFunction(() => {
    const sheets = new Set();
    for (const shot of document.querySelectorAll('.projectile-parent .nature-flight')) {
      const { x, y, width, height } = shot.getBoundingClientRect();
      const style = getComputedStyle(shot);
      if (x >= 0 && y >= 0 && width > 0 && height > 0 && x + width <= innerWidth && y + height <= innerHeight
        && style.visibility === 'visible' && style.backgroundImage.includes('blob:')) sheets.add(style.backgroundImage);
    }
    return sheets.size === 8;
  }, null, { timeout: 15000 });
  assert.equal(await demonstration.locator('.training-dummy.sprite-canvas').count(), 1);
  assert.equal(await demonstration.locator('.SideA [id^="sbire_training-shooter-"]').count(), 8);
  assert.ok(await clear.isDisabled());
  await page.screenshot({path:resolve(output, 'huit-projectiles.png')});
  await play.click();
  assert.equal(await menu.locator('iframe').count(), 0);
  assert.ok(await clear.isEnabled());
  await page.close();
}

async function checkMissingProjectileSheets() {
  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await setup(mobile, { allShots: true });
  let unavailable = 0;
  await mobile.route('**/projectiles/nature-*.webp', route => {
    unavailable++;
    return route.fulfill({ status: 404, body: '' });
  });
  await mobile.locator('.composition-play').tap();
  await mobile.locator('#composition-menu iframe.ready').waitFor();
  assert.match(await mobile.locator('#composition-menu footer [role=status]').textContent(),
    /8 images indisponibles · Tirs simplifiés/);
  const offline = mobile.frames().find(frame => frame.url() === 'about:srcdoc');
  await offline.waitForFunction(() => ['.projectile-speed-trail', '.projectile-magic-trail'].every(selector =>
    [...document.querySelectorAll(selector)].some(trail => {
      const style = getComputedStyle(trail);
      return style.backgroundImage !== 'none' && Number(style.opacity) > 0 && trail.getBoundingClientRect().width > 0;
    })), null, { timeout: 15000 });
  assert.equal(await offline.locator('.nature-flight').count(), 0);
  assert.ok(await offline.locator('.projectile-parent > .projectile').evaluateAll(heads =>
    heads.length > 0 && heads.every(head => getComputedStyle(head).backgroundImage.startsWith('url("data:image/png'))),
  'Every missing sheet has a visible cached core, including physical shots');
  assert.equal(unavailable, 8, 'One request per sheet even when the images fail');
  await mobile.locator('.composition-play').tap();
  await mobile.close();
}

try {
  const page = await browser.newPage({ viewport: { width: 1536, height: 676 } });
  await setup(page);
  const menu = page.getByRole('dialog', { name:'Formation militaire' });
  assert.equal(await menu.locator(':scope > header h1').innerText(), 'Formation militaire');
  assert.ok(await menu.evaluate(root => {
    const header = root.querySelector('header').getBoundingClientRect();
    return Math.abs(header.width - root.getBoundingClientRect().width) < 1 &&
      [...root.querySelectorAll('aside, main, .composition-settings')].every(node => node.getBoundingClientRect().top >= header.bottom - 1);
  }));
  assert.equal(await menu.locator('.composition-terrain').count(), 0);
  assert.deepEqual(await menu.locator('.composition-actions button').allTextContents(),
    ['Vider l’armée', 'Enregistrer', 'Tester la formation']);
  const cell = key => page.locator(`[data-cell="${key}"]`);
  const unit = id => page.locator(`.composition-army [data-unit="${id}"]`);
  const choice = role => page.locator(`.composition-choices [data-role="${role}"]`);
  const counts = () => page.locator('.composition-counts b').allTextContents();
  const badges = () => page.locator('.composition-choices button span').allTextContents();
  const play = page.locator('.composition-play');
  const field = page.getByRole('combobox', { name: 'Nom de la formation' });
  const toggle = page.getByRole('button', { name: 'Choisir une formation' });
  const save = page.locator('.composition-save');
  const crown = page.locator('.composition-command .composition-crown');
  const deployed = page.locator('.composition-army .placed');
  const chooseFormation = async name => {
    await toggle.click();
    await page.locator('#formation-list').getByText(name, { exact:true }).click();
  };
  const notice = page.locator('#composition-menu footer [role=status]');
  const message = 'Le commandant doit rester dans l’armée.';
  const clear = page.getByRole('button', { name: 'Vider l’armée' });
  const filter = name => page.getByRole('button', { name, exact:true }).click();
  const visibleUnits = page.locator('.composition-army .codex-entity-list:visible');
  assert.equal(await deployed.count(), 6);
  assert.equal(await field.inputValue(), 'Formation initiale');
  const enemy = coordinate => page.locator(`[data-enemy="${coordinate}"]`);
  const dummies = page.locator('.composition-hex.dummy');
  assert.deepEqual(await page.locator('.composition-camps span').allTextContents(), ['Votre territoire', 'Territoire ennemi']);
  assert.equal(await page.locator('.composition-hex.enemy').count(), 18);
  assert.equal(await page.locator('.composition-hex').count(), 78);
  assert.equal(await dummies.count(), 1);
  const dummySprite = dummies.locator('.composition-unit');
  await dummySprite.waitFor({ state: 'visible' });
  assert.ok(await dummySprite.evaluate(async img => {
    const { persistentMediaMarkup } = await import('/js/data/loaderList.js');
    await img.decode();
    return persistentMediaMarkup(img.src).endsWith('/media/entites/training-dummy/portrait.jpg')
      && getComputedStyle(img).transform.startsWith('matrix(-1');
  }));
  for (const [role, col] of [['tank','K'], ['fantassin','L'], ['mage','M']]) {
    assert.deepEqual(await page.locator(`.enemy[data-role="${role}"]`).evaluateAll(nodes => nodes.map(n => n.dataset.enemy)),
      [col + '2', col + '3', col + '4']);
  }
  assert.equal(await page.locator('.composition-command strong').textContent(), 'Commandant');
  assert.ok(await page.locator('#composition-menu .composition-crown').evaluateAll(nodes =>
    nodes.length === 2 && nodes.every(node => getComputedStyle(node).backgroundImage.includes('picto-crown.svg'))));
  assert.ok(await page.locator('.composition-army .commander .codex-entity-sprite-container').evaluate(node =>
    getComputedStyle(node, '::after').backgroundImage.includes('picto-crown.svg')));
  assert.doesNotMatch(await page.locator('#composition-menu').innerText(), /\bLord\b|Mannequin de frappe/i);
  assert.equal(await play.textContent(), 'Tester la formation');
  assert.ok(await page.locator('.composition-field').evaluate(field => {
    const bounds = field.getBoundingClientRect();
    return !getComputedStyle(field).backgroundImage.includes('url(') && [...field.querySelectorAll('.composition-hex')].every(tile => {
      const { left, right, top, bottom } = tile.getBoundingClientRect();
      return left >= bounds.left && right <= bounds.right && top >= bounds.top && bottom <= bounds.bottom;
    });
  }));
  assert.ok(await unit(501).locator('.codex-entite-infos').evaluate(node => Number(getComputedStyle(node).opacity) < 0.6));
  await page.screenshot({path:resolve(output, 'initiale.png')});
  const codex = page.locator('.entity-codex-icon');
  const token = page.locator('.composition-hex[data-unit="502"]').first();
  await token.hover();
  assert.ok(await codex.isDisabled(), 'Hover does not select a Codex target');
  await token.click();
  assert.equal(await codex.getAttribute('value'), '502');
  assert.ok(await choice('mage').isVisible(), 'The role picker remains available');
  await page.keyboard.press('Escape');
  assert.ok(await codex.isDisabled());
  await page.locator('.composition-commander-name').click();
  assert.equal(await codex.getAttribute('value'), '501');
  await page.keyboard.press('Escape');
  await clear.click();
  await field.fill('Brouillon');
  await filter('Réserve');
  await unit(502).press('Enter');
  await unit(503).click();
  assert.equal(await codex.getAttribute('value'), '503');
  await page.screenshot({path:resolve(output, 'codex-reserve.png')});
  await codex.click();
  assert.equal(await menu.count(), 0);
  assert.ok(await page.locator('#codex-entity_503').isVisible());
  await page.locator('.composition-icon').click();
  assert.equal(await field.inputValue(), 'Brouillon');
  assert.equal(await deployed.count(), 1);
  assert.ok(await save.isEnabled() && await codex.isDisabled());
  await page.locator('.composition-close').click();
  await page.locator('.composition-icon').click();
  assert.equal(await field.inputValue(), 'Formation initiale');
  assert.equal(await deployed.count(), 6, 'The Codex did not save the draft');
  await page.locator('.composition-hex.dummy').hover();
  assert.match(await notice.textContent(), /Case L3 · Fantassin · Mannequin de frappe · Invincible/);
  await page.locator('[data-enemy="M6"]').hover();
  assert.match(await notice.textContent(), /Case M6 · Gueux · Libre/);
  await enemy('L3').click();
  assert.ok(await codex.isDisabled(), 'Training dummies do not have a Codex');
  await page.keyboard.press('Delete');
  assert.equal(await dummies.count(), 0);
  assert.ok(await play.isDisabled());
  await enemy('K2').click();
  await enemy('K2').dragTo(enemy('M6'));
  assert.equal(await dummies.getAttribute('data-enemy'), 'M6');
  await enemy('M6').click();
  await enemy('L3').click();
  assert.equal(await dummies.getAttribute('data-enemy'), 'L3');
  await enemy('L3').dragTo(cell('0:9'));
  assert.equal(await dummies.getAttribute('data-enemy'), 'L3');
  await enemy('L3').click();
  await field.focus();
  await page.keyboard.press('End');
  await page.keyboard.press('Delete');
  assert.equal(await dummies.count(), 1);
  await page.keyboard.press('Escape');
  assert.ok(await play.isEnabled());
  assert.ok(await save.isDisabled());
  await filter('Réserve');
  assert.equal(await visibleUnits.count(), 0);
  assert.ok(await page.getByText('Aucune entité en réserve.').isVisible());
  await filter('Tout voir');
  assert.ok(await save.isDisabled());
  await toggle.click();
  assert.equal(await page.locator('#formation-list [role=option]').count(), 1);
  await toggle.click();
  assert.equal(await page.locator('.composition-commander').getAttribute('data-unit'), '501');
  await crown.dragTo(unit(503));
  await page.locator('.composition-hex[data-unit="503"]').hover();
  assert.match(await notice.textContent(), /Lord · Commandant/);
  await crown.dragTo(unit(501));
  assert.ok(await unit(501).locator('button').isDisabled());
  assert.equal(await page.locator('.composition-commander').getAttribute('data-unit'), '501');
  await clear.click();
  assert.ok(await notice.isVisible());
  assert.match(await page.locator('#composition-menu footer img').getAttribute('src'), /picto-crown\.svg/);
  assert.equal(await notice.textContent(), message);
  assert.equal(await page.locator('[data-popup-key="composition-commander"]').count(), 0);
  await page.screenshot({path:resolve(output, 'commandant.png')});
  assert.equal(await deployed.getAttribute('data-unit'), '501');
  assert.equal(await deployed.count(), 1);
  await field.fill('Avant-garde');
  assert.equal(await page.locator('[data-cell]').count(), 60);
  assert.equal(await cell('5:10').count(), 0);
  await cell('5:9').click();
  await choice('mage').click();
  assert.match(await notice.textContent(), /Case J6 · Mage · Libre/);
  await unit(501).dragTo(cell('5:9'));
  assert.match(await cell('5:9').getAttribute('aria-label'), /^J6 · Mage .*Commandant$/);
  assert.match(await notice.textContent(), /Case J6 · Mage .*Sbire · Commandant/);
  await cell('5:9').dragTo(unit(502));
  assert.equal(await cell('5:9').getAttribute('data-unit'), '501');
  assert.equal(await notice.textContent(), message);
  await cell('5:9').click();
  await choice('gueux').click();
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
  await filter('Réserve');
  assert.equal(await visibleUnits.count(), 5);
  assert.equal(await unit(502).locator('.codex-entite-infos').evaluate(node => getComputedStyle(node).opacity), '1');
  await unit(502).click();
  await cell('1:3').click();
  assert.ok(await unit(502).isHidden());
  await unit(503).dragTo(cell('4:3'));
  await crown.dragTo(cell('1:3'));
  await cell('1:3').hover();
  assert.match(await notice.textContent(), /Sbire · Commandant/);
  await cell('4:3').hover();
  assert.match(await notice.textContent(), /Lord · \d+ \/ \d+ PV/);
  await filter('Déployées');
  assert.equal(await visibleUnits.count(), 3);
  await page.screenshot({path:resolve(output, 'deployees.png')});
  await filter('Réserve');
  assert.equal(await visibleUnits.count(), 3);
  await cell('4:4').focus();
  assert.match(await notice.textContent(), /Case E5 · Tank · Libre/);
  await page.screenshot({path:resolve(output, 'reserve.png')});
  await filter('Tout voir');
  assert.equal(await visibleUnits.count(), 6);
  await cell('2:4').hover();
  assert.match(await notice.textContent(), /Case E3 · Tank .*Sbire · \d+ \/ \d+ PV.*attire les attaques/);
  await page.screenshot({path:resolve(output, 'placement.png')});
  assert.ok(await unit(502).locator('button').isDisabled());
  await cell('1:3').dragTo(unit(501));
  assert.equal(await cell('1:3').getAttribute('data-unit'), '502');
  await unit(504).dragTo(cell('1:3'));
  assert.equal(await cell('1:3').getAttribute('data-unit'), '502');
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
  await save.click();
  assert.ok(await save.isDisabled());
  await field.fill('Duo');
  await save.click();
  await unit(503).locator('button').click();
  await save.click();
  assert.equal(await deployed.count(), 2);
  await toggle.click();
  assert.equal(await page.locator('#formation-list [role=option]').count(), 3);
  await page.screenshot({path:resolve(output, 'formations.png')});
  await toggle.click();
  for (let i = 1; i <= 4; i++) {
    await field.fill('Réserve ' + i);
    await save.click();
  }
  await toggle.click();
  assert.ok(await page.locator('#formation-list').evaluate(list => list.scrollHeight > list.clientHeight && list.scrollTop > 0));
  await toggle.click();
  await unit(501).dragTo(cell('5:9'));
  await cell('5:9').click();
  await choice('mage').click();
  await save.click();
  await chooseFormation('Formation initiale');
  assert.equal(await deployed.count(), 6);
  assert.deepEqual(await counts(), ['3 / 3', '3 / 3', '3 / 3']);
  await chooseFormation('Avant-garde');
  assert.equal(await deployed.count(), 3);
  assert.ok(await unit(502).locator('button').isDisabled());
  const snapshot = () => page.evaluate(() => JSON.stringify([localStorage, sessionStorage].map(store => Object.entries(store).sort())));
  const saved = await snapshot();
  await cell('4:3').dragTo(cell('3:4'));
  await unit(501).dragTo(cell('0:9'));
  await cell('0:9').click();
  await choice('mage').click();
  await page.mouse.move(8, 8);
  for (const coordinate of ['K2','K4','L2','M2','M4','M5']) await enemy(coordinate).click();
  assert.equal(await dummies.count(), 6);
  assert.match(await notice.textContent(), /Six mannequins maximum/);
  await enemy('K2').dragTo(enemy('K3'));
  await enemy('K3').dragTo(enemy('L3'));
  assert.equal(await page.locator('.composition-targets b').textContent(), '6 / 6');
  assert.equal(await enemy('K3').getAttribute('draggable'), 'true');
  await enemy('K3').hover();
  await page.screenshot({path:resolve(output, 'armee.png')});
  assert.equal(await dummies.count(), 6);
  assert.equal(await cell('0:9').getAttribute('data-unit'), '501');
  assert.equal(await snapshot(), saved, 'Unsaved positions stay local to the formation');
  await play.click();
  await page.waitForFunction(() => {
    const bar = document.querySelector('#composition-menu [role=status]');
    return /^Dégâts infligés · [1-9]/.test(bar.firstElementChild.textContent)
      && /[KLM]\d · [1-9]/.test(bar.querySelector('small').textContent);
  }, null, { timeout: 35000 });
  await page.screenshot({path:resolve(output, 'trial.png')});
  const practice = page.frames().find(f => f.url() === 'about:srcdoc');
  assert.ok(practice);
  assert.equal((await checkPracticeDecor(page, 9, 'small')).closerBy, 0, 'Les fronts en J et K se touchent déjà');
  assert.ok(await practice.locator('.background.homecamp').isVisible());
  assert.ok(await practice.locator('.foreground.homecamp').isVisible());
  assert.equal(await practice.locator('#hexGrid .SideA').count(), 60);
  assert.equal(await practice.locator('#hexGrid .SideB').count(), 18);
  assert.equal(await practice.locator('#hexGrid .Neutral').count(), 0);
  assert.equal(await practice.locator('.SideA[data-coordinate="J1"][data-role="mage"] #Box_Entite_501').count(), 1);
  assert.equal(await practice.locator('.SideB[data-coordinate="L3"] .sprite-canvas.training-dummy').count(), 1);
  assert.equal(await practice.locator('.SideB .sprite-container.B .sprite-canvas.training-dummy').count(), 6);
  assert.ok(await practice.locator('.SideB.occupied').evaluateAll(cells => cells.every(cell => {
    const rect = cell.getBoundingClientRect();
    return rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight;
  })), 'Toutes les cibles de la dernière colonne doivent être visibles à Homecamp.');
  assert.ok(await practice.locator('.SideB .sprite-container.B').evaluateAll(nodes =>
    nodes.every(node => new DOMMatrixReadOnly(getComputedStyle(node).transform).a < 0)));
  for (const role of ['tank', 'fantassin', 'mage']) {
    assert.equal(await practice.locator(`.SideB[data-role="${role}"] .socle.${role}`).count(), 3);
  }
  const targeting = await practice.evaluate(async () => {
    const { entites } = await import('/js/entities/battleRoster.js');
    const { sbireFocusEnemy } = await import('/js/combat/minionTargeting.js');
    const targets = entites.filter(unit => unit.side === 'B');
    const positions = targets.map(unit => {
      const box = document.getElementById('Box_Entite_' + unit.id);
      return [box.closest('.hex').dataset.coordinate, unit.role];
    });
    const focus = ['tank','mage'].map(role => sbireFocusEnemy(entites[0], targets, role).role);
    return { positions, focus, valid:targets.every(unit => unit.isTrainingDummy && !unit.totalDamage
      && !unit.turnCount && unit.sprite.endsWith('/media/entites/training-dummy/sprite.png')) };
  });
  assert.deepEqual(targeting, { positions:[['K3','tank'],['K4','tank'],['L2','fantassin'],['L3','fantassin'],['M2','mage'],['M4','mage']],
    focus:['tank','fantassin'], valid:true });
  const trial = await practice.evaluate(async () => {
    const { entites } = await import('/js/entities/battleRoster.js');
    const { LifeandDeath } = await import('/js/combat/vitals.js');
    const { loadArmyComposition } = await import('/js/storage/gameSession.js');
    const board = await import('/js/board/deployment.js');
    board.updateCombatantRoleIndex();
    const dummy = entites.find(unit => unit.side === 'B');
    const living = [];
    for (let i = 0; i < 2; i++) {
      dummy.stats.HP.current = -100;
      LifeandDeath(dummy, entites[0]);
      living.push(!dummy.isDEAD && dummy.stats.HP.current === dummy.stats.HP.max);
    }
    return { living, passive: !dummy.turnCount && !dummy.totalDamage, unitCount: entites.length,
      commander:loadArmyComposition().lordId,
      minions:board.GlobalCombatantRoles.sideA.map(unit => unit.id),
      lords:entites.filter(unit => unit.side === 'A' && unit.type === 'lord').map(unit => unit.id),
      identities:!!document.getElementById('sbire_502') && !!document.getElementById('lord_503'),
      unsaved: entites.find(unit => unit.id === 503).position, role: entites.find(unit => unit.id === 503).role };
  });
  assert.deepEqual(trial, { living:[true,true], passive:true, unitCount:9, commander:502,
    minions:[501,502], lords:[503], identities:true, unsaved:'hex_44', role:'tank' });
  await play.click();
  assert.equal(await snapshot() === saved, true, 'Training must preserve the entire campaign');
  assert.equal(await cell('3:4').getAttribute('data-unit'), '503');
  assert.equal(await cell('0:9').getAttribute('data-unit'), '501');
  assert.equal(await dummies.count(), 6);
  await enemy('M2').click();
  await page.locator('.composition-targets button').click();
  assert.equal(await dummies.count(), 5);
  await play.click();
  await page.waitForFunction(() => document.querySelector('#composition-menu [role=status]').textContent.includes('invincible'));
  const secondTrial = page.frames().find(frame => frame.url() === 'about:srcdoc');
  assert.ok(await secondTrial.evaluate(async () => {
    const { entites } = await import('/js/entities/battleRoster.js');
    const game = await import('/js/app/state.js');
    if (entites.filter(unit => unit.isTrainingDummy).length !== 5) return false;
    for (const unit of entites) if (unit.side === 'A') unit.stats.HP.current = 0;
    game.resolveBattleOutcome();
    return game.battleOutcome === 'defeat' && !sessionStorage.getItem('globalGameOverScreen');
  }));
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#composition-menu iframe').count(), 0);
  assert.equal(await snapshot() === saved, true);
  await clear.click();
  assert.equal(await notice.textContent(), message);
  assert.equal(await deployed.getAttribute('data-unit'), '502');
  assert.equal(await deployed.count(), 1);
  assert.ok(await play.isEnabled());
  assert.deepEqual(await counts(), ['3 / 3', '3 / 3', '3 / 3']);
  await page.locator('.composition-close').click();
  assert.equal(await page.locator('[data-popup-key="composition-commander"]').count(), 0);
  await page.reload();
  assert.ok((await page.locator('#game-version').innerText()).includes(version));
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
  assert.equal(await field.inputValue(), 'Avant-garde');
  await chooseFormation('Réserve 4');
  assert.equal(await cell('5:9').getAttribute('data-unit'), '501');
  assert.equal(await cell('5:9').getAttribute('data-role'), 'mage');
  await chooseFormation('Duo');
  assert.equal(await deployed.count(), 2);
  assert.equal(await cell('4:3').getAttribute('data-unit'), null);
  assert.equal(await cell('4:3').getAttribute('data-role'), 'fantassin');
  await page.keyboard.press('Escape');
  const deployment = await page.evaluate(async () => {
    const S = await import('/js/storage/gameStorage.js');
    const { enrichEntityStats } = await import('/js/entities/runtime.js');
    const { entitesNest } = await import('/js/data/entityNest.js');
    const { launchLevel } = await import('/js/app/stages.js');
    const enemy = enrichEntityStats({ ...structuredClone(entitesNest.find(unit => unit.serial === 1)), id: 901, side: 'B', level: 1 });
    S.saveToLocalStorage('ArmyB', { armies: { ArmyB_trainingtest: { entities: [enemy], ArmyB_id: 'ArmyB_trainingtest' } } });
    S.saveToLocalStorage('GameStages', { stages: [{ id: 'trainingtest', biome_serial: 'prison', difficulty: 1, level_type: 'scripted' }] });
    window.currentStageId = 'trainingtest';
    window.levelRunning = 'scripted';
    const loaded = await launchLevel({ biome: 'prison', difficulty: 1, levelId: 'trainingtest' });
    if (!loaded) throw Error('Level not loaded');
    if (!document.querySelector('.background.prison')) throw Error('Le niveau doit conserver la Prison');
    const { entites } = await import('/js/entities/battleRoster.js');
    if (S.loadFromLocalStorage('selectedArmyA').length !== 6) throw Error('Reserves were lost');
    const { loadArmyComposition } = await import('/js/storage/gameSession.js');
    if (loadArmyComposition().lordId !== 502 || !document.getElementById('sbire_502')
        || entites.some(unit => unit.side === 'A' && unit.type !== 'sbire')) {
      throw Error('The commander must stay a minion when the actual Lord is in reserve');
    }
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
    assert.deepEqual(result.map(row => row[0]), [501,502]);
    assert.equal(new Set(result.map(row => row[1])).size, 2);
    for (const [id, role] of [[501, 'tank'], [502, 'mage']]) {
      const row = result.find(entry => entry[0] === id);
      assert.equal(row[2], role);
      assert.equal(row[3], role);
    }
  }
  for (const index of [1,3,4]) {
    const coordinates = Object.fromEntries(deployment[index].result.map(([id, coord]) => [id, coord]));
    assert.equal(coordinates[501], 'E3');
    assert.equal(coordinates[502], 'D2');
  }
  await page.close();

  const crowded = await browser.newPage({ viewport: { width: 1536, height: 676 } });
  crowded.on('pageerror', error => errors.push(error.message));
  await crowded.goto(url);
  const expanded = await crowded.evaluate(async () => {
    const { saveToLocalStorage } = await import('/js/storage/valueStorage.js');
    const { saveArmyComposition } = await import('/js/storage/gameSession.js');
    const { enrichEntityStats } = await import('/js/entities/model.js');
    const { entitesNest } = await import('/js/data/entityNest.js');
    const { launchLevel } = await import('/js/app/stages.js');
    const anchors = ['0:0', '0:3', '3:0', '3:2', '5:0', '5:1', '5:3', '5:4'];
    const make = (id, side, sizeInCells) => enrichEntityStats({
      ...structuredClone(entitesNest.find(unit => unit.serial === 9)), id, side, sizeInCells, level:1
    });
    const army = anchors.map((cell, i) => make(701 + i, 'A', i < 4 ? 4 : 1));
    saveToLocalStorage('selectedArmyA', army);
    saveArmyComposition({ name:'Serrée', lordId:701, roles:{'0:3':'tank', '3:2':'mage'},
      positions:Object.fromEntries(army.map((unit, i) => [unit.id, anchors[i]])) });
    saveToLocalStorage('ArmyB', { armies:{ ArmyB_compact:{ entities:[make(801, 'B', 1)], ArmyB_id:'ArmyB_compact' } } });
    saveToLocalStorage('GameStages', { stages:[{ id:'compact', biome_serial:'prison', difficulty:1, level_type:'scripted' }] });
    if (!await launchLevel({ biome:'prison', difficulty:1, levelId:'compact' })) throw Error('Compact level failed to load');
    const { entites } = await import('/js/entities/battleRoster.js');
    const { entityFootprint } = await import('/js/board/occupancy.js');
    const allies = entites.filter(unit => unit.side === 'A');
    const members = allies.flatMap(unit => entityFootprint(unit));
    return { allies: allies.length, cells: document.querySelectorAll('#hexGrid .SideA').length,
      anchors:allies.map(unit => {
        const hex = document.getElementById('Box_Entite_' + unit.id).closest('.hex');
        return hex.dataset.row + ':' + hex.dataset.col;
      }),
      occupied:new Set(members).size, own:members.every(cell => cell.classList.contains('SideA')),
      roles:[allies[1].role, allies[3].role], minion:document.getElementById('sbire_701')?.isConnected };
  });
  assert.deepEqual(expanded, { allies:8, cells:30, occupied:20, own:true, roles:['tank','mage'], minion:true,
    anchors:['0:0', '0:3', '3:0', '3:2', '5:0', '5:1', '5:3', '5:4'] });
  await crowded.close();

  const duel = await browser.newPage({ viewport: { width:1536, height:676 } });
  await setup(duel);
  // Keep the tall Torche Noire in the camera checks independently of the default commander.
  await duel.locator('.composition-command .composition-crown').dragTo(duel.locator('.composition-army [data-unit="503"]'));
  await duel.locator('.composition-clear').click();
  const duelPlay = duel.locator('.composition-play');
  async function checkDuel(file) {
    await duelPlay.click();
    await duel.waitForFunction(() => document.querySelector('#composition-menu [role=status]').textContent.includes('invincible'));
    const framing = await checkPracticeDecor(duel, 2, 'small');
    await duel.screenshot({path:resolve(output, file + '.png')});
    await duelPlay.click();
    return framing;
  }
  const closeUp = await checkDuel('duel');
  assert.equal(closeUp.zoom, 1, 'Le duel doit bénéficier du plein zoom du petit terrain.');
  assert.ok(closeUp.closerBy > 0);
  // An empty role at H3 limits the advance even with no fighter on the front line.
  await duel.locator('[data-cell="2:7"]').click();
  await duel.locator('.composition-choices [data-role="tank"]').click();
  const guarded = await checkDuel('duel-h3');
  assert.equal(guarded.closerBy, 1);
  assert.equal(await duel.locator('[data-cell="2:7"]').getAttribute('data-role'), 'tank');
  await duel.locator('.composition-clear').click();
  await duel.locator('.composition-hex[data-unit]').dragTo(duel.locator('[data-cell="0:0"]'));
  await duel.locator('[data-enemy="L3"]').dragTo(duel.locator('[data-enemy="M1"]'));
  await checkDuel('duel-a1-m1');
  await duel.locator('.composition-hex[data-unit]').dragTo(duel.locator('[data-cell="5:0"]'));
  await duel.locator('[data-enemy="M1"]').dragTo(duel.locator('[data-enemy="M6"]'));
  const wide = await checkDuel('duel-a6-m6');
  assert.ok(wide.closerBy > closeUp.closerBy);
  assert.ok(wide.zoom < closeUp.zoom, 'Le cadrage doit reculer pour deux entités en A6 et M6.');
  await duel.keyboard.press('Escape');
  const drawings = await duel.evaluate(async () => {
    const { saveArmyComposition } = await import('/js/storage/gameSession.js');
    const { saveToLocalStorage } = await import('/js/storage/valueStorage.js');
    const { entitesNest } = await import('/js/data/entityNest.js');
    const { enrichEntityStats } = await import('/js/entities/model.js');
    const { launchLevel } = await import('/js/app/stages.js');
    const { setupBoard } = await import('/js/board/controller.js');
    const enemy = enrichEntityStats({ ...structuredClone(entitesNest.find(unit => unit.serial === 1)), id:901, side:'B', level:1 });
    saveToLocalStorage('ArmyB', { armies:{ ArmyB_escort:{ entities:[enemy], ArmyB_id:'ArmyB_escort' } } });
    saveToLocalStorage('GameStages', { stages:[{ id:'escort', biome_serial:'prison', difficulty:1, level_type:'scripted' }] });
    const escort = { name:'Escorte', lordId:501, positions:{501:'3:4'},
      roles:{'3:4':'tank','3:3':'mage','2:4':'mage','2:5':'tank','2:3':'fantassin'} };
    saveArmyComposition(escort);
    if (!await launchLevel({ biome:'prison', difficulty:1, levelId:'escort' })) throw Error('Escort level failed to load');
    const inspect = () => {
      const leader = document.querySelector('#Box_Entite_501').closest('.hex').dataset;
      const x = cell => 2 * cell.col + cell.row % 2;
      const roles = [...document.querySelectorAll('#hexGrid .SideA:is(.mage-role,.tank-role,.fantassin-role)')];
      return { cells:document.querySelectorAll('#hexGrid .SideA').length,
        offsets:roles.map(({dataset:d}) => [x(d)-x(leader), d.row-leader.row, d.role]) };
    };
    const result = [inspect()];
    for (const gap of [4,5,9]) {
      saveArmyComposition({ ...escort, positions:{501:'2:0'}, roles:{'2:0':'tank', ['2:'+gap]:'mage'} });
      setupBoard(2);
      result.push(inspect());
    }
    return result;
  });
  assert.deepEqual(drawings[0], { cells:20, offsets:[[-3,-1,'fantassin'],[-1,-1,'mage'],[1,-1,'tank'],[-2,0,'mage'],[0,0,'tank']] });
  for (const [index, cells, gap] of [[1,30,4],[2,42,5],[3,210,9]]) {
    assert.deepEqual(drawings[index], { cells, offsets:[[0,0,'tank'],[gap*2,0,'mage']] });
  }
  await duel.close();

  const heights = new Map();
  for (const [allies, before, after] of [[9, 'small', 'medium'], [24, 'medium', 'large']]) {
    const sizes = await browser.newPage({ viewport: { width: 1536, height: 676 } });
    await setup(sizes, { allyCount: allies });
    for (const [index, size] of [before, after].entries()) {
      if (index) await sizes.locator('[data-enemy="M6"]').click();
      assert.doesNotMatch(await sizes.locator('#composition-menu').innerText(), /Petit terrain|Terrain moyen|Grand terrain/);
      await sizes.locator('.composition-play').click();
      await sizes.waitForFunction(() => document.querySelector('#composition-menu [role=status]').textContent.includes('invincible'));
      const total = allies + index + 1;
      const view = await checkPracticeDecor(sizes, total, size);
      heights.set(total, view.dummyHeight);
      await sizes.screenshot({path:resolve(output, 'homecamp-' + total + '.png')});
      await sizes.locator('.composition-play').click();
    }
    await sizes.locator('[data-enemy="M6"]').click();
    await sizes.keyboard.press('Delete');
    assert.equal(await sizes.locator('.composition-targets b').textContent(), '1 / 6');
    await sizes.close();
  }

  for (const limit of [10, 25]) {
    assert.ok(heights.get(limit) > heights.get(limit + 1), 'Le même mannequin en L3 doit rétrécir au changement de taille.');
  }
  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await setup(mobile);
  assert.equal(await mobile.locator('#game-shell').getAttribute('data-rotated'), 'true');
  const mobileCrown = mobile.locator('.composition-command .composition-crown');
  for (const id of [503, 501, 503]) {
    await mobileCrown.tap();
    await mobile.locator(`.composition-army [data-unit="${id}"]`).tap();
    assert.equal(await mobile.locator('.composition-commander').getAttribute('data-unit'), String(id));
  }
  await mobile.locator('.composition-clear').tap();
  assert.equal(await mobile.locator('#composition-menu footer [role=status]').textContent(), message);
  assert.equal(await mobile.locator('.composition-army .placed').count(), 1);
  await mobile.locator('[data-filter=reserve]').tap();
  assert.equal(await mobile.locator('.composition-army .codex-entity-list:visible').count(), 5);
  await mobile.locator('.composition-play').tap();
  await mobile.waitForFunction(() => document.querySelector('#composition-menu [role=status]').textContent.includes('invincible'));
  const mobilePractice = mobile.frames().find(frame => frame.url() === 'about:srcdoc');
  const portrait = await checkPracticeDecor(mobile, 2, 'small');
  assert.equal(portrait.zoom, closeUp.zoom);
  assert.ok(Math.abs(portrait.dummyHeight - closeUp.dummyHeight) < 0.002);
  assert.ok(await mobilePractice.locator('#Box_Entite_training-dummy-1').evaluate(dummy => {
    const rect = dummy.getBoundingClientRect();
    return rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight;
  }), 'Le mannequin doit être entièrement visible dès le début du test.');
  await mobile.screenshot({path:resolve(output, 'homecamp-portrait.png')});
  await mobile.locator('.composition-play').tap();
  assert.equal(await mobile.locator('.composition-army .codex-entity-list:visible').count(), 5);
  await mobile.locator('[data-enemy="K3"]').tap();
  await mobile.locator('[data-enemy="K3"]').tap();
  await mobile.locator('[data-enemy="M2"]').tap();
  assert.equal(await mobile.locator('[data-enemy="M2"]').getAttribute('draggable'), 'true');
  await mobile.locator('[data-enemy="M2"]').tap();
  await mobile.locator('.composition-targets button').tap();
  assert.equal(await mobile.locator('.composition-hex.dummy').count(), 1);
  assert.equal(await mobile.locator('#composition-menu aside nav').count(), 0, 'No duplicate shortcuts in the army sidebar');
  await mobile.locator('#composition-menu .menu-player-icons .army-codex-icon').tap();
  await mobile.locator('.army-codex-list').waitFor({ state: 'visible' });
  await mobile.locator('.army-codex-icon').tap();
  await mobile.locator('.composition-icon').tap();
  await mobile.locator('.composition-close').tap();
  await mobile.locator('.composition-icon').tap();
  await mobile.locator('[data-cell="5:9"]').tap();
  await mobile.locator('.composition-choices [data-role="tank"]').tap();
  assert.equal(await mobile.locator('[data-cell="5:9"]').getAttribute('data-role'), 'tank');
  assert.match(await mobile.locator('#composition-menu footer [role=status]').textContent(), /Case J6 · Tank/);
  await mobile.locator('[data-cell="5:9"]').tap();
  await mobile.locator('.composition-choices [data-role="gueux"]').tap();
  await mobile.locator('[data-cell="5:0"]').tap();
  assert.deepEqual(await mobile.locator('.composition-choices button span').allTextContents(), ['3', '3', '3']);
  await mobile.locator('.composition-choices [data-role="mage"]').tap();
  assert.equal(await mobile.locator('[data-count="mage"] b').textContent(), '2 / 3');
  assert.equal(await mobile.locator('.composition-hex.dummy').getAttribute('data-enemy'), 'L3');
  const finger = await mobile.context().newCDPSession(mobile);
  const start = await mobile.locator('.composition-army [data-unit="501"] .codex-entity-sprite-container').boundingBox();
  const end = await mobile.locator('[data-cell="5:0"]').boundingBox();
  for (const [type, box] of [['touchStart', start], ['touchMove', end], ['touchEnd', null]]) {
    await finger.send('Input.dispatchTouchEvent', { type, touchPoints: box ? [{ x:box.x + box.width/2, y:box.y + box.height/2 }] : [] });
  }
  assert.equal(await mobile.locator('[data-cell="5:0"]').getAttribute('data-unit'), '501');
  assert.equal(await mobile.locator('[data-cell="5:0"]').getAttribute('data-role'), 'mage');
  await checkRoleBadges(mobile);
  const badge = await mobile.locator('.composition-command .composition-crown').boundingBox();
  const recipient = await mobile.locator('.composition-army [data-unit="502"]').boundingBox();
  for (const [type, box] of [['touchStart', badge], ['touchMove', recipient], ['touchEnd', null]]) {
    await finger.send('Input.dispatchTouchEvent', { type, touchPoints: box ? [{ x:box.x + box.width/2, y:box.y + box.height/2 }] : [] });
  }
  assert.equal(await mobile.locator('.composition-army .commander').getAttribute('data-unit'), '502');
  const dummyStart = await mobile.locator('[data-enemy="L3"]').boundingBox();
  const dummyEnd = await mobile.locator('[data-enemy="M6"]').boundingBox();
  for (const [type, box] of [['touchStart', dummyStart], ['touchMove', dummyEnd], ['touchEnd', null]]) {
    await finger.send('Input.dispatchTouchEvent', { type, touchPoints: box ? [{ x:box.x + box.width/2, y:box.y + box.height/2 }] : [] });
  }
  assert.equal(await mobile.locator('.composition-hex.dummy').getAttribute('data-enemy'), 'M6');
  await mobile.screenshot({path:resolve(output, 'portrait.png')});
  assert.ok(await mobile.locator('#game-version').isVisible());
  assert.ok((await mobile.locator('#game-version').innerText()).includes(version));
  await checkAdminCamp();
  await checkFormationTokens();
  await checkProjectileSheets();
  await checkMissingProjectileSheets();
  assert.deepEqual(errors, []);
  console.log('PASS Composition, isolated combat, formation deployment and portrait touch drag');
} finally {
  await browser.close();
  server.close();
}
