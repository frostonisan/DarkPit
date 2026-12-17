import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve, relative } from 'node:path';
import { chromium } from 'playwright';

const root = resolve('docs');
const output = resolve('outputs/throne-perspective');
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
      document.dispatchEvent(new CustomEvent('biomeUpdated', { detail: 'throne' }));
      B.StageLoading();
      U.restoreParallaxViewAndControls();
      await new Promise(done => setTimeout(done, 0));
      const grid = document.getElementById('hexGrid');
      const { width, height, rotated } = V.effectViewport();
      const rect = node => V.overlayRect(game, node);
      const nextFrame = () => new Promise(requestAnimationFrame);
      const wheel = deltaY => grid.dispatchEvent(new WheelEvent('wheel', { deltaY, cancelable: true }));
      const check = (condition, label) => { if (!condition) throw Error(label); };
      const throne = levelBiome.find(biome => biome.classe === 'throne');
      // L'option explicite garde le comportement historique, même avec panorama.
      throne.camera = 1;
      B.applyBiomeRealtime('throne', { size: 'medium' });
      const cityImage = resourceKey(throne.deepBackground);
      const rockImage = resourceKey(throne.decors['element-1']);
      check(rockImage === resourceKey(throne.decors['element-2']), 'Throne should share the same PNG');
      const assertFixedView = nodes => {
        const initial = nodes.map(rect);
        return label => nodes.forEach((node, i) => {
          const current = rect(node);
          check(['top', 'left', 'bottom', 'right'].every(key => Math.abs(current[key] - initial[i][key]) < .5),
            node.className + ' moved during ' + label);
        });
      };
      const trackRocks = (city, rocks, floor) => {
        const checkCity = assertFixedView([city]);
        const initial = rocks.map(rect);
        const normal = rect(floor).bottom;
        return label => {
          checkCity(label);
          const groundY = rect(floor).bottom;
          const travel = groundY - normal;
          const [a, b] = rocks.map((rock, index) => {
            const now = rect(rock), start = initial[index];
            check(['left', 'width', 'height'].every(key => Math.abs(now[key] - start[key]) < .1),
              'Horizontal drift or scaling at ' + label);
            return now.top - start.top;
          });
          const expected = travel * .1;
          check(Math.abs(a - expected) < .05 && Math.abs(b - expected) < .05,
            'Expected rocks to follow 10% of ground travel at ' + label + ' (ground ' + travel + ', rocks ' + a + ', ' + b + ')');
        };
      };
      check(collectLevelResources({ biome: 'throne' }).has(cityImage), 'Missing deepBackground preload');
      check(!collectLevelResources({ biome: 'prison' }).has(cityImage), 'Unexpected deepBackground preload');
      check(collectLevelResources({ biome: 'throne' }).has(rockImage), 'Missing mountain preload');
      check(!collectLevelResources({ biome: 'prison' }).has(rockImage), 'Unexpected mountain preload');
      for (const count of [10, 20, 40, 80]) {
        B.setupBoard(count);
        const floor = grid.querySelector('.ground.throne');
        const edge = grid.querySelector('.borderGround.throne');
        const city = game.querySelector('.board-global > .deepBackground.throne');
        const last = [...grid.querySelectorAll('.hex')].at(-1);
        check(floor && edge && city && last, 'Missing Throne layers or cells');
        const right = city.querySelector(':scope > .deep-horizontal-1');
        const left = city.querySelector(':scope > .deep-horizontal-2');
        check(left && right && game.querySelectorAll('.deep-horizontal').length === 2, 'Expected two mountains');
        check(!grid.querySelector('.decor-element, .deep-horizontal'), 'Rock is attached to the floor');
        await Promise.all([left.decode(), right.decode()]);
        check(left.currentSrc === right.currentSrc, 'Both rocks should reuse one image');
        check(getComputedStyle(right).marginLeft === '1870px' && getComputedStyle(left).marginLeft === '-1200px',
          'Incorrect horizontal offsets');
        for (const rock of [left, right]) {
          check(rock.naturalWidth > rock.naturalHeight && getComputedStyle(rock).pointerEvents === 'none',
            'Mountains should be horizontal and leave the board interactive');
        }
        check(!grid.querySelector('.underground.throne'), 'Duplicate city on the tilted grid');
        check(edge.offsetTop >= last.offsetTop + last.offsetHeight, 'Last row extends past the cliff');
        U.resetParallaxView({ force: true });
        await nextFrame();
        const normal = rect(floor);
        const checkView = trackRocks(city, [left, right], floor);
        for (let i = 0; i < 40; i++) wheel(-1);
        for (let angle = 10; angle <= 75; angle++) {
          if (angle > 10) wheel(1);
          await nextFrame();
          const label = count + ' entities at ' + angle + '°';
          check(grid.style.transform.includes('rotateX(' + angle + 'deg)'), 'Wheel inactive at ' + label);
          checkView(label);
          const ground = rect(floor), cliff = rect(edge), below = rect(city);
          check(below.left <= 0 && below.right >= width && below.top < ground.bottom && below.bottom >= height,
            'Uncovered panorama at ' + label);
          if (ground.bottom < height) {
            const a = rect(left), b = rect(right);
            check(a.top <= ground.bottom && b.top <= ground.bottom && a.bottom >= height && b.bottom >= height,
              'Floating mountain at ' + label);
            check(a.right > 0 && a.right < width / 2 && b.left > width / 2 && b.left < width,
              'Rocks should frame the center of the panorama at ' + label);
            check(Math.abs(ground.bottom - cliff.top) < 2 && cliff.left <= 0 && cliff.right >= width,
              'Detached cliff at ' + label);
          }
        }
        U.resetParallaxView({ force: true });
        await nextFrame();
        check(Math.abs(rect(floor).bottom - normal.bottom) < 1, 'Camera did not reset');
        checkView('reset');
      }
      B.applyBiomeRealtime('prison', { size: 'medium' });
      check(!game.querySelector('.throne, .deepBackground, .deep-horizontal'), 'Stale Throne after resize');
      B.applyBiomeRealtime('throne');
      B.applyBiomeRealtime('prison');
      check(!game.querySelector('.throne, .deepBackground, .deep-horizontal'), 'Stale Throne without resize');
      const prison = levelBiome.find(biome => biome.classe === 'prison');
      try {
        prison.camera = 1;
        prison.deepBackground = throne.deepBackground;
        prison.decors = { 'element-2': throne.decors['element-2'] };
        B.applyBiomeRealtime('prison');
        check(game.querySelector('.deepBackground > .deep-horizontal-2') && !game.querySelector('.deep-horizontal-1'),
          'Second slot should work independently');
        check(game.querySelector('.board-global > .deepBackground.prison')?.offsetWidth > 0,
          'The optional layer must work outside the Throne');
        const fixed = assertFixedView([game.querySelector('.deepBackground > .deep-horizontal-2')]);
        wheel(1);
        await nextFrame();
        fixed('change of incline outside the Throne');
        U.resetParallaxView({ force: true });
        for (const empty of ['', '   ', null, undefined]) {
          prison.decors = { 'element-1': throne.decors['element-1'], 'element-2': empty };
          prison.deepBackground = throne.deepBackground;
          B.applyBiomeRealtime('prison');
          check(game.querySelector('.deepBackground > .deep-horizontal-1') && !game.querySelector('.deep-horizontal-2'),
            'Empty second slot should leave only the first rock');
          prison.deepBackground = empty;
          B.applyBiomeRealtime('prison');
          check(!game.querySelector('.deep-horizontal'), 'Rocks need a panorama');
          check(!game.querySelector('.deepBackground'), 'Empty deepBackground should not create a layer');
        }
      } finally {
        delete prison.camera;
        delete prison.decors;
        delete prison.deepBackground;
      }
      B.applyBiomeRealtime('throne', { size: 'large' });
      check(game.querySelectorAll('.deepBackground').length === 1, 'Duplicate panorama');
      const pair = [...game.querySelectorAll('.deepBackground.throne.large > .deep-horizontal')];
      check(pair.length === 2, 'Missing or duplicate mountain after returning');
      await Promise.all(pair.map(rock => rock.decode()));
      await nextFrame();
      const checkCinematic = trackRocks(pair[0].parentElement, pair, grid.querySelector('.ground.throne'));
      const layers = game.querySelectorAll('.background.throne, .deepBackground, .ground.throne, .borderGround.throne');
      await Promise.all([...layers].map(layer => {
        const image = new Image();
        image.src = getComputedStyle(layer).backgroundImage.match(/url\("([^"]+)"\)/)[1];
        return image.decode();
      }));
      U.cinematicView();
      await nextFrame();
      check(grid.style.transform.includes('rotateX(55deg)'), 'Missing cinematic view');
      checkCinematic('cinematic view');
      return { rotated, layers: layers.length };
    });
    assert.deepEqual(result, { rotated: mobile, layers: 4 });
    assert.deepEqual(errors, []);
    await page.screenshot({ path: resolve(output, mobile ? 'portrait.png' : 'desktop.png') });
    await page.close();
  }
  console.log('Throne: both rocks follow 10% of ground travel, fixed city, 10°–75°, four board sizes, camera reset and biome changes on desktop and portrait.');
} finally {
  await browser.close();
}
