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
      const { levelBiome } = await import('/js/biome/level.js');
      const { collectLevelResources, resourceKey } = await import('/js/data/loaderList.js');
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
      const { width, height, rotated } = V.effectViewport();
      const rect = node => V.overlayRect(game, node);
      const wheel = deltaY => grid.dispatchEvent(new WheelEvent('wheel', { deltaY, cancelable: true }));
      const check = (condition, label) => { if (!condition) throw Error(label); };
      const ruins = levelBiome.find(biome => biome.classe === 'ruines');
      const cityImage = resourceKey(ruins.deepBackground);
      check(collectLevelResources({ biome: 'ruines' }).has(cityImage), 'Missing deepBackground preload');
      check(!collectLevelResources({ biome: 'prison' }).has(cityImage), 'Unexpected deepBackground preload');
      for (const count of [10, 20, 40, 80]) {
        B.setupBoard(count);
        const floor = grid.querySelector('.ground.ruines');
        const edge = grid.querySelector('.borderGround.ruines');
        const city = game.querySelector('.background.ruines > .deepBackground');
        const last = [...grid.querySelectorAll('.hex')].at(-1);
        check(floor && edge && city && last, 'Missing Ruins layers or cells');
        check(!grid.querySelector('.underground.ruines'), 'Duplicate city on the tilted grid');
        check(edge.offsetTop >= last.offsetTop + last.offsetHeight, 'Last row extends past the cliff');
        U.resetParallaxView({ force: true });
        const normal = rect(floor);
        for (let i = 0; i < 40; i++) wheel(-1);
        for (let angle = 10; angle <= 75; angle++) {
          if (angle > 10) wheel(1);
          const label = count + ' entities at ' + angle + '°';
          check(grid.style.transform.includes('rotateX(' + angle + 'deg)'), 'Wheel inactive at ' + label);
          const ground = rect(floor), cliff = rect(edge), below = rect(city);
          check(below.left <= 0 && below.right >= width && below.top < ground.bottom && below.bottom >= height,
            'Uncovered panorama at ' + label);
          if (ground.bottom < height) {
            check(Math.abs(ground.bottom - cliff.top) < 2 && cliff.left <= 0 && cliff.right >= width,
              'Detached cliff at ' + label);
          }
        }
        U.resetParallaxView({ force: true });
        check(Math.abs(rect(floor).bottom - normal.bottom) < 1, 'Camera did not reset');
      }
      B.applyBiomeRealtime('prison', { size: 'medium' });
      check(!game.querySelector('.ruines, .deepBackground'), 'Stale Ruins after resize');
      B.applyBiomeRealtime('ruines');
      B.applyBiomeRealtime('prison');
      check(!game.querySelector('.ruines, .deepBackground'), 'Stale Ruins without resize');
      const prison = levelBiome.find(biome => biome.classe === 'prison');
      try {
        prison.deepBackground = ruins.deepBackground;
        B.applyBiomeRealtime('prison');
        check(game.querySelector('.background.prison > .deepBackground')?.offsetWidth > 0,
          'The optional layer must work outside the Ruins');
        for (const empty of ['', '   ', null]) {
          prison.deepBackground = empty;
          B.applyBiomeRealtime('prison');
          check(!game.querySelector('.deepBackground'), 'Empty deepBackground should not create a layer');
        }
      } finally {
        delete prison.deepBackground;
      }
      B.applyBiomeRealtime('ruines', { size: 'large' });
      check(game.querySelectorAll('.deepBackground').length === 1, 'Duplicate panorama');
      const layers = game.querySelectorAll('.background.ruines, .deepBackground, .ground.ruines, .borderGround.ruines');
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
  console.log('Ruins: optional deepBackground, 10°–75°, four board sizes, camera reset and biome changes on desktop and portrait.');
} finally {
  await browser.close();
}
