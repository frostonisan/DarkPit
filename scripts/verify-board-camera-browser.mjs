import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve, relative } from 'node:path';
import { chromium } from 'playwright';
import { createReplayBoard, referenceVisibility } from './combat-reference-fixture.mjs';

const root = resolve('docs'), output = resolve('outputs/camera-jeu');
const reference = JSON.parse(await readFile('scripts/fixtures/combat-reference.json', 'utf8'));
const { gameVersion } = JSON.parse(await readFile('package.json', 'utf8'));
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: process.env.VERIFY_BROWSER || 'chrome', headless: true });
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage(mobile
      ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
      : { viewport: { width: 1536, height: 676 } });
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    page.on('response', r => { if (r.status() >= 400 && r.url().includes('/decors/')) errors.push(r.url()); });
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      const path = resolve(root, '.' + decodeURIComponent(url.pathname));
      if (url.host !== 'darkpit.test' || relative(root, path).startsWith('..')) return route.abort();
      await route.fulfill({ path }).catch(() => route.fulfill({ status: 404 }));
    });
    // La sauvegarde tactique utilise crypto.randomUUID en contexte sécurisé.
    await page.goto('https://darkpit.test/index.html');
    await page.locator('#game-container').waitFor({ state: 'attached' });
    const version = page.locator('#game-version').filter({ hasText: gameVersion });
    await version.waitFor({ state: 'visible' });
    await page.evaluate(createReplayBoard, { reference, total: 10 });
    const checked = await page.evaluate(async () => {
      const B = await import('/js/board/controller.js');
      const U = await import('/js/ui/display.js');
      const V = await import('/js/ui/viewport.js');
      const C = await import('/js/rendering/boardCamera.js');
      const { levelBiome } = await import('/js/biome/level.js');
      const check = (v, message) => { if (!v) throw Error(message); };
      for (const biome of levelBiome) {
        const mode = biome.camera ?? (biome.underground?.trim() || biome.deepBackground?.trim() ? 2 : 1);
        check(C.boardCameraMode(biome) === mode, 'Biome ' + biome.classe);
      }
      for (const field of ['underground', 'deepBackground']) {
        for (const empty of [null, undefined, ' ', '']) check(C.boardCameraMode({ [field]: empty }) === 1, 'Empty ' + field);
        check(C.boardCameraMode({ [field]: 'url' }) === 2, field);
        check(C.boardCameraMode({ [field]: 'url', camera: 1 }) === 1, 'Forced classic ' + field);
      }
      check(C.boardCameraMode({ camera: 2 }) === 2, 'Forced camera without panorama');
      const grid = document.getElementById('hexGrid'), root = grid.closest('.board-global');
      const rect = n => V.screenEffectRect(n.getBoundingClientRect());
      const wheel = (dy, deltaMode = 0) => grid.dispatchEvent(new WheelEvent('wheel', { deltaY: dy, deltaMode, cancelable: true }));
      const next = () => new Promise(requestAnimationFrame);
      const cameraY = () => Number(grid.dataset.cameraHeight);
      const tilt = () => -parseFloat(root.style.getPropertyValue('--board-facing'));
      const center = () => {
        const cells = [...grid.querySelectorAll(':scope > .hex')].map(rect);
        return (Math.min(...cells.map(r => r.top)) + Math.max(...cells.map(r => r.bottom))) / 2;
      };
      async function settle(done) {
        const deadline = performance.now() + 6500;
        do {
          await next();
          if (done()) return;
        } while (performance.now() < deadline);
        throw Error('Camera did not reach expected stop, height ' + cameraY());
      }
      const { width, height, rotated } = V.effectViewport();
      const change = (id, size) => check(B.applyBiomeRealtime(id, { size }), 'Could not load ' + id + ' ' + size);
      const ids = () => [...grid.querySelectorAll('.entite-box')].map(e => e.id).sort().join();
      const actors = ids();
      const frame = (total, label) => {
        const cells = [...grid.querySelectorAll(':scope > .hex')];
        check(cells.length === total && ids() === actors, 'Lost cells or actors ' + label);
        const boxes = cells.map(rect);
        const left = Math.min(...boxes.map(r => r.left)), right = Math.max(...boxes.map(r => r.right));
        const top = Math.min(...boxes.map(r => r.top)), bottom = Math.max(...boxes.map(r => r.bottom));
        check(Math.abs(left + right - width) < .5 && Math.abs(top + bottom - height) < .5, 'Not centered ' + label);
        check(left > 0 && top > 0 && right - left > width * .8, 'Outside viewport ' + label);
        const floor = rect(grid.querySelector('.ground'));
        check(floor.left <= left && floor.right >= right && floor.top <= top && floor.bottom >= bottom, 'Floor too small ' + label);
        check(Math.abs(boxes[0].width - boxes.at(-1).width) < .02, 'Not perpendicular ' + label);
        check(Math.abs(parseFloat(root.style.getPropertyValue('--board-facing'))) < .001, 'Tilt ' + label);
        const cell = cells[Math.floor(cells.length / 2)];
        const r = cell.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        check(hit?.closest('.hex') === cell, 'Hit target ' + label + ' ' + hit?.className);
      };
      U.restoreParallaxViewAndControls();
      await new Promise(done => setTimeout(done, 10));
      change('throne', 'medium');
      check(C.hasBoardCamera(grid), 'Default Throne camera');
      const city = root.querySelector('.deepBackground.throne.medium'), floor = grid.querySelector('.ground.throne');
      const rim = grid.querySelector('.borderGround.throne');
      check(city && floor && rim && city.querySelectorAll(':scope > .camera-pillar').length === 2, 'Missing Throne layers or pillars');
      check(getComputedStyle(rim).backgroundSize === '25% 100%' && getComputedStyle(rim, '::before').content !== 'none',
        'Stretched Throne ledge or missing carpet edge');
      const pillar = city.querySelector('.pillar-front');
      const box = rect(city);
      for (const y of [560, 680, 800, 1020]) {
        C.moveBoardCamera(grid, y - Number(grid.dataset.cameraHeight));
        check(Math.abs(rect(floor).bottom - rect(rim).top) < 1, 'Broken cornice at ' + y);
        const anchor = document.createElement('i');
        anchor.style.cssText = 'position:absolute;left:0;top:46px;width:0;height:0';
        rim.appendChild(anchor);
        check(Math.abs(rect(pillar).top - rect(anchor).top) < .2, 'Detached pillar at ' + y);
        anchor.remove();
        check(Math.abs(rect(city).top - box.top) < .1, 'City moved');
      }
      U.resetParallaxView({ force: true });
      const initialCenter = center();
      const start = performance.now();
      wheel(-120);
      check(cameraY() === 800, 'Instantaneous wheel jump');
      await settle(() => tilt() === 67);
      check(performance.now() - start >= 3900, 'Classic four-second ease lost');
      check(Math.abs(center() - initialCenter - 2.65) < .25, 'First step framing');
      wheel(3, 1);
      await settle(() => tilt() > 67);
      const beforeReversal = tilt();
      wheel(-480);
      check(tilt() === beforeReversal, 'Reversal jumped');
      await settle(() => tilt() === 67);
      wheel(120);
      await settle(() => cameraY() === 800);
      check(!C.isBoardCameraOffset(grid), 'Normal stop missed');
      for (let i = 0; i < 5; i++) wheel(-2);
      await settle(() => tilt() === 63);
      check(Math.abs(center() - initialCenter - 12) < .25, 'Five steps framing');
      for (let i = 0; i < 30; i++) wheel(120);
      await settle(() => cameraY() === 560);
      check(Math.abs(center() - initialCenter - 42) < .25, 'Low framing');
      for (let i = 0; i < 25; i++) wheel(-120);
      check(!C.isBoardCameraOffset(grid), '25 down steps');
      U.resetParallaxView({ force: true });
      wheel(-120);
      wheel(120);
      check(!C.isBoardCameraOffset(grid), 'Immediate reversal skipped the initial stop');
      for (let i = 0; i < 40; i++) wheel(-120);
      await settle(() => tilt() === 0);
      const high = cameraY();
      frame(78, 'wheel');
      for (let i = 0; i < 40; i++) wheel(120);
      check(!C.isBoardCameraOffset(grid), '40 up steps');
      C.moveBoardCamera(grid, 2000);
      U.LevelUi();
      check(Number(grid.dataset.cameraHeight) === high, 'UI reconstruction reset camera');
      for (const id of ['throne', 'magma']) {
        change(id, 'small');
        if (id === 'throne') check(root.querySelector('.deepBackground.throne.small'), 'Small Throne panorama');
        for (const [count, total] of [[10, 50], [20, 78], [40, 105], [80, 525]]) {
          B.setupBoard(count);
          frame(total, id + ' ' + count);
          if (id === 'magma') {
            check(grid.querySelector('.underground.magma') && !root.querySelector('.deepBackground'), 'Lava became a panorama');
            check(Number(grid.dataset.boardHLimit) === 1, 'Magma row limit');
          }
        }
      }
      const magma = levelBiome.find(b => b.classe === 'magma');
      magma.camera = 1;
      change('magma', 'medium');
      check(!C.hasBoardCamera(grid) && grid.style.transform.includes('rotateX(50deg)') &&
        Number(grid.style.scale) > 0, 'Classic camera with hLimit');
      delete magma.camera;
      change('magma');
      check(C.hasBoardCamera(grid), 'Restore automatic selection');
      change('prison', 'medium');
      check(!C.hasBoardCamera(grid) && !root.style.getPropertyValue('--board-projection'), 'Stale camera');
      const classicAngle = () => {
        const m = new DOMMatrixReadOnly(getComputedStyle(grid).transform);
        return Math.atan2(m.m23, m.m22) * 180 / Math.PI;
      };
      check(Math.abs(classicAngle() - 50) < .01, 'Classic camera interpolated from the projected view');
      check(!grid.getAnimations().some(a => a.transitionProperty === 'transform'), 'Unrequested camera travel');
      const foreground = () => document.querySelector('#game-container > .foreground');
      const classicMotion = element => {
        const style = getComputedStyle(element);
        return style.transitionDuration.split(', ').every(t => t === '4s') &&
          style.transitionTimingFunction.split(', ').every(e => e === 'ease');
      };
      check(classicMotion(grid) && classicMotion(grid.parentElement) && classicMotion(foreground()),
        'Lost classic transitions after switching cameras');
      wheel(-120);
      check(grid.style.transform.includes('rotateX(49deg)'), 'Classic control lost or duplicated');
      check(Math.abs(classicAngle() - 50) < .01, 'Classic wheel jumped to its destination');
      await settle(() => classicAngle() < 49.99);
      check(classicAngle() > 49, 'Missing intermediate classic angle');
      const angleBeforeReversal = classicAngle();
      wheel(120);
      check(Math.abs(classicAngle() - angleBeforeReversal) < .01, 'Classic reversal jumped');
      await settle(() => Math.abs(classicAngle() - 50) < .01);
      change('desert');
      check(foreground().style.top === '75%' && classicMotion(foreground()), 'New foreground lost its motion');
      change('prison');
      const prison = levelBiome.find(b => b.classe === 'prison');
      prison.camera = 2;
      change('prison');
      C.moveBoardCamera(grid, 2000);
      frame(78, 'forced');
      check(!root.querySelector('.deepBackground') && getComputedStyle(document.querySelector('.foreground')).opacity === '0', 'Forced flat biome');
      delete prison.camera;
      change('throne');
      U.cinematicView();
      check(C.isBoardCameraOffset(grid), 'Missing cinematic');
      U.restoreParallaxViewAndControls();
      await next();
      check(Number(grid.dataset.cameraHeight) === 800, 'Failed reset');
      return { rotated, high };
    });
    assert.equal(checked.rotated, mobile);
    assert.ok(checked.high > 1800);
    for (const view of ['normal', 'top']) {
      if (view === 'top') {
        await page.evaluate(async () => {
          const C = await import('/js/rendering/boardCamera.js');
          C.moveBoardCamera(document.getElementById('hexGrid'), 2000);
        });
      }
      const visible = await page.evaluate(referenceVisibility);
      assert.equal(visible.inside, 10);
      assert.equal(visible.hudOutside, 0);
      await page.screenshot({ path: resolve(output, (mobile ? 'portrait-' : 'desktop-') + view + '.png') });
    }
    const moved = await page.evaluate(async () => {
      const { restoreEntityDragAndDrop } = await import('/js/board/interaction.js');
      restoreEntityDragAndDrop();
      const actor = document.querySelector('#hexGrid .hex.SideA .entite-box');
      const dataTransfer = new DataTransfer();
      dataTransfer.setData('text', actor.id);
      for (const cell of document.querySelectorAll('#hexGrid .hex.SideA:not(.occupied)')) {
        const r = cell.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (hit?.closest('.hex') !== cell) continue;
        hit.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer }));
        return actor.closest('.hex') === cell;
      }
      return false;
    });
    assert.ok(moved, 'Drop onto a projected SideA cell');
    const saved = await page.evaluate(async () => (await import('/js/combat/pause.js')).pauseCombat());
    assert.ok(saved, 'Save projected board');
    await page.reload();
    await page.locator('.board-global[data-camera="2"] #hexGrid').waitFor({ state: 'attached' });
    await page.locator('#combat-pause-control[aria-pressed="true"]:enabled').waitFor({ state: 'visible' });
    await page.waitForFunction(async () => {
      const { hasBoardCamera } = await import('/js/rendering/boardCamera.js');
      return hasBoardCamera(document.getElementById('hexGrid'));
    });
    await version.waitFor({ state: 'visible' });
    const grid = page.locator('#hexGrid');
    assert.equal(Number(await grid.getAttribute('data-camera-height')), checked.high);
    const consumed = await grid.evaluate(async el => {
      await new Promise(requestAnimationFrame);
      return !el.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, cancelable: true }));
    });
    assert.ok(consumed, 'Wheel control after reload');
    await page.waitForFunction(y => Number(document.getElementById('hexGrid').dataset.cameraHeight) < y, checked.high);
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log('PASS camera selection, wheel steps, reversal, switches, 4 layouts, contacts, sprites and HUD, drop, pause/reload, desktop + portrait');
} finally {
  await browser.close();
}
