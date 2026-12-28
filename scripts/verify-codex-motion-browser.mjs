import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, relative, sep, extname } from 'node:path';
import { chromium } from 'playwright';

const root = resolve('docs'), output = resolve(process.env.VERIFY_OUTPUT || 'outputs/codex-motion');
await mkdir(output, { recursive: true });
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  const path = relative(root, file);
  if (path === '..' || path.startsWith('..' + sep)) return res.writeHead(403).end();
  try {
    res.setHeader('Content-Type', ({ '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css',
      '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.webm': 'video/webm' })[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(404).end(); }
});
const browser = await chromium.launch({ channel: 'chrome', headless: true });
await new Promise(done => server.listen(0, '127.0.0.1', done));
const errors = [];
const base = `http://127.0.0.1:${server.address().port}/index.html`;
const motion = 'canvas.codex-portrait-animation';
const camera = 'button.codex-portrait-camera';
const models = ['torche-noire', 'porc-bas-fond', 'lance-jarret'];
async function setup(page, all = false) {
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(10000);
  await page.goto(base);
  await page.locator('.entity-loot').first().waitFor();
  const keys = await page.evaluate(async all => {
    const { entitesNest } = await import('/js/data/entityNest.js');
    const { entityVisuals } = await import('/js/data/entityVisuals.js');
    const { enrichEntityStats } = await import('/js/entities/model.js');
    const { saveToLocalStorage } = await import('/js/storage/valueStorage.js');
    const { saveArmyComposition } = await import('/js/storage/gameSession.js');
    const { getProfanationTemplate } = await import('/js/procedural/proc-bareme.js');
    (await import('/js/storage/playerState.js')).setAdminMode(true);
    const army = [10, 2, 716, 8, 900015, 1, 20].map((serial, i) => enrichEntityStats({
      ...structuredClone(entitesNest.find(unit => unit.serial === serial)), id: 501 + i,
      side: 'A', level: 1, statut: ['alive'], stats: {}, stuff: {}, resourceStocks: {}
    }));
    const summon = getProfanationTemplate(1);
    army.push(enrichEntityStats({ ...summon, id: 508, side: 'A', statut: ['alive'],
      stats: {}, stuff: {}, resourceStocks: {} }));
    // Une classe sans rendu conserve son sprite même si le fichier est aussi utilisé ailleurs.
    if (!all) army.push(enrichEntityStats({
      ...structuredClone(entitesNest.find(unit => unit.serial === 1)), ...entityVisuals('baliseur-soin'),
      class: 'sans-animation', name: 'Portrait fixe', id: 529, side: 'A', level: 1,
      statut: ['alive'], stats: {}, stuff: {}, resourceStocks: {},
    }));
    if (!all) army.push(enrichEntityStats({
      ...structuredClone(entitesNest.find(unit => unit.serial === 1)), ...entityVisuals('baliseur-soin'),
      name: 'Baliseur', id: 528, side: 'A', level: 1, statut: ['alive'], stats: {}, stuff: {}, resourceStocks: {},
    }));
    const keys = [];
    // The portrait exists before a recruitable Sangogne is in the roster.
    const sangogne = entitesNest.find(unit => unit.class === 'sangogne-viperine') ?? {
      ...entitesNest.find(unit => unit.serial === 1), ...entityVisuals('sangogne-viperine'), name: 'Sangogne vipérine',
    };
    if (!all) army.push(enrichEntityStats({ ...structuredClone(sangogne), id: 509, side: 'A', level: 1,
      statut: ['alive'], stats: {}, stuff: {}, resourceStocks: {} }));
    if (!all) army.push(enrichEntityStats({
      ...structuredClone(entitesNest.find(unit => unit.class === 'precheur-eteint')),
      id: 510, side: 'A', level: 1, statut: ['alive'], stats: {}, stuff: {}, resourceStocks: {},
    }));
    if (!all) army.push(enrichEntityStats({
      ...structuredClone(entitesNest.find(unit => unit.class === 'foudre-fange')),
      id: 511, side: 'A', level: 1, statut: ['alive'], stats: {}, stuff: {}, resourceStocks: {},
    }));
    if (!all) army.push(enrichEntityStats({
      ...structuredClone(entitesNest.find(unit => unit.serial === 1)), ...entityVisuals('goinfre-vase'),
      name: 'Goinfre-Vase', id: 525, side: 'A', level: 1, statut: ['alive'], stats: {}, stuff: {}, resourceStocks: {},
    }));
    if (!all) army.push(enrichEntityStats({
      ...structuredClone(entitesNest.find(unit => unit.serial === 1)), ...entityVisuals('versa-soufle'),
      name: 'Versa-Soufflé', id: 526, side: 'A', level: 1, statut: ['alive'], stats: {}, stuff: {}, resourceStocks: {},
    }));
    if (!all) army.push(enrichEntityStats({
      ...structuredClone(entitesNest.find(unit => unit.class === 'mimic')),
      id: 527, side: 'A', level: 1, statut: ['alive'], stats: {}, stuff: {}, resourceStocks: {},
    }));
    if (all) {
      const { portraits } = await import('/js/rendering/portraits/catalog.js');
      for (const key of portraits.keys()) {
        const model = [summon, sangogne].find(unit => unit.class === key)
          ?? entitesNest.find(unit => unit.class === key && (!unit.adminOnly || unit.isTrainingDummy));
        const base = './media/entites/' + key + '/';
        const template = model || { ...entitesNest.find(unit => unit.serial === 1), class: key,
          name: key, sprite: base + 'sprite.png', portrait: base + 'portrait.jpg' };
        keys.push(key);
        army.push(enrichEntityStats({ ...structuredClone(template), id: 600 + keys.length, side: 'A',
          level: 1, statut: ['alive'], stats: {}, stuff: {}, resourceStocks: {} }));
      }
    }
    saveToLocalStorage('selectedArmyA', army);
    saveToLocalStorage('CodexMenuIndex', 1);
    saveArmyComposition({ name: 'Veille', lordId: 501, roles: {}, positions: { 501: '1:3', 502: '2:4' } });
    return keys;
  }, all);
  await page.reload();
  await page.locator('.army-codex-icon').click();
  await page.locator('#CodexEntityList_501').waitFor();
  return keys;
}
const open = (page, id, dual = false) => page.evaluate(async ([id, dual]) => {
  const { EntityCodexDetails } = await import('/js/ui/codex/index.js');
  EntityCodexDetails(id, dual);
}, [id, dual]);

const snapshot = canvas => canvas.evaluate(node => node.toDataURL());
const card = '.codex-profile-portrait';

async function verifyCard(page, id) {
  const view = page.locator('#codex-entity_' + id);
  const canvas = view.locator(motion);
  await canvas.waitFor();
  const geometry = await canvas.evaluate(canvas => {
    const sprite = canvas.parentElement, image = sprite.querySelector('img.codex-scan-image');
    const card = sprite.closest('.codex-profile-portrait');
    const target = image.getBoundingClientRect();
    const aura = sprite.querySelector('.aura-container');
    const rect = canvas.getBoundingClientRect(), box = card.getBoundingClientRect();
    const { width, height } = canvas;
    const alpha = canvas.getContext('2d').getImageData(0, 0, width, height).data;
    let opaque = 0;
    for (let i = 3; i < alpha.length; i += 4) opaque += alpha[i] >= 128;
    return {
      rendered: opaque > width * height * .02 && opaque < width * height * .95,
      anchor: Math.abs(canvas.offsetTop + parseFloat(getComputedStyle(canvas).transformOrigin.split(' ')[1])
        - sprite.clientHeight * Number(getComputedStyle(sprite).getPropertyValue('--portrait-foot-y'))) < 2,
      contained: rect.left >= box.left - 1 && rect.right <= box.right + 1
        && rect.top >= box.top - 1 && rect.bottom <= box.bottom + 1,
      interactive: getComputedStyle(canvas).pointerEvents === 'none' && image.dataset.dropable === 'true'
        && document.elementFromPoint(target.left + target.width / 2, target.top + target.height / 2) === image,
      ready: getComputedStyle(image).opacity === '0' && getComputedStyle(image).animationName === 'none'
        && image.naturalWidth > 0 && !!aura && aura.clientWidth === sprite.clientWidth,
    };
  });
  assert.ok(Object.values(geometry).every(Boolean), JSON.stringify({ id, geometry }));
  return canvas;
}

async function checkPelvis(canvas) {
  const result = await canvas.evaluate(node => {
    const ctx = node.getContext('2d');
    const alpha = (x, y) => ctx.getImageData(x, y, 1, 1).data[3];
    // Same VP9 alpha tolerance as the clip loader, below the moving fingertips.
    return [node.width, node.height, alpha(94, 161), alpha(94, 169), alpha(94, 193) <= 8];
  });
  assert.deepEqual(result, [240, 220, 255, 255, true], 'Solid pelvis and clear space between the feet');
}

async function check(mobile) {
  const page = await browser.newPage({ viewport: mobile ? { width: 390, height: 844 } : { width: 1536, height: 800 },
    isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 3 : 1 });
  const requests = [];
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (/\/pleureuse-transcandee\/(habit\.webp|larmes\.webp|priere\.bin|apparition\.webm)$/.test(path)
      || /\/precheur-eteint\/(veille\.webp|ascension\.webm)$/.test(path)
      || /\/mimic\/(coffre\.webp|eveil\.webm)$/.test(path)
      || /\/goinfre-vase\/(grattage\.webp|repas\.webm)$/.test(path)
      || path.includes('/media/animations/') || /\/animation(-\d+)?\.webp$/.test(path)) requests.push(path);
  });
  await setup(page);
  assert.deepEqual(requests, [], 'No animation in the level or army preload');
  const label = page.locator('#game-version');
  assert.ok(await label.isVisible());
  assert.ok((await label.textContent()).includes(await page.evaluate(async () => (await import('/js/debug/admin.js')).GAME_VERSION)));
  await page.clock.install();
  await open(page, 505);
  await verifyCard(page, 505);
  assert.equal(await page.locator(camera).isEnabled(), true);
  await open(page, 529);
  await page.locator('[data-portrait-ready=true]').waitFor();
  assert.equal(await page.locator(motion).count(), 0);
  assert.equal(await page.locator(camera).count(), 0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, 501);
  await page.locator('[data-portrait-ready=true]').waitFor();
  await page.waitForTimeout(100);
  assert.deepEqual(requests, []);
  assert.equal(await page.locator(camera).isDisabled(), true);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  for (const [i, model] of models.entries()) {
    if (i) await open(page, 501 + i);
    const canvas = await verifyCard(page, 501 + i);
    assert.deepEqual(requests, models.slice(0, i + 1).map(key => '/media/entites/' + key + '/animation.webp'));
    assert.equal(await canvas.getAttribute('data-motion'), 'idle');
    const initial = await snapshot(canvas);
    await page.clock.fastForward(320);
    assert.ok(await snapshot(canvas) !== initial, 'The rest pose changes');
    const device = mobile ? 'mobile' : 'desktop';
    await page.locator(card).screenshot({ path: resolve(output, model + '-' + device + '.png') });
    // Screenshots take real time. Sample across the 4–8 s start window so
    // the shortest gesture cannot finish between the capture and the check.
    await page.clock.fastForward(3800);
    for (let step = 0; step < 4 && await canvas.getAttribute('data-motion') === 'idle'; step++) {
      await page.clock.fastForward(1000);
    }
    assert.equal(await canvas.getAttribute('data-motion'), 'special', model);
    await verifyCard(page, 501 + i);
    await page.clock.fastForward(6100);
    assert.equal(await canvas.getAttribute('data-motion'), 'idle');
    await page.clock.fastForward(5000);
    assert.equal(await canvas.getAttribute('data-motion'), 'idle', 'The next special observes a rest period');
  }

  await open(page, 502);
  await open(page, 504, true);
  await page.locator(motion).nth(1).waitFor();
  await verifyCard(page, 502);
  await verifyCard(page, 504);
  assert.equal(requests.length, 3, 'Comparison reuses the loaded texture');
  await page.screenshot({ path: resolve(output, mobile ? 'comparison-mobile.png' : 'comparison-desktop.png') });
  await page.locator(camera).first().click();
  assert.equal(await page.locator(motion).count(), 0);
  assert.equal(await page.locator(camera + '[aria-pressed=false]').count(), 2);
  for (const sprite of await page.locator('img.codex-scan-image').all()) {
    assert.ok(await sprite.evaluate(node => getComputedStyle(node).opacity === '1'
      && getComputedStyle(node).animationName !== 'none'), 'Classic CSS idle resumes');
  }
  await page.locator(camera).last().press('Enter');
  await page.locator(motion).nth(1).waitFor();
  const left = page.locator('#codex-entity_502');
  const canvas = left.locator(motion);
  await left.evaluate(node => { node.style.visibility = 'hidden'; });
  await page.waitForTimeout(90);
  const frozen = await snapshot(canvas);
  await page.clock.fastForward(1000);
  assert.ok(await snapshot(canvas) === frozen);
  await left.evaluate(node => { node.style.visibility = ''; });
  await page.waitForTimeout(160);
  assert.ok(await snapshot(canvas) !== frozen);
  await open(page, 504);
  await left.locator('[data-section="Stats"].codex-inner-menu').click();
  await verifyCard(page, 502);
  await left.locator('[data-section="Informations"].codex-inner-menu').click();
  await canvas.waitFor({ state: 'detached' });
  await left.locator('[data-section="Profil"].codex-inner-menu').click();
  await verifyCard(page, 502);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await canvas.waitFor({ state: 'detached' });
  assert.equal(await left.locator('img.codex-scan-image').evaluate(node => getComputedStyle(node).opacity), '1');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await canvas.waitFor();
  const removed = await canvas.elementHandle();
  await left.locator('.window-close').first().click();
  await page.waitForTimeout(90);
  const before = await snapshot(removed);
  await page.clock.fastForward(1200);
  assert.ok(await snapshot(removed) === before, 'Closed cards stop drawing');
  assert.equal(await page.locator(motion).count(), 0);
  assert.equal(requests.length, 3);
  await open(page, 501);
  await page.locator(camera).click();
  await page.reload();
  await page.locator('.army-codex-icon').click();
  await open(page, 506);
  await page.locator(camera + '[aria-pressed=false]').waitFor();
  await page.waitForTimeout(120);
  assert.equal(await page.locator(motion).count(), 0);
  assert.equal(requests.length, 3, 'Disabled preference survives reload without a download');
  await page.locator(camera).click();
  const fly = await verifyCard(page, 506);
  const rest = await snapshot(fly);
  await page.clock.fastForward(480);
  assert.notEqual(await snapshot(fly), rest, 'Breathing animates the fly before the first gesture');
  assert.equal(await fly.getAttribute('data-gesture'), 'idle');
  assert.equal(requests.at(-1), '/media/entites/mouche-asticoteuse/animation.webp');
  await page.clock.fastForward(3500);
  assert.equal(requests.filter(path => path.includes('/mouche-asticoteuse/')).length, 1, 'No extra sheets for fly gestures');
  await open(page, 507);
  const prayer = await verifyCard(page, 507);
  const directory = '/media/entites/pleureuse-transcandee/';
  assert.deepEqual(requests.filter(path => path.startsWith(directory)).sort(),
    ['habit.webp', 'larmes.webp', 'priere.bin'].map(file => directory + file), 'No video on opening');
  const pose = await snapshot(prayer);
  await page.clock.fastForward(300);
  assert.notEqual(await snapshot(prayer), pose, 'The prayer is animated');
  await page.locator(camera).click();
  await prayer.waitFor({ state: 'detached' });
  assert.ok(await page.locator('img.codex-scan-image').evaluate(node =>
    getComputedStyle(node).opacity === '1' && getComputedStyle(node).animationName !== 'none'));

  for (const [id, key] of [[508, 'aberration-profanee'], [509, 'sangogne-viperine']]) {
    const before = requests.length;
    await open(page, id);
    await page.locator(camera).click();
    const portrait = await verifyCard(page, id);
    const breath = await snapshot(portrait);
    await page.clock.fastForward(480);
    assert.notEqual(await snapshot(portrait), breath, key + ' breathes');
    for (let i = 0; i < 10 && await portrait.getAttribute('data-motion') === 'idle'; i++) {
      await page.clock.fastForward(850);
    }
    assert.equal(await portrait.getAttribute('data-motion'), 'special', key);
    assert.equal(requests.length, before, key + ' reuses existing sprites without extra sheets');
    await page.locator(camera).click();
    await portrait.waitFor({ state: 'detached' });
    assert.ok(await page.locator('img.codex-scan-image.' + key).evaluate(node =>
      getComputedStyle(node).opacity === '1' && getComputedStyle(node).animationName !== 'none'));
  }

  await open(page, 510);
  await page.locator(camera).click();
  const mystic = await verifyCard(page, 510);
  const base = '/media/entites/precheur-eteint/';
  assert.deepEqual(requests.filter(path => path.startsWith(base)), [base + 'veille.webp']);
  const restPose = await snapshot(mystic);
  await page.clock.fastForward(380);
  assert.notEqual(await snapshot(mystic), restPose, 'The mystic moves before the clip');
  const clip = page.locator('video.codex-portrait-animation');
  for (let i = 0; i < 20 && !await clip.count(); i++) {
    await page.clock.fastForward(800);
    await page.waitForTimeout(80);
  }
  await clip.waitFor();
  await page.waitForFunction(() => {
    const video = document.querySelector('video.codex-portrait-animation');
    return video && !video.paused && video.currentTime > 0;
  });
  assert.deepEqual(requests.filter(path => path.startsWith(base)), [base + 'veille.webp', base + 'ascension.webm']);
  assert.ok(await clip.evaluate(node => {
    const rect = node.getBoundingClientRect();
    const box = node.previousElementSibling.getBoundingClientRect();
    return node.muted && node.playsInline && node.videoWidth === 244 && node.videoHeight === 252
      && getComputedStyle(node).pointerEvents === 'none'
      && ['left', 'top', 'width', 'height'].every(key => Math.abs(rect[key] - box[key]) < 1);
  }), 'The clip covers the same area as the canvas and leaves the sprite interactive');
  const handle = await clip.elementHandle();
  await page.locator(camera).click();
  await clip.waitFor({ state: 'detached' });
  assert.ok(await handle.evaluate(node => node.paused && !node.hasAttribute('src')));
  assert.equal(await page.locator(motion).count(), 0);
  assert.equal(await page.locator('img.codex-scan-image').evaluate(node => getComputedStyle(node).opacity), '1');

  await open(page, 511);
  await page.locator(camera).click();
  const archer = await verifyCard(page, 511);
  assert.deepEqual(await archer.evaluate(node => [node.width, node.height]), [336, 240]);
  // The idle loop can pass through the same pose on the way back.
  const poses = new Set([await snapshot(archer)]);
  for (let i = 0; i < 2; i++) {
    await page.clock.fastForward(240);
    poses.add(await snapshot(archer));
  }
  assert.ok(poses.size > 1, 'Foudre-fange breathes on its native canvas');
  await page.clock.fastForward(8500);
  assert.equal(await archer.getAttribute('data-motion'), 'special');
  await page.clock.fastForward(15000);
  assert.equal(await archer.getAttribute('data-motion'), 'idle');
  assert.deepEqual(requests.filter(path => path.includes('/foudre-fange/')),
    ['/media/entites/foudre-fange/animation.webp']);
  await page.locator(camera).click();
  await archer.waitFor({ state: 'detached' });
  assert.ok(await page.locator('img.codex-scan-image.foudre-fange').evaluate(node =>
    getComputedStyle(node).opacity === '1' && getComputedStyle(node).animationName !== 'none'));
  assert.equal(await page.evaluate(async () => {
    const { cachedResourceImage } = await import('/js/data/loaderList.js');
    return cachedResourceImage('./media/entites/foudre-fange/animation.webp');
  }), null, 'Stopping the portrait releases the large sheet');

  await open(page, 525);
  await page.locator(camera).click();
  const glutton = await verifyCard(page, 525);
  const folder = '/media/entites/goinfre-vase/';
  const loaded = () => requests.filter(path => path.startsWith(folder));
  assert.deepEqual(loaded(), [folder + 'grattage.webp']);
  await checkPelvis(glutton);
  for (let step = 0; step < 20 && await glutton.getAttribute('data-motion') === 'idle'; step++) {
    await page.clock.fastForward(800);
    await page.waitForTimeout(80);
  }
  assert.equal(await glutton.getAttribute('data-motion'), 'special');
  assert.deepEqual(loaded(), [folder + 'grattage.webp', folder + 'repas.webm']);
  await page.clock.fastForward(2400);
  await checkPelvis(glutton);
  await page.clock.fastForward(4000);
  assert.equal(await glutton.getAttribute('data-motion'), 'idle');
  await checkPelvis(glutton);

  await open(page, 526);
  const runner = await verifyCard(page, 526);
  assert.deepEqual(await runner.evaluate(node => [node.width, node.height]), [1264, 560]);
  const sheets = await page.evaluateHandle(async () => {
    const { cachedResourceImage } = await import('/js/data/loaderList.js');
    return () => ['', '-2', '-3'].map(suffix =>
      cachedResourceImage('./media/entites/versa-soufle/animation' + suffix + '.webp'));
  });
  assert.deepEqual(await sheets.evaluate(get => get().map(Boolean)), [true, false, false]);
  const hasStreaks = () => runner.evaluate(node => {
    const pixels = node.getContext('2d').getImageData(0, 0, 600, 160).data;
    return pixels.some((value, i) => i % 4 === 3 && value > 8);
  });
  for (let step = 0; step < 34 && await runner.getAttribute('data-motion') === 'idle'; step++) {
    await page.clock.fastForward(500);
    if (step === 10) await page.waitForFunction(get => get().every(Boolean), sheets);
  }
  assert.equal(await runner.getAttribute('data-motion'), 'special');
  assert.equal(await hasStreaks(), false);
  await page.clock.fastForward(3200);
  assert.equal(await hasStreaks(), true, 'Speed lines appear during the sprint');
  await page.locator(card).screenshot({ path: resolve(output, 'versa-soufle-sprint-' + (mobile ? 'mobile' : 'desktop') + '.png') });
  if (!mobile) await checkVersaGaits(sheets);
  await page.clock.fastForward(1900);
  assert.equal(await hasStreaks(), false, 'Skipping to braking clears the previous streaks');
  await page.clock.fastForward(1800);
  assert.equal(await runner.getAttribute('data-motion'), 'idle');
  assert.deepEqual(await sheets.evaluate(get => get().map(Boolean)), [true, false, false]);
  assert.deepEqual(requests.filter(path => path.includes('/versa-soufle/')).sort(),
    ['', '-2', '-3'].map(suffix => '/media/entites/versa-soufle/animation' + suffix + '.webp').sort());
  await page.locator(camera).click();
  await runner.waitFor({ state: 'detached' });
  assert.deepEqual(await sheets.evaluate(get => get().map(Boolean)), [false, false, false]);
  await sheets.dispose();
  assert.equal(await page.locator('img.codex-scan-image.versa-soufle').evaluate(node =>
    getComputedStyle(node).opacity === '1' && getComputedStyle(node).animationName !== 'none'), true);

  await open(page, 527);
  const mimicFiles = () => requests.filter(path => path.includes('/mimic/'));
  assert.deepEqual(mimicFiles(), [], 'The classic Mimic does not load the animation');
  await page.locator(camera).click();
  const chest = await verifyCard(page, 527);
  const closed = await snapshot(chest);
  await page.clock.fastForward(480);
  assert.equal(await snapshot(chest), closed, 'The chest stays shut at rest');
  assert.deepEqual(mimicFiles(), ['/media/entites/mimic/coffre.webp']);
  for (let step = 0; step < 20 && !await clip.count(); step++) {
    await page.clock.fastForward(800);
    await page.waitForTimeout(80);
  }
  await clip.waitFor();
  assert.deepEqual(mimicFiles(), ['/media/entites/mimic/coffre.webp', '/media/entites/mimic/eveil.webm']);
  assert.deepEqual(await clip.evaluate(v => [v.videoWidth, v.videoHeight, v.duration]), [590, 500, 26.4]);
  await page.clock.fastForward(5000);
  await page.waitForFunction(() => {
    const video = document.querySelector('video.codex-portrait-animation');
    return video && !video.seeking && video.currentTime >= 5;
  });
  await page.locator(card).screenshot({ path: resolve(output, 'mimic-eyes-' + (mobile ? 'mobile' : 'desktop') + '.png') });
  await page.clock.fastForward(22000);
  await clip.waitFor({ state: 'detached' });
  assert.equal(await chest.getAttribute('data-motion'), 'idle');
  assert.equal(await snapshot(chest), closed, 'The cycle returns to the closed chest');

  await open(page, 528);
  const beacon = await verifyCard(page, 528);
  const still = await snapshot(beacon);
  await page.clock.fastForward(480);
  assert.notEqual(await snapshot(beacon), still, 'The Baliseur moves at rest');
  await page.clock.fastForward(7800);
  assert.equal(await beacon.getAttribute('data-motion'), 'special');
  assert.deepEqual(requests.filter(path => path.includes('/baliseur-soin/')),
    ['/media/entites/baliseur-soin/animation.webp'], 'One sheet for the nervous idle and the spark');
  await page.locator(camera).click();
  await beacon.waitFor({ state: 'detached' });
  assert.ok(await page.locator('img.codex-scan-image.baliseur-soin').evaluate(node =>
    getComputedStyle(node).opacity === '1' && getComputedStyle(node).animationName !== 'none'));
  assert.equal(await page.evaluate(async () => {
    const { cachedResourceImage } = await import('/js/data/loaderList.js');
    return cachedResourceImage('./media/entites/baliseur-soin/animation.webp');
  }), null, 'Stopping the spark releases the Baliseur sheet');
  await page.close();
}

// Le premier tirage choisit la rotation. Le suivant impose le salut, puis
// l'aléatoire normal reprend pour les autres portraits de la collection.
async function checkFireling(page, id) {
  const select = await page.evaluateHandle(() => {
    const original = crypto.getRandomValues;
    let value = 0;
    crypto.getRandomValues = function (array) {
      if (array instanceof Uint32Array && array.length === 1) return array.fill(value);
      return original.call(this, array);
    };
    return next => {
      if (next === null) delete crypto.getRandomValues;
      else value = next;
    };
  });
  const requests = [];
  const listener = request => {
    const path = new URL(request.url()).pathname;
    if (path.includes('/fireling/animation') || path.endsWith('/fireling/motion.bin')) requests.push(path.split('/').pop());
  };
  page.on('request', listener);
  try {
    // Keep the 60 Hz clock independent from the time needed to decode the HD sheets.
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 500));
    await open(page, id);
    for (let i = 0; i < 200 && !await page.locator(motion).count(); i++) {
      await page.clock.fastForward(16);
      await page.waitForTimeout(75);
    }
    const canvas = await verifyCard(page, id);
    assert.ok(await page.locator('img.codex-scan-image').evaluate(node => node.classList.contains('fireling')));
    assert.deepEqual(await canvas.evaluate(node => [node.width, node.height]), [1008, 672]);
    const sheet = await page.evaluateHandle(async () => {
      const { cachedResourceImage } = await import('/js/data/loaderList.js');
      return page => cachedResourceImage('./media/entites/fireling/animation' + (page === 1 ? '' : '-' + page) + '.webp');
    });
    const waitForPages = async pages => {
      for (let i = 0; i < 200; i++) {
        if (await sheet.evaluate((get, ids) => ids.every(id => get(id)), pages)) {
          return sheet.evaluateHandle((get, ids) => ids.map(get), pages);
        }
        await page.waitForTimeout(75);
      }
      assert.fail('Fireling sheets missing: ' + pages);
    };
    const main = await sheet.evaluateHandle(get => get(1));
    assert.ok(await main.evaluate(image => image instanceof ImageBitmap && image.width === 3872));
    assert.deepEqual(requests.slice().sort(), ['animation.webp', 'motion.bin']);
    await page.locator(card).screenshot({ path: resolve(output, 'fireling-idle.png') });
    await checkFirelingMotion(main);
    await select.evaluate(set => set(0x80000000));
    await page.clock.fastForward(1500);
    const turn = await waitForPages([2, 3, 4]);
    assert.equal(await canvas.getAttribute('data-motion'), 'idle');
    await page.clock.fastForward(3450);
    assert.equal(await canvas.getAttribute('data-motion'), 'special');
    await page.locator(card).screenshot({ path: resolve(output, 'fireling-gesture.png') });
    assert.deepEqual(requests.slice().sort(), ['animation-2.webp', 'animation-3.webp', 'animation-4.webp',
      'animation.webp', 'motion.bin'], 'No greeting sheets during the run');
    await page.clock.fastForward(5500);
    assert.equal(await canvas.getAttribute('data-motion'), 'idle');
    assert.ok(await turn.evaluate(images => images.every(image => image.width === 0)));
    await turn.dispose();
    // Avec le tirage médian, le repos dure huit cycles de 2,1 s.
    await page.clock.fastForward(14600);
    const extra = await waitForPages([5, 6]);
    assert.deepEqual(await extra.evaluate(images => images.map(image => image.height)), [3631, 3823]);
    assert.equal(await canvas.getAttribute('data-motion'), 'idle');
    for (let n = 0; n < 12 && await canvas.getAttribute('data-motion') === 'idle'; n++) {
      await page.clock.fastForward(400);
    }
    assert.equal(await canvas.getAttribute('data-motion'), 'special');
    await page.clock.fastForward(2450);
    await page.locator(card).screenshot({ path: resolve(output, 'fireling-salut.png') });
    await page.clock.fastForward(4500);
    assert.equal(await canvas.getAttribute('data-motion'), 'idle');
    assert.deepEqual(requests.slice().sort(), ['animation-2.webp', 'animation-3.webp', 'animation-4.webp',
      'animation-5.webp', 'animation-6.webp', 'animation.webp', 'motion.bin']);
    assert.ok(await extra.evaluate(images => images.every(image => image.width === 0)), 'Greeting bitmaps closed');
    assert.ok(await sheet.evaluate(get => !!get(1) && [2, 3, 4, 5, 6].every(id => !get(id))));
    await extra.dispose();
    await sheet.dispose();
    await page.clock.resume();
    await page.locator(camera).click();
    await canvas.waitFor({ state: 'detached' });
    assert.equal(await main.evaluate(image => image.width), 0, 'The last card released the idle sheet');
    await main.dispose();
    assert.ok(await page.evaluate(async () => {
      const { cachedResourceUrl } = await import('/js/data/loaderList.js');
      return !cachedResourceUrl('./media/entites/fireling/motion.bin').startsWith('blob:');
    }));
    await page.locator(camera).click();
    await canvas.waitFor();
    assert.equal(await canvas.getAttribute('data-motion'), 'idle');
  } finally {
    page.off('request', listener);
    await select.evaluate(set => set(null));
    await select.dispose();
  }
}

async function checkFirelingMotion(main) {
  const result = await main.evaluate(async image => {
    const { portraits } = await import('/js/rendering/portraits/catalog.js');
    const { cachedResourceUrl } = await import('/js/data/loaderList.js');
    const spec = portraits.get('fireling');
    const { createRenderer } = await spec.renderer();
    const motion = await (await fetch(cachedResourceUrl(spec.sources[1]))).arrayBuffer();
    const canvas = document.createElement('canvas');
    canvas.width = spec.left + spec.right;
    canvas.height = spec.above + spec.below;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.translate(spec.left, spec.above);
    const request = new AbortController();
    try {
      const draw = createRenderer([image, motion], request.signal);
      function sample(step) {
        draw(ctx, step, false);
        return ctx.getImageData(310, 64, 340, 340).data;
      }
      // A canvas readback can round translucent RGB differently after the
      // WebGL upload. Compare visible colours to within one 8-bit level.
      const same = (a, b) => a.every((value, i) => i % 4 === 3 ? value === b[i]
        : Math.abs(value - b[i]) * a[i | 3] <= 255);
      const before = sample(42), middle = sample(43), after = sample(44);
      const skipped = sample(43);
      return {
        cadence: [spec.fps, spec.idle, ...spec.special],
        interpolated: !same(before, middle) && !same(middle, after),
        seek: same(middle, skipped), redraw: same(before, sample(42)),
      };
    } finally { request.abort(); }
  });
  assert.deepEqual(result, { cadence: [60, 126, 306, 252], interpolated: true, seek: true, redraw: true });
}

async function checkFingerWatch(page, canvas) {
  const sheets = await page.evaluateHandle(async () => {
    const { cachedResourceImage } = await import('/js/data/loaderList.js');
    return ['', '-2'].map(suffix => cachedResourceImage('./media/entites/grouille-doigt/animation' + suffix + '.webp'));
  });
  try {
    assert.deepEqual(await sheets.evaluate(images => images.map(image => image.width)), [277, 1552]);
    // Sample the renderer at exact steps independently of the card's random opening offset.
    const poses = await sheets.evaluate(async images => {
      const { createRenderer } = await import('/js/rendering/portraits/grouilleDoigt.js');
      const draw = createRenderer(images);
      const surface = document.createElement('canvas');
      surface.width = 296;
      surface.height = 220;
      const ctx = surface.getContext('2d', { willReadFrequently: true });
      ctx.translate(148, 200);
      function pose(frame, standing) {
        draw(ctx, frame, standing);
        const rgba = ctx.getImageData(0, 0, 296, 220).data;
        let left = 296, right = 0, top = 220, shadow = 0;
        for (let i = 3; i < rgba.length; i += 4) {
          const x = (i >> 2) % 296, y = Math.floor((i >> 2) / 296);
          if (y >= 201 && rgba[i] > 50) shadow++;
          if (rgba[i] < 190) continue;
          left = Math.min(left, x);
          right = Math.max(right, x);
          top = Math.min(top, y);
        }
        return { left, right, top, shadow };
      }
      const rest = pose(0, false), right = pose(309, false), left = pose(373, false);
      const high = [60, 144, 219].map(n => pose(n, true));
      const back = pose(259, true);
      return {
        crawl: right.left > rest.left + 15 && left.left < rest.left - 10,
        standing: high.every(p => p.top < 25 && p.left === high[0].left),
        moving: high[1].right > high[0].right + 2,
        grounded: [rest, right, left, ...high, back].every(p => p.shadow > 400),
        settled: back.top === rest.top && back.left === rest.left && back.right === rest.right,
      };
    });
    assert.deepEqual(poses, { crawl: true, standing: true, moving: true, grounded: true, settled: true });
    await page.clock.fastForward(2500);
    assert.equal(await canvas.getAttribute('data-motion'), 'special');
    await page.locator(card).screenshot({ path: resolve(output, 'grouille-doigt-debout.png') });
    await page.clock.fastForward(8500);
    assert.equal(await canvas.getAttribute('data-motion'), 'idle');
    assert.deepEqual(await sheets.evaluate(images => images.map(image => image.width)), [277, 0],
      'Returning to the ground releases the standing sheet');
  } finally {
    await sheets.dispose();
  }
}

async function checkWormDive(page, canvas) {
  const sheets = await page.evaluateHandle(async () => {
    const { cachedResourceImage } = await import('/js/data/loaderList.js');
    return ['', '-2'].map(suffix => cachedResourceImage('./media/entites/vers-basique/animation' + suffix + '.webp'));
  });
  try {
    assert.deepEqual(await sheets.evaluate(images => images.map(image => image.width)), [1872, 1840]);
    // Sample exact poses independently of the random start time of the real dive.
    const shadow = await sheets.evaluate(async images => {
      const { createRenderer } = await import('/js/rendering/portraits/verCyclope.js');
      const draw = createRenderer(images);
      const surface = document.createElement('canvas');
      surface.width = 232;
      surface.height = 168;
      const ctx = surface.getContext('2d', { willReadFrequently: true });
      ctx.translate(116, 152);
      const contacts = frame => {
        draw(ctx, frame, true);
        return [58, 188].map(x => ctx.getImageData(x, 158, 1, 1).data[3] > 64);
      };
      const entry = contacts(27), tail = contacts(41);
      const underground = [67, 68, 69].map(frame => {
        draw(ctx, frame, true);
        return !ctx.getImageData(0, 0, 232, 168).data.some(Boolean);
      });
      return { entry, tail, underground, exit: contacts(84) };
    });
    assert.deepEqual(shadow, { entry: [true, true], tail: [false, true],
      underground: [true, true, true], exit: [true, false] });
    await page.clock.fastForward(6000);
    assert.equal(await canvas.getAttribute('data-motion'), 'idle');
    assert.deepEqual(await sheets.evaluate(images => images.map(image => image.width)), [1872, 0],
      'Returning to idle closes only the dive bitmap');
  } finally {
    await sheets.dispose();
  }
}

async function checkSnailSkin(canvas) {
  const samples = await canvas.evaluate(async () => {
    const { cachedResourceImage } = await import('/js/data/loaderList.js');
    const { createRenderer } = await import('/js/rendering/portraits/escargot.js');
    const sheet = cachedResourceImage('./media/entites/escargot-coulissant/animation.webp');
    const target = document.createElement('canvas');
    target.width = 588;
    target.height = 344;
    const ctx = target.getContext('2d', { willReadFrequently: true });
    ctx.translate(236, 316);
    const draw = createRenderer([sheet]);
    function snapshot(index, render = draw) {
      ctx.clearRect(-236, -316, 588, 344);
      render(ctx, index % 100, index >= 100);
      return target.toDataURL();
    }
    // Start with the opening frame, as on the card. Chrome can rasterize the
    // first draw on a new canvas differently from subsequent draws.
    snapshot(0);
    // The skin repeats every 50 frames, but eyes and bubbles have their own timing.
    const rest = snapshot(18), next = snapshot(68);
    const bubble = snapshot(151), burst = snapshot(164);
    return {
      independent: rest !== next && bubble !== burst && bubble !== rest,
      restored: snapshot(18) === rest && snapshot(68) === next,
      fresh: snapshot(68, createRenderer([sheet])) === next
    };
  });
  assert.deepEqual(samples, { independent: true, restored: true, fresh: true },
    'Snail skin reuse must preserve the pose and leave no trace of the bubble');
}

async function checkBaliseurLining(canvas) {
  const seams = await canvas.evaluate(async () => {
    const { portraits } = await import('/js/rendering/portraits/catalog.js');
    const { cachedResourceImage } = await import('/js/data/loaderList.js');
    const { createRenderer } = await portraits.get('baliseur-soin').renderer();
    const draw = createRenderer([cachedResourceImage('./media/entites/baliseur-soin/animation.webp')]);
    // Sample the left sleeve and collar in the original 560 × 512 artwork.
    const crop = document.createElement('canvas');
    crop.width = 20;
    crop.height = 40;
    const ctx = crop.getContext('2d', { willReadFrequently: true });
    function sample(frame, special, x, y, w, h) {
      ctx.reset();
      ctx.translate(250 - x, 462 - y);
      draw(ctx, frame, special);
      return ctx.getImageData(0, 0, w, h).data.filter((_, i) => i % 4 === 3);
    }
    return {
      turn: Math.min(...sample(25, false, 136, 265, 12, 14)),
      wrist: Math.min(...sample(95, false, 140, 342, 16, 40)),
      collar: Math.min(...sample(15, true, 168, 251, 20, 20)),
      shock: Math.min(...sample(70, true, 154, 244, 10, 14)),
      underFist: Math.max(...sample(75, true, 120, 371, 10, 10))
    };
  });
  assert.deepEqual(seams, { turn: 255, wrist: 255, collar: 255, shock: 255, underFist: 0 },
    'The lining closes the seams without filling the space below the raised fist');
}

async function checkPortraitSeams(page) {
  const failures = await page.evaluate(async () => {
    const { portraits } = await import('/js/rendering/portraits/catalog.js');
    // Native canvas coordinates. Each row samples the seam at maximum separation
    // and, where applicable, a nearby opening which must remain transparent.
    const samples = {
      'cloporte-commun': [[0, 99, 373, 90, 410, 80]],
      'sangogne-viperine': [[1, 57, 488, 392], [2, 7, 661, 615, 648, 657]],
      'domingo-lacte': [[0, 63, 397, 207]],
      'diarrheux-immortel': [[0, 41, 172, 291, 186, 316]],
      'alpha-poulet': [[0, 93, 288, 80]],
      'lance-jarret': [[0, 68, 242, 255]],
      'escargot-coulissant': [[null, 50, 279, 210, 296, 189]],
      // Fractional scaling exposed the join between head and body at x = 196.
      'poisson-macabe': [[null, 0, 196, 110], [0, 118, 196, 110]],
    };
    const failed = [];
    for (const [key, poses] of Object.entries(samples)) {
      const spec = portraits.get(key);
      const mod = await spec.renderer();
      const image = new Image();
      image.src = spec.sources?.[0] ?? './media/entites/' + key + '/animation.webp';
      await image.decode();
      const request = new AbortController();
      try {
        const draw = mod.createRenderer ? await mod.createRenderer([image], request.signal)
          : (ctx, frame, special) => mod.draw(ctx, image, frame, special);
        const canvas = document.createElement('canvas');
        const scale = key === 'poisson-macabe' ? 1.88 : 1;
        canvas.width = Math.round((spec.left + spec.right) * scale);
        canvas.height = Math.round((spec.above + spec.below) * scale);
        const sx = canvas.width / (spec.left + spec.right), sy = canvas.height / (spec.above + spec.below);
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const alpha = (x, y) => ctx.getImageData(x * sx - 1, y * sy - 1, 3, 3).data.filter((_, i) => i % 4 === 3);
        for (const [variant, frame, x, y, gapX, gapY] of poses) {
          ctx.reset();
          ctx.scale(sx, sy);
          ctx.translate(spec.left, spec.above);
          draw(ctx, frame, variant !== null, variant ?? 0);
          if (Math.min(...alpha(x, y)) < 250) failed.push([key, frame, 'open seam']);
          if (gapX !== undefined && Math.max(...alpha(gapX, gapY)) > 8) failed.push([key, frame, 'filled silhouette']);
        }
      } finally {
        request.abort();
      }
    }
    return failed;
  });
  assert.deepEqual(failures, [], 'Portrait joints stay covered without filling adjacent gaps');
}

async function checkVersaGaits(sheets) {
  const visible = await sheets.evaluate(async get => {
    const { createRenderer } = await import('/js/rendering/portraits/versaSoufflet.js');
    const draw = createRenderer(get());
    const surface = document.createElement('canvas');
    surface.width = 1264;
    surface.height = 560;
    const ctx = surface.getContext('2d', { willReadFrequently: true });
    ctx.translate(736, 512);
    const streaks = [];
    for (let frame = 0; frame < 198; frame++) {
      draw(ctx, frame, true);
      // Above the tail the first two streaks alternate, clear of the body.
      const pixels = ctx.getImageData(0, 0, 600, 160).data;
      for (let i = 3; i < pixels.length; i += 4) {
        if (pixels[i] <= 8) continue;
        streaks.push(frame + 72);
        break;
      }
    }
    return streaks;
  });
  assert.deepEqual(visible, Array.from({ length: 43 }, (_, i) => i + 161),
    'No lines during either gallop, the pickup, the push-off or braking');
}

async function checkIdleTurns(page) {
  const turns = await page.evaluate(async () => {
    const { portraits } = await import('/js/rendering/portraits/catalog.js');
    async function idle(key, frames, sample) {
      const spec = portraits.get(key);
      const image = new Image();
      image.src = './media/entites/' + key + '/animation.webp';
      await image.decode();
      const request = new AbortController();
      const { createRenderer, frameAt } = await spec.renderer();
      const draw = createRenderer([image], request.signal);
      const canvas = document.createElement('canvas');
      canvas.width = spec.left + spec.right;
      canvas.height = spec.above + spec.below;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.translate(spec.left, spec.above);
      try {
        return frames.map(frame => {
          if (frame >= spec.idle) throw Error(key + ' idle ends before frame ' + frame);
          if (!draw.nativeAtlas) ctx.clearRect(-spec.left, -spec.above, canvas.width, canvas.height);
          draw(ctx, frameAt ? frameAt(frame, false) : frame, false);
          return sample(ctx);
        });
      } finally { request.abort(); }
    }
    // The beak moves as the creature breathes, then disappears behind the shoulders.
    const steps = Array.from({ length: 336 }, (_, i) => i);
    const beak = await idle('versa-soufle', [...steps, 416, 478], ctx => {
      const data = ctx.getImageData(960, 96, 192, 192).data;
      let right = 0;
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] > 190) right = Math.max(right, 960 + (i >> 2) % 192);
      }
      const chin = ctx.getImageData(990, 260, 100, 110).data;
      const feet = ctx.getImageData(620, 492, 550, 48).data;
      const signature = pixels => new Uint32Array(pixels.buffer).reduce((a, b) => Math.imul(a, 31) + b | 0, 0);
      return { right, head: signature(chin), feet: signature(feet) };
    });
    // Track the violet eye above the shoulder, away from the staff and the hand.
    // Prime the canvas on the previous frame. The first draw of the translucent
    // ground shadow differs even when redrawing the same pose in Chromium.
    const [, start, front, back, end] = await idle('profanateur-engoulmort', [99, 100, 121, 150, 185], ctx => {
      const data = ctx.getImageData(410, 195, 280, 70).data;
      let min = Infinity, max = -Infinity;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 180 || data[i + 2] < 210 || data[i + 2] <= data[i + 1] + 15) continue;
        const x = 410 + (i >> 2) % 280;
        min = Math.min(min, x);
        max = Math.max(max, x);
      }
      // The bright ribs cross the waist. Frames 100 and 150 share the same
      // breathing pose, so the grip and feet should match pixel for pixel.
      const ribs = ctx.getImageData(485, 345, 144, 65).data;
      let sum = 0, count = 0;
      for (let i = 0; i < ribs.length; i += 4) {
        if (ribs[i] > 215 && ribs[i + 1] > 200 && ribs[i + 2] > 158 && ribs[i + 3] > 230) {
          sum += (i >> 2) % 144;
          count++;
        }
      }
      return {
        x: (min + max) / 2, span: max - min, chest: sum / count,
        shoulder: ctx.getImageData(481, 353, 19, 19).data,
        grip: ctx.getImageData(736, 350, 24, 32).data,
        feet: ctx.getImageData(440, 745, 300, 58).data
      };
    });
    const stable = (a, b) => a.some(value => value > 128) && a.every((value, i) => value === b[i]);
    // At full turn the shaded clavicle covers the bright shoulder cap.
    // Removing the arm without closing the joint would expose the background.
    let highlights = 0;
    for (let i = 0; i < back.shoulder.length; i += 4) {
      if (back.shoulder[i] > 180 && back.shoulder[i + 1] > 105) highlights++;
    }
    return {
      breathes: beak[28].right > 980 && beak[84].right > beak[28].right + 32 && beak[220].right > 980,
      smooth: steps.every(i => !i || beak[i].head !== beak[i - 1].head),
      planted: steps.every(i => beak[i].feet === beak[0].feet) && beak[0].feet !== 0,
      glances: beak[336].right === 0 && beak[337].right > 980,
      looksBack: start.x > 650 && front.span > 28 && back.x < 500 && end.x > 650,
      torsoTurns: start.chest - back.chest > 22 && Math.abs(start.chest - end.chest) < 10,
      shoulderBehind: highlights < 40 && back.shoulder.every((v, i) => i % 4 !== 3 || v >= 250),
      anchored: stable(start.grip, back.grip) && stable(start.feet, back.feet)
    };
  });
  assert.deepEqual(turns, {
    breathes: true, smooth: true, planted: true, glances: true, looksBack: true, torsoTurns: true, shoulderBehind: true, anchored: true
  });
}

async function checkLizardWatch(canvas) {
  const watch = await canvas.evaluate(async () => {
    const { portraits } = await import('/js/rendering/portraits/catalog.js');
    const { cachedResourceImage, cachedResourceUrl } = await import('/js/data/loaderList.js');
    const { renderer, sources, left, right, above, below, special } = portraits.get('lezard-louzeux');
    const { createRenderer } = await renderer();
    const tail = await (await fetch(cachedResourceUrl(sources[1]))).arrayBuffer();
    const draw = await createRenderer([cachedResourceImage(sources[0]), tail]);
    const target = document.createElement('canvas');
    target.width = left + right;
    target.height = above + below;
    const ctx = target.getContext('2d', { willReadFrequently: true });
    ctx.translate(left, above);
    function pose(frame, variant = 1) {
      ctx.clearRect(-left, -above, target.width, target.height);
      draw(ctx, frame, true, variant);
      // Sample above the first gesture's highest point, then below the hips.
      const head = ctx.getImageData(0, above - 750, target.width, 220).data;
      let minX = right, maxX = -left;
      for (let i = 3; i < head.length; i += 4) {
        if (head[i] <= 128) continue;
        const x = (i >> 2) % target.width - left;
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
      }
      const support = ctx.getImageData(left - 340, above - 180, 500, 192).data;
      return { minX, maxX, support };
    }
    const first = pose(94, 0), up = pose(71), back = pose(94), front = pose(126);
    const stable = (a, b) => a.support.every((value, i) => value === b.support[i]);
    const restored = stable(back, pose(94));
    const layers = [], paint = ctx.drawImage.bind(ctx);
    ctx.drawImage = (image, u, v, ...args) => {
      if (u === 3 && v === 655) layers.push('thigh');
      if (u === 732 && v === 506) layers.push('shin');
      paint(image, u, v, ...args);
    };
    draw(ctx, 4, false);
    return {
      special, firstLower: first.maxX < first.minX,
      turns: up.maxX > 100 && back.minX < -280 && back.maxX < 50 && front.maxX > 100,
      planted: back.support.some(value => value > 128) && stable(up, back) && stable(back, front),
      restored, layers
    };
  });
  assert.deepEqual(watch, { special: [200, 200], firstLower: true, turns: true, planted: true, restored: true,
    layers: ['thigh', 'shin'] }, 'The lizard stays planted during its watch and keeps the shin in front when crawling');
}

async function checkKingDisplay(canvas) {
  const result = await canvas.evaluate(async node => {
    const { portraits } = await import('/js/rendering/portraits/catalog.js');
    const spec = portraits.get('cockroach-king');
    const { createRenderer } = await spec.renderer();
    const draw = createRenderer([node.parentElement.querySelector('img.codex-scan-image')]);
    const target = document.createElement('canvas');
    target.width = spec.left + spec.right;
    target.height = spec.above + spec.below;
    const ctx = target.getContext('2d', { willReadFrequently: true });
    ctx.translate(spec.left, spec.above);
    // Track the two original jaw cutouts and the rear foot in native sprite coordinates.
    const jaws = new Map(), paint = ctx.drawImage.bind(ctx);
    let tips, foot, rigid = true;
    ctx.drawImage = (image, ...args) => {
      const [x, y] = args;
      if (x === 72 && y === 274) foot = ctx.getTransform().transformPoint({ x: 82, y: 330 });
      if ((x === 581 && y === 274) || (x === 641 && y === 292)) {
        if (!jaws.has(x)) jaws.set(x, image);
        const m = ctx.getTransform();
        rigid &&= image === jaws.get(x) && args.length === 2 && ctx.globalAlpha === 1
          && Math.abs(Math.hypot(m.a, m.b) - 1) < .001 && Math.abs(m.a - m.d) < .001 && Math.abs(m.b + m.c) < .001;
        tips.push(m.transformPoint(x === 581 ? { x: 631, y: 359 } : { x: 650, y: 354 }));
      }
      paint(image, ...args);
    };
    function pose(frame, special = true) {
      ctx.clearRect(-spec.left, -spec.above, target.width, target.height);
      tips = [];
      foot = null;
      draw(ctx, frame, special);
      if (tips.length !== 2 || !foot) throw Error('Missing jaw or rear foot');
      return { foot, gap: Math.hypot(tips[0].x - tips[1].x, tips[0].y - tips[1].y) };
    }
    const rest = pose(0, false);
    const threat = Array.from({ length: 60 }, (_, i) => pose(60 + i));
    pose(176);
    const wings = ctx.getImageData(0, 0, spec.left - 420, spec.above).data;
    return {
      rigid, planted: threat.every(p => Math.hypot(p.foot.x - rest.foot.x, p.foot.y - rest.foot.y) < .01),
      opens: threat[39].gap > 145, snaps: threat[43].gap < 10,
      wings: wings.some((v, i) => i % 4 === 3 && v > 100)
    };
  });
  assert.deepEqual(result, { rigid: true, planted: true, opens: true, snaps: true, wings: true },
    'The king opens and snaps his original jaws in place before spreading his wings');
}

async function checkDummyVisitors(canvas) {
  const result = await canvas.evaluate(async node => {
    const { portraits } = await import('/js/rendering/portraits/catalog.js');
    const spec = portraits.get('training-dummy');
    const { createRenderer } = await spec.renderer();
    const draw = createRenderer([node.parentElement.querySelector('img.codex-scan-image')]);
    const target = document.createElement('canvas');
    target.width = spec.left + spec.right;
    target.height = spec.above + spec.below;
    const ctx = target.getContext('2d', { willReadFrequently: true });
    ctx.translate(spec.left, spec.above);
    const pixels = (x, y, w, h) => ctx.getImageData(spec.left + x, spec.above + y, w, h).data;
    let base, planted = true;
    function pose(frame, variant = 2) {
      ctx.clearRect(-spec.left, -spec.above, target.width, target.height);
      draw(ctx, frame, variant >= 0, variant);
      const foot = pixels(-180, -200, 360, 232);
      base ??= foot;
      planted &&= foot.every((v, i) => v === base[i]);
      // Only the bird crosses the space to the right of the helmet.
      return pixels(200, -1037, 245, 310).some((v, i) => i % 4 === 3 && v > 128);
    }
    pose(0, -1);
    const restingFace = pixels(-110, -820, 260, 260);
    pose(24, 0);
    pose(10, 1);
    const flight = [pose(0), pose(64), pose(76)];
    const lining = pixels(-242, -992, 250, 145);
    let black = 0;
    for (let i = 0; i < lining.length; i += 4) {
      if (lining[i] + lining[i + 1] + lining[i + 2] === 0 && lining[i + 3] === 255) black++;
    }
    flight.push(pose(108), pose(spec.special[2] - 1));
    const closed = !pixels(-150, -1030, 300, 120).some((v, i) => i % 4 === 3 && v > 128);
    // Track the two bright eyes between the teeth as the spider looks both ways.
    function eyes(frame) {
      pose(frame, 3);
      const mouth = pixels(-60, -676, 150, 90);
      let count = 0, sumX = 0;
      for (let i = 0; i < mouth.length; i += 4) {
        if (mouth[i] > 246 && mouth[i + 1] > 242 && mouth[i + 2] > 215 && mouth[i + 3] === 255) {
          count++;
          sumX += (i / 4) % 150;
        }
      }
      return { count, x: sumX / Math.max(1, count) };
    }
    const left = eyes(52), right = eyes(81);
    const looksAround = left.count > 400 && right.count > 400 && right.x - left.x > 10;
    const hides = eyes(spec.special[3] - 1).count === 0
      && pixels(-110, -820, 260, 260).every((v, i) => v === restingFace[i]);
    return { planted, flight, interior: black > 500, closed, looksAround, hides };
  });
  assert.deepEqual(result, {
    planted: true, flight: [false, true, false, true, false], interior: true, closed: true,
    looksAround: true, hides: true,
  }, 'The bird returns under the dark helmet and the spider looks around and shuts the mouth on a fixed base');
}

function controlGestureDraw(page) {
  return page.evaluateHandle(() => {
    const original = crypto.getRandomValues;
    let value = 0;
    crypto.getRandomValues = function (array) {
      if (array instanceof Uint32Array && array.length === 1) return array.fill(value);
      return original.call(this, array);
    };
    return next => {
      if (next === null) delete crypto.getRandomValues;
      else value = next;
    };
  });
}

async function checkCloporte(page, id) {
  const choose = await controlGestureDraw(page);
  try {
    // Tirage médian : 6 s de marche, puis la roulade à 60 images/s.
    await choose.evaluate(set => set(0x80000000));
    await open(page, id);
    const canvas = await verifyCard(page, id);
    const span = () => canvas.evaluate(node => {
      const { width, height } = node;
      const data = node.getContext('2d').getImageData(0, 0, width, height).data;
      let left = width, right = 0;
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] < 128) continue;
        const x = (i >> 2) % width;
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
      return (right - left + 1) / width;
    });
    assert.ok(await span() > .8);
    await page.locator(card).screenshot({ path: resolve(output, 'cloporte-commun-idle.png') });
    await page.clock.fastForward(8950);
    assert.equal(await canvas.getAttribute('data-motion'), 'special');
    const ball = await span();
    assert.ok(ball > .39 && ball < .44, 'The closed shell is 204 units across');
    const first = await snapshot(canvas);
    await page.clock.fastForward(250);
    assert.notEqual(await snapshot(canvas), first, 'The closed shell keeps rolling');
    await page.locator(card).screenshot({ path: resolve(output, 'cloporte-commun-gesture.png') });
    await page.clock.fastForward(3900);
    assert.ok(await span() > .8, 'The legs are out during the dizzy recovery');
    assert.equal(await canvas.getAttribute('data-motion'), 'special');
    // Le prochain tirage sélectionne 11 cycles de 960 ms puis le rire de 4,8 s.
    await choose.evaluate(set => set(0));
    await page.clock.fastForward(2500);
    assert.equal(await canvas.getAttribute('data-motion'), 'idle');
    await page.clock.fastForward(11000);
    assert.equal(await canvas.getAttribute('data-motion'), 'special');
    await page.clock.fastForward(3000);
    assert.equal(await canvas.getAttribute('data-motion'), 'special', 'Laughter still runs at 25 fps');
    await page.clock.fastForward(2000);
    assert.equal(await canvas.getAttribute('data-motion'), 'idle');
  } finally {
    await choose.evaluate(set => set(null));
  }
}

async function checkDomingo(page, id) {
  const choose = await controlGestureDraw(page);
  const requests = [];
  const listener = request => {
    const path = new URL(request.url()).pathname;
    if (/\/domingo-lacte\/.*\.(webp|webm)$/.test(path)) requests.push(path.split('/').pop());
  };
  page.on('request', listener);
  try {
    await open(page, id);
    const canvas = await verifyCard(page, id);
    const idle = await snapshot(canvas);
    await page.clock.fastForward(380);
    assert.notEqual(await snapshot(canvas), idle, 'Breathing and milk strands move at rest');
    await page.locator(card).screenshot({ path: resolve(output, 'domingo-lacte-idle.png') });
    await page.clock.fastForward(5900);
    assert.equal(await canvas.getAttribute('data-motion'), 'special');
    await verifyCard(page, id);
    assert.deepEqual(requests, [], 'The lunge needs only the game sprite');
    await page.locator(card).screenshot({ path: resolve(output, 'domingo-lacte-attaque.png') });

    // After 4.8 s of articulated motion the median draw gives nine idle cycles.
    await choose.evaluate(set => set(0x80000000));
    await page.clock.fastForward(3000);
    assert.equal(await canvas.getAttribute('data-motion'), 'idle');
    const request = page.waitForRequest('**/domingo-lacte/creme.webm');
    await page.clock.fastForward(15000);
    await request;
    assert.deepEqual(requests, ['creme.webm']);
    const movie = page.locator('video.codex-portrait-animation');
    for (let n = 0; n < 16 && !await movie.count(); n++) {
      await page.clock.fastForward(400);
      await page.waitForTimeout(100);
    }
    await movie.waitFor();
    assert.equal(await canvas.getAttribute('data-motion'), 'special');
    assert.deepEqual(await movie.evaluate(v => [v.videoWidth, v.videoHeight, Math.round(v.duration * 25), v.muted]),
      [960, 540, 444, true]);
    await page.clock.fastForward(7550);
    await page.waitForFunction(v => !v.paused && !v.seeking && v.currentTime > 6.7, await movie.elementHandle());
    const sample = await movie.evaluate(v => {
      const c = document.createElement('canvas');
      c.width = 960; c.height = 540;
      const ctx = c.getContext('2d');
      ctx.drawImage(v, 0, 0);
      const pixel = (x, y) => Array.from(ctx.getImageData(x, y, 1, 1).data);
      return [pixel(0, 0)[3] <= 8, pixel(711, 87)[3] <= 8, pixel(480, 373)[3] > 240, pixel(480, 373)[0] > 90];
    });
    assert.ok(sample.every(Boolean), 'Transparent corners, submerged head and visible cream');
    await page.locator(card).screenshot({ path: resolve(output, 'domingo-lacte-creme.png') });
    const panel = page.locator(card);
    await panel.evaluate(el => { el.style.visibility = 'hidden'; });
    await page.waitForFunction(v => v.paused, await movie.elementHandle());
    const pausedAt = await movie.evaluate(v => v.currentTime);
    await page.clock.fastForward(4000);
    assert.equal(await movie.evaluate(v => v.currentTime), pausedAt);
    await panel.evaluate(el => { el.style.visibility = ''; });
    await page.clock.fastForward(120);
    await page.waitForFunction(v => !v.paused, await movie.elementHandle());
    await page.clock.fastForward(6700);
    await page.waitForFunction(v => !v.seeking && v.currentTime > 14, await movie.elementHandle());
    await page.locator(card).screenshot({ path: resolve(output, 'domingo-lacte-remontee.png') });
    await page.clock.fastForward(4200);
    assert.equal(await canvas.getAttribute('data-motion'), 'idle');
    assert.equal(await movie.count(), 0);
    await verifyCard(page, id);
    await page.locator(camera).click();
    await canvas.waitFor({ state: 'detached' });
    assert.equal(await page.evaluate(async () => {
      const { cachedResourceUrl } = await import('/js/data/loaderList.js');
      return cachedResourceUrl('./media/entites/domingo-lacte/creme.webm').startsWith('blob:');
    }), false);
    await page.route('**/domingo-lacte/creme.webm', route => route.fulfill({ status: 503, body: 'Unavailable' }));
    await page.locator(camera).click();
    await canvas.waitFor();
    const failed = page.waitForEvent('console', message => message.text().includes('Geste de portrait indisponible'));
    await page.clock.fastForward(4600);
    await failed;
    await page.clock.fastForward(2200);
    assert.equal(await canvas.getAttribute('data-motion'), 'special', 'Missing clip falls back to the lunge');
    assert.equal(await movie.count(), 0);
    await verifyCard(page, id);
    await page.clock.fastForward(5000);
    assert.equal(await canvas.getAttribute('data-motion'), 'idle');
  } finally {
    await choose.evaluate(set => set(null));
    page.off('request', listener);
    await page.unroute('**/domingo-lacte/creme.webm');
  }
}

async function checkCollection() {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const keys = await setup(page, true);
  // Observe both forms of video without exposing them through the game.
  const movie = await page.evaluateHandle(() => {
    const play = HTMLMediaElement.prototype.play;
    let clip;
    HTMLMediaElement.prototype.play = function () {
      if (this instanceof HTMLVideoElement) clip = this;
      return play.call(this);
    };
    return () => clip;
  });
  await page.clock.install();
  const sheetsReady = await page.evaluateHandle(async () => {
    const { portraits } = await import('/js/rendering/portraits/catalog.js');
    const { cachedResourceImage } = await import('/js/data/loaderList.js');
    return key => {
      const { pages = 1 } = portraits.get(key);
      for (let n = 2; n <= pages; n++) {
        if (!cachedResourceImage(`./media/entites/${key}/animation-${n}.webp`)) return false;
      }
      return true;
    };
  });
  for (const [i, key] of keys.entries()) {
    const id = 601 + i;
    if (key === 'cloporte-commun') {
      await checkCloporte(page, id);
      continue;
    }
    if (key === 'domingo-lacte') {
      await checkDomingo(page, id);
      continue;
    }
    if (key === 'fireling') {
      await checkFireling(page, id);
      continue;
    }
    await open(page, id);
    const canvas = await verifyCard(page, id);
    assert.ok(await page.locator('img.codex-scan-image').evaluate((node, key) =>
      node.classList.contains(key), key), key);
    if (key === 'baliseur-soin') await checkBaliseurLining(canvas);
    if (key === 'cockroach-king') await checkKingDisplay(canvas);
    if (key === 'training-dummy') await checkDummyVisitors(canvas);
    if (key === 'escargot-coulissant') await checkSnailSkin(canvas);
    if (key === 'lezard-louzeux') await checkLizardWatch(canvas);
    if (key === 'grouille-doigt') {
      assert.deepEqual(await canvas.evaluate(async node => {
        const { cachedResourceImage } = await import('/js/data/loaderList.js');
        return [node.width, node.height, !!cachedResourceImage('./media/entites/grouille-doigt/animation-2.webp')];
      }), [296, 220, false], 'Only the ground pose is needed to open the card');
    }
    if (key === 'jeune-salamandron') {
      assert.deepEqual(await salamandronSheets(page), [1296, 0, 0], 'Only the resting sheet is decoded at first');
      assert.ok(await canvas.evaluate(node => node.getContext('2d').getContextAttributes().willReadFrequently));
    }
    if (key === 'vers-basique') {
      assert.deepEqual(await canvas.evaluate(async node => {
        const { cachedResourceImage } = await import('/js/data/loaderList.js');
        return [node.width, node.height, node.getContext('2d').getImageData(128, 158, 1, 1).data[3] > 100,
          !!cachedResourceImage('./media/entites/vers-basique/animation-2.webp')];
      }), [232, 168, true, false], 'Ground shadow at rest before loading the dive sheet');
    }
    await page.locator(card).screenshot({ path: resolve(output, key + '-idle.png') });
    if (key === 'mouche-asticoteuse') {
      const atlas = await page.evaluate(async () => {
        const { cachedResourceImage } = await import('/js/data/loaderList.js');
        const image = cachedResourceImage('./media/entites/mouche-asticoteuse/animation.webp');
        return [image.naturalWidth, image.naturalHeight];
      });
      assert.deepEqual(atlas, [1024, 400]);
      // Même un assez bref clignement doit être observé. Chaque geste est
      // séparé du suivant par une vraie pause, sans répétition immédiate.
      const gestures = [];
      for (let step = 0; step < 75 && gestures.length < 2; step++) {
        await page.clock.fastForward(200);
        const phase = await canvas.getAttribute('data-gesture');
        if (phase === 'idle') continue;
        assert.ok(['toilette', 'rafale', 'rhume', 'battement', 'regard', 'patte', 'groin'].includes(phase));
        assert.equal(await canvas.getAttribute('data-motion'), 'special');
        gestures.push(phase);
        if (gestures.length === 1) {
          await page.locator(card).screenshot({ path: resolve(output, key + '-gesture.png') });
        }
        for (let n = 0; n < 20 && await canvas.getAttribute('data-motion') === 'special'; n++) {
          await page.clock.fastForward(200);
        }
        assert.equal(await canvas.getAttribute('data-motion'), 'idle');
      }
      assert.equal(gestures.length, 2);
      assert.notEqual(gestures[0], gestures[1]);
      await page.locator(camera).click();
      await canvas.waitFor({ state: 'detached' });
      await page.locator(camera).click();
      await canvas.waitFor();
      assert.equal(await canvas.getAttribute('data-gesture'), 'idle');
      continue;
    }
    for (let step = 0; step < 18 && await canvas.getAttribute('data-motion') === 'idle'; step++) {
      await page.clock.fastForward(800);
      // The clock jumps, but transfers and image decoding still take real time.
      // At 5.6 s even the latest possible prefetch (8 s - 3 s) has started.
      if (step === 6) await page.waitForFunction(({ ready, key }) => ready(key), { ready: sheetsReady, key });
      await page.waitForTimeout(65);
    }
    assert.equal(await canvas.getAttribute('data-motion'), 'special', key);
    // Capture the embrace and the mystic's halo near the eighth second.
    const meal = key === 'goinfre-vase';
    const film = meal || key === 'pleureuse-transcandee' || key === 'precheur-eteint' || key === 'mimic';
    await page.clock.fastForward(meal ? 2700 : key === 'mimic' ? 11000 : film ? 7500 : 1100);
    if (film) {
      await page.waitForFunction(({ get, minimum }) => {
        const video = get();
        return video && !video.paused && !video.seeking && video.currentTime > minimum;
      }, { get: movie, minimum: meal ? 2 : 4 });
      await page.clock.fastForward(70);
      if (meal || key === 'pleureuse-transcandee') await verifyCard(page, id);
      else assert.equal(await page.locator('video.codex-portrait-animation').count(), 1);
      if (meal) {
        await checkPelvis(canvas);
        assert.deepEqual(await movie.evaluate(get => {
          const video = get();
          return [video.videoWidth, video.videoHeight, video.duration, video.isConnected];
        }), [240, 220, 6, false]);
      }
    }
    await page.locator(card).screenshot({ path: resolve(output, key + '-gesture.png') });
    if (film) {
      const portrait = page.locator(card);
      await portrait.evaluate(el => { el.style.visibility = 'hidden'; });
      await page.waitForFunction(get => get().paused, movie);
      await portrait.evaluate(el => { el.style.visibility = ''; });
      await page.clock.fastForward(120);
      await page.waitForFunction(get => !get().paused, movie);
      if (key === 'precheur-eteint') {
        await page.clock.fastForward(15000);
        assert.equal(await canvas.getAttribute('data-motion'), 'idle', key);
        assert.ok(await movie.evaluate(get => get().paused && !get().isConnected));
        await verifyCard(page, id);
        await page.clock.fastForward(21000);
        assert.equal(await canvas.getAttribute('data-motion'), 'special', key);
      }
      await page.locator(camera).click();
      assert.equal(await movie.evaluate(get => get().paused && !get().hasAttribute('src')), true);
      assert.equal(await page.evaluate(async key => {
        const { cachedResourceUrl } = await import('/js/data/loaderList.js');
        const { portraits } = await import('/js/rendering/portraits/catalog.js');
        const { sources, clip } = portraits.get(key);
        return [...sources.filter(file => file.endsWith('.bin')), clip].every(file =>
          !cachedResourceUrl(file).startsWith('blob:'));
      }, key), true);
      await canvas.waitFor({ state: 'detached' });
      await page.locator(camera).click();
      await canvas.waitFor();
      assert.equal(await canvas.getAttribute('data-motion'), 'idle');
      continue;
    }
    if (key === 'grouille-doigt') {
      await checkFingerWatch(page, canvas);
      continue;
    }
    if (key === 'vers-basique') {
      await checkWormDive(page, canvas);
      continue;
    }
    if (key === 'jeune-salamandron') {
      const allSheets = [1296, 3072, 1952];
      assert.deepEqual(await salamandronSheets(page), allSheets);
      // Selon le début aléatoire du geste, attendre que le jet traverse le bord droit.
      await page.waitForFunction(node => {
        const x = Math.floor(node.width * .83);
        const data = node.getContext('2d').getImageData(x, 0, node.width - x, node.height).data;
        let visible = 0;
        for (let i = 3; i < data.length; i += 4) visible += data[i] > 48;
        return visible > data.length / 4 * .1;
      }, await canvas.elementHandle(), { timeout: 3000 });
      await page.locator(card).screenshot({ path: resolve(output, key + '-jet.png') });
      await page.clock.fastForward(15000);
      assert.equal(await canvas.getAttribute('data-motion'), 'idle', key);
      assert.deepEqual(await salamandronSheets(page), [1296, 0, 0], 'Release both gesture sheets between jets');
      for (let i = 0; i < 30 && await canvas.getAttribute('data-motion') === 'idle'; i++) {
        await page.clock.fastForward(800);
        // Even a 22 s rest starts prefetching by 19 s. Decoding takes real time.
        if (i === 23) await page.waitForFunction(({ ready, key }) => ready(key), { ready: sheetsReady, key });
      }
      assert.equal(await canvas.getAttribute('data-motion'), 'special', key);
      assert.deepEqual(await salamandronSheets(page), allSheets, 'Reload the two sheets for the next jet');
      await page.locator(camera).click();
      assert.deepEqual(await salamandronSheets(page), [0, 0, 0], 'Stopping a gesture releases all sheets');
      assert.equal(await page.locator(motion).count(), 0);
      await page.locator(camera).click();
      await canvas.waitFor();
      assert.equal(await canvas.getAttribute('data-motion'), 'idle');
      continue;
    }
    await page.clock.fastForward(15000);
    assert.equal(await canvas.getAttribute('data-motion'), 'idle', key);
  }
  await checkPortraitSeams(page);
  await checkIdleTurns(page);
  await page.close();
}

function salamandronSheets(page) {
  return page.evaluate(async () => {
    const { cachedResourceImage } = await import('/js/data/loaderList.js');
    return ['', '-2', '-3'].map(suffix =>
      cachedResourceImage('./media/entites/jeune-salamandron/animation' + suffix + '.webp')?.width ?? 0);
  });
}

async function checkRecovery() {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await setup(page);
  const pattern = '**/media/entites/torche-noire/animation.webp';
  let attempts = 0;
  await page.route(pattern, async route => {
    attempts++;
    if (attempts === 1) return route.fulfill({ status: 503, body: 'Unavailable' });
    if (attempts === 2) await new Promise(resolve => setTimeout(resolve, 600));
    await route.continue();
  });
  const failed = page.waitForEvent('console', message => message.text().includes('Animation de portrait indisponible'));
  await open(page, 501);
  await failed;
  assert.equal(await page.locator(motion).count(), 0);
  assert.equal(await page.locator('img.codex-scan-image').evaluate(node => getComputedStyle(node).opacity), '1');
  await open(page, 501);
  const pending = page.waitForRequest(pattern);
  await open(page, 501);
  await pending;
  await open(page, 502);
  await verifyCard(page, 502);
  await open(page, 501);
  await verifyCard(page, 501);
  assert.equal(attempts, 3, 'Abandoned requests can be restarted immediately');

  await page.clock.install();
  await page.route('**/pleureuse-transcandee/apparition.webm', route =>
    route.fulfill({ contentType: 'video/webm', body: 'Invalid video' }));
  const fallback = page.waitForEvent('console', message => message.text().includes('Geste de portrait indisponible'));
  await open(page, 507);
  const prayer = await verifyCard(page, 507);
  await page.clock.fastForward(5500);
  await fallback;
  await page.clock.fastForward(12000);
  assert.equal(await prayer.getAttribute('data-motion'), 'idle');
  const before = await snapshot(prayer);
  await page.clock.fastForward(300);
  assert.notEqual(await snapshot(prayer), before, 'The prayer still moves without video');

  await page.route('**/precheur-eteint/ascension.webm', route => route.fulfill({ status: 503, body: 'Unavailable' }));
  const withoutClip = page.waitForEvent('console', message => message.text().includes('Geste de portrait indisponible'));
  await open(page, 510);
  const mystic = await verifyCard(page, 510);
  await page.clock.fastForward(5500);
  await withoutClip;
  await page.clock.fastForward(12000);
  assert.equal(await mystic.getAttribute('data-motion'), 'idle');
  const pose = await snapshot(mystic);
  await page.clock.fastForward(300);
  assert.notEqual(await snapshot(mystic), pose, 'The mystic keeps moving without the clip');

  await page.route('**/goinfre-vase/repas.webm', route => route.fulfill({ status: 503, body: 'Unavailable' }));
  const noMeal = page.waitForEvent('console', message => message.text().includes('Geste de portrait indisponible'));
  await open(page, 525);
  const glutton = await verifyCard(page, 525);
  await page.clock.fastForward(5500);
  await noMeal;
  await page.clock.fastForward(12000);
  assert.equal(await glutton.getAttribute('data-motion'), 'idle');
  const scratch = await snapshot(glutton);
  await page.clock.fastForward(300);
  assert.notEqual(await snapshot(glutton), scratch, 'The glutton keeps scratching without the meal');
  await checkPelvis(glutton);
  await page.route('**/mimic/eveil.webm', route => route.fulfill({ status: 503, body: 'Unavailable' }));
  const noMimic = page.waitForEvent('console', message => message.text().includes('Geste de portrait indisponible'));
  await open(page, 527);
  const mimic = await verifyCard(page, 527);
  const closed = await snapshot(mimic);
  await page.clock.fastForward(5500);
  await noMimic;
  await page.clock.fastForward(12000);
  assert.equal(await mimic.getAttribute('data-motion'), 'idle');
  assert.equal(await snapshot(mimic), closed, 'A failed video keeps the chest on screen');
  await page.close();
}

try {
  await check(false);
  await check(true);
  await checkRecovery();
  await checkCollection();
  assert.deepEqual(errors, []);
  console.log('Animated Codex portraits passed on desktop and rotated mobile, including fallback, teardown and comparison.');
} finally {
  await browser.close();
  server.close();
}
