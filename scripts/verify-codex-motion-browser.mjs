import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, relative, sep, extname } from 'node:path';
import { chromium } from 'playwright';

const root = resolve('docs'), output = resolve('outputs/codex-motion-phase1');
await mkdir(output, { recursive: true });
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  const path = relative(root, file);
  if (path === '..' || path.startsWith('..' + sep)) return res.writeHead(403).end();
  try {
    res.setHeader('Content-Type', ({ '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css',
      '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg' })[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(404).end(); }
});
const browser = await chromium.launch({ channel: 'chrome', headless: true });
await new Promise(done => server.listen(0, '127.0.0.1', done));
const errors = [];
const base = `http://127.0.0.1:${server.address().port}/index.html`;
const motion = 'canvas.codex-portrait-animation';
const models = ['torche-noire', 'porc-bas-fond', 'lance-jarret'];
async function setup(page) {
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(10000);
  await page.goto(base);
  await page.locator('.entity-loot').first().waitFor();
  await page.evaluate(async () => {
    const { entitesNest } = await import('/js/data/entityNest.js');
    const { enrichEntityStats } = await import('/js/entities/model.js');
    const { saveToLocalStorage } = await import('/js/storage/valueStorage.js');
    const { saveArmyComposition } = await import('/js/storage/gameSession.js');
    const army = [10, 2, 716, 8, 1].map((serial, i) => enrichEntityStats({
      ...structuredClone(entitesNest.find(unit => unit.serial === serial)), id: 501 + i,
      side: 'A', level: 1, statut: ['alive'], stats: {}, stuff: {}, resourceStocks: {}
    }));
    saveToLocalStorage('selectedArmyA', army);
    saveToLocalStorage('CodexMenuIndex', 1);
    saveArmyComposition({ name: 'Veille', lordId: 501, roles: {}, positions: { 501: '1:3', 502: '2:4' } });
  });
  await page.reload();
  await page.locator('.army-codex-icon').click();
  await page.locator('#CodexEntityList_501').waitFor();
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

async function check(mobile) {
  const page = await browser.newPage({ viewport: mobile ? { width: 390, height: 844 } : { width: 1536, height: 800 },
    isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 3 : 1 });
  const requests = [];
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (path.includes('/media/animations/') || path.endsWith('/animation.webp')) requests.push(path);
  });
  await setup(page);
  assert.deepEqual(requests, [], 'No animation in the level or army preload');
  const label = page.locator('#game-version');
  assert.ok(await label.isVisible());
  assert.ok((await label.textContent()).includes(await page.evaluate(async () => (await import('/js/debug/admin.js')).GAME_VERSION)));
  await page.clock.install();
  await open(page, 505);
  await page.locator('[data-portrait-ready=true]').waitFor();
  assert.equal(await page.locator(motion).count(), 0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, 501);
  await page.locator('[data-portrait-ready=true]').waitFor();
  await page.waitForTimeout(100);
  assert.deepEqual(requests, []);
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
  await page.close();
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
  await page.close();
}

try {
  await check(false);
  await check(true);
  await checkRecovery();
  assert.deepEqual(errors, []);
  console.log('Animated Codex portraits passed on desktop and rotated mobile, including fallback, teardown and comparison.');
} finally {
  await browser.close();
  server.close();
}
