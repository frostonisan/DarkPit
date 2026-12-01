import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = resolve('docs'), output = resolve('outputs/battle-report-aube/report');
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
  try {
    res.setHeader('Content-Type', ({ '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg' })[extname(file)] || 'text/html');
    res.end(await readFile(file === root ? resolve(root, 'index.html') : file));
  } catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ channel: 'chrome', headless: true });
await mkdir(output, { recursive: true });
try {
  for (const [name, viewport, touch] of [
    ['desktop', { width: 1440, height: 900 }, false],
    ['portrait', { width: 390, height: 844 }, true],
    ['landscape', { width: 915, height: 412 }, true],
  ]) {
    const context = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch });
    await context.addInitScript(() => { Element.prototype.requestFullscreen = async () => { throw new DOMException('Test refuses fullscreen', 'NotAllowedError'); }; });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const activate = locator => touch ? locator.tap() : locator.click();
    await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'load' });
    await page.waitForFunction(() => Number(getComputedStyle(document.getElementById('game-windows')).opacity) >= .99);
    await activate(page.locator('.entity-loot').first());
    await activate(page.locator('.starter-select-button:not([hidden])'));
    await page.evaluate(async () => {
      const { LevelUi } = await import('/js/ui/display.js');
      LevelUi(); LevelUi();
      (await import('/js/combat/journal.js')).battleLogs('battle_start');
    });
    const button = page.locator('#battle-log-button');
    assert.equal(await button.count(), 1);
    assert.equal(await button.getAttribute('aria-expanded'), 'false');
    assert.equal(await page.locator('#battle-log-helper').count(), 0, 'Logging does not open the report');
    const layout = await page.evaluate(async () => {
      const { overlayRect } = await import('/js/ui/viewport.js');
      const host = document.getElementById('game-shell');
      const rect = selector => overlayRect(host, document.querySelector(selector));
      return { button: rect('#battle-log-button'), xp: rect('.scoring-experience'),
        version: document.getElementById('game-version').textContent,
        icon: getComputedStyle(document.querySelector('.battleLogs')).backgroundImage };
    });
    assert.ok(layout.button.right < layout.xp.left, `${name}: report is left of XP`);
    assert.ok(layout.button.top >= 0 && layout.button.bottom < 100, `${name}: report stays in the top HUD`);
    assert.match(layout.icon, /picto-battle-rapport\.svg/);
    assert.ok(layout.version.includes(JSON.parse(await readFile('package.json', 'utf8')).gameVersion));
    await page.screenshot({ path: resolve(output, `${name}-closed.png`) });
    await activate(button);
    assert.equal(await page.locator('#battle-log-helper').isVisible(), true);
    assert.match(await page.locator('.battle-log-list').innerText(), /Le combat commence/);
    await page.evaluate(async () => {
      (await import('/js/ui/application.js')).GameUi();
      (await import('/js/ui/display.js')).LevelUi();
    });
    assert.equal(await button.count(), 1, 'Rebuilding the HUD keeps one report button');
    assert.equal(await button.getAttribute('aria-expanded'), 'true', 'Rebuilding preserves the open state');
    await page.screenshot({ path: resolve(output, `${name}-open.png`) });
    await activate(page.locator('#close-battlelog-button'));
    assert.equal(await button.getAttribute('aria-expanded'), 'false');
    await page.evaluate(async () => (await import('/js/combat/journal.js')).battleLogs('level_loaded'));
    assert.equal(await page.locator('#battle-log-helper').count(), 0);
    await activate(button);
    assert.match(await page.locator('.battle-log-list').innerText(), /entités sont prêtes/);
    await activate(button);
    assert.equal(await page.locator('#battle-log-helper').count(), 0);
    assert.deepEqual(errors, []);
    await context.close();
    console.log(`PASS ${name}: top HUD, default closed, live log, reopen and HUD reconstruction`);
  }
} finally {
  await browser.close();
  await new Promise(done => server.close(done));
}
