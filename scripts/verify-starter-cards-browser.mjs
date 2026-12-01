import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = resolve('docs');
const output = resolve('outputs/starter-cards-2026-12-01');
const mime = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.gif': 'image/gif' };
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
  try { res.setHeader('Content-Type', mime[extname(file)] || 'text/html'); res.end(await readFile(file === root ? resolve(root, 'index.html') : file)); }
  catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const reports = [];
await mkdir(output, { recursive: true });
try {
  for (const [name, options] of [
    ['desktop', { viewport: { width: 1440, height: 900 } }],
    ['laptop', { viewport: { width: 1280, height: 720 } }],
    ['portrait', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }],
    ['landscape', { viewport: { width: 915, height: 412 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }],
  ]) {
    const context = await browser.newContext(options);
    await context.addInitScript(() => {
      Element.prototype.requestFullscreen = async () => { throw new DOMException('Fullscreen unavailable', 'NotAllowedError'); };
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') console.error(name, message.text()); });
    await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'load' });
    await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('#game-windows')).opacity) >= .99);
    await page.screenshot({ path: resolve(output, `${name}-initial.png`) });
    await page.evaluate(async () => {
      const { entitesNestUp } = await import('/js/entities/runtime.js');
      const { EntityNewGameStarter } = await import('/js/ui/application.js');
      const source = entitesNestUp.find(entity => entity.serial === 1);
      const before = JSON.stringify(source);
      const third = structuredClone(source);
      third.id = 980099;
      third.name = 'Gardien aux trois arcanes';
      third.attacks = ['autoAttack', 'soin', 'resurrection'];
      third.baseStats = { ...third.baseStats, armor: 25, extraLife: 20, movement: 5 };
      entitesNestUp.push(third);
      document.querySelector('.entitylootContainer').remove();
      EntityNewGameStarter([entitesNestUp.find(entity => entity.serial === 11).id, source.id, third.id], 'game-container');
      if (JSON.stringify(source) !== before) throw Error('Starter inspection mutated the entity template');
    });
    const card = page.locator('.entity-loot-colomne').last();
    if (options.hasTouch) await card.locator('.entity-loot').tap();
    else { await card.locator('.entity-loot').focus(); await page.keyboard.press('Enter'); }
    const buttons = card.locator('button.attack-light-thumbnail');
    assert.equal(await buttons.count(), 3);
    for (let index = 0; index < 3; index++) {
      if (options.hasTouch) await buttons.nth(index).tap(); else await buttons.nth(index).click();
      assert.equal(await buttons.nth(index).getAttribute('aria-pressed'), 'true');
      await page.evaluate(async () => {
        window.dispatchEvent(new Event('attackEffectsRulesChanged'));
        const { getBoundHelperEntity } = await import('/js/ui/statistics/helpers.js');
        for (const content of document.querySelectorAll('.attack-light-description')) {
          content.querySelector('.attack-description-wrapper')._refreshDescription?.(getBoundHelperEntity(content));
        }
      });
      const state = await page.evaluate(() => {
        const container = document.querySelector('.entitylootContainer');
        const shell = document.querySelector('#game-shell').getBoundingClientRect();
        const fits = node => {
          const box = node.getBoundingClientRect();
          return box.left >= shell.left - 1 && box.right <= shell.right + 1
            && box.top >= shell.top - 1 && box.bottom <= shell.bottom + 1;
        };
        return {
          rotated: document.querySelector('#game-shell').dataset.rotated,
          title: container.querySelector('.starter-selection-title').textContent,
          titleSize: parseFloat(getComputedStyle(container.querySelector('.starter-selection-title')).fontSize),
          backdrop: getComputedStyle(container).backgroundColor,
          hiddenMenus: [...document.querySelectorAll('.Game-UI, .LevelButton')].every(node =>
            getComputedStyle(node).display === 'none' || getComputedStyle(node).visibility === 'hidden'),
          overflow: container.scrollHeight > container.clientHeight + 1 || container.scrollWidth > container.clientWidth + 1,
          fits: [...container.querySelectorAll('.entity-loot-colomne, .attack-light-display, .starter-select-button:not([hidden])')].every(fits),
          cards: [...container.querySelectorAll('.entity-loot-colomne')].map(wrapper => ({
            resources: [...wrapper.querySelectorAll('.starter-resources > [data-stat]')].map(node => node.dataset.stat),
            powers: [...wrapper.querySelectorAll('.starter-powers > [data-stat]')].map(node => node.dataset.stat),
            strengths: [...wrapper.querySelectorAll('.starter-strengths > [data-stat]')].map(node => ({ key: node.dataset.stat, value: node.querySelector('.entite-stat').textContent })),
            movement: wrapper.querySelector('.starter-resources > [data-stat="shift"]').textContent,
            formulas: wrapper.querySelectorAll('.attack-power-calculation, .attack-critical-panel, .attack-timings').length,
            compactEffects: [...wrapper.querySelectorAll('.effect-description')].every(node =>
              node.children.length === 1 && node.firstElementChild.tagName === 'STRONG' && node.dataset.helperText),
            attackOverflow: wrapper.querySelector('.attack-light-detail').scrollHeight > wrapper.querySelector('.attack-light-detail').clientHeight + 1,
            attackSize: [wrapper.querySelector('.attack-light-detail').scrollHeight, wrapper.querySelector('.attack-light-detail').clientHeight],
          })),
        };
      });
      await page.screenshot({ path: resolve(output, `${name}-attack-${index}.png`) });
      await writeFile(resolve(output, 'latest-state.json'), JSON.stringify(state, null, 2));
      assert.equal(state.overflow, false, `${name}: screen must not scroll`);
      assert.equal(state.fits, true, `${name}: cards and select button must fit`);
      assert.equal(state.title, 'Nouvelle partie : sélectionnez un starter');
      assert.ok(state.titleSize >= 28);
      assert.equal(state.backdrop, 'rgba(0, 0, 0, 0.86)');
      assert.equal(state.hiddenMenus, true, 'Map levels, inventory and Codex are hidden during selection');
      if (name === 'portrait') assert.equal(state.rotated, 'true');
      for (const entry of state.cards) {
        assert.deepEqual(entry.powers, ['physicalDamage', 'magicalDamage', 'piercingDamage']);
        assert.deepEqual(entry.resources.filter(key => key !== 'extraLife'), ['HP', 'armor', 'shift']);
        assert.ok(entry.movement.includes('/'), 'Movement shows current/max');
        assert.equal(entry.strengths.length, 3);
        assert.equal(new Set(entry.strengths.map(stat => stat.key)).size, 3);
        const scores = entry.strengths.map(stat => Number(stat.value.replace(/\s|%/g, '').replace(',', '.')));
        assert.deepEqual(scores, [...scores].sort((a, b) => b - a), 'Strongest scores appear first');
        assert.ok(entry.strengths.every(stat => ![...entry.resources, ...entry.powers].includes(stat.key)));
        assert.equal(entry.formulas, 0, 'No formulas, crit encyclopedia or timing controls in the short card');
        assert.equal(entry.compactEffects, true, 'Effect refresh keeps the short form and the detailed helper');
        assert.equal(entry.attackOverflow, false, `${name}: ordinary attack description fits without scrolling`);
      }
      assert.ok(state.cards[2].resources.includes('extraLife'));
      assert.ok(state.cards.slice(0, 2).some(entry => !entry.resources.includes('extraLife')));
      reports.push({ name, attack: index, ...state });
    }
    // Inspecting three attacks must not recruit; only the explicit validation does.
    assert.equal(await page.locator('.entitylootContainer').count(), 1);
    if (options.hasTouch) await card.locator('.starter-select-button').tap();
    else await card.locator('.starter-select-button').click();
    await page.locator('.entitylootContainer').waitFor({ state: 'detached' });
    const army = await page.evaluate(async () => (await import('/js/storage/gameStorage.js')).loadFromLocalStorage('selectedArmyA'));
    assert.equal(army.length, 1);
    assert.equal(army[0].name, 'Gardien aux trois arcanes');
    assert.ok(await page.locator('.menu-player-icons').isVisible(), 'Normal menus return after validation');
    assert.ok(await page.locator('.LevelButton').first().isVisible(), 'Map levels return after validation');
    await page.reload({ waitUntil: 'load' });
    assert.equal(await page.locator('.entitylootContainer').count(), 0);
    const version = page.locator('#game-version');
    await version.waitFor({ state: 'visible' });
    assert.ok((await version.textContent()).includes(JSON.parse(await readFile('package.json', 'utf8')).gameVersion));
    assert.deepEqual(errors, [], `${name}: browser errors`);
    await context.close();
  }
  await writeFile(resolve(output, 'report.json'), JSON.stringify(reports, null, 2));
  console.log('PASS: starter resources, compact attacks, three strengths, four viewports, touch/keyboard selection and reload.');
} finally {
  await browser.close();
  await new Promise(done => server.close(done));
}
