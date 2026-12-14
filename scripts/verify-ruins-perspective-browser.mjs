import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve, relative } from 'node:path';
import { chromium } from 'playwright';

const root = resolve('docs');
const output = resolve('outputs/ruins-perspective');
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: process.env.VERIFY_BROWSER || 'chrome', headless: true });
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage(mobile
      ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
      : { viewport: { width: 1536, height: 676 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      const path = resolve(root, '.' + decodeURIComponent(url.pathname));
      if (url.host !== 'darkpit.test' || relative(root, path).startsWith('..')) return route.abort();
      await route.fulfill({ path }).catch(() => route.fulfill({ status: 404 }));
    });
    await page.goto('http://darkpit.test/index.html');
    await page.locator('#game-container').waitFor({ state: 'attached' });
    await page.addStyleTag({ content: '#hexGrid, .board { transition: none !important; }' });
    const result = await page.evaluate(async () => {
      const B = await import('/js/board/controller.js');
      const U = await import('/js/ui/display.js');
      const V = await import('/js/ui/viewport.js');
      const game = document.querySelector('#game-windows');
      document.getElementById('game-shell').replaceChildren(document.getElementById('game-version'), game);
      game.innerHTML = '<div id="game-container"><div class="Game-UI"></div><div class="Game-helper"></div></div>';
      game.style.opacity = '1';
      V.layoutGameShell();
      document.dispatchEvent(new CustomEvent('biomeUpdated', { detail: 'ruines' }));
      B.StageLoading();
      U.restoreParallaxViewAndControls();
      await new Promise(done => setTimeout(done, 0));
      const grid = document.getElementById('hexGrid');
      const { rotated } = V.effectViewport();
      const rect = node => V.overlayRect(game, node);
      const wheel = deltaY => grid.dispatchEvent(new WheelEvent('wheel', { deltaY, cancelable: true }));
      const check = (condition, label) => { if (!condition) throw Error(label); };
      for (const count of [10, 20, 40, 80]) {
        B.setupBoard(count);
        const floor = grid.querySelector('.ground.ruines');
        const edge = grid.querySelector('.borderGround.ruines');
        const city = grid.querySelector(':scope > .underground.ruines');
        check(floor && edge && city && grid.querySelector('.hex'), 'Missing Ruins layers or cells');
        check(floor.offsetHeight === 670 && getComputedStyle(edge).top === '617px'
          && getComputedStyle(city).top === '618px', 'Ruins should use the original fixed layer positions');
        const tilt = layer => {
          const matrix = new DOMMatrixReadOnly(getComputedStyle(layer).transform);
          return Math.round(Math.atan2(matrix.m23, matrix.m22) * 180 / Math.PI);
        };
        check(tilt(edge) === -80 && tilt(city) === -86, 'Unexpected Ruins layer angles');
        U.resetParallaxView({ force: true });
        const normal = rect(floor);
        const cityTop = rect(city).top;
        for (let i = 0; i < 40; i++) wheel(-1);
        for (let angle = 10; angle <= 75; angle++) {
          if (angle > 10) wheel(1);
          const label = count + ' entities at ' + angle + '°';
          check(grid.style.transform.includes('rotateX(' + angle + 'deg)'), 'Wheel inactive at ' + label);
          check(edge.parentElement === grid && city.parentElement === grid, 'Detached layers at ' + label);
        }
        check(Math.abs(rect(city).top - cityTop) > 1, 'Underground did not move with the camera');
        U.resetParallaxView({ force: true });
        check(Math.abs(rect(floor).bottom - normal.bottom) < 1 && Math.abs(rect(city).top - cityTop) < 1,
          'Camera did not reset');
      }
      B.applyBiomeRealtime('prison', { size: 'medium' });
      check(!game.querySelector('.ruines, .background-below'), 'Stale Ruins after resize');
      B.applyBiomeRealtime('ruines');
      B.applyBiomeRealtime('prison');
      check(!game.querySelector('.ruines, .background-below'), 'Stale Ruins without resize');
      B.applyBiomeRealtime('ruines', { size: 'large' });
      check(grid.querySelectorAll(':scope > .underground.ruines').length === 1, 'Duplicate underground');
      const layers = game.querySelectorAll('.background.ruines, .underground.ruines, .ground.ruines, .borderGround.ruines');
      await Promise.all([...layers].map(layer => {
        const image = new Image();
        image.src = getComputedStyle(layer).backgroundImage.match(/url\("([^"]+)"\)/)[1];
        return image.decode();
      }));
      U.cinematicView();
      check(grid.style.transform.includes('rotateX(55deg)'), 'Missing cinematic view');
      return { rotated, layers: layers.length };
    });
    assert.deepEqual(result, { rotated: mobile, layers: 4 });
    assert.deepEqual(errors, []);
    await page.screenshot({ path: resolve(output, mobile ? 'portrait.png' : 'desktop.png') });
    await page.close();
  }
  console.log('Ruins: 10°–75°, four board sizes, camera reset and biome changes on desktop and portrait.');
} finally {
  await browser.close();
}
