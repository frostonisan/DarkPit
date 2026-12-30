import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, extname, relative, sep } from 'node:path';
import { chromium, webkit } from 'playwright';
import { positionCampaign } from './worldmap-fixture.mjs';

const root = resolve('docs');
const { gameVersion } = JSON.parse(await readFile('package.json', 'utf8'));
const useWebKit = process.argv.includes('--webkit');
const profileFilter = process.argv.find(arg => arg.startsWith('--profile='))?.slice(10);
const output = resolve(process.env.VERIFY_OUTPUT || `outputs/responsive${useWebKit ? '-webkit' : ''}`);
const server = createServer(async (req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  const file = resolve(root, '.' + decodeURIComponent(pathname === '/' ? '/index.html' : pathname));
  const rel = relative(root, file);
  if (rel === '..' || rel.startsWith('..' + sep)) return res.writeHead(403).end();
  try {
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' })[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(404).end(); }
});
await mkdir(output, { recursive: true });
await new Promise(done => server.listen(0, '127.0.0.1', done));
let browser;
let activePage;
const reports = [];
try {
  browser = useWebKit ? await webkit.launch({ headless: true })
    : await chromium.launch({ channel: 'chrome', headless: true });
  for (const [name, width, height, mobile = true] of [
    ['desktop', 1440, 900, false], ['small-landscape', 568, 320],
    ['iphone-landscape', 844, 390], ['android-landscape', 915, 412],
    ['wide-landscape', 956, 440], ['browser-bars', 915, 300],
    ['tablet', 1024, 768], ['portrait', 390, 844],
  ]) {
    if (profileFilter && !profileFilter.split(',').includes(name)) continue;
    const context = await browser.newContext({ viewport: { width, height }, isMobile: mobile,
      hasTouch: mobile, deviceScaleFactor: mobile ? 3 : 1 });
    // Device emulation must not switch the host's desktop fullscreen resolution.
    await context.addInitScript(() => {
      Element.prototype.requestFullscreen = async () => { throw new DOMException('Test browser refuses fullscreen', 'NotAllowedError'); };
    });
    const page = await context.newPage();
    activePage = page;
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    if (name === 'small-landscape') {
      await page.route('**/menu-player-frame.svg', route => route.abort());
    }
    const paint = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    const activate = locator => mobile ? locator.tap() : locator.click();
    const layout = () => page.evaluate(() => {
      const game = document.getElementById('game-windows');
      const rect = game.getBoundingClientRect().toJSON();
      const root = document.documentElement;
      const view = visualViewport;
      return { rect, width: root.clientWidth, height: root.clientHeight,
        innerWidth, innerHeight, scrollWidth: root.scrollWidth, scrollHeight: root.scrollHeight,
        bodyWidth: document.body.clientWidth, bodyHeight: document.body.clientHeight,
        visible: { width: view.width, height: view.height },
        rotated: document.getElementById('game-shell').dataset.rotated === 'true',
        shells: document.querySelectorAll('#game-shell').length,
        windows: document.querySelectorAll('#game-windows').length,
        menus: document.querySelectorAll('#game-shell > .master-menu').length };
    });
    const assertWindow = async label => {
      await paint();
      const result = await layout();
      const { rect, width, height } = result;
      assert.equal(result.shells, 1, `${label}: one responsive parent`);
      assert.equal(await page.locator('#game-landscape-gate').count(), 0, 'No orientation gate or button');
      assert.equal(result.windows, 1, `${label}: one game window`);
      assert.equal(result.menus, 1, `${label}: one settings host`);
      assert.equal(result.innerWidth, width, `${label}: no phantom desktop viewport`);
      assert.equal(result.bodyWidth, width, `${label}: page follows device width`);
      assert.equal(result.scrollWidth, width, `${label}: no horizontal page scrolling`);
      assert.equal(result.scrollHeight, height, `${label}: no vertical page scrolling`);
      assert.ok(rect.left >= -1 && rect.top >= -1 && rect.right <= width + 1 && rect.bottom <= height + 1, `${label}: whole game fits`);
      assert.ok(Math.abs(rect.width / rect.height - (result.rotated ? 676 / 1536 : 1536 / 676)) < .001, `${label}: same landscape composition`);
      assert.ok(Math.abs(rect.left - (width - rect.width) / 2) < 1 && Math.abs(rect.top - (height - rect.height) / 2) < 1, `${label}: centered game`);
      assert.ok(Math.abs(rect.width - width) < 1 || Math.abs(rect.height - height) < 1, `${label}: largest fitting game`);
      return result;
    };
    const assertFitsGame = async selector => {
      const fits = await page.locator(selector).first().evaluate(node => {
        const rect = node.getBoundingClientRect(), game = document.getElementById('game-windows').getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && rect.left >= game.left - 1 && rect.right <= game.right + 1
          && rect.top >= game.top - 1 && rect.bottom <= game.bottom + 1;
      });
      assert.ok(fits, `${name}: ${selector} remains inside the game`);
    };
    await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'load' });
    if (name === 'tablet') {
      // Both routes head south. The longer one needs the space reclaimed
      // from the map margins when the starter selection gives way to the bar.
      await page.locator('.entity-loot').first().waitFor();
      await page.evaluate(positionCampaign, { seed: 66, here: 0 });
      await page.reload();
    }
    await page.locator('#game-windows').waitFor();
    await page.waitForFunction(() => Number(getComputedStyle(document.getElementById('game-windows')).opacity) >= .99);
    const initial = await assertWindow(name);
    assert.ok(await page.locator('.worldmap').evaluate(map => map.offsetHeight === map.parentElement.clientHeight),
      'Starter selection uses the full map while the bar is hidden');
    assert.equal(await page.locator('#game-windows').evaluate(node => node.inert), false, 'Every orientation is interactive');
    await page.screenshot({ path: resolve(output, `${name}-automatic-landscape.png`), scale: 'css' });
    await activate(page.locator('.entity-loot').first());
    await activate(page.locator('.starter-select-button:not([hidden])'));
    await page.locator('.entitylootContainer').waitFor({ state: 'detached' });
    const menu = page.locator('.menu-player-icons');
    const counters = await menu.evaluate(nav => {
      const bar = nav.closest('.player-bar');
      const labels = [...bar.querySelectorAll('.day-stack > div')];
      const images = [...bar.querySelectorAll('.scoring-experience > img')];
      return {
        sizes: labels.map(label => getComputedStyle(label).fontSize),
        fitted: images.map(image => image.offsetWidth === image.parentElement.clientWidth &&
          image.offsetHeight === image.parentElement.clientHeight && image.offsetWidth > 0)
      };
    });
    assert.deepEqual(counters, { sizes: ['17px', '17px'], fitted: [true, true] },
      'Both day labels and both XP layers keep their menu dimensions after the starter selection');
    const shortcuts = menu.locator(':scope > button');
    const positions = () => menu.evaluate(bar => [bar, ...bar.querySelectorAll('button, img, svg'),
      document.querySelector('.day-counter'), document.querySelector('.scoring-ui'),
      document.querySelector('.scoring-experience'), document.querySelector('.xp-value'),
      document.querySelector('.settings-icon'), document.querySelector('.admin-toggle-button')].map(node => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return [x, y, width, height];
    }));
    await assertFitsGame('.menu-player-icons');
    assert.deepEqual(await shortcuts.evaluateAll(nodes => nodes.map(node => node.dataset.label)),
      ['Boutique', 'Inventaire', 'Essences', 'Attaques', 'Journal', 'Formation', 'Codex', 'Vos Entités']);
    assert.ok(await menu.evaluate(async nav => {
      const { screenEffectRect } = await import('/js/ui/viewport.js');
      const box = node => screenEffectRect(node.getBoundingClientRect());
      const [settings, title, day, xp, weather] = ['.settings-icon', '.route-menu', '.day-counter', '.scoring-ui', '.worldmap .overlay']
        .map(selector => box(document.querySelector(selector)));
      const admin = document.querySelector('.admin-toggle-button');
      const row = [admin, ...nav.children].map(box);
      return settings.left >= 0 && settings.left < 20 && settings.top >= 0 && settings.top < 20
        && settings.right <= title.left && title.right < day.left && day.right <= xp.left && xp.right < weather.left
        && day.top >= 0 && day.bottom < 50 && xp.top >= 0 && xp.bottom < 50
        && row.every((r, i) => r.width > 0 && r.top >= box(nav).top - 1 && (!i || row[i - 1].right <= r.left + 1))
        && Math.abs(box(nav.querySelector('.essenceur-icon')).left - 486) <= 1
        && Math.abs(box(nav.querySelector('.battle-book-icon')).right - 936) <= 1
        && Math.abs(box(nav.querySelector('.army-codex-icon')).right - box(nav).right) <= 1;
    }), 'Settings and counters clear of map controls above, admin and all eight shortcuts aligned below');
    const codexButton = menu.getByRole('button', { name: 'Codex', exact: true });
    const codexActive = () => codexButton.evaluate(button =>
      button.getAttribute('aria-pressed') === 'true' && getComputedStyle(button).boxShadow !== 'none');
    assert.ok(await codexButton.isDisabled());
    const initialMenu = await positions();
    assert.equal(initialMenu.length, 23);
    const labelsVisible = () => shortcuts.evaluateAll(nodes => nodes.every(node => {
      const label = getComputedStyle(node, '::after');
      return label.content === '"' + node.dataset.label + '"' && label.display !== 'none';
    }));
    assert.ok(await labelsVisible(), 'The eight labels stay visible without hover');
    await assertFitsGame('#game-version');
    assert.equal(await page.locator('#game-version').textContent(), `The Dark Pit v${gameVersion}`);
    const assertDock = async (label, panel) => {
      await paint();
      assert.deepEqual(await positions(), initialMenu, `${name}/${label}: fixed bar, buttons and icons`);
      const sheetOpen = await page.locator('.codex-entity-scan').count() > 0;
      assert.equal(await page.locator('.day-counter:visible, .scoring-ui:visible').count(), sheetOpen ? 0 : 2,
        `${name}/${label}: map counters leave room for the Codex tabs and return when closed`);
      const { corner, gap, margins, reachable } = await menu.evaluate((bar, selector) => {
        const shell = document.getElementById('game-shell');
        const rotated = shell.dataset.rotated === 'true';
        const game = shell.getBoundingClientRect(), box = bar.getBoundingClientRect();
        const side = rotated ? 'left' : 'right';
        const floating = '.inventory-interface, .shop-interface, .scroll-shop, .essenceur-interface, .battle-book-window, .settings-menu';
        const panel = selector && document.querySelector(selector);
        const edge = panel && !panel.matches(floating) && panel.getBoundingClientRect();
        const roster = document.querySelector('.menu-map-container > .army-codex-list')?.getBoundingClientRect();
        const windows = [...document.querySelectorAll(floating)].filter(el => el.getClientRects().length);
        const margins = windows.map(el => {
          const r = el.getBoundingClientRect();
          const top = rotated ? game.right - r.right : r.top - game.top;
          const bottom = rotated ? r.left - box.right : box.top - r.bottom;
          const left = rotated ? r.top - game.top : r.left - game.left;
          const right = rotated ? (roster?.top ?? game.bottom) - r.bottom : (roster?.left ?? game.right) - r.right;
          return { top, bottom, left, right };
        });
        return {
          margins,
          corner: Math.max(Math.abs(game.bottom - box.bottom), Math.abs(game[side] - box[side]),
            Math.abs(rotated ? game.top - box.top : game.left - box.left)),
          gap: edge ? (rotated ? edge.left - box.right : box.top - edge.bottom) : 0,
          reachable: [...bar.children, document.querySelector('.settings-icon'), document.querySelector('.admin-toggle-button')].every(button => {
            const r = button.getBoundingClientRect();
            return button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
          })
        };
      }, panel);
      assert.ok(corner < 1 && Math.abs(gap) < 1, `${name}/${label}: corner offset ${corner}, gap ${gap}`);
      for (const { top, bottom } of margins) {
        assert.ok(bottom > 1 && Math.abs(top - bottom) < 1, `${name}/${label}: top ${top}, bottom ${bottom}`);
      }
      if (margins.length) {
        const left = Math.min(...margins.map(m => m.left));
        const right = Math.min(...margins.map(m => m.right));
        assert.ok(left > -1 && Math.abs(left - right) < 1, `${name}/${label}: left ${left}, right ${right}`);
      }
      assert.ok(reachable, `${name}/${label}: all eight shortcuts, settings and admin remain unobstructed`);
    };
    await assertDock('map', '.worldmap');
    assert.ok(await page.locator('.level-button').evaluateAll(nodes => nodes.filter(n => n.getClientRects().length)
      .every(n => {
        const r = n.getBoundingClientRect();
        return n.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      })), 'Visible map markers accept input above the bar');
    await page.evaluate(() => document.fonts.ready);
    const daySlot = page.locator('.day-value');
    const currentDay = await daySlot.textContent();
    for (const day of [9, 104, 9999, 1000000, currentDay]) {
      const reading = await daySlot.evaluate(async (slot, day) => {
        const { updateDayValue } = await import('/js/rendering/playerCounters.js');
        updateDayValue(slot, day);
        return {
          full: slot.textContent === String(day) && slot.scrollWidth <= slot.clientWidth,
          size: parseFloat(getComputedStyle(slot).fontSize)
        };
      }, day);
      assert.ok(reading.full && (day < 1000 ? reading.size === 17 : reading.size > 0 && reading.size < 17),
        `${name}: day ${day} fits in full at up to 17px`);
      assert.deepEqual(await positions(), initialMenu, `${name}: day ${day} keeps the XP icon and amount fixed`);
    }
    const xpSizes = [];
    for (const xp of [0, 123456789, 1000000000000, Number.MAX_SAFE_INTEGER, 42]) {
      const reading = await page.locator('#score').evaluate(async (score, amount) => {
        const { updateExperienceDisplay } = await import('/js/rendering/playerCounters.js');
        updateExperienceDisplay(amount);
        const slot = score.querySelector('.xp-value');
        const group = slot.closest('.scoring-ui');
        return {
          full: slot.textContent === amount.toLocaleString('fr-FR') + ' XP',
          fits: slot.clientWidth === 120 && slot.scrollWidth <= slot.clientWidth && group.scrollWidth <= group.clientWidth,
          size: parseFloat(getComputedStyle(slot).fontSize)
        };
      }, xp);
      assert.ok(reading.full && reading.fits, `${name}: ${xp} XP fits in full in its fixed slot`);
      assert.deepEqual(await positions(), initialMenu, `${name}: ${xp} XP does not shift adjacent controls`);
      xpSizes.push(reading.size);
    }
    const [zero, medium, long, longest, short] = xpSizes;
    assert.ok(zero === 17 && short === 17 && medium <= zero && long < medium && longest < long && longest > 0,
      `${name}: XP shrinks to fit and returns to the 17px cap (${xpSizes})`);
    await page.evaluate(async () => (await import('/js/rendering/hud.js')).updateScoreDisplay(123));
    assert.equal(await page.locator('#score').innerText(), 'Score : 123');
    assert.equal(await page.locator('#score > .xp-value').count(), 0, 'Combat score does not inherit XP sizing');
    await page.evaluate(async () => (await import('/js/rendering/playerCounters.js')).updateExperienceDisplay());
    assert.deepEqual(await positions(), initialMenu, 'XP returns to the same slot after the combat score');
    if (name === 'small-landscape') {
      assert.match(await menu.evaluate(bar => getComputedStyle(bar).boxShadow), /inset/, 'Frame survives a missing SVG');
    }
    const assertClose = async selector => {
      const usable = await page.locator(selector).evaluate(node => {
        const box = node.getBoundingClientRect(), style = getComputedStyle(node);
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        return node.tagName === 'BUTTON' && node.hasAttribute('aria-label') && node.contains(hit)
          && style.borderTopWidth === '0px' && parseFloat(style.borderRadius) < 8
          && getComputedStyle(node, '::before').content !== 'none';
      });
      assert.ok(usable, `${name}: ${selector} accessible and clear of other controls`);
    };
    if (!mobile) {
      for (const button of await shortcuts.all()) {
        await button.hover();
        await paint();
        assert.deepEqual(await positions(), initialMenu, 'Hover keeps every icon and hit area still');
        assert.ok(await labelsVisible());
      }
      await page.mouse.move(0, 0);
      await menu.locator('.shop-icon').focus();
      await page.keyboard.press('Tab');
      assert.equal(await page.locator('.player-inventory-icon').evaluate(el =>
        el.matches(':focus-visible') && getComputedStyle(el).outlineStyle !== 'none'), true);
      await page.keyboard.press('Enter');
      await assertFitsGame('.inventory-interface');
      await page.keyboard.press('Enter');
      assert.equal(await page.locator('.inventory-interface').count(), 0);
    }
    if (!mobile || name === 'portrait') {
      for (const [shortcut, panel] of [['.shop-icon', '.shop-interface'], ['.essenceur-icon', '.essenceur-interface'], ['.attack-shop-icon', '.scroll-shop']]) {
        await activate(menu.locator(shortcut));
        await page.locator(panel).waitFor();
        await assertDock(shortcut, panel);
        if (panel === '.scroll-shop') {
          await page.locator('.scroll-scribe').evaluate(image => image.decode());
          await page.screenshot({ path: resolve(output, `${name}-scribe.png`), scale: 'css' });
        }
        await activate(menu.locator(shortcut));
        await page.locator(panel).waitFor({ state: 'detached' });
      }
      await activate(menu.locator('.composition-icon'));
      await page.evaluate(() => dispatchEvent(new Event('stageAccessChanged')));
      await assertDock('formation', '.composition-settings');
      const admin = page.locator('.admin-toggle-button');
      await activate(admin);
      assert.ok(await page.locator('.admin-buttons').isVisible());
      await activate(admin);
      assert.ok(await page.locator('.admin-buttons').isHidden());
      const tile = page.locator('.composition-hex[data-unit]').first();
      const unitId = await tile.getAttribute('data-unit');
      await activate(tile);
      assert.ok(await codexButton.isEnabled() && !await codexActive());
      await assertDock('formation selection', '.composition-settings');
      if (!mobile) {
        await menu.locator('.composition-icon').focus();
        await page.keyboard.press('Tab');
        assert.ok(await codexButton.evaluate(button => button === document.activeElement));
        await page.keyboard.press('Tab');
        assert.ok(await menu.locator('.army-codex-icon').evaluate(button => button === document.activeElement));
      }
      await activate(codexButton);
      assert.equal(await page.locator('.codex-entity-scan').getAttribute('id'), 'codex-entity_' + unitId);
      assert.ok(await codexActive());
      await assertDock('Codex from formation', '.codex-entity-scan');
      await activate(codexButton);
      assert.equal(await page.locator('.codex-entity-scan').count(), 0);
      assert.ok(await codexButton.isDisabled());
      await activate(menu.locator('.composition-icon'));
      await activate(page.locator('.settings-icon'));
      await assertClose('.settings-menu-close');
      await activate(page.locator('.settings-menu-close'));
      await assertClose('.composition-close');
      await activate(page.locator('.composition-close'));
      await assertDock('formation closed');
      await activate(menu.locator('.composition-icon'));
      if (mobile) await activate(menu.locator('.shop-icon'));
      else {
        await menu.locator('.shop-icon').focus();
        await page.keyboard.press('Enter');
        assert.ok(await menu.locator('.shop-icon').evaluate(button => button === document.activeElement));
      }
      assert.equal(await page.locator('#composition-menu').count(), 0);
      await assertDock('shop from formation', '.shop-interface');
      await activate(menu.locator('.shop-icon'));
    }
    await activate(page.locator('.settings-icon'));
    await assertFitsGame('.settings-menu');
    await assertDock('settings', '.settings-menu');
    await assertClose('.settings-menu-close');
    await activate(page.locator('.settings-menu-close'));
    await activate(page.locator('.player-inventory-icon'));
    await assertFitsGame('.inventory-interface');
    await assertDock('inventory', '.inventory-interface');
    await page.evaluate(async () => (await import('/js/ui/application.js')).closeStagePlayerMenus());
    await activate(page.locator('.battle-book-icon'));
    await assertFitsGame('.battle-book-window');
    await assertDock('journal', '.battle-book-window');
    await assertClose('#close-battle-book-button');
    await activate(page.locator('#close-battle-book-button'));
    assert.deepEqual(await positions(), initialMenu, 'Opening and closing the menus keeps the shortcuts in place');
    await activate(page.locator('.army-codex-icon'));
    await assertDock('roster', '.army-codex-list');
    assert.ok(await codexButton.isDisabled(), 'The roster alone is not an open Codex');
    if (!mobile || name === 'portrait') {
      const open = async (shortcut, ctrl = false) => {
        const button = menu.locator('.' + shortcut + '-icon');
        if (ctrl) await button.click({ modifiers: ['Control'] });
        else await activate(button);
        await paint();
      };
      const panels = async (...expected) => {
        const visible = await page.locator('.menu-map-container > *, #battle-book-window')
          .evaluateAll(nodes => nodes.map(n => n.classList[0]).sort());
        assert.deepEqual(visible, ['army-codex-list', ...expected].sort());
        await assertDock('menu switch', '.army-codex-list');
      };
      await open('shop');
      await open('player-inventory');
      await panels('inventory-interface');
      if (!mobile) {
        await open('shop', true);
        await panels('shop-interface', 'inventory-interface');
        await assertDock('shop alongside inventory', '.shop-interface');
        await assertDock('inventory alongside shop', '.inventory-interface');
        assert.deepEqual(await shortcuts.evaluateAll(nodes => nodes
          .filter(n => getComputedStyle(n).boxShadow !== 'none').map(n => n.dataset.label)),
          ['Boutique', 'Inventaire', 'Vos Entités']);
        await assertClose('.shop-interface .close-button');
        await assertClose('.inventory-interface .close-button');
        await page.locator('.inventory-sort-direction').click();
        await page.locator('.inventory-sort-select').selectOption('alpha');
        await open('army-codex');
        assert.equal(await page.locator('.army-codex-list').count(), 0);
        await assertDock('shop and inventory without roster', '.shop-interface');
        await open('army-codex');
        await panels('shop-interface', 'inventory-interface');
        await open('essenceur', true);
        await panels('shop-interface', 'essenceur-interface');
        await assertClose('.essenceur-close');
        await open('attack-shop', true);
        await panels('scroll-shop', 'essenceur-interface');
        await assertClose('.scroll-shop .close-button');
      } else await open('essenceur');
      await open('battle-book', !mobile);
      await panels('battle-book-window');
      await open('essenceur', !mobile);
      await panels('essenceur-interface');
      await open('battle-book');
      await panels('battle-book-window');
      await open('player-inventory');
      if (!mobile) await open('shop', true);
      await activate(page.locator('.army-codex-list .codex-entity-list').first());
      await panels('codex-entity-scan');
      await assertClose('.codex-entity-scan .close-button');
      await open('battle-book');
      await panels('battle-book-window');
      await activate(page.locator('#close-battle-book-button'));
      await panels();
    }
    await activate(page.locator('.codex-entity-list').first());
    await assertFitsGame('.codex-entity-scan');
    assert.ok(await codexActive(), 'A sheet opened from the roster also highlights Codex');
    await assertDock('Codex', '.army-codex-list');
    if (!mobile || name === 'portrait') {
      for (const section of ['Attaques', 'Stats', 'Soul', 'Informations', 'Inventaire', 'Profil']) {
        await activate(page.locator(`.codex-inner-menu[data-section="${section}"]`));
        await assertDock(section, '.army-codex-list');
        if (section === 'Stats') {
          await activate(page.locator('.codex-stats-tabs [data-mode="stat"]'));
          await assertDock('stats', '.codex-entity-scan');
          const statsFit = () => menu.evaluate(bar => {
            const dock = bar.getBoundingClientRect();
            const columns = [...document.querySelectorAll('.stat-section-codex')].map(col => col.getBoundingClientRect());
            const rotated = document.getElementById('game-shell').dataset.rotated === 'true';
            return columns.length === 3 && columns.every(box => rotated
              ? box.left >= dock.right - 1 : box.bottom <= dock.top + 1);
          });
          assert.ok(await statsFit(), `${name}: all stat columns clear the full-width bar`);
          await activate(menu.locator('.army-codex-icon'));
          await assertDock('stats without roster', '.codex-entity-scan');
          assert.ok(await statsFit(), `${name}: stat columns clear the dock without the roster`);
          await activate(menu.locator('.army-codex-icon'));
          await activate(page.locator('.codex-stats-tabs [data-mode="umbra"]'));
          await assertDock('Umbras', '.codex-entity-scan');
        }
        if (section === 'Informations') await assertDock('history', '.section-informations');
      }
    }
    // Compare the real profile's logical columns across device sizes, not only its outer bounds.
    const profile = await page.evaluate(() => {
      const node = document.querySelector('.codex-profile-main-grid');
      return node ? getComputedStyle(node).gridTemplateColumns.split(' ').length : 0;
    });
    assert.ok(profile > 1, `${name}: Codex retains its landscape columns`);
    const textFits = await menu.evaluate(bar => {
      const rotated = document.getElementById('game-shell').dataset.rotated === 'true';
      const dock = bar.getBoundingClientRect();
      const details = [...document.querySelectorAll('.section-profil :is(.attack-text-container, .attack-more-details-reveal)')];
      return details.length > 0 && details.every(node => {
        node.scrollIntoView({ block: 'nearest' });
        const row = node.getBoundingClientRect();
        return rotated ? row.left >= dock.right - 1 : row.bottom <= dock.top + 1;
      });
    });
    assert.ok(textFits, `${name}: attack descriptions and timings are readable above the bar`);
    await page.screenshot({ path: resolve(output, `${name}-codex.png`), scale: 'css' });
    if (name === 'android-landscape') {
      for (const viewport of [{ width: 412, height: 915 }, { width: 915, height: 300 }, { width: 915, height: 412 }]) {
        await page.setViewportSize(viewport);
        await assertWindow(`${name}/${viewport.width}x${viewport.height}`);
        await assertFitsGame('.codex-entity-scan');
        assert.equal(await page.locator('.codex-entity-scan').isVisible(), true, 'Rotation preserves the open menu');

      }
      const safeArea = await page.evaluate(async () => {
        const root = document.documentElement;
        for (const [side, value] of Object.entries({ left: 44, right: 20, top: 0, bottom: 21 })) root.style.setProperty(`--game-safe-${side}`, `${value}px`);
        window.dispatchEvent(new Event('resize'));
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
        return document.getElementById('game-windows').getBoundingClientRect().toJSON();
      });
      assert.ok(safeArea.left >= 44 && safeArea.right <= 895 && safeArea.bottom <= 391, 'Notch and home indicator remain clear');
      const visibleResize = await page.evaluate(async () => {
        for (const side of ['left', 'right', 'top', 'bottom']) document.documentElement.style.removeProperty(`--game-safe-${side}`);
        Object.defineProperty(visualViewport, 'height', { configurable: true, value: 280 });
        Object.defineProperty(visualViewport, 'offsetTop', { configurable: true, value: 12 });
        visualViewport.dispatchEvent(new Event('resize'));
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
        return document.getElementById('game-windows').getBoundingClientRect().toJSON();
      });
      assert.ok(visibleResize.top >= 12 && visibleResize.bottom <= 293, 'Visual viewport resize alone keeps the game visible');
      await page.evaluate(() => { delete visualViewport.height; delete visualViewport.offsetTop; visualViewport.dispatchEvent(new Event('resize')); });
      await assertWindow('Restored visual viewport');
      const pinchZoom = await page.evaluate(async () => {
        const before = document.documentElement.style.getPropertyValue('--game-scale');
        for (const [key, value] of Object.entries({ width: 457.5, height: 206, scale: 2, offsetLeft: 100, offsetTop: 50 })) {
          Object.defineProperty(visualViewport, key, { configurable: true, value });
        }
        visualViewport.dispatchEvent(new Event('resize'));
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
        const after = document.documentElement.style.getPropertyValue('--game-scale');
        for (const key of ['width', 'height', 'scale', 'offsetLeft', 'offsetTop']) delete visualViewport[key];
        visualViewport.dispatchEvent(new Event('resize'));
        return { before, after };
      });
      assert.equal(pinchZoom.after, pinchZoom.before, 'Browser pinch zoom is not cancelled by game scaling');
      await assertWindow('Restored zoom');
      const writes = await page.evaluate(async () => {
        const records = [];
        const observer = new MutationObserver(batch => records.push(...batch));
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
        for (let i = 0; i < 20; i++) { dispatchEvent(new Event('resize')); visualViewport.dispatchEvent(new Event('resize')); }
        await new Promise(done => setTimeout(done, 150));
        observer.disconnect(); return records.length;
      });
      assert.equal(writes, 0, 'Unchanged viewport events do not rewrite layout');
      await page.evaluate(async () => {
        const ui = await import('/js/ui/application.js');
        ui.createGameContainer(); ui.GameUi(); ui.initializePlayerMenus();
      });
      await assertWindow('Repeated game initialization');
      await page.evaluate(async () => { (await import('/js/app/state.js')).restoreRunningBattle(); dispatchEvent(new Event('battleStarted')); });
      const runningBefore = await page.evaluate(async () => !(await import('/js/combat/clock.js')).isCombatPaused());
      await page.setViewportSize({ width: 412, height: 915 });
      await assertWindow('Active game rotated to portrait');
      await assertFitsGame('#combat-pause-control');
      assert.equal(await page.evaluate(async () => !(await import('/js/combat/clock.js')).isCombatPaused()), runningBefore,
        'Rotation does not change combat state');
      await page.setViewportSize({ width: 915, height: 412 });
      await assertWindow('Active game rotated back to landscape');

    }
    assert.deepEqual(errors, [], `${name}: runtime errors`);
    reports.push({ name, initial, profile, errors });
    console.log(`PASS: ${name} — one viewport; starter, settings, inventory, journal and Codex usable`);
    await context.close();
  }
} catch (error) {
  if (activePage && !activePage.isClosed()) {
    await activePage.screenshot({ path: resolve(output, 'failure.png'), scale: 'css' });
    console.error(await activePage.evaluate(() => ({ viewport: [innerWidth, innerHeight],
      menus: [...document.querySelectorAll('.codex-entity-list, .codex-entity-scan, .army-codex-list')].map(node => ({
        class: node.className, bounds: node.getBoundingClientRect().toJSON(), text: node.textContent.slice(0, 100) })) })));
  }
  throw error;
} finally {
  await writeFile(resolve(output, profileFilter ? `report-${profileFilter.replaceAll(',', '-')}.json` : 'report.json'), JSON.stringify(reports, null, 2));
  await browser?.close();
  await new Promise(done => server.close(done));
}
