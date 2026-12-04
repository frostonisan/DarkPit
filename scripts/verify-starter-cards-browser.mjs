import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = resolve('docs');
const output = resolve(`outputs/starter-cards-progressive-${new Date().toISOString().replace(/[:.]/g, '-')}`);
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
function sampleFadeOut(wrapper) {
  const animations = wrapper.getAnimations({ subtree: true }).filter(animation => animation.transitionProperty);
  animations.forEach(animation => { animation.pause(); animation.currentTime = 150; });
  const detail = wrapper.querySelector('.entity-loot-detail');
  const fadingOpacity = Number(getComputedStyle(detail).opacity);
  animations.forEach(animation => animation.finish());
  return { fadingOpacity, inert: detail.inert, opacity: getComputedStyle(detail).opacity, visibility: getComputedStyle(detail).visibility };
}
try {
  for (const [name, options] of [
    ['desktop', { viewport: { width: 1440, height: 900 } }],
    ['laptop', { viewport: { width: 1280, height: 720 } }],
    ['portrait', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }],
    ['landscape', { viewport: { width: 915, height: 412 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }],
    ['reduced-motion', { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }],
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
    await page.waitForFunction(() => document.querySelector('#game-windows')
      && Number(getComputedStyle(document.querySelector('#game-windows')).opacity) >= .99);
    await page.waitForFunction(() => !document.querySelector('.entitylootContainer').getAnimations({ subtree: true })
      .some(animation => animation.animationName === 'starter-content-reveal' && animation.playState === 'running'));
    await page.screenshot({ path: resolve(output, `${name}-initial.png`) });
    assert.ok(await page.locator('.entity-loot-colomne').first().evaluate(node =>
      parseFloat(node.style.getPropertyValue('--starter-card-delay')) >= 1000), 'Initial reveal accounts for the shared game-window fade');
    assert.ok(await page.locator('.entity-loot-detail').evaluateAll(nodes => nodes.every(node =>
      node.inert && getComputedStyle(node).visibility === 'hidden' && getComputedStyle(node).opacity === '0')),
    'Details start hidden and cannot receive focus');
    const firstCard = page.locator('.entity-loot-colomne').first();
    if (!options.hasTouch) {
      const bounds = await firstCard.boundingBox();
      const portrait = await firstCard.locator('.entity-loot').boundingBox();
      const belowImage = portrait.y + portrait.height + 24;
      assert.ok(belowImage < bounds.y + bounds.height, 'The empty area below the portrait belongs to the card');
      await page.mouse.move(bounds.x + bounds.width / 2, belowImage);
      assert.equal(await firstCard.locator('.entity-loot').getAttribute('aria-expanded'), 'true',
        'Entering the empty area below the image reveals the descriptions');
      const reveal = await firstCard.evaluate(wrapper => {
        const animations = wrapper.getAnimations({ subtree: true }).filter(animation => animation.transitionProperty);
        animations.forEach(animation => { animation.pause(); animation.currentTime = 150; });
        const sections = [...wrapper.querySelectorAll('.starter-section')].map(node => Number(getComputedStyle(node).opacity));
        const zoom = new DOMMatrix(getComputedStyle(wrapper).transform).a;
        animations.forEach(animation => animation.finish());
        return { sections, zoom, inert: wrapper.querySelector('.entity-loot-detail').inert };
      });
      assert.equal(reveal.inert, false);
      if (options.reducedMotion === 'reduce') assert.ok(reveal.sections.every(opacity => opacity === 1));
      else {
        assert.ok(reveal.sections[0] > reveal.sections[1] && reveal.sections[1] > reveal.sections[2], 'Hover reveals Stats, Attack, then equipment progressively');
        assert.ok(reveal.zoom > 1, 'Hover zooms the card');
      }
      await firstCard.locator('.starter-section--stats').hover();
      assert.equal(await firstCard.locator('.entity-loot').getAttribute('aria-expanded'), 'true', 'Moving from the thumbnail into details keeps them open');
      await page.screenshot({ path: resolve(output, `${name}-hover.png`) });
      await page.mouse.move(0, 0);
      const hide = await firstCard.evaluate(sampleFadeOut);
      if (options.reducedMotion !== 'reduce') assert.ok(hide.fadingOpacity > 0 && hide.fadingOpacity < 1, 'Leaving fades out instead of hiding abruptly');
      assert.equal(hide.inert, true);
      assert.equal(hide.opacity, '0');
      assert.equal(hide.visibility, 'hidden');
      await firstCard.locator('.entity-loot').hover();
      await page.mouse.move(0, 0);
      await firstCard.locator('.entity-loot').hover();
      await page.waitForFunction(() => getComputedStyle(document.querySelector('.entity-loot-detail')).opacity === '1');
      assert.equal(await firstCard.locator('.entity-loot').getAttribute('aria-expanded'), 'true', 'A quick re-entry cancels the disappearance');
    }
    if (options.hasTouch) await page.locator('.entity-loot').last().tap();
    else await page.locator('.entity-loot').last().click();
    await page.waitForFunction(() => [...document.querySelectorAll('.is-selected .starter-section')].every(node => getComputedStyle(node).opacity === '1'));
    await page.screenshot({ path: resolve(output, `${name}-selected.png`) });
    if (!options.hasTouch) {
      const selectedCard = page.locator('.entity-loot-colomne.is-selected');
      assert.equal(await selectedCard.locator('.entity-loot').evaluate(node => node === document.activeElement), true, 'Click leaves focus on the selected portrait');
      await page.mouse.move(0, 0);
      assert.equal(await selectedCard.locator('.entity-loot-detail').evaluate(node => node.inert), false, 'A clicked card remains interactive after pointer exit');
      assert.equal(await selectedCard.locator('.entity-loot').getAttribute('aria-expanded'), 'true');
      assert.equal(await selectedCard.locator('.starter-select-button').isVisible(), true, 'Pinned selection stays available outside hover');
      const previousPortrait = await selectedCard.locator('.entity-loot').getAttribute('id');
      await firstCard.locator('.entity-loot').hover();
      assert.equal(await firstCard.locator('.entity-loot').getAttribute('aria-expanded'), 'true', 'Other cards still preview on hover');
      assert.equal(await selectedCard.locator('.entity-loot').getAttribute('id'), previousPortrait, 'Hover does not move the pinned focus');
      assert.equal(await selectedCard.locator('.entity-loot').getAttribute('aria-expanded'), 'true', 'The pinned card stays open while another card is previewed');
      await page.mouse.move(0, 0);
      assert.equal(await firstCard.locator('.entity-loot').getAttribute('aria-expanded'), 'false', 'Unpinned previews still close on pointer exit');
      assert.equal(await selectedCard.locator('.entity-loot').getAttribute('aria-expanded'), 'true');
      await firstCard.locator('.entity-loot').hover();
      await firstCard.locator('.starter-section-title').first().click();
      await page.mouse.move(0, 0);
      assert.equal(await page.locator('.entity-loot-colomne.is-selected').count(), 1, 'Only one starter has the pinned focus');
      assert.equal(await firstCard.locator('.entity-loot').getAttribute('aria-pressed'), 'true', 'Clicking inside a card moves the focus');
      assert.equal(await firstCard.locator('.entity-loot').getAttribute('aria-expanded'), 'true');
      assert.equal(await page.locator(`[id="${previousPortrait}"]`).getAttribute('aria-pressed'), 'false');
      assert.equal(await page.locator(`[id="${previousPortrait}"]`).getAttribute('aria-expanded'), 'false', 'Changing focus closes the old pinned card');
      await page.locator(`[id="${previousPortrait}"]`).click();
      await firstCard.locator('.entity-loot').focus();
      await page.keyboard.press('Enter');
      await page.keyboard.press('Tab');
      assert.equal(await firstCard.locator('.entity-loot').getAttribute('aria-pressed'), 'true', 'Keyboard activation also changes the pinned focus');
      assert.equal(await firstCard.locator('.entity-loot').getAttribute('aria-expanded'), 'true', 'Leaving the portrait by keyboard preserves the pinned details');
      await page.screenshot({ path: resolve(output, `${name}-pinned.png`) });
    }
    const emptyArea = page.locator('.entitylootContainer');
    if (options.hasTouch) await emptyArea.tap({ position: { x: 8, y: 64 } });
    else await emptyArea.click({ position: { x: 8, y: 64 } });
    assert.equal(await page.locator('.entity-loot-colomne.is-selected').count(), 0, 'Clicking empty space clears the pinned focus');
    assert.equal(await page.locator('.entity-loot[aria-pressed="true"], .entity-loot[aria-expanded="true"]').count(), 0);
    assert.equal(await page.locator('.starter-select-button:not([hidden])').count(), 0);
    assert.ok(await page.locator('.entity-loot-detail').evaluateAll(nodes => nodes.every(node => node.inert)), `${name}: cleared cards cannot retain active hidden details`);
    if (!options.hasTouch) {
      await firstCard.locator('.entity-loot').hover();
      assert.equal(await firstCard.locator('.entity-loot').getAttribute('aria-expanded'), 'true', 'Hover works after clearing focus');
      await page.mouse.move(0, 0);
      assert.equal(await firstCard.locator('.entity-loot').getAttribute('aria-expanded'), 'false', 'Hover no longer pins the cleared card');
    }
    if (options.hasTouch) await page.locator('.entity-loot').last().tap();
    else await page.locator('.entity-loot').last().click();
    await page.locator('.is-selected .starter-equipment-slot').last().scrollIntoViewIfNeeded();
    assert.ok(await page.locator('.is-selected .starter-equipment-slot').last().isVisible(), 'Equipment remains reachable below the attack with the larger portrait');
    await page.screenshot({ path: resolve(output, `${name}-equipment.png`) });
    const preview = await page.evaluate(async () => {
      const { entitesNestUp, enrichEntityStats, getEquipmentSlotKeys } = await import('/js/entities/runtime.js');
      const { EntityNewGameStarter } = await import('/js/ui/application.js');
      const source = entitesNestUp.find(entity => entity.serial === 1);
      const before = JSON.stringify(source);
      const third = structuredClone(source);
      third.id = 980099;
      third.name = 'Gardien aux trois arcanes';
      third.attacks = ['autoAttack', 'soin', 'resurrection'];
      third.baseStats = { ...third.baseStats, armor: 25, extraLife: 20, movement: 5 };
      const first = structuredClone(entitesNestUp.find(entity => entity.serial === 11));
      first.id = 980098;
      first.baseStats = { ...first.baseStats, charge: 0, weaponMastery: 0 };
      entitesNestUp.push(first, third);
      document.querySelector('.entitylootContainer').remove();
      EntityNewGameStarter([first.id, source.id, third.id], 'game-container');
      if (JSON.stringify(source) !== before) throw Error('Starter inspection mutated the entity template');
      return { slotCounts: [first, source, third].map(entity => getEquipmentSlotKeys(enrichEntityStats(structuredClone(entity))).length) };
    });
    assert.equal(preview.slotCounts[0], 0);
    assert.ok(preview.slotCounts[1] > 0);
    const card = page.locator('.entity-loot-colomne').last();
    if (options.hasTouch) await card.locator('.entity-loot').tap();
    else { await card.locator('.entity-loot').focus(); await page.keyboard.press('Enter'); }
    await page.waitForFunction(() => [...document.querySelectorAll('.is-selected .starter-section')].every(node => getComputedStyle(node).opacity === '1'));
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
      const state = await page.evaluate(async () => {
        const { screenEffectRect } = await import('/js/ui/viewport.js');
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
          // Long attack/equipment content scrolls inside the card; its frame and selection control must stay on screen.
          fits: [...container.querySelectorAll('.entity-loot-colomne, .starter-select-button:not([hidden])')].every(fits),
          cards: [...container.querySelectorAll('.entity-loot-colomne')].map(wrapper => ({
            sections: [...wrapper.querySelectorAll('.starter-section-title')].map(node => node.textContent),
            slots: wrapper.querySelectorAll('.starter-equipment-slot').length,
            hexagonalSlots: [...wrapper.querySelectorAll('.starter-equipment-slot')].every(node => getComputedStyle(node).backgroundImage.includes('/hexastone.png') && !node.querySelector('img')),
            portraitHeight: wrapper.querySelector('.entite-loot-img').clientHeight,
            resources: [...wrapper.querySelectorAll('.starter-resources .HP-counter, .starter-resources .armor-bar, .starter-resources .extraLife-counter, .starter-resources .movement-counter')]
              .map(node => node.dataset.stat.replace('-bar', '')),
            sharedGauge: wrapper.querySelectorAll('.starter-resources .life-bars-container > .HP-counter').length === 1
              && wrapper.querySelectorAll('.starter-resource-gauge').length === 0,
            movementFrame: getComputedStyle(wrapper.querySelector('.starter-resources > .movement-counter')).clipPath.startsWith('polygon('),
            horizontalOverflow: [...wrapper.querySelectorAll('.starter-card-content, .starter-resources')]
              .filter(node => node.scrollWidth > node.clientWidth + 1)
              .map(node => ({ className: node.className, content: node.scrollWidth, available: node.clientWidth,
                children: [...node.children].map(child => ({ className: child.className, width: child.offsetWidth, scroll: child.scrollWidth })) })),
            powers: [...wrapper.querySelectorAll('.starter-powers > [data-stat]')].map(node => node.dataset.stat),
            alignedStats: [...wrapper.querySelectorAll('.starter-stat-group .stat-picto-valeur')].every(row => {
              const parts = [...row.children].map(node => screenEffectRect(node.getBoundingClientRect()));
              const center = parts[0].top + parts[0].height / 2;
              return parts.every(part => Math.abs(part.top + part.height / 2 - center) < 1)
                && parts[0].right <= parts[1].left && parts[1].right <= parts[2].left
                && row.scrollWidth <= row.clientWidth + 1;
            }),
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
      for (const [cardIndex, entry] of state.cards.entries()) {
        assert.deepEqual(entry.sections, preview.slotCounts[cardIndex] ? ['Stats', 'Attaque', 'Emplacements d’équipement'] : ['Stats', 'Attaque']);
        assert.equal(entry.slots, preview.slotCounts[cardIndex], 'Preview uses the entity’s actual equipment capacity');
        assert.equal(entry.hexagonalSlots, true, 'Empty slots reuse the hexagonal equipment asset without a bag icon');
        assert.ok(entry.portraitHeight >= 170, 'Entity image is enlarged again from 136px');
        assert.deepEqual(entry.powers, ['physicalDamage', 'magicalDamage', 'piercingDamage']);
        assert.ok(entry.alignedStats, 'Each statistic keeps its pictogram, full name and value on the same row without overlap');
        assert.deepEqual(entry.resources.filter(key => key !== 'extraLife').sort(), ['HP', 'armor', 'shift']);
        assert.ok(entry.sharedGauge && entry.movementFrame, 'Shared HP/armor gauge and bevelled movement counter');
        assert.deepEqual(entry.horizontalOverflow, [], 'Starter content and resource gauge fit without horizontal overflow');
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
    await page.locator('.army-codex-icon').click();
    await page.locator('.army-codex-list .entity-resource-summary').waitFor();
    const codexResources = await page.evaluate(async () => {
      const { screenEffectRect } = await import('/js/ui/viewport.js');
      const root = document.querySelector('.army-codex-list .entity-resource-summary');
      const hp = screenEffectRect(root.querySelector('.headsup-HP-container').getBoundingClientRect());
      const movement = screenEffectRect(root.querySelector('.movement-counter').getBoundingClientRect());
      const armor = screenEffectRect(root.querySelector('.armor-counter').getBoundingClientRect());
      return { movementAbove: movement.bottom <= hp.top + 1, armorBelow: armor.top >= hp.bottom - 1,
        bevel: getComputedStyle(root.querySelector('.movement-counter')).clipPath.startsWith('polygon(') };
    });
    assert.ok(codexResources.movementAbove && codexResources.armorBelow && codexResources.bevel,
      'Codex preserves the bevel above the gauge for movement and shows armor below');
    await page.screenshot({ path: resolve(output, `${name}-codex.png`) });
    await page.locator('.codex-entity-list img').first().click();
    await page.locator('.codex-profile-history').waitFor();
    await page.evaluate(async () => {
      const { loadFromLocalStorage, saveToLocalStorage } = await import('/js/storage/gameStorage.js');
      const { refreshCodexProfileSummary } = await import('/js/ui/codex/profile.js');
      const army = loadFromLocalStorage('selectedArmyA');
      Object.assign(army[0], { deaths: 7, kills: 3, totalDamage: 1100, totalHeal: 700,
        resurrections: 11, overkills: 13, extraLivesUsed: 17, battlesFought: 23 });
      army[0].combatDetails = { ...army[0].combatDetails, damageReceived: 900, healingReceived: 5 };
      saveToLocalStorage('selectedArmyA', army);
      refreshCodexProfileSummary(army[0]);
    });
    const profile = await page.evaluate(async () => {
      const { screenEffectRect } = await import('/js/ui/viewport.js');
      const { getSafe } = await import('/js/entities/rules.js');
      const { loadFromLocalStorage } = await import('/js/storage/gameStorage.js');
      const root = document.querySelector('.codex-entity-scan.section-profil');
      const rect = node => screenEffectRect(node.getBoundingClientRect());
      const main = root.querySelector('.codex-profile-main-grid');
      const equipment = root.querySelector('.codex-profile-portrait .entity-equipement');
      const columns = [...main.children].map(node => rect(node));
      return {
        order: [...main.children].map(node => node.className),
        title: root.querySelector('.codex-profile-summary-title').textContent,
        headings: [...main.children].map(node => node.querySelector('.codex-profile-panel-title').textContent),
        groups: [...main.querySelectorAll('.codex-profile-signature-panel')].map(node => ({
          category: node.dataset.category, count: node.querySelectorAll('.codex-profile-umbra-stat').length,
        })),
        battle: [...main.querySelectorAll('.codex-profile-panel--battle .codex-profile-battle-stat')]
          .map(node => ({ key: node.dataset.stat, value: Number(node.querySelector('.entite-stat').textContent.replace(/\s/g, '')) })),
        columns,
        portrait: rect(root.querySelector('.codex-scan-image-container')),
        slots: [...equipment.children].map(node => rect(node)),
        history: root.querySelector('.codex-profile-history').textContent,
        progression: root.querySelector('.codex-profile-progression').textContent,
        leftHP: root.querySelectorAll('.codex-profile-resources .HP-profile-stat').length,
        centralHP: main.querySelectorAll('.HP-profile-stat').length,
        battleRegen: root.querySelectorAll('.codex-profile-resources [data-stat="hpBattleRegen"]').length,
        dailyRegen: Number(root.querySelector('.dayHpRegen-profile-stat .entite-stat').textContent.replace(/[^\d,.-]/g, '').replace(',', '.')),
        expectedDailyRegen: getSafe(loadFromLocalStorage('selectedArmyA')[0], 'dayHpRegen', 0),
        vitalColumns: getComputedStyle(root.querySelector('.codex-profile-vitals')).gridTemplateColumns.split(' ').length,
        overflow: [...root.querySelectorAll('.codex-profile-main-grid, .codex-profile-resources, .codex-profile-portrait')]
          .some(node => node.scrollWidth > node.clientWidth + 1),
      };
    });
    assert.ok(profile.order[0].includes('essential') && profile.order[1].includes('signature') && profile.order[2].includes('battle'), 'Profile follows essential / Umbras / combat order');
    assert.ok(profile.columns[0].right <= profile.columns[1].left && profile.columns[1].right <= profile.columns[2].left, 'Three profile blocks stay side by side');
    assert.ok(profile.slots.every(slot => slot.right <= profile.portrait.left + 1 || slot.left >= profile.portrait.right - 1), 'Equipment surrounds the portrait without covering it');
    assert.equal(profile.leftHP, 1);
    assert.equal(profile.centralHP, 0, 'Consumables only appear in the sidebar');
    assert.equal(profile.battleRegen, 0, 'Profile does not show combat regeneration');
    assert.equal(profile.dailyRegen, profile.expectedDailyRegen, 'Daily regeneration uses the game calculation');
    assert.equal(profile.vitalColumns, 2, 'Resources share the available width');
    assert.match(profile.history, /Jours possédés.*Combats menés.*Rôle principal en combat/);
    assert.match(profile.progression, /Éveil.*Poids.*XP possédée/);
    assert.equal(profile.overflow, false, 'Compact profile has no horizontal overflow');
    assert.match(profile.title, /Caractéristiques résumées/);
    assert.match(profile.headings[0], /Caractéristiques.*\(\+\)/);
    assert.match(profile.headings[1], /Umbras.*\(\+\).*3 max/);
    assert.match(profile.headings[2], /Caractéristiques de combat.*\(\+\)/);
    assert.ok(profile.columns.every(rect => Math.abs(rect.width - profile.columns[0].width) < 2), 'Summary columns share equal width');
    assert.ok(profile.groups.every(group => group.count <= 3), 'At most three Umbras per type');
    assert.equal(new Set(profile.groups.map(group => group.category)).size, profile.groups.length, 'A type only appears once');
    assert.deepEqual(profile.battle, [
      { key: 'deaths', value: 7 }, { key: 'overkills', value: 13 }, { key: 'extraLivesUsed', value: 17 },
      { key: 'totalHeal', value: 700 }, { key: 'damageReceived', value: 900 }, { key: 'totalDamage', value: 1100 },
    ], 'Deaths remain first, followed by the five largest totals in ascending order, excluding battles fought');
    const variants = await page.evaluate(async () => {
      const { createCodexProfileSummary } = await import('/js/ui/codex/profile.js');
      const host = document.querySelector('.section-profil');
      return [{}, { physicalDamagePlus: 5 }, { vigueur: 6 }].map(extra => {
        const values = { strength: 10, physicalDamage: 25, ...extra };
        const entity = { id: 987131, name: 'Profile audit', type: 'sbire', side: 'A', awakening: 1,
          level: { current: 1, max: 250 }, attacks: ['autoAttack'], baseStats: { HP: 100, ...values },
          stats: structuredClone(values), stuff: {} };
        const summary = createCodexProfileSummary(entity);
        host.appendChild(summary);
        const label = summary.querySelector('.physicalDamage-profile-stat .stat-name [data-stat-state]')
          || summary.querySelector('.physicalDamage-profile-stat .stat-name');
        const value = summary.querySelector('.physicalDamage-profile-stat .entite-stat [data-stat-state]')
          || summary.querySelector('.physicalDamage-profile-stat .entite-stat');
        const result = { label: label.textContent, state: label.dataset.statState || 'normal',
          valueState: value.dataset.statState || 'normal', color: getComputedStyle(label).color,
          gradient: getComputedStyle(label).backgroundImage };
        summary.remove();
        return result;
      });
    });
    assert.deepEqual(variants.map(row => row.state), ['normal', '+', 'X']);
    assert.deepEqual(variants.map(row => row.valueState), ['normal', '+', 'X']);
    assert.match(variants[1].label, / \+$/);
    assert.match(variants[2].label, / X$/);
    assert.notEqual(variants[1].color, variants[0].color, 'Plus uses its stat color');
    assert.match(variants[2].gradient, /linear-gradient/, 'X uses the shared stat gradient');
    await page.screenshot({ path: resolve(output, `${name}-profile.png`) });
    assert.equal(await page.locator('.codex-profile-tabs').count(), 0, 'Resources have no redundant sidebar menu');
    const chooseInventoryTab = async mode => {
      if (!await page.locator('.codex-inventory').count()) {
        const main = page.locator('.codex-inner-menu:has(.codex-inventory-icon)');
        if (options.hasTouch) await main.tap(); else await main.click();
      }
      const tab = page.locator('.codex-inventory [data-inventory-tab="' + mode + '"]');
      if (options.hasTouch) await tab.tap(); else await tab.click();
      assert.ok(await page.locator('.codex-profile-resources').isVisible(), 'Resources remain visible beside Inventory');
    };
    await page.evaluate(() => {
      const root = document.querySelector('.section-profil');
      window.__profileSubmenuNodes = ['.codex-profile-portrait', '.codex-entite-HP']
        .map(selector => root.querySelector(selector));
    });
    const lifeFixture = await page.evaluate(async () => {
      const { loadFromLocalStorage, saveToLocalStorage } = await import('/js/storage/gameStorage.js');
      const { recomputeEntityStats } = await import('/js/entities/runtime.js');
      const { addFadedLife } = await import('/js/items/resourceStocks.js');
      const { updateBonusLifeCounters } = await import('/js/rendering/vitalFeedback.js');
      const army = loadFromLocalStorage('selectedArmyA');
      const original = structuredClone(army[0]);
      Object.assign(army[0].baseStats, { extraLife: 2, eternalLife: 1 });
      recomputeEntityStats(army[0], { equippedItems: [], persistEquipment: false, skipReverseArchetype: true });
      addFadedLife(army[0], 3);
      saveToLocalStorage('selectedArmyA', army);
      updateBonusLifeCounters(army[0]);
      return original;
    });
    for (const key of ['extraLife', 'fadedLife', 'eternalLife']) {
      assert.equal(await page.locator(`.codex-profile-resources .${key}-profile-stat`).count(), 1,
        `${key}: owned lives appear in profile resources`);
    }
    const lives = page.locator('.codex-profile-resources');
    const availableLives = Number.parseInt(await lives.locator('.extraLife-profile-stat .entite-stat').textContent(), 10);
    assert.equal(await lives.evaluate(node => node.scrollWidth > node.clientWidth + 1), false);
    await page.screenshot({ path: resolve(output, name + '-profile-lives.png') });
    await page.evaluate(async () => {
      const { loadFromLocalStorage, saveToLocalStorage } = await import('/js/storage/gameStorage.js');
      const { consumeFadedLife, consumeRechargeableLife } = await import('/js/items/resourceStocks.js');
      const { updateBonusLifeCounters } = await import('/js/rendering/vitalFeedback.js');
      const army = loadFromLocalStorage('selectedArmyA');
      consumeFadedLife(army[0]); consumeRechargeableLife(army[0], 'extraLife');
      saveToLocalStorage('selectedArmyA', army); updateBonusLifeCounters(army[0]);
    });
    assert.equal((await lives.locator('.fadedLife-profile-stat .entite-stat').textContent()).trim(), '2',
      'Faded life consumption refreshes the resources');
    assert.equal(Number.parseInt(await lives.locator('.extraLife-profile-stat .entite-stat').textContent(), 10), Math.max(0, availableLives - 1),
      'Consumed rechargeable lives update the available total');
    const lifeCounters = await lives.locator('.extraLife-profile-stat, .fadedLife-profile-stat, .eternalLife-profile-stat').allTextContents();
    await page.evaluate(async () => {
      const { loadFromLocalStorage } = await import('/js/storage/gameStorage.js');
      const { updateBonusLifeCounters } = await import('/js/rendering/vitalFeedback.js');
      const entity = loadFromLocalStorage('selectedArmyA')[0];
      updateBonusLifeCounters({ id: entity.id, stats: entity.stats });
    });
    assert.deepEqual(await lives.locator('.extraLife-profile-stat, .fadedLife-profile-stat, .eternalLife-profile-stat').allTextContents(), lifeCounters,
      'Partial stat updates preserve the life counters');
    await page.evaluate(async original => {
      const { loadFromLocalStorage, saveToLocalStorage } = await import('/js/storage/gameStorage.js');
      const { refreshCodexUmbraPanel } = await import('/js/ui/codex/stats.js');
      const army = loadFromLocalStorage('selectedArmyA');
      army[0] = structuredClone(original);
      delete army[0].stats.extraLife; delete army[0].stats.eternalLife; delete army[0].stats.fadedLife;
      delete army[0].baseStats.extraLife; delete army[0].baseStats.eternalLife; delete army[0].baseStats.fadedLife;
      saveToLocalStorage('selectedArmyA', army); refreshCodexUmbraPanel(army[0]);
    }, lifeFixture);
    assert.equal(await lives.locator('.extraLife-profile-stat, .fadedLife-profile-stat, .eternalLife-profile-stat').count(), 0,
      'Removing all lives removes their resource rows');
    await page.evaluate(async original => {
      const { loadFromLocalStorage, saveToLocalStorage } = await import('/js/storage/gameStorage.js');
      const { refreshCodexUmbraPanel } = await import('/js/ui/codex/stats.js');
      const army = loadFromLocalStorage('selectedArmyA'); army[0] = original;
      saveToLocalStorage('selectedArmyA', army); refreshCodexUmbraPanel(original);
    }, lifeFixture);
    await chooseInventoryTab('equipment');
    assert.ok(await page.locator('.codex-inventory .empty-msg').isVisible());
    await chooseInventoryTab('objects');
    assert.ok(await page.locator('.codex-inventory .empty-msg').isVisible());
    const items = await page.evaluate(async () => {
      const { acquireItem } = await import('/js/items/itemManager.js');
      const { ItemDetails } = await import('/js/data/itemList.js');
      const { saveToLocalStorage, loadFromLocalStorage } = await import('/js/storage/gameStorage.js');
      const army = loadFromLocalStorage('selectedArmyA');
      army[0].stats.HP.current = 10;
      saveToLocalStorage('selectedArmyA', army);
      return Object.fromEntries(['ProtectionRing', 'MinorhealingPot'].map(key =>
        [key, acquireItem(ItemDetails.find(item => item.functionName === key), 'profile-submenu-test').itemId]));
    });
    const inventory = page.locator('.codex-inventory .inventory-content');
    await inventory.locator(`[data-item-id="${items.MinorhealingPot}"]`).waitFor();
    assert.equal(await inventory.locator('.stuff').count(), 0, 'Consumables exclude equipment');
    assert.equal(await inventory.locator('.inventory-item').count(), 1, 'Acquisition refreshes the open inventory');
    await page.screenshot({ path: resolve(output, `${name}-profile-consumables.png`) });
    await chooseInventoryTab('equipment');
    assert.equal(await inventory.locator('.consumable').count(), 0, 'Equipment excludes consumables');
    await page.screenshot({ path: resolve(output, `${name}-profile-stuff.png`) });
    assert.ok(await page.evaluate(() => window.__profileSubmenuNodes.every(node => node?.isConnected)),
      'Tab changes retain portrait, equipment slots and gauge nodes');
    assert.equal(await page.locator('.codex-profile-submenu').evaluate(node => node.scrollWidth > node.clientWidth + 1), false,
      'Resources fit the sidebar');
    await inventory.locator('[data-item-id="' + items.ProtectionRing + '"] img').dragTo(page.locator('.codex-profile-portrait .stuff-slot').first());
    await page.waitForFunction(() => document.querySelector('.codex-profile-portrait .stuff-slot img'));
    assert.equal(await inventory.locator('.stuff').count(), 0, 'Equipping removes the item from the open inventory');
    assert.equal(await page.locator('.codex-inventory').getAttribute('data-inventory-tab'), 'equipment', 'Equipping keeps the current tab');
    assert.equal(await page.locator('.codex-scan-image-container .combat-popup-flight .stat-gain-feedback [data-stat-gain="physicalResistance"]').getAttribute('data-amount'), '5',
      'Equipment gains use the combat popup renderer on the large portrait');
    assert.equal(await page.locator('.stat-gain-feedback--global').count(), 0,
      'An open portrait receives equipment gains without a global fallback');
    assert.equal(await page.locator('.codex-entity-sprite-container .stat-gain-feedback').count(), 0,
      'The army menu never receives equipment gain pictograms');
    const equipped = await page.locator('.codex-profile-portrait .stuff-slot img').evaluate(async image => {
      await image.decode();
      const { screenEffectRect } = await import('/js/ui/viewport.js');
      return { item: screenEffectRect(image.getBoundingClientRect()),
        slot: screenEffectRect(image.closest('.stuff-slot').getBoundingClientRect()) };
    });
    assert.ok(Math.abs((equipped.item.left + equipped.item.right) - (equipped.slot.left + equipped.slot.right)) < 1
      && Math.abs((equipped.item.top + equipped.item.bottom) - (equipped.slot.top + equipped.slot.bottom)) < 1,
    'Equipped sprites stay centered on both axes');
    assert.ok(equipped.item.width < equipped.slot.width && equipped.item.height < equipped.slot.height,
      'Equipped sprites fit inside their hexagons');
    await page.screenshot({ path: resolve(output, `${name}-profile-equipped.png`) });
    await page.locator('.codex-profile-portrait .stuff-slot img').dblclick();
    await inventory.locator('.stuff').waitFor();
    assert.equal(await page.locator('.codex-profile-portrait .stuff-slot img').count(), 0, 'Unequipping restores the inventory item');
    await chooseInventoryTab('objects');
    await inventory.locator('[data-item-id="' + items.MinorhealingPot + '"] img').dragTo(page.locator('.codex-scan-image[data-dropable="true"]'));
    await inventory.locator('.consumable').waitFor({ state: 'detached' });
    assert.ok(await inventory.locator('.empty-msg').isVisible());
    const healedHP = await page.evaluate(async () =>
      (await import('/js/storage/gameStorage.js')).loadFromLocalStorage('selectedArmyA')[0].stats.HP.current);
    assert.ok(healedHP > 10, 'Consumable use applies to this entity and refreshes the open list');
    const healingFeedback = await page.evaluate(async () => {
      const { screenEffectRect } = await import('/js/ui/viewport.js');
      const { loadFromLocalStorage } = await import('/js/storage/gameStorage.js');
      const entity = loadFromLocalStorage('selectedArmyA')[0];
      return [`codex-image_${entity.id}`, `codex-entity-sprite-container_${entity.id}`].map(id => {
        const host = document.getElementById(id);
        const sprite = host.querySelector('.codex-scan-image, .codex-entity-sprite');
        const anchor = host.querySelector('.codex-feedback-anchor');
        const rect = screenEffectRect(sprite.getBoundingClientRect());
        const point = screenEffectRect(anchor.getBoundingClientRect());
        return { label: anchor.querySelector('.codex-item-feedback--heal')?.textContent,
          centered: Math.abs(point.left - (rect.left + rect.width / 2)) < 3
            && Math.abs(point.top - (rect.top + rect.height / 2)) < 3,
          vfx: !!anchor.querySelector('[data-codex-vfx="heal"]') };
      });
    });
    assert.ok(healingFeedback.every(effect => effect.label === `+${healedHP - 10} HP` && effect.centered && effect.vfx),
      `The actual heal amount and VFX target both sprites precisely: ${JSON.stringify(healingFeedback)}`);
    await page.screenshot({ path: resolve(output, `${name}-item-healing.png`) });
    const itemImpacts = await page.evaluate(async () => {
      const { loadFromLocalStorage } = await import('/js/storage/gameStorage.js');
      const { itemApplyEffect, calculateItemDamages } = await import('/js/items/itemEffectMecanics.js');
      const { createEntityCodex } = await import('/js/ui/codex/index.js');
      const entity = loadFromLocalStorage('selectedArmyA')[0];
      const hpBefore = entity.stats.HP.current;
      const expectedDamage = calculateItemDamages(entity, { effectName: 'itemDamage' }, { piercingDamage: 1 });
      const miniature = document.getElementById(`codex-entity-sprite-container_${entity.id}`);
      const other = { ...entity, id: entity.id + 1000000 };
      createEntityCodex(other, miniature.closest('.codex-entity-list').parentElement);
      const applied = [];
      for (let i = 0; i < 2; i++) applied.push((await itemApplyEffect(entity, 'itemDamage', { piercingDamage: 1 })).ok);
      const views = [`codex-image_${entity.id}`, `codex-entity-sprite-container_${entity.id}`].map(id => {
        const host = document.getElementById(id), sprite = host.querySelector('.codex-scan-image, .codex-entity-sprite');
        const frames = sprite.getAnimations().flatMap(animation => animation.effect.getKeyframes());
        return { labels: [...host.querySelectorAll('.codex-item-feedback.physicalDamage')].map(node => node.textContent),
          vfx: !!host.querySelector('[data-codex-vfx="damage"]'),
          shake: frames.some(frame => frame.rotate === '2deg'), tint: frames.some(frame => frame.filter?.includes('sepia')) };
      });
      const untouched = !document.getElementById(`codex-entity-sprite-container_${other.id}`).querySelector('.codex-feedback-anchor');
      document.getElementById(`CodexEntityList_${other.id}`).remove();
      const lost = hpBefore - entity.stats.HP.current;
      await itemApplyEffect(entity, 'itemHeal', { HealAmount: lost });
      return { applied, views, untouched, lost, expectedDamage };
    });
    assert.deepEqual(itemImpacts.applied, [true, true]);
    assert.ok(Math.abs(itemImpacts.lost - itemImpacts.expectedDamage * 2) < 1e-8, 'Two identical item impacts both apply their real damage');
    assert.ok(itemImpacts.untouched, 'A neighboring army entity receives no effect');
    assert.ok(itemImpacts.views.every(view => view.labels.join(',') === Array(2).fill(`−${Math.round(itemImpacts.expectedDamage)}`).join(',') && view.vfx && view.shake && view.tint),
      `Damage popups, blood, shake and tint appear on both target sprites: ${JSON.stringify(itemImpacts)}`);
    await page.screenshot({ path: resolve(output, `${name}-item-impacts.png`) });
    if (name === 'desktop') {
      const paused = await page.evaluate(async () => {
        const { freezeCombatClock, resumeCombatClock } = await import('/js/combat/clock.js');
        const { showCodexItemFeedback } = await import('/js/rendering/codexFeedback.js');
        const { loadFromLocalStorage } = await import('/js/storage/gameStorage.js');
        freezeCombatClock();
        try {
          showCodexItemFeedback(loadFromLocalStorage('selectedArmyA')[0], { kind: 'heal', amount: 1 });
          await new Promise(resolve => globalThis.setTimeout(resolve, 2100));
          return document.querySelectorAll('.codex-feedback-anchor .combat-popup-flight').length;
        } finally { resumeCombatClock(); }
      });
      assert.equal(paused, 0, 'Codex popups expire on UI time while combat is paused');
    }
    const profileTab = page.locator('.codex-inner-menu:has(.codex-profil)');
    if (options.hasTouch) await profileTab.tap(); else await profileTab.click();
    assert.ok(await page.locator('.codex-profile-resources').isVisible());
    assert.match(await page.locator('.codex-profile-resources .HP-profile-stat .entite-stat').textContent(), new RegExp(String(healedHP)),
      'Returning to Profile displays the updated resources');
    for (const mode of ['umbra', 'stat', 'combat', 'umbra']) {
      const link = page.locator(`.section-profil [data-profile-destination="${mode}"]`);
      if (options.hasTouch) await link.tap(); else await link.click();
      await page.waitForFunction(mode => document.querySelector('.codex-entity-scan')?.dataset.navigationRestoring === 'false'
        && document.querySelector(`.section-content .codex-substat-toggle [data-mode="${mode}"].active`), mode);
      const section = mode === 'combat' ? 'section-informations' : 'section-stats';
      assert.equal(await page.locator(`.codex-entity-scan.${section}`).count(), 1, 'Summary shortcut opens the correct section and subtab');
      if (mode === 'stat') assert.equal(await page.locator('.codex-stat-group-toggle').first()
        .evaluate(node => getComputedStyle(node).fontSize), '8px');
      const back = page.locator('.codex-inner-menu:has(.codex-profil)');
      if (options.hasTouch) await back.tap(); else await back.click();
      await page.locator('.section-profil .codex-profile-history').waitFor();
    }
    const equipmentLayouts = await page.evaluate(async () => {
      const { createCodexEntityView } = await import('/js/ui/codex/profile.js');
      const { loadFromLocalStorage } = await import('/js/storage/gameStorage.js');
      const { screenEffectRect } = await import('/js/ui/viewport.js');
      const root = document.querySelector('.codex-entity-scan.section-profil');
      const source = loadFromLocalStorage('selectedArmyA')[0];
      return [1, 2, 4, 6, 8, 10, 11, 12, 18, 19].map(count => {
        const entity = { ...source, stuff: Object.fromEntries(Array.from({ length: count }, (_, i) => [`slot${i + 1}`, []])) };
        root.querySelector('.codex-entity-view').replaceWith(createCodexEntityView(entity));
        const portrait = screenEffectRect(root.querySelector('.codex-scan-image-container').getBoundingClientRect());
        const area = screenEffectRect(root.querySelector('.codex-profile-portrait .entity-equipement').getBoundingClientRect());
        const hp = screenEffectRect(root.querySelector('.codex-entite-HP').getBoundingClientRect());
        const slots = [...root.querySelectorAll('.codex-profile-portrait .stuff-slot')].map(node => ({
          side: node.dataset.profileSide,
          column: Number(node.style.getPropertyValue('--profile-slot-column')),
          rect: screenEffectRect(node.getBoundingClientRect()),
        }));
        return { count, slots, portrait, area, hp };
      });
    });
    for (const { count, slots, portrait, area, hp } of equipmentLayouts) {
      assert.equal(slots.length, count);
      assert.ok(slots.every(({ rect }) => rect.right <= portrait.left + 1 || rect.left >= portrait.right - 1), `${count} slots leave the portrait clear`);
      assert.ok(Math.abs(portrait.width - equipmentLayouts[0].portrait.width) < 1, 'Slot count never compresses the entity');
      assert.ok(Math.abs(area.height - equipmentLayouts[0].area.height) < 1, 'Equipment columns keep their full height');
      assert.ok(hp.top >= area.bottom && hp.top - area.bottom < 32, 'Equipment columns extend down to the life gauge');
      if (count <= 10) assert.ok(Math.abs(slots[0].rect.width - 64) < 1, 'Slots stay large up to five per column');
      else assert.ok(Math.abs(slots[0].rect.width - 56) < 1, 'Crowded equipment uses four columns with larger 56px slots');
      for (const side of ['left', 'right']) {
        const sideSlots = slots.filter(slot => slot.side === side);
        if (!sideSlots.length) continue;
        assert.equal(new Set(sideSlots.map(slot => slot.column)).size, count > 10 ? 2 : 1,
          'More than ten slots open a second column on both sides');
        for (const columnIndex of count > 10 ? [0, 1] : [0]) {
          const column = sideSlots.filter(slot => slot.column === columnIndex).map(slot => slot.rect).sort((a, b) => a.top - b.top);
          if (!column.length) continue;
          assert.ok(column.every(rect => Math.abs(rect.left - column[0].left) < 1), 'Slots stay aligned in their column');
          const edge = side === 'left' ? column[0].left - area.left : area.right - column[0].right;
          if (columnIndex === 0) assert.ok(edge >= -0.1 && edge < 24, `${name}, ${count} slots, ${side}: outer column inset ${edge} stays near the edge`);
          for (let i = 1; i < column.length; i++) assert.ok(column[i].top - column[i - 1].bottom >= 5, 'Hexagons remain separated');
          if (column.length === 1) assert.ok(Math.abs((column[0].top + column[0].bottom) - (area.top + area.bottom)) < 1, 'A lone slot is centered vertically');
          else assert.ok(Math.abs(column[0].top - area.top) < 1 && Math.abs(column.at(-1).bottom - area.bottom) < 1,
            'Multiple slots fill the entire column height');
        }
        for (const slot of sideSlots) for (const other of sideSlots) {
          if (slot === other) continue;
          assert.ok(slot.rect.right <= other.rect.left + 1 || slot.rect.left >= other.rect.right - 1
            || slot.rect.bottom <= other.rect.top + 1 || slot.rect.top >= other.rect.bottom - 1,
          'Neighboring equipment slots never overlap');
        }
      }
    }
    await page.screenshot({ path: resolve(output, `${name}-profile-four-columns.png`) });
    await page.locator('.section-profil .codex-attack-detail-link').first().click();
    await page.locator('.codex-entity-scan.section-attaques').waitFor();
    await page.reload({ waitUntil: 'load' });
    assert.equal(await page.locator('.entitylootContainer').count(), 0);
    const version = page.locator('#game-version');
    await version.waitFor({ state: 'visible' });
    assert.ok((await version.textContent()).includes(JSON.parse(await readFile('package.json', 'utf8')).gameVersion));
    assert.deepEqual(errors, [], `${name}: browser errors`);
    await context.close();
  }
  await writeFile(resolve(output, 'report.json'), JSON.stringify(reports, null, 2));
  console.log('PASS: hover zoom, progressive reveal/hide, larger portraits, hexagonal equipment slots, four viewports, reduced motion, touch/keyboard selection and reload.');
} finally {
  await browser.close();
  await new Promise(done => server.close(done));
}
