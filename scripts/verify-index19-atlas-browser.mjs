import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp, copyFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const folder = await mkdtemp(join(tmpdir(), 'darkpit-atlas-'));
try {
  // Le prototype doit fonctionner seul dans un répertoire vide, réseau coupé.
  const file = join(folder, 'atlas.html');
  await copyFile(new URL('../docs/index-19.html', import.meta.url), file);
  const page = await browser.newPage({ viewport: { width: 1130, height: 680 }, hasTouch: true, offline: true });
  const errors = [];
  const dependencies = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => { if (!r.isNavigationRequest()) dependencies.push(r.url().slice(0, 80)); });
  page.setDefaultTimeout(7500);
  const click = selector => page.locator(selector).click();
  const text = selector => page.locator(selector).textContent();
  const site = id => '.site[data-id="' + id + '"]';
  const hp = async () => parseInt(await text('#hp'), 10);
  const visit = async seed => {
    await page.goto(pathToFileURL(file).href + (seed === undefined ? '' : '?seed=' + seed));
    await page.waitForSelector('.site.here');
  };
  const fight = async (id, act) => {
    await click(site(id));
    const button = '[data-act="' + act + '"]';
    const loss = Number((await text(button + ' small')).match(/\d+/)[0]);
    await click(button);
    return loss;
  };
  const fog = () => page.locator('#veil').evaluate(canvas => {
    const { width: w, height: h } = canvas;
    const pixels = canvas.getContext('2d').getImageData(0, 0, w, h).data;
    let clear = 0, dark = 0, gray = 0;
    for (let i = 3; i < pixels.length; i += 28) {
      if (pixels[i] === 255) dark++;
      else if (pixels[i] === 0) clear++;
      else gray++;
    }
    return { clear, dark, gray };
  });
  const geometry = () => page.locator('.site').evaluateAll(nodes =>
    nodes.map(n => [n.dataset.kind, n.style.left, n.style.top, n.textContent]));
  const settle = () => page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))));
  const covered = () => page.evaluate(() => {
    const r = document.getElementById('map').getBoundingClientRect();
    return ['ground', 'veil'].every(id => {
      const box = document.getElementById(id).getBoundingClientRect();
      return box.left <= r.left && box.top <= r.top && box.right >= r.right && box.bottom >= r.bottom;
    });
  });
  await visit();
  assert.equal(await text('#place'), 'Village IV');
  assert.ok(await page.locator('#haze').evaluate(el =>
    ['::before','::after'].every(p => getComputedStyle(el,p).animationName !== 'none')));
  const originalSite = await page.locator(site(13)).elementHandle();
  await page.evaluate(() => {
    const write = CanvasRenderingContext2D.prototype.putImageData;
    window.pixelWrites = 0;
    CanvasRenderingContext2D.prototype.putImageData = function (...args) {
      window.pixelWrites++;
      return write.apply(this, args);
    };
  });
  const firstView = await geometry();
  const clear = await fog();
  assert.ok(clear.gray > 500 && clear.dark > 500 && clear.clear > 500, 'Lisière progressive');
  await click('#in');
  await settle();
  assert.notDeepEqual(await geometry(), firstView);
  await page.mouse.move(480, 335);
  await page.mouse.down();
  await page.mouse.move(583, 390, { steps: 4 });
  await settle();
  assert.ok(await covered(), 'La feuille couvre le cadre pendant le glissement');
  await page.mouse.up();
  await settle();
  assert.equal(await page.locator('dialog[open]').count(), 0, 'Un déplacement ne lance pas un combat');
  await click('#center');
  assert.deepEqual(await geometry(), firstView);
  // Le clic était perdu si le bouton disparaissait entre l'appui et le
  // relâchement, lors du recalcul différé qui suivait le zoom.
  const box = await originalSite.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, 100);
  await page.mouse.down();
  await page.waitForTimeout(330);
  await page.mouse.up();
  await page.waitForSelector('dialog[open]');
  assert.equal(await text('#modalHeading'), 'Grotte II');
  await click('[data-choice=close]');
  assert.ok(await originalSite.evaluate(el => el.isConnected), 'Le bouton reste en place pendant le zoom');
  await click('#center');
  await click('#night');
  await click('#night');
  assert.equal(await page.evaluate(() => window.pixelWrites), 0, 'Aucune réécriture pixel par pixel en navigation ou en fin de journée');
  assert.ok((await fog()).dark > clear.dark, 'Le brouillard a gagné du terrain');
  assert.equal(await text('#weather'), 'Brouillard épais');
  assert.equal(await page.locator('.site[data-reachable=true]:not(.here)').count(), 4);
  const lost = await fight(13, 'lose');
  assert.equal(await hp(), 100 - lost, 'Aucune régénération dans le brouillard');
  await click('[data-choice=restore]');
  assert.equal(await hp(), 100);
  assert.equal(await text('#count'), '0');
  assert.equal(await text('#day'), 'Jour 9');
  assert.equal(await text('#place'), 'Village IV');
  const escaped = await fight(15, 'flee');
  assert.equal(await hp(), 100 - escaped);
  assert.equal(await text('#place'), 'Village IV');
  const won = await fight(4, 'win');
  assert.equal(await hp(), 100 - escaped - won + 6, 'Sortie du brouillard et soin immédiat');
  assert.equal(await text('#weather'), 'Refuge');
  assert.equal(await text('#count'), '1');
  await click('#anima');
  await click('[data-choice=heal]');
  assert.equal(await hp(), 100);
  await click(site(7));
  await click('[data-go="7"]');
  assert.equal(await text('#place'), 'Village IV');
  assert.equal(await text('#day'), 'Jour 11');
  await fight(13, 'win');
  await fight(14, 'win');
  await fight(22, 'win');
  await click('#night');
  await click('#night');
  const beacon = page.locator(site(4));
  assert.match(await beacon.getAttribute('class'), /remote/);
  assert.equal(await beacon.getAttribute('data-reachable'), 'false');
  assert.equal(await beacon.textContent(), 'Refuge');
  // La balise reste sur le papier dégagé, même en dehors de la vision du joueur.
  await page.evaluate(() => {
    for (let i = 0; i < 7; i++) document.getElementById('out').click();
  });
  await settle();
  const refugeOpacity = await beacon.evaluate(el => {
    const veil = document.getElementById('veil');
    const rect = el.getBoundingClientRect();
    const area = veil.getBoundingClientRect();
    const x = (rect.left + rect.width / 2 - area.left) * veil.width / area.width;
    const y = (rect.top + rect.height / 2 - area.top) * veil.height / area.height;
    if (x < 0 || y < 0 || x >= veil.width || y >= veil.height) return null;
    return veil.getContext('2d').getImageData(x, y, 1, 1).data[3];
  });
  assert.equal(refugeOpacity, 0, 'Aucune encre sur la balise libérée');
  await click('#center');
  for (const id of [23, 28, 30, 35, 36, 37]) await fight(id, 'win');
  assert.equal(await text('#modalHeading'), 'Le Trône est à vous');
  await click('[data-choice=close]');
  await click('#new');
  await page.fill('#seed', '4294967296');
  await click('[data-choice=start]');
  assert.match(await text('#error'), /entier/);
  await page.fill('#seed', '3');
  await click('[data-choice=start]');
  assert.equal(await text('#day'), 'Jour 1');
  assert.equal(await text('#place'), 'Homecamp');
  await page.keyboard.press('m');
  const whole = await geometry();
  assert.equal(whole.length, 38);
  assert.ok(whole.some(([kind]) => kind === 'boss'));
  assert.ok(await page.locator('#veil').isHidden());
  await visit(3);
  await click('#overview');
  assert.deepEqual(await geometry(), whole, 'Même graine, même géographie');
  await visit(777);
  await click('#overview');
  assert.notDeepEqual(await geometry(), whole, 'Un autre tirage change la carte');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await click('#new');
  await click('[data-choice=demo]');
  assert.ok(await page.locator('#haze').evaluate(el =>
    ['::before','::after'].every(p => getComputedStyle(el,p).animationName === 'none')));
  await page.mouse.move(1, 1);
  for (const [width, height] of [[390, 844], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(() => {
      const area = document.getElementById('map').getBoundingClientRect();
      const ground = document.getElementById('ground');
      return ground.width > area.width && ground.width === ground.getBoundingClientRect().width &&
        ground.height > area.height && ground.height === ground.getBoundingClientRect().height &&
        Array.from(document.querySelectorAll('.site')).every(el => {
          const r = el.getBoundingClientRect();
          return r.left >= 0 && r.right <= innerWidth && r.top >= area.top && r.bottom <= area.bottom;
        });
    });
    assert.ok(await covered());
    // Aller au-delà de la réserve d'un écran dans les deux sens.
    for (const key of ['ArrowRight','ArrowLeft']) {
      for (let i=0;i<8;i++) await page.keyboard.press(key);
      await settle();
      assert.ok(await covered(), 'Le glissement garde les quatre bords couverts');
    }
    await click('#center');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.locator(site(13)).tap();
    assert.equal(await page.locator('[data-act]').count(), 3);
    await click('[data-choice=close]');
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(dependencies, []);
  console.log('Atlas autonome OK · génération, brume, navigation, balise, Anima, Trône et tactile');
} finally {
  await browser.close();
  await rm(folder, { recursive: true, force: true });
}
