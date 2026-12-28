import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { resolve, relative } from 'node:path';
import { chromium } from 'playwright';

const root = resolve('docs');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [];

async function openLab(mobile) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 768 },
    isMobile: mobile, hasTouch: mobile,
  });
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(5000);
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    const path = resolve(root, '.' + decodeURIComponent(url.pathname));
    if (url.host !== 'darkpit.test' || relative(root, path).startsWith('..')) return route.abort();
    await route.fulfill({ path });
  });
  await page.goto('https://darkpit.test/index-18.html');
  await page.waitForSelector('#export:enabled');
  return page;
}

async function adjust(page, selector, value) {
  await page.locator(selector).evaluate((input, v) => {
    input.value = v;
    input.dispatchEvent(new Event('input'));
  }, value);
  await page.waitForSelector('#export:enabled');
}
async function drag(page, x, y, mobile) {
  const destination = { x: x + 34, y: y + 23 };
  if (mobile) {
    const session = await page.context().newCDPSession(page);
    const touch = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
    await touch('touchStart', { x, y });
    await touch('touchMove', destination);
    await touch('touchEnd');
    await session.detach();
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(destination.x, destination.y, { steps: 4 });
    await page.mouse.up();
  }
}

async function testScene(page, mobile) {
  const front = page.locator('#front');
  const box = await front.boundingBox();
  const hit = (x, y) => page.evaluate(([x,y]) =>
    document.elementFromPoint(x,y).closest('.actor')?.id || '', [x,y]);
  const x = box.x + box.width * .29, y = box.y + box.height * .72;
  assert.equal(await hit(x, y), '', 'Le vide entre les pattes arrière doit laisser passer le pointeur');
  if (!mobile) {
    await drag(page, x, y, false);
    assert.deepEqual(await front.boundingBox(), box);
  }
  await page.click('#manual');
  assert.equal(await hit(x, y), 'front', 'La règle manuelle couvre ce trou');
  await page.click('#auto');
  await drag(page, box.x + box.width * .36, box.y + box.height * .35, mobile);
  assert.ok((await front.boundingBox()).x > box.x + 25, 'Déplacement du premier plan');
  await page.click('#center');
  await page.click('#flip');
  assert.equal(await hit(box.x + box.width * .71, y), '');
  await page.click('#flip');
  await page.click('#zone');
  assert.equal(await hit(x,y), '', 'Le masquage du dessin ne modifie pas la zone');
  await page.check('#overlap');
  await page.waitForSelector('#back:not([hidden])');
  await page.locator('#stage').scrollIntoViewIfNeeded();
  const back = page.locator('#back');
  const before = await back.boundingBox(), first = await front.boundingBox();
  const through = await page.evaluate(() => {
    const box = document.querySelector('#front').getBoundingClientRect();
    for (let y = .4; y < .78; y += .025) {
      for (let x = .22; x < .70; x += .025) {
        const px = Math.round(box.x + x * box.width), py = Math.round(box.y + y * box.height);
        if ([-2, 0, 2].every(d => [-2, 0, 2].every(e =>
          document.elementFromPoint(px + d, py + e)?.closest('#back')))) return [px, py];
      }
    }
  });
  assert.ok(through, 'La créature derrière doit être accessible dans le rectangle du sprite');
  await drag(page, ...through, mobile);
  assert.ok((await back.boundingBox()).x > before.x + 25, 'Saisie à travers le premier plan');
  assert.deepEqual(await front.boundingBox(), first);
  await page.click('#reset');
  assert.equal(await back.isVisible(), false);
  assert.equal(await page.locator('#zone').getAttribute('aria-pressed'), 'true');
}

try {
  const page = await openLab(false);
  assert.match(await page.innerText('#current'), /78,9 %/);
  assert.equal(await page.inputValue('#tolerance'), '3');
  assert.match(await page.innerText('#generated'), /9[6-9],\d %/);
  await testScene(page, false);
  await page.click('#more');
  assert.equal(await page.innerText('#scale'), '125 %');
  await page.click('#scale');
  await adjust(page, '#alpha', 128);
  const filtered = await page.innerText('#generated');
  await adjust(page, '#area', 0);
  await adjust(page, '#tolerance', 0);
  assert.notEqual(await page.innerText('#generated'), filtered);
  await adjust(page, '#alpha', 1);
  assert.match(await page.innerText('#generated'), /100,0 %/);
  await page.click('#reset');

  const sprites = [];
  for (const entry of await readdir(resolve(root, 'media/entites'), { withFileTypes: true })) {
    if (entry.isDirectory() && entry.name !== '_commun'
      && (await readdir(resolve(root, 'media/entites', entry.name))).includes('sprite.png')) sprites.push(entry.name);
  }
  sprites.sort();
  const options = await page.locator('#creature option').evaluateAll(nodes => nodes.map(n => n.value).sort());
  assert.deepEqual(options, sprites);
  for (const key of sprites) {
    await page.selectOption('#creature', key);
    await page.waitForSelector('#export:enabled');
    assert.match(await page.locator('#front img').getAttribute('src'), new RegExp('/' + key + '/sprite.png$'));
    assert.equal(await page.innerText('#note'), '');
    const data = await page.locator('#front .hit').evaluate((hit, key) => {
      const sprite = document.createElement('div');
      sprite.className = 'sprite hb ' + key;
      document.body.append(sprite);
      const active = getComputedStyle(sprite, '::after').clipPath;
      sprite.remove();
      return { active, preview: getComputedStyle(hit).clipPath };
    }, key);
    assert.ok(data.active.startsWith('polygon('), key);
    assert.equal(data.preview, data.active, 'Atelier identique au CSS du jeu pour ' + key);
    if (key === 'seller-coquin') assert.match(await page.innerText('#current'), /Rectangle/);
  }
  await page.selectOption('#creature', 'domingo-lacte');
  await page.click('#export');
  const rule = await page.inputValue('#css');
  assert.match(rule, /^\.sprite\.hb\.domingo-lacte::after \{\s*clip-path: polygon\(evenodd,/);
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#save')]);
  assert.equal(await readFile(await download.path(), 'utf8'), rule);
  await page.click('#close');
  await page.close();

  const phone = await openLab(true);
  await testScene(phone, true);
  for (const [width, height] of [[320,640], [390,844], [844,390]]) {
    await phone.setViewportSize({ width, height });
    assert.ok(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await phone.close();
  assert.deepEqual(errors, []);
  console.log('PASS', sprites.length, 'PNG, superposition, souris, tactile, miroir, seuils et export CSS.');
} finally {
  await browser.close();
}
