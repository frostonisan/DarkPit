import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, hasTouch: true });
  page.setDefaultTimeout(4000);
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    let seed = 1207;
    Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    // Observer les poses d'encre même en file://, où relire les pixels du
    // canvas après dessin de la planche locale est interdit.
    const { putImageData, drawImage } = CanvasRenderingContext2D.prototype;
    CanvasRenderingContext2D.prototype.putImageData = function (...args) {
      putImageData.apply(this, args);
      if (this.canvas.id === 'terrain' && args[2] === 0) {
        this.canvas.renders = (this.canvas.renders || 0) + 1;
        this.canvas.stamps = [];
      }
    };
    CanvasRenderingContext2D.prototype.drawImage = function (source, ...args) {
      drawImage.call(this, source, ...args);
      if (this.canvas.id === 'terrain') {
        const [x, y, w, h] = args;
        this.canvas.stamps.push((source.id === 'engravings' ? 0:16) + x / w + 4 * (y / h));
      }
    };
  });
  await page.goto(new URL('../docs/index-17.html', import.meta.url).href);
  const terrain = () => page.locator('#world > #terrain').evaluate(canvas => ({
    renders: canvas.renders, stamps: [...canvas.stamps].sort((a, b) => a - b),
    width: canvas.width, height: canvas.height,
    behind: canvas.nextElementSibling.id === 'roads' && getComputedStyle(canvas).pointerEvents === 'none'
  }));
  const initialTerrain = await terrain();
  assert.ok(initialTerrain.behind);
  assert.equal(initialTerrain.renders, 1);
  assert.ok(initialTerrain.width <= 4000 && initialTerrain.height <= 4000
    && initialTerrain.width * initialTerrain.height <= 9e6);
  for (let rank = 0; rank <= 12; rank++) {
    assert.ok(initialTerrain.stamps.includes(rank), 'Motif de campagne absent au rang ' + rank);
  }
  assert.ok(initialTerrain.stamps.some(id => id >= 16 && id <= 20), 'Arbres à la plume absents');
  const scale = () => page.locator('#world').evaluate(el => new DOMMatrix(getComputedStyle(el).transform).a);
  const read = selector => page.locator(selector).innerText();
  const hp = async () => parseInt(await read('#hp'), 10);
  const light = () => page.locator('#forecast .on').count();
  const current = () => read('.site.current .name');
  const checkButtons = () => page.locator('.outcomes button').evaluateAll(buttons =>
    buttons.length > 0 && buttons.every(button => {
      const { x, y, width, height } = button.getBoundingClientRect();
      const hit = document.elementFromPoint(x + width / 2, y + height / 2);
      return x >= 0 && x + width <= innerWidth && button.contains(hit);
    }));
  const play = (act, id = 1) => page.locator(`[data-id="${id}"] [data-act="${act}"]`).click();
  const choose = name => page.locator(`#modal [data-choice="${name}"]`).click();
  const restart = async () => {
    await page.click('#restart');
    if (await page.locator('#modal').isVisible()) await choose('start');
    assert.equal(await hp(), 100);
    assert.equal(await read('#day'), 'Jour 1');
  };
  assert.equal(await current(), 'Homecamp');
  assert.equal(await hp(), 100);
  assert.equal(await light(), 4);
  assert.equal(await page.locator('.outcomes button').count(), 6);
  assert.ok(await page.locator('.blocked').count());
  assert.equal(await page.locator('.blocked button').count(), 0);
  const wind = () => page.locator('#mist').evaluate(mist =>
    mist.getAnimations({ subtree: true }).filter(a => a.animationName).map(a => a.currentTime));
  const initial = await wind();
  assert.equal(initial.length, 2);
  await page.waitForFunction(t => document.getElementById('mist').getAnimations({ subtree: true })
    .filter(a => a.animationName).every((a, i) => a.currentTime > t[i]), initial);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.deepEqual(await wind(), []);
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  // Le déplacement de la caméra ne révèle aucun stage et ne lance pas de combat.
  const startView = await page.locator('#world').getAttribute('style');
  const known = await page.locator('.site').count();
  await page.click('#out');
  const chosenScale = await scale();
  const zoomed = await page.locator('#world').getAttribute('style');
  assert.notEqual(zoomed, startView);
  await page.mouse.move(75, 235);
  await page.mouse.down();
  await page.mouse.move(260, 350, { steps: 5 });
  await page.mouse.up();
  assert.notEqual(await page.locator('#world').getAttribute('style'), zoomed);
  await page.click('#center');
  assert.equal(await scale(), chosenScale);
  assert.equal(await page.locator('#world').getAttribute('style'), zoomed);
  assert.equal(await page.locator('.site').count(), known);

  await play('flee');
  assert.equal(await hp(), 97);
  assert.equal(await current(), 'Homecamp');
  assert.equal(await light(), 3);
  assert.match(await read('#progress'), /^0 /);
  assert.match(await read('[data-id="1"]'), /Ennemi 92 PV/);
  await page.click('#anima');
  assert.equal(await page.locator('[data-choice="restore"]').count(), 0);
  await choose('close');
  await page.click('#night');
  assert.equal(await hp(), 100);
  assert.equal(await light(), 2);
  assert.deepEqual(await terrain(), initialTerrain, 'Caméra, combat et nuit doivent conserver la gravure');
  assert.equal(await scale(), chosenScale);

  // Le voile passe devant les cartes, sans capter les clics, même à zéro.
  await restart();
  const nextTerrain = await terrain();
  assert.equal(nextTerrain.renders, 2);
  assert.notDeepEqual(nextTerrain.stamps, initialTerrain.stamps);
  for (let i = 0; i < 3; i++) await page.click('#night');
  assert.equal(await light(), 1);
  assert.equal(await read('#weather'), 'Brouillard proche');
  assert.equal(await page.locator('.fringe .outcomes').count(), 2);
  assert.ok(await page.locator('.fringe').first().evaluate(site =>
    getComputedStyle(site).maskImage.includes('linear-gradient')));
  assert.ok(await page.locator('#mist').evaluate(mist =>
    mist.previousElementSibling.id === 'world' && getComputedStyle(mist).pointerEvents === 'none'
      && getComputedStyle(mist).maskImage.includes('radial-gradient')));
  assert.ok(await checkButtons());
  await page.hover('[data-id="1"] [data-act="flee"]');
  assert.equal(await page.locator('#mist.inspect').count(), 1);
  await play('flee');
  assert.equal(await light(), 0);
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mist'))
    .getPropertyValue('--clear').trim() === '0');
  assert.equal(await page.locator('#map.lost .outcomes button').count(), 6);
  assert.equal(await page.locator('.site').count(), 3);
  assert.ok(await checkButtons());
  await play('win');
  assert.equal(await light(), 2);
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mist'))
    .getPropertyValue('--clear').trim() === '1');
  assert.equal(await current(), 'Lande I');
  assert.equal(await scale(), chosenScale);
  await page.click('.visited.camp');
  assert.equal(await scale(), chosenScale);
  await play('win', 2);
  assert.equal(await current(), 'Lande II');
  await restart();
  await play('win');
  for (let i = 0; i < 6; i++) await page.click('#night');
  assert.equal(await read('#weather'), 'Brouillard épais');
  assert.equal(await page.locator('[data-id="2"]').count(), 0);
  await page.click('.visited.camp');
  assert.equal(await current(), 'Homecamp');
  assert.equal(await light(), 0);
  await play('win', 2);
  assert.equal(await read('#weather'), 'Refuge de balise');

  // La seconde défaite plonge dans la brume avant la régénération du jour.
  await restart();
  await play('lose');
  assert.equal(await hp(), 71);
  assert.equal(await light(), 2);
  await choose('close');
  await play('lose');
  await choose('close');
  assert.equal(await light(), 0);
  assert.equal(await hp(), 40);
  assert.equal(await read('#weather'), 'Brouillard épais');
  assert.equal(await page.locator('.site').count(), 3);
  assert.equal(await read('#regen'), '0 PV/j');
  await page.click('#night');
  assert.equal(await hp(), 40);
  assert.match(await read('[data-id="1"]'), /Ennemi 60 PV/);
  await page.click('#anima');
  await choose('restore');
  assert.equal(await hp(), 71);
  assert.equal(await read('#count'), '0');
  assert.equal(await light(), 0);
  assert.equal(await read('#day'), 'Jour 4');
  assert.match(await read('[data-id="1"]'), /Ennemi 60 PV/);
  await play('win');
  assert.equal(await current(), 'Lande I');
  assert.equal(await light(), 2);
  assert.equal(await hp(), 69);
  assert.match(await read('#message'), /Sortie du brouillard.*\+6 PV/);
  assert.equal(await read('#enemy'), 'Ennemis niv. 2');
  assert.equal(await read('#day'), 'Jour 5');

  // Vitalisation est utilisable sous le brouillard, sans avancer le temps.
  await restart();
  for (let i = 0; i < 2; i++) { await play('lose'); await choose('close'); }
  await page.click('#anima');
  await choose('heal');
  assert.equal(await hp(), 90);
  assert.equal(await read('#day'), 'Jour 3');
  assert.equal(await light(), 0);
  for (let i = 0; i < 8 && await hp(); i++) await play('lose');
  assert.equal(await read('#modalHeading'), 'Fin de l’expédition');
  assert.equal(await hp(), 0);
  assert.equal(await page.isDisabled('#night'), true);
  await choose('close');

  // La chute de la dernière entité impose un choix explicite.
  await restart();
  for (let i = 0; i < 8; i++) {
    const before = await hp();
    await play('lose');
    if (await hp() === 0) {
      await page.keyboard.press('Escape');
      assert.ok(await page.locator('#modal').isVisible());
      await choose('restore');
      assert.equal(await hp(), before);
      break;
    }
    await choose('close');
  }
  assert.equal(await read('#count'), '0');

  // Une balise donne une seule charge et protège aussi les voisins.
  await restart();
  await play('win', 2);
  assert.equal(await read('#count'), '2');
  await page.click('.visited.camp');
  await page.click('.visited.beacon');
  assert.equal(await read('#day'), 'Jour 2');
  assert.equal(await read('#count'), '2');
  await page.click('.visited.camp');
  for (let i = 0; i < 6; i++) await page.click('#night');
  assert.equal(await light(), 0);
  assert.equal(await read('#weather'), 'Refuge de balise');
  await play('lose');
  await choose('close');
  assert.match(await read('#message'), /\+6 PV/);
  await page.click('#night');
  assert.equal(await hp(), 100);
  await play('win');
  await page.click('#anima');
  assert.equal(await page.locator('[data-choice="restore"]').count(), 0);
  await choose('close');

  // Avancer à chaque intersection sans libérer de balise, sur plusieurs cartes.
  const layouts = new Set();
  const directions = new Set();
  for (let run = 0; run < 4; run++) {
    await restart();
    layouts.add(await read('#progress'));
    let arm;
    for (let step = 0; step < 13; step++) {
      const next = await page.locator('.site:not(.beacon) [data-act="win"]').evaluateAll(buttons => {
        const sites = buttons.map(button => button.closest('.site'));
        const rank = s => Number(s.querySelector('.rank').textContent.match(/\d+/)[0]);
        sites.sort((a, b) => rank(b) - rank(a) || Number(b.matches('.exit')) - Number(a.matches('.exit')));
        if (!sites.length) return null;
        const from = document.querySelector('.current').style, to = sites[0].style;
        const dx = parseFloat(to.left) - parseFloat(from.left);
        const dy = parseFloat(to.top) - parseFloat(from.top);
        return { id: sites[0].dataset.id, dx, dy, rank: rank(sites[0]) };
      });
      assert.ok(next, 'Aucune étape accessible vers le Trône');
      if (step === 2) arm = next.rank % 2;
      if (step >= 2 && step < 12) assert.equal(next.rank % 2, arm, 'Raccourci entre les grandes routes');
      if (step >= 6 && step <= 9) {
        const ranks = await page.locator('#sites .rank').allTextContents();
        assert.ok(ranks.every(text => parseInt(text.match(/\d+/)[0], 10) % 2 === arm),
          'Une autre route est à moins de trois connexions en milieu de parcours');
      }
      if (Math.abs(next.dx) > 80) directions.add(next.dx > 0 ? 'est' : 'ouest');
      if (Math.abs(next.dy) > 80) directions.add(next.dy > 0 ? 'sud' : 'nord');
      assert.ok(await page.locator('.site').evaluateAll(sites => {
        const boxes = sites.map(s => s.getBoundingClientRect());
        return boxes.every((a, i) => boxes.slice(i + 1).every(b =>
          a.right <= b.left || a.left >= b.right || a.top >= b.bottom || a.bottom <= b.top));
      }), 'Deux stages se recouvrent');
      await play('win', next.id);
      assert.equal(await scale(), chosenScale, 'La victoire a changé le zoom');
    }
    assert.equal(await current(), 'Trône');
    const arrivals = await page.locator('.site.current').evaluate(boss =>
      [...document.querySelectorAll('#roads line')].filter(line =>
        line.x2.baseVal.value === parseFloat(boss.style.left)
        && line.y2.baseVal.value === parseFloat(boss.style.top)).length);
    assert.equal(arrivals, 4, 'Les quatre chemins doivent aboutir au Trône');
    assert.equal(await read('#modalHeading'), 'Le Trône est à vous');
    assert.equal(await read('#count'), '1');
    assert.equal(await read('#day'), 'Jour 14');
    await choose('close');
    assert.equal(await page.locator('.outcomes').count(), 0);
  }
  assert.ok(layouts.size > 1, 'Les expéditions doivent varier');
  assert.equal(directions.size, 4, 'Les chemins doivent progresser dans toutes les directions');
  for (const [width, height] of [[390, 844], [844, 390], [360, 740]]) {
    await page.setViewportSize({ width, height });
    await page.reload();
    await restart();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.ok(await checkButtons());
    for (let i = 0; i < 4; i++) await page.tap('#night');
    assert.equal(await light(), 0);
    assert.ok(await checkButtons());
    // Même à zéro lumière, un voisin reste visible et directement jouable.
    assert.equal(await page.getAttribute('#neighbors', 'aria-pressed'), 'false');
    assert.ok(await page.locator('[data-id="1"]').evaluate(el => Number(getComputedStyle(el).opacity) > 0));
    await page.tap('[data-id="1"] [data-act="win"]');
    assert.equal(await hp(), 95);
    assert.equal(await light(), 2);
    assert.equal(await current(), 'Lande I');
  }

  // Une balise reste visible hors de portée, sans permettre de franchir la brume.
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await play('win', 2);
  const protectedIds = () => page.locator('.site.sheltered').evaluateAll(sites =>
    sites.map(site => site.dataset.id).sort());
  const refuge = await protectedIds();
  assert.ok(refuge.includes('0') && refuge.includes('2') && refuge.length >= 3);
  await page.click('.visited.camp');
  await play('win');
  for (let i = 0; i < 6; i++) await page.click('#night');
  assert.equal(await read('#weather'), 'Brouillard épais');
  assert.equal(await read('#regen'), '0 PV/j');
  assert.deepEqual(await protectedIds(), refuge);
  assert.ok(await page.isDisabled('.remote.beacon'));
  assert.match(await read('.remote.beacon'), /Hors de portée/);
  assert.equal(await page.locator('.remote .outcomes').count(), 0);
  assert.ok(await page.isEnabled('.visited.camp'));
  for (let i = 0; i < 3; i++) await page.click('#out');
  await page.mouse.move(160, 310);
  await page.mouse.down();
  await page.mouse.move(80, 260, { steps: 4 });
  await page.mouse.up();
  await page.mouse.move(5, 5);

  // Isoler la brume sur un fond uni. La retirer change les pixels sur l'armée
  // engloutie, mais ni dans la clairière, ni sur le voisin direct de la balise.
  async function hasFog(selector, offset = 0) {
    const box = await page.locator(selector).boundingBox();
    const clip = { x: Math.round(box.x + box.width / 2 + offset) - 5,
      y: Math.round(box.y + box.height / 2) - 5, width: 10, height: 10 };
    const style = '#world { visibility:hidden } #map { background:#dad3c8 !important }';
    const withFog = await page.screenshot({ clip, style });
    const withoutFog = await page.screenshot({ clip, style: style + '#mist { visibility:hidden }' });
    return !withFog.equals(withoutFog);
  }
  assert.equal(await hasFog('.current'), true);
  assert.equal(await hasFog('.remote.beacon', 47), false);
  assert.equal(await hasFog('.visited.camp'), false);
  assert.equal(await current(), 'Lande I');
  assert.equal(await read('#count'), '2');
  await page.locator('.exit [data-act="win"]').first().click();
  await page.locator('.beacon [data-act="win"]').first().click();
  assert.equal(await read('#count'), '3');
  assert.equal(await page.locator('#roads .halo').count(), 2);
  const both = await protectedIds();
  assert.ok(both.length > refuge.length && refuge.every(id => both.includes(id)));
  await restart();
  assert.equal(await page.locator('#clearings circle').count(), 0);
  assert.equal(await page.locator('.site.sheltered').count(), 0);

  // Les lieux conquis restent en mémoire, les lieux seulement aperçus non.
  await page.reload();
  await play('win');
  await page.locator('.exit [data-act="win"]').first().click();
  const origin = await current();
  for (let i = 0; i < 4; i++) await page.click('#night');
  assert.equal(await light(), 2);
  assert.equal(await read('#weather'), 'Brouillard proche');
  assert.equal(await page.locator('[data-id="0"]').count(), 0);
  assert.equal(await page.locator('[data-memory]').count(), 1);
  const camp = page.locator('[data-memory="0"]');
  assert.equal((await camp.textContent()).trim(), 'Homecamp');
  assert.ok(await page.isEnabled('.site.visited[data-id="1"]'));
  assert.ok(await camp.evaluate(el => getComputedStyle(el).pointerEvents === 'none'));
  assert.ok(await page.locator('#memory').evaluate(el => {
    const opacity = Number(getComputedStyle(el).opacity);
    return opacity > 0 && opacity < 0.5;
  }));
  for (let i = 0; i < 5; i++) await page.click('#out');
  const box = await camp.boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  assert.ok(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id === 'map', [x, y]));
  await page.mouse.click(x, y);
  assert.equal(await current(), origin);
  await page.click('#night');
  assert.equal(await camp.count(), 1);
  await page.click('#night');
  await page.mouse.move(5, 5);
  assert.equal(await light(), 0);
  assert.equal(await camp.count(), 1);
  assert.ok(await page.locator('.site').evaluateAll(sites =>
    sites.every(site => Number(getComputedStyle(site).opacity) > 0)));
  const day = await read('#day');
  await page.click('#neighbors');
  assert.equal(await read('#day'), day);
  assert.equal(await light(), 0);
  assert.equal(await camp.count(), 1);
  assert.ok(await page.locator('#landmarks .site').evaluateAll(sites =>
    sites.length && sites.every(site => Number(getComputedStyle(site).opacity) > 0.8)));
  await page.locator('.fight [data-act="win"]').first().click();
  assert.equal(await light(), 2);
  assert.equal(await camp.count(), 1);
  assert.equal(await page.locator('[data-memory="1"]').count(), 1);
  assert.ok(await page.isHidden('#neighbors'));

  // Les deux niveaux existent simultanément. En avançant, le camp passe
  // dans le brouillard lointain, sans effacer les souvenirs plus proches.
  await page.locator('.exit [data-act="win"]').first().click();
  await page.locator('.fight [data-act="win"]').first().click();
  const memories = () => page.locator('[data-memory]').evaluateAll(nodes =>
    nodes.map(n => n.querySelector('text').textContent));
  assert.equal(await light(), 6);
  assert.ok((await memories()).includes('Homecamp'));
  assert.ok(await page.locator('#deepFog').evaluate(el =>
    getComputedStyle(el).backgroundImage.startsWith('radial-gradient')));
  for (let i = 0; i < 3; i++) await page.click('#night');
  assert.equal(await light(), 3);
  // Sur cette branche le camp est à 4,58 unités, entre les deux horizons
  // successifs de 4,69 puis 4,21. La quatrième nuit le masque.
  assert.deepEqual(await memories(), ['Homecamp', 'Lande I', 'Lande III']);
  assert.equal(await page.locator('#memory path').count(), 3);
  await page.click('#night');
  assert.deepEqual(await memories(), ['Lande I', 'Lande III', 'Village I']);
  assert.equal(await page.locator('#memory path').count(), 3);
  for (let i = 0; i < 2; i++) await page.click('#night');
  assert.equal(await light(), 0);
  assert.deepEqual(await memories(), ['Village I']);
  assert.equal(await page.locator('#memory path').count(), 1);
  assert.equal(await page.locator('[data-id="0"]').count(), 0);
  const landscape = await terrain();
  for (let i = 0; i < 6; i++) await page.click('#out');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForSelector('#map.portrait');
  const portrait = await terrain();
  assert.equal(portrait.renders, landscape.renders + 1);
  assert.deepEqual(portrait.stamps, landscape.stamps);
  assert.deepEqual(await memories(), ['Village I']);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.waitForSelector('#map:not(.portrait)');
  assert.deepEqual(await terrain(), { ...landscape, renders: landscape.renders + 2 });
  await page.click('#center');
  const lastDay = await read('#day');
  await page.click('.site.visited');
  assert.equal(await camp.count(), 0);
  await page.click('.site.visited[aria-label="Rejoindre Village I"]');
  assert.equal(await camp.count(), 1);
  assert.equal(await read('#day'), lastDay);
  assert.equal(await light(), 0);
  await restart();
  assert.equal(await page.locator('[data-memory]').count(), 0);

  // La vue complète est réservée à l'affichage. Elle doit cadrer toutes les
  // étapes, même en portrait et avec une portée de jeu réduite à un voisin.
  const checkOverview = async () => {
    assert.equal(await page.getAttribute('#overview', 'aria-pressed'), 'true');
    assert.ok(await page.isHidden('#mist'));
    assert.equal(await page.locator('.fringe, [data-memory], .remote .outcomes').count(), 0);
    const total = Number((await page.textContent('#progress')).match(/\/ (\d+)/)[1]) + 1;
    assert.equal(await page.locator('#sites .pin:visible').count(), total);
    assert.ok(await page.locator('#map').evaluate(map => {
      const bounds = map.getBoundingClientRect();
      const ends = new Set();
      for (const line of map.querySelectorAll('#roads line')) {
        ends.add(line.getAttribute('x1') + ',' + line.getAttribute('y1'));
        ends.add(line.getAttribute('x2') + ',' + line.getAttribute('y2'));
      }
      return [...map.querySelectorAll('.site')].every(site => {
        const box = site.getBoundingClientRect();
        return box.left >= bounds.left && box.top >= bounds.top &&
          box.right <= bounds.right && box.bottom <= bounds.bottom &&
          ends.has(parseFloat(site.style.left) + ',' + parseFloat(site.style.top));
      });
    }), 'Une case est hors cadre ou sans chemin');
  };
  await page.reload();
  await page.click('#out');
  await page.focus('#map');
  await page.keyboard.press('ArrowLeft');
  const saved = await page.getAttribute('#world', 'style');
  const savedScale = await scale();
  await page.click('#overview');
  await checkOverview();
  assert.equal(await page.locator('#roads line').count(), 55);
  for (let i = 0; i < 7; i++) await page.click('#in');
  assert.ok(await page.isVisible('.boss .name'));
  assert.equal(await page.locator('.outcomes button').count(), 6);
  await page.click('#overview');
  assert.equal(await page.getAttribute('#world', 'style'), saved);
  assert.deepEqual(await terrain(), initialTerrain);
  assert.ok(await page.isVisible('#mist'));
  assert.equal(await page.locator('.site').count(), known);
  await page.click('#overview');
  for (let i = 0; i < 2; i++) {
    await page.click('#restart');
    assert.ok(await page.isHidden('#modal'));
    assert.equal((await terrain()).renders, 2 + i);
    await checkOverview();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForSelector('#map.portrait');
  await checkOverview();
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.waitForSelector('#map:not(.portrait)');
  for (let i = 0; i < 4; i++) await page.click('#night');
  assert.equal(await light(), 0);
  await checkOverview();
  await page.click('#restart');
  await choose('close');
  await page.click('#overview');
  assert.equal(await scale(), savedScale);
  assert.equal(await read('#day'), 'Jour 5');
  assert.equal(await page.locator('.site').count(), 3);
  assert.equal(await page.locator('#landmarks .outcomes').count(), 2);

  // Une copie isolée du HTML doit garder ses paysages si le PNG est inaccessible.
  await page.route('**/gravures-campagne.png', route => route.abort());
  await page.reload();
  const standalone = await terrain();
  assert.equal(standalone.stamps.length, initialTerrain.stamps.length);
  assert.ok(standalone.stamps.every(id => id >= 16));
  assert.ok(standalone.stamps.some(id => id === 16) && standalone.stamps.some(id => id === 27));
  assert.deepEqual(errors, []);
  console.log('index-17 OK – carte, gravures, caméra, brouillard, PV, balises, Anima, fin de partie et mobile');
} finally {
  await browser.close();
}
