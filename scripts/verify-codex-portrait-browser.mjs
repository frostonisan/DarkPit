import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, relative, sep, extname } from 'node:path';
import { chromium } from 'playwright';

const root = resolve('docs'), output = resolve('outputs/codex-portrait');
await mkdir(output, { recursive: true });
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  const path = relative(root, file);
  if (path === '..' || path.startsWith('..' + sep)) return res.writeHead(403).end();
  try {
    res.setHeader('Content-Type', ({ '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' })[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [];
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }, isMobile: mobile, hasTouch: mobile });
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
    await page.evaluate(() => document.querySelectorAll('.entitylootContainer, #black-overlay').forEach(node => node.remove()));
    let firstBase;
    for (const model of ['mouche-asticoteuse', 'grouille-doigt', 'porc-des-bas-fond', 'torche-noire']) {
      await page.evaluate(async model => {
        const E = await import('/js/entities/runtime.js'), S = await import('/js/storage/gameStorage.js');
        const UI = await import('/js/ui/codex/index.js'), G = await import('/js/app/state.js');
        window.levelRunning = 'worldmap'; G.setGameOver(false);
        document.querySelectorAll('.codex-entity-scan').forEach(node => node.remove());
        const actor = structuredClone(E.entitesNestUp.find(entity => entity.sprite?.includes(model)));
        actor.id = 999761; actor.side = 'A';
        E.entites.splice(0, E.entites.length, actor);
        S.saveToLocalStorage('selectedArmyA', [actor]); window.selectedArmyA = [actor];
        S.saveToLocalStorage('CodexMenuIndex', 1);
        UI.EntityCodexDetails(actor.id);
      }, model);
      await page.waitForSelector('[data-portrait-ready="true"]');
      await page.waitForFunction(() => [...document.querySelectorAll('.codex-profile-portrait img')].every(image => image.complete));
      const sample = () => page.evaluate(() => {
        const card = document.querySelector('.codex-profile-portrait');
        const base = card.querySelector('.codex-portrait-pedestal');
        const figure = card.querySelector('.codex-portrait-figure'), sprite = card.querySelector('.codex-portrait-sprite');
        return { base: { top: base.offsetTop, width: base.clientWidth, height: base.clientHeight },
          foot: figure.offsetTop + sprite.offsetTop + sprite.clientHeight,
          hasAsset: base.naturalWidth > 0, ornaments: card.querySelectorAll('.codex-portrait-corner').length,
          overflow: card.scrollWidth > card.clientWidth + 4,
          animations: base.getAnimations().length, calibration: sprite.style.cssText };
      });
      const before = await sample();
      assert.ok(before.hasAsset); assert.equal(before.ornaments, 4); assert.equal(before.animations, 0);
      assert.equal(before.overflow, false);
      assert.ok(before.foot > before.base.top + before.base.height * .4 && before.foot < before.base.top + before.base.height * .7, `${model}: feet rest on the top surface`);
      if (firstBase) assert.deepEqual(before.base, firstBase, 'Changing silhouette never moves or resizes the pedestal');
      else firstBase = before.base;
      await page.locator('.codex-profile-portrait > .codex-scan-name').evaluate(node => { node.textContent += ' avec un nom beaucoup plus long sur plusieurs lignes'; });
      assert.deepEqual((await sample()).base, before.base, 'Wrapping the caption does not raise the pedestal');
      await page.screenshot({ path: resolve(output, `${model}-${mobile ? 'mobile' : 'desktop'}.png`) });
      if (model === 'torche-noire') {
        await page.setViewportSize(mobile ? { width: 915, height: 412 } : { width: 1152, height: 800 });
        const after = await sample();
        assert.equal(after.calibration, before.calibration, 'Resize reuses the measured silhouette without a new pixel scan');
        assert.equal(after.overflow, false);
        assert.ok(after.foot > after.base.top && after.foot < after.base.top + after.base.height, 'Feet stay on the pedestal after resize');
      }
    }
    if (mobile) await page.setViewportSize({ width: 390, height: 844 });
    if (mobile) assert.equal(await page.locator('#game-shell').getAttribute('data-rotated'), 'true');
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log('PASS Codex portraits: four silhouettes, fixed pedestal, feet, caption wrapping, resize and mobile landscape.');
} finally { await browser.close(); await new Promise(done => server.close(done)); }
