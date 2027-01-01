import assert from 'node:assert/strict';
import { resolve, relative } from 'node:path';
import { chromium } from 'playwright';
import { stats } from '../docs/js/data/statsData.js';

const root = resolve('docs');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [];
const families = { force: 'attaque', agilite: 'defense', intelligence: 'utilitaire' };

async function openLab(mobile = false) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 768 },
    isMobile: mobile, hasTouch: mobile, reducedMotion: 'no-preference',
  });
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.setDefaultTimeout(7000);
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    const path = resolve(root, '.' + decodeURIComponent(url.pathname));
    if (url.host !== 'darkpit.test' || relative(root, path).startsWith('..')) return route.abort();
    await route.fulfill({ path });
  });
  await page.goto('https://darkpit.test/index-20.html');
  await page.waitForSelector('.choice');
  await page.evaluate(() => document.fonts.ready);
  return page;
}

async function checkLayout(page) {
  assert.deepEqual(await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    height: document.documentElement.scrollHeight,
  })), page.viewportSize());
}

// Observer les phases réelles pour ne pas dépendre de la durée d'une image ou du ralenti.
async function transform(page, mode, point, family) {
  const phases = await page.evaluate(point => new Promise((resolve, reject) => {
    const main = document.querySelector('main');
    const socket = document.querySelector('#socket');
    const events = [];
    const timeout = setTimeout(() => reject(new Error('Transformation bloquée')), 7000);
    const observer = new MutationObserver(() => {
      const phase = main.dataset.phase;
      const slot = socket.firstElementChild;
      events.push({
        phase, locked: !document.querySelector('button:enabled,select:enabled'),
        type: slot.classList[1], gem: slot.querySelector('.gemme')?.dataset.attr ?? null,
        filter: getComputedStyle(slot).filter,
        vibrating: socket.getAnimations().some(a => a.effect.getKeyframes().some(f => f.transform)),
      });
      if (phase === 'repaired' || phase === 'complete') {
        clearTimeout(timeout);
        observer.disconnect();
        resolve(events);
      } else {
        // Forcer un second événement même sur un bouton désactivé.
        document.querySelector('.choice').dispatchEvent(new MouseEvent('click'));
      }
    });
    observer.observe(main, { attributes: true, attributeFilter: ['data-phase'] });
    document.querySelector('.choice[data-attr=' + point + ']').click();
  }), point);
  const fixing = mode === 'broken';
  assert.deepEqual(phases.map(e => e.phase), ['setting','charging','white','revealing',fixing ? 'repaired' : 'complete']);
  assert.ok(phases.slice(0, -1).every(e => e.locked));
  assert.equal(phases.at(-1).locked, false);
  assert.ok(phases[1].vibrating);
  assert.match(phases[2].filter, /contrast\(0\) brightness\(2\)/);
  assert.ok(phases.slice(0, 3).every(e => e.type === mode && e.gem === point));
  assert.ok(phases.slice(3).every(e => e.type === family && e.gem === (fixing ? null : point)));
  assert.equal(await page.locator('#points').innerText(), fixing ? '1 / 2 points' : '1 / 1 point');
  assert.equal(await page.locator('.choice:enabled').count(), fixing ? 3 : 0);
}

async function checkMatrix(page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const mode of ['broken', 'mutation']) {
    await page.click('#modes button[value=' + mode + ']');
    for (const rank of [1, 2, 3]) {
      await page.click('#ranks button[value="' + rank + '"]');
      for (const [source, family] of Object.entries(families)) {
        if (mode === 'mutation') await page.selectOption('#dominant', source);
        for (const point of Object.keys(families)) {
          await page.click('#reset');
          const slot = page.locator('#socket .' + family + '[data-rank="' + rank + '"]');
          if (mode === 'broken') {
            await page.click('.choice[data-attr=' + source + ']');
            await page.waitForSelector('main[data-phase=repaired]');
            assert.equal(await slot.count(), 1);
            assert.equal(await slot.locator('.gemme').count(), 0);
            assert.doesNotMatch(await page.innerText('#hint'), /Essence/);
          }
          const expected = stats.find(s => s.nature === 'umbra' && s.type === family + '-' + rank && s.attribut === point);
          const choice = page.locator('.choice[data-attr=' + point + ']');
          assert.equal(await choice.locator('small').innerText(), expected.name);
          await choice.click();
          await page.waitForSelector('main[data-phase=complete]');
          assert.equal(await slot.locator('.gemme.' + point).count(), 1);
          assert.equal(await page.innerText('#caption'), '+1 ' + expected.name);
          assert.equal((await page.innerText('#hint')).includes('Essence liée'), rank === 3);
          assert.equal(await page.innerText('#points'), mode === 'broken' ? '2 / 2 points' : '1 / 1 point');
          assert.equal(await page.locator('.choice:enabled, .spark').count(), 0);
        }
      }
    }
  }
}

try {
  const page = await openLab();
  await checkLayout(page);
  await page.click('#catalog');
  assert.equal(await page.innerText('#summary'), '21 archétypes concernés · 38 mutations · 9 broken');
  assert.equal(await page.locator('#rows tr').count(), 21);
  assert.deepEqual(await page.locator('#rows tr').filter({ hasText: 'Shinobi' }).locator('td').allTextContents(),
    ['Shinobi', 'Broken', '—', '—', '25']);
  assert.deepEqual(await page.locator('#rows tr').filter({ hasText: 'Archon' }).locator('td').allTextContents(),
    ['Archon', 'Mutation', '5, 15, 25, 35', '10, 30, 40, 50, 55', '20, 45, 60']);
  await page.click('dialog button');
  await page.click('#slow');
  await transform(page, 'broken', 'agilite', 'defense');
  await page.click('#slow');
  await page.click('.choice[data-attr=intelligence]');
  await page.waitForSelector('main[data-phase=complete]');
  assert.equal(await page.innerText('#caption'), '+1 Transcendance');
  await page.click('#modes button[value=mutation]');
  await transform(page, 'mutation', 'intelligence', 'attaque');
  assert.equal(await page.innerText('#caption'), '+1 Hypercognition');
  assert.equal(await page.locator('.stage').evaluate(el => el.getAnimations({ subtree: true }).length), 0);
  await checkMatrix(page);
  assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);

  const mobile = await openLab(true);
  await mobile.tap('#modes button[value=mutation]');
  await checkLayout(mobile);
  await mobile.selectOption('#dominant', 'intelligence');
  await mobile.tap('.choice[data-attr=agilite]');
  await mobile.waitForSelector('main[data-phase=complete]');
  assert.equal(await mobile.innerText('#caption'), '+1 Mouvement');
  await mobile.tap('#reset');
  for (const [width, height] of [[844,390],[375,667],[320,568]]) {
    await mobile.setViewportSize({ width, height });
    await checkLayout(mobile);
  }
  assert.deepEqual(errors, []);
  console.log('Index 20 OK — 54 combinaisons, phases et verrouillage, catalogue, tactile et responsive.');
} finally {
  await browser.close();
}
