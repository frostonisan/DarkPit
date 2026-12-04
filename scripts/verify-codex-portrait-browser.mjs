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
    // This fixture opens its Codex directly. A delayed starter transition must
    // not hide its host while the mobile portraits are being measured.
    await page.addStyleTag({ content: '.Game-UI:has(.codex-entity-scan) { display: block !important; }' });
    await page.evaluate(() => document.querySelectorAll('.entitylootContainer, #black-overlay').forEach(node => node.remove()));
    const sizes = {};
    for (const model of ['mouche-asticoteuse', 'grouille-doigt', 'porc-des-bas-fond', 'torche-noire', 'cockroach-king', 'profanateur-engoulmort']) {
      await page.evaluate(async model => {
        const E = await import('/js/entities/runtime.js'), S = await import('/js/storage/gameStorage.js');
        const UI = await import('/js/ui/codex/index.js'), G = await import('/js/app/state.js');
        window.levelRunning = 'worldmap'; G.setGameOver(false);
        document.querySelectorAll('.codex-entity-scan').forEach(node => node.remove());
        const actor = structuredClone(E.entitesNestUp.find(entity => entity.class === model || entity.sprite?.includes(model)));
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
        const ground = card.querySelector('.codex-portrait-ground');
        const figure = card.querySelector('.codex-portrait-figure'), sprite = card.querySelector('.codex-portrait-sprite');
        const frame = card.querySelector('.codex-scan-image-container');
        const style = getComputedStyle(frame), aura = sprite.querySelector('.aura-container');
        const cardRect = card.getBoundingClientRect(), bodyRect = sprite.getBoundingClientRect();
        const slots = [...card.querySelectorAll('.stuff-slot')].map(slot => {
          const rect = slot.getBoundingClientRect();
          return [.25, .5, .75].every(fraction => slot.contains(document.elementFromPoint(rect.left + rect.width * fraction, rect.top + rect.height / 2)));
        });
        return { base: { top: ground.offsetTop + base.offsetTop, width: base.clientWidth, height: base.clientHeight },
          frame: { width: frame.clientWidth, height: frame.clientHeight },
          body: { width: sprite.clientWidth, height: sprite.clientHeight, top: sprite.offsetTop },
          aspect: Number(style.getPropertyValue('--portrait-aspect')),
          foot: sprite.offsetTop + sprite.clientHeight * Number(style.getPropertyValue('--portrait-foot-y')),
          aura: aura ? { width: aura.clientWidth, height: aura.clientHeight, left: aura.offsetLeft, top: aura.offsetTop } : null,
          hasAsset: base.naturalWidth > 0, ornaments: card.querySelectorAll('.codex-portrait-corner').length,
          withinCard: bodyRect.left >= cardRect.left - 1 && bodyRect.right <= cardRect.right + 1
            && bodyRect.top >= cardRect.top - 1 && bodyRect.bottom <= cardRect.bottom + 1,
          slots,
          overflow: card.scrollWidth > card.clientWidth + 4,
          animations: base.getAnimations().length, calibration: sprite.style.cssText };
      });
      const before = await sample();
      assert.ok(before.hasAsset); assert.equal(before.ornaments, 4); assert.equal(before.animations, 0);
      assert.equal(before.overflow, false);
      assert.ok(Math.abs(before.foot - (before.base.top + before.base.height / 2)) <= 1.5, `${model}: support stays at half the pedestal height`);
      assert.ok(Math.abs(before.base.top + before.base.height - before.frame.height - 15) <= 1, 'Pedestal stays lowered by 15px');
      assert.ok(Math.abs(before.body.width / before.body.height - before.aspect) < .02, 'Silhouette keeps its proportions');
      assert.ok(before.body.top >= 0 && before.withinCard, 'Silhouette fits inside the portrait card');
      assert.ok(before.body.width <= before.frame.width + 81, 'Side overlap stays within 40px per side');
      assert.ok(before.base.width <= before.frame.width + 1, 'Pedestal stays between the equipment columns');
      assert.ok(before.slots.every(Boolean), 'Equipment slots stay accessible above the silhouette');
      if (before.aspect <= 1.25) assert.ok(before.body.width <= before.frame.width + 1, 'Narrow silhouettes keep their previous width limit');
      if (model === 'cockroach-king') assert.ok(before.body.width > before.frame.width * 1.15 && before.slots.length > 0, 'Wide equipped portrait uses the side allowance');
      if (before.aura) {
        assert.ok(Math.abs(before.aura.width - before.body.width) <= 1 && Math.abs(before.aura.height - before.body.height) <= 1, `${model}: aura follows the displayed silhouette`);
        assert.equal(before.aura.left, 0); assert.equal(before.aura.top, 0);
      }
      sizes[model] = before.base.width;
      if (['torche-noire', 'profanateur-engoulmort'].includes(model)) assert.ok(before.body.height > before.frame.height * .8, `${model}: uses available portrait height`);
      const attack = page.locator('.section-profil .attack-readonly-entry').first();
      if (await attack.count()) {
        assert.equal(await attack.locator('.attack-image-corner').count(), 4, 'Profile attack uses the shared ornament');
        assert.equal(await attack.locator('.attack-image-ornament').getAttribute('aria-hidden'), 'true');
        const socket = attack.locator('.attack-essence-socket').first();
        if (await socket.count()) assert.ok(await attack.locator('.attack-image-frame').evaluate((node, size) => node.clientWidth > size * 3, await socket.evaluate(node => node.clientWidth)), 'Illustration remains larger than the essence');
      }
      if (model === 'cockroach-king') await page.locator('.codex-profile-portrait').screenshot({ path: resolve(output, `wide-portrait-${mobile ? 'mobile' : 'desktop'}.png`) });
      await page.locator('.codex-profile-portrait > .codex-scan-name').evaluate(node => { node.textContent += ' avec un nom beaucoup plus long sur plusieurs lignes'; });
      assert.deepEqual((await sample()).base, before.base, 'Wrapping the caption does not raise the pedestal');
      await page.screenshot({ path: resolve(output, `${model}-${mobile ? 'mobile' : 'desktop'}.png`) });
      if (['cockroach-king', 'profanateur-engoulmort'].includes(model)) {
        await page.setViewportSize(mobile ? { width: 915, height: 412 } : { width: 1152, height: 800 });
        const after = await sample();
        assert.equal(after.calibration, before.calibration, 'Resize reuses the measured silhouette without a new pixel scan');
        assert.equal(after.overflow, false);
        assert.ok(after.withinCard && after.slots.every(Boolean), 'Resized portrait keeps the silhouette contained and equipment accessible');
        assert.ok(Math.abs(after.foot - (after.base.top + after.base.height / 2)) <= 1.5, `${model}: support stays centered after resize`);
        await page.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 });
      }
    }
    assert.ok(sizes['grouille-doigt'] < sizes['mouche-asticoteuse'], 'Pedestal adapts to a narrow silhouette');
    if (mobile) await page.setViewportSize({ width: 390, height: 844 });
    if (mobile) assert.equal(await page.locator('#game-shell').getAttribute('data-rotated'), 'true');
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log('PASS Codex portraits: six silhouettes, bounded side overlap, accessible equipment, centered support and auras, profile attack frame, caption wrapping, resize and mobile landscape.');
} finally { await browser.close(); await new Promise(done => server.close(done)); }
