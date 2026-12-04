import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { chromium } from 'playwright';
import { dismissStarterForFixture } from './browser-test-fixture.mjs';

const root = resolve('docs');
const release = JSON.parse(await readFile('package.json', 'utf8'));
const output = resolve(`outputs/stat-panel-helpers-${new Date().toISOString().replace(/[:.]/g, '-')}`);
await mkdir(output, { recursive: true });
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  if (!file.startsWith(root + sep)) return res.writeHead(403).end();
  try {
    res.setHeader('Content-Type', ({ '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml' })[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
let browser;
const checks = [], errors = [];
try {
  browser = await chromium.launch({ channel: 'msedge', headless: true });
  let page;
  const setup = async () => {
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  await dismissStarterForFixture(page);
  await page.waitForFunction(version => document.querySelector('#game-version')?.textContent.includes(version), release.gameVersion);
  assert.ok(await page.locator('#game-version').isVisible(), 'Current version is visible after loading');
  await page.evaluate(async () => {
    const E = await import('/js/entities/runtime.js'), G = await import('/js/storage/gameStorage.js');
    const C = await import('/js/ui/codex/index.js'), H = await import('/js/ui/statistics/helpers.js');
    const D = await import('/js/ui/statistics/details.js'), { stats } = await import('/js/data/statsData.js');
    const F = await import('/js/data/helpers.js');
    for (const [value, expected] of [[12, '12'], [12.3, '12.3'], [12.345, '12.35'], [1.005, '1.01'],
      [-12.345, '-12.35'], [-0.0001, '0'], [1e-7, '0'], [1e22, '10000000000000000000000'], [NaN, '0'], [Infinity, '0']]) {
      if (F.formatStatNumber(value) !== expected) throw Error(`Invalid display rounding: ${value}`);
    }
    if (F.formatStatText('+ 1,23456 % / 3.98765 HP') !== '+ 1,23 % / 3.99 HP') throw Error('Units or localized values changed');
    const description = F.renderAttackDescription({ attackDescription: '[{physicalRatio}*1000] {physicalRatio}' },
      { totalDamage: 0, details: { ratios: { physicalRatio: 1.23456789 }, powers: { physical: 1 }, powerSources: {} } }, {}, {}, expression => {
        if (expression !== '1.23456789*1000') throw Error('Display rounding changed formula inputs');
        return 1234.56789;
      });
    if (!description.includes('1234.57 1.23')) throw Error('Attack descriptions are not rounded after calculation');
    const umbras = stats.filter(stat => stat.nature === 'umbra');
    const entity = { id: 996712, name: 'Caractéristiques', type: 'sbire', side: 'A', awakening: 3,
      level: { current: 30, max: 250 }, attacks: ['autoAttack'], stuff: {},
      baseStats: { HP: 1000, will: 30, strength: 50, intelligence: 50, agility: 25, physicalDamage: 30,
        magicalDamage: 25, physicalDamagePlus: 10, armor: 20, criticalChance: 7,
        ...Object.fromEntries(umbras.map(stat => [stat.key, 50])) } };
    E.recomputeEntityStats(entity, { equippedItems: [], persistEquipment: false, skipReverseArchetype: true });
    E.entites.splice(0, E.entites.length, entity);
    G.saveToLocalStorage('equippedItems', []); G.saveToLocalStorage('selectedArmyA', [entity]);
    window.levelRunning = 'worldmap';
    const host = document.createElement('main');
    host.className = 'menu-map-container';
    host.style.cssText = 'position:fixed;inset:0;background:#240000;overflow:auto';
    document.getElementById('game-shell').append(host);
    window.statPanelAudit = { entity, E, C, G, H, D, F, host, umbraKeys: umbras.map(stat => stat.key), rebuild() {
      H.closeOpenHelpers(); host.replaceChildren();
      C.createCodexEntityScan(entity, host, `codex-entity_${entity.id}`);
      host.querySelector('.codex-inner-menu:has(.codex-stat)').click();
      host.querySelector('.section-content.stats [data-mode="stat"]').click();
    } };
    window.statPanelAudit.rebuild();
  });
  };
  for (const [width, height] of [[1440, 1000], [390, 844]]) {
    page = await browser.newPage({ viewport: { width, height }, hasTouch: width === 390, isMobile: width === 390 });
    page.on('pageerror', error => errors.push(error.message));
    await setup();
    await page.waitForFunction(rotated => document.getElementById('game-shell')?.dataset.rotated === String(rotated), width === 390);
    for (const admin of [false, true]) {
      const results = await page.evaluate(admin => {
        const { entity, G, H, D, F, host } = window.statPanelAudit;
        G.setAdminMode(admin); window.statPanelAudit.rebuild();
        const before = JSON.stringify(entity);
        const results = [];
        // The summary's pictograms open immediately and preserve contribution details.
        for (const stat of ['HP', 'armor', 'dayHpRegen', 'speed']) {
          H.closeOpenHelpers();
          const row = host.querySelector(`.codex-profile-vitals .codex-profile-battle-stat[data-stat="${stat}"]`);
          if (!row) throw Error(`Missing profile resource ${stat}`);
          row.querySelector('.picto-stat').dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
          const helper = document.querySelector(`.stat-hover:not([data-helper-closing])[data-stat="${stat}"]`);
          const sources = [...(helper?.querySelectorAll('[data-helper-source]') || [])];
          if (!sources.length) throw Error(`${stat}: profile helper lost its sources`);
          if (stat === 'HP' && !['fixed', 'umbra'].every(category => sources.some(node => node.dataset.helperSource === category))) {
            throw Error('HP profile helper must include both Base and Umbra');
          }
          for (const source of sources) {
            if (!source.querySelector('template[data-helper-source-detail]')?.content.textContent.trim()) {
              throw Error(`${stat}: source has no readable detail`);
            }
          }
        }
        H.closeOpenHelpers();
        for (const section of host.querySelectorAll('.stat-section-codex')) {
          let group;
          for (const child of section.children) {
            if (child.classList.contains('titre')) {
              group = child.dataset.statGroup;
              if (!group || child.nextElementSibling?.dataset.statGroup !== group
                || !child.nextElementSibling?.classList.contains('stat-container')) throw Error('Empty or missing category');
            } else if (child.classList.contains('stat-container') && (!group || child.dataset.statGroup !== group || group === 'other')) {
              throw Error('Unclassified statistic: ' + child.dataset.stat);
            }
          }
        }
        const attackTitles = [...host.querySelectorAll('.stat-section-codex.attack > .titre .stat-type')].slice(0, 3).map(node => node.textContent);
        if (attackTitles.join('|') !== 'Attaques physiques :|Attaques perçantes :|Attaques magiques :') throw Error('Attack categories are missing or out of order');
        for (const label of ['Défense physique :', 'Défense magique :']) {
          if (![...host.querySelectorAll('.stat-section-codex.defence > .titre .stat-type')].some(node => node.textContent === label)) throw Error('Missing ' + label);
        }
        const attributes = host.querySelector('.codex-attack-stat-block > .entity-stats-section.attributs');
        if (attributes?.getClientRects().length) throw Error('Attributes belong in the Umbra tab, not Characteristics');
        const rows = [...host.querySelectorAll('.codex-attack-stat-block .stat-section-codex .stat-container')];
        for (const row of rows) {
          if (row.dataset.statEffect) {
            const original = D.calculateStatsDisplay(row.dataset.stat, H.getBoundHelperEntity(row));
            const selected = F.selectStatisticHelper(original, row.dataset.statEffect);
            if (selected.umbraPresentation !== null) throw Error(`${row.dataset.statEffect}: full Umbra presentation retained`);
            if (window.statPanelAudit.umbraKeys.includes(row.dataset.stat) && !original.umbraPresentation) throw Error('Selection modified the original Umbra');
          }
          H.closeOpenHelpers();
          row.scrollIntoView({ block: 'center' });
          row.click();
          const card = document.querySelector('.stat-hover[data-umbra-pinned="true"]:not([data-helper-closing])');
          const value = card?.querySelector('[data-autonomous-calculation]');
          if (row.dataset.statEffect && value) value.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
          const detail = document.querySelector('[data-umbra-detail]:not([data-helper-closing])');
          results.push({ stat: row.dataset.stat, effect: row.dataset.statEffect,
            label: H.readStatLabel(row), value: row.querySelector('.entite-stat')?.textContent,
            header: card?.querySelector('.umbra-description')?.textContent,
            body: card?.querySelector('.stat-hover-body')?.textContent,
            umbra: Boolean(card?.matches('.umbra-helper-card') || card?.querySelector('[data-umbra-layout="card"]')),
            models: Object.keys(card?._umbraCalculations || {}),
            descriptions: card?.querySelectorAll('.helper-player-description').length,
            detailHeader: detail?.querySelector('.umbra-description')?.textContent,
            detailBody: detail?.querySelector('.stat-hover-body')?.textContent,
            umbraLinks: [...(card?.querySelectorAll('[data-helper-picto-stat], [data-helper-stat-value]') || [])]
              .filter(node => window.statPanelAudit.umbraKeys.includes(node.dataset.helperPictoStat || node.dataset.helperStatValue)).length,
          });
        }
        if (JSON.stringify(entity) !== before) throw Error('Helpers modified the entity');
        return results;
      }, admin);
      checks.push({ width, admin, results });
      await writeFile(resolve(output, 'report.json'), JSON.stringify({ checks, errors }, null, 2));
      if (process.argv.includes('--audit')) continue;
      assert.ok(results.length >= 50, 'Exercise all populated attack, defence and utility rows');
      for (const row of results) {
        const label = `${width}/${admin ? 'admin' : 'player'}/${row.stat}/${row.effect || ''}`;
        assert.ok(row.header && row.body, `${label}: a helper opens`);
        assert.equal(row.umbra, false, `${label}: no Umbra card in the Stats panel`);
        assert.equal(row.umbraLinks, 0, `${label}: no nested Umbra helper link`);
        assert.doesNotMatch(row.header, /^Umbra\b/, label);
        assert.ok(row.body.length > row.label.length + 15, `${label}: explains the statistic`);
        assert.doesNotMatch(row.body, /undefined|NaN|\[object Object\]/, label);
        for (const text of [row.value, row.body, row.detailBody]) assert.doesNotMatch(text || '', /\d+[.,]\d{3,}/, `${label}: at most two displayed decimals`);
        if (row.effect) {
          assert.match(row.header, /^Caractéristique :/, label);
          assert.deepEqual(row.models, [row.effect], `${label}: only the selected effect`);
          assert.ok(row.detailHeader && row.detailBody, `${label}: number detail is available`);
          assert.doesNotMatch(row.detailHeader, /^Umbra\b/, `${label}: number detail stays statistical`);
          if (!admin) assert.match(row.detailHeader, /^Caractéristique :/, label);
        }
      }
      await page.evaluate(() => {
        const { H, host } = window.statPanelAudit;
        H.closeOpenHelpers();
        host.querySelector('.stat-section-codex.attack > .titre').scrollIntoView({ block: 'start' });
      });
      await page.screenshot({ path: resolve(output, `categories-${width}-${admin ? 'admin' : 'player'}.png`) });
      await page.evaluate(() => {
        const { H, host } = window.statPanelAudit;
        H.closeOpenHelpers();
        host.querySelector('[data-stat-effect="ambidextryDamageBonus"]').scrollIntoView({ block: 'center' });
      });
      await page.locator('.stat-container[data-stat-effect="ambidextryDamageBonus"]').first().click();
      const card = page.locator('.stat-hover[data-umbra-pinned="true"]:not([data-helper-closing])');
      await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('.stat-hover[data-umbra-pinned="true"]:not([data-helper-closing])')).opacity) > .99);
      const bounds = await card.boundingBox();
      assert.ok(bounds.x >= -1 && bounds.y >= -1 && bounds.x + bounds.width <= width + 1 && bounds.y + bounds.height <= height + 1, 'Helper stays within the visible viewport');
      await page.screenshot({ path: resolve(output, `statistics-${width}-${admin ? 'admin' : 'player'}.png`) });
      const expected = await page.evaluate(() => {
        const { H, D, host } = window.statPanelAudit;
        const row = host.querySelector('[data-stat-effect="ambidextryDamageBonus"]');
        const entity = H.getBoundHelperEntity(row);
        window.statPanelAudit.previewEntity = entity;
        window.statPanelAudit.savedPreview = entity.modifierStats.preview;
        entity.modifierStats.preview = { total: { ...entity.stats, agility: 90 } };
        const value = D.calculateStatsDisplay('ambidextry', entity).umbraHelperCalculations.ambidextryDamageBonus.value;
        window.dispatchEvent(new Event('selectedArmyAUpdated'));
        return value;
      });
      await page.waitForFunction(value => document.querySelector('.stat-hover[data-umbra-pinned="true"]:not([data-helper-closing])')?._umbraCalculations?.ambidextryDamageBonus?.value === value, expected);
      assert.equal(await card.locator('[data-umbra-layout="card"]').count(), 0, 'Live preview keeps the selected statistic helper');
      await page.evaluate(() => {
        const { H, host } = window.statPanelAudit;
        window.statPanelAudit.previewEntity.modifierStats.preview = window.statPanelAudit.savedPreview;
        H.closeOpenHelpers(); host.querySelector('.section-content.stats [data-mode="umbra"]').click();
        host.querySelector('.codex-substat-panel--umbra [data-stat="ambidextry"]').click();
      });
      assert.equal(await page.locator('.umbra-helper-card [data-umbra-layout="card"]').count(), 1, 'Umbra tab retains its complete card');
    }
    await page.evaluate(() => {
      const { G } = window.statPanelAudit;
      G.setAdminMode(false);
      window.statPanelAudit.rebuild();
    });
    const info = page.locator('.codex-stat-groups-info');
    const groupButton = group => page.locator(`.titre[data-stat-group="${group}"] .codex-stat-group-toggle`);
    assert.equal(await info.getAttribute('aria-pressed'), 'true', 'First visit retains the complete Stats view');
    await info.click();
    const folded = await page.evaluate(() => {
      const { host, entity } = window.statPanelAudit;
      window.statPanelAudit.entityBeforeFolding = JSON.stringify(entity);
      return [...host.querySelectorAll('.stat-section-codex > .titre[data-stat-group]')].map(title => {
        const rows = [...title.parentElement.children].filter(row => row.classList.contains('stat-container') && row.dataset.statGroup === title.dataset.statGroup);
        const count = title.querySelector('.codex-stat-group-count');
        return { count: count.textContent, expected: `(${rows.length})`, countVisible: !count.hidden,
          hidden: rows.every(row => row.hidden && getComputedStyle(row).display === 'none') };
      });
    });
    for (const group of folded) {
      assert.equal(group.count, group.expected, 'Closed count equals real rows, including multiple effects of one Umbra');
      assert.ok(group.countVisible && group.hidden, 'The first global close hides every group and shows its count');
    }
    await groupButton('physical').click();
    await groupButton('attack-times').click();
    const openGroups = () => page.locator('.codex-stat-group-toggle[aria-expanded="true"]').evaluateAll(buttons => buttons.map(button => button.parentElement.dataset.statGroup));
    assert.deepEqual(await openGroups(), ['physical', 'attack-times']);
    await info.click();
    assert.equal((await openGroups()).length, folded.length, 'Global show opens all groups');
    await info.click();
    assert.deepEqual(await openGroups(), ['physical', 'attack-times'], 'Global restore preserves individual choices');
    await groupButton('physical').focus();
    await page.keyboard.press('Space');
    assert.deepEqual(await openGroups(), ['attack-times'], 'Group toggle supports keyboard activation');
    await info.focus();
    await page.keyboard.press('Enter');
    assert.equal((await openGroups()).length, folded.length, 'Global control supports keyboard activation');
    await page.keyboard.press('Enter');
    await page.evaluate(() => {
      const { entity, E, C, H, host } = window.statPanelAudit;
      if (JSON.stringify(entity) !== window.statPanelAudit.entityBeforeFolding) throw Error('Folding altered entity data');
      const other = { ...entity, id: 996714 };
      E.entites.push(other); H.closeOpenHelpers(); host.replaceChildren();
      C.createCodexEntityScan(other, host, `codex-entity_${other.id}`);
      host.querySelector('.codex-inner-menu:has(.codex-stat)').click();
      host.querySelector('.section-content.stats [data-mode="stat"]').click();
    });
    assert.equal(await info.getAttribute('aria-pressed'), 'true', 'Another entity has its own initial view');
    await info.click();
    await groupButton('physical').click();
    assert.deepEqual(await openGroups(), ['physical']);
    await page.evaluate(() => window.statPanelAudit.rebuild());
    assert.deepEqual(await openGroups(), ['attack-times'], 'Returning to the first entity restores its own settings');
    await page.screenshot({ path: resolve(output, `groups-personal-${width}.png`) });
    await info.click();
    await setup();
    assert.equal((await openGroups()).length, folded.length, 'All-visible mode survives a full page reload');
    await info.click();
    assert.deepEqual(await openGroups(), ['attack-times'], 'The personal layout also survives reload under all-visible mode');
    await setup();
    assert.deepEqual(await openGroups(), ['attack-times'], 'Personal mode survives a full page reload');
    for (const mode of ['personal', 'all']) {
      if (mode === 'all') await info.click();
      await info.dblclick();
      assert.deepEqual(await openGroups(), [], `Double-click in ${mode} mode closes every group`);
      assert.equal(await info.getAttribute('aria-pressed'), 'false');
      const saved = await page.evaluate(async () => {
        const P = await import('/js/storage/statisticPreferences.js');
        return { current: P.readCodexStatGroupPreferences(window.statPanelAudit.entity.id),
          other: P.readCodexStatGroupPreferences(996714) };
      });
      assert.deepEqual(saved.current, { showAll: false, openGroups: [] }, 'Reset clears the current entity selection');
      assert.deepEqual(saved.other, { showAll: false, openGroups: ['attack:physical'] }, 'Reset preserves other entity choices');
      await setup();
      assert.deepEqual(await openGroups(), [], 'Reset persists after reload');
      await groupButton('physical').click();
      await info.click();
      assert.equal((await openGroups()).length, folded.length, 'Global show after reset reveals all');
      await info.click();
      assert.deepEqual(await openGroups(), ['physical'], 'Global close retains only the manually opened physical category');
    }
    // Opening every category manually must still let the next (i) close all.
    const closedGroups = page.locator('.codex-stat-group-toggle[aria-expanded="false"]');
    while (await closedGroups.count()) await closedGroups.first().click();
    assert.equal((await openGroups()).length, folded.length);
    assert.equal(await info.getAttribute('aria-label'), 'Masquer toutes les caractéristiques');
    await info.click();
    assert.deepEqual(await openGroups(), [], 'Nothing masked means the global control closes all');
    await info.click();
    assert.equal((await openGroups()).length, folded.length, 'Without personal choices the control reveals all');
    await info.click();
    assert.deepEqual(await openGroups(), [], 'Without personal choices the control closes all again');
    if (width === 390) {
      await groupButton('physical').tap();
      await info.tap();
      await info.tap();
      assert.deepEqual(await openGroups(), [], 'A touch double-tap also clears the personal selection');
    }
    await page.evaluate(async () => {
      const { entity, E, C, H, host } = window.statPanelAudit;
      const P = await import('/js/ui/statistics/components.js');
      const probe = { id: 996713, name: 'Catégories dynamiques', type: 'sbire', side: 'A', awakening: 1,
        level: { current: 1, max: 50 }, attacks: ['autoAttack'], stuff: {}, baseStats: { HP: 100, physicalDamage: 10 } };
      const recompute = () => E.recomputeEntityStats(probe, { equippedItems: [], persistEquipment: false, skipReverseArchetype: true });
      recompute(); H.closeOpenHelpers(); host.replaceChildren();
      E.entites.splice(0, E.entites.length, probe);
      C.createCodexEntityScan(probe, host, `codex-entity_${probe.id}`);
      host.querySelector('.codex-inner-menu:has(.codex-stat)').click();
      host.querySelector('.section-content.stats [data-mode="stat"]').click();
      const attack = host.querySelector('.stat-section-codex.attack');
      const physical = attack.querySelector('.stat-container[data-stat="physicalDamage"]');
      if (attack.querySelector('.titre[data-stat-group="piercing"]')) throw Error('Empty piercing category');
      host.querySelector('.codex-stat-groups-info').click();
      for (const amount of [12, 0, 8]) {
        const old = structuredClone(probe.stats);
        probe.baseStats.piercingDamage = amount; recompute();
        P.syncDOMWithStats(old, probe.stats, probe.id, probe);
        const heading = attack.querySelector('.titre[data-stat-group="piercing"]');
        const row = attack.querySelector('.stat-container[data-stat="piercingDamage"]');
        if (Boolean(heading) !== Boolean(amount) || Boolean(row) !== Boolean(amount)) throw Error('Category does not follow acquired/removed statistic');
        if (row && (row.dataset.statGroup !== 'piercing' || row.previousElementSibling !== heading)) throw Error('New statistic placed in wrong category');
        if (row && (!row.hidden || heading.querySelector('.codex-stat-group-count').textContent !== '(1)')) throw Error('A new group ignored the closed preference');
        if (physical !== attack.querySelector('.stat-container[data-stat="physicalDamage"]')) throw Error('Unchanged rows rebuilt');
      }
      const physicalHeading = attack.querySelector('.titre[data-stat-group="physical"]');
      for (const amount of [7, 0, 5]) {
        const old = structuredClone(probe.stats);
        probe.baseStats.physicalPen = amount; recompute();
        P.syncDOMWithStats(old, probe.stats, probe.id, probe);
        const count = physicalHeading.querySelector('.codex-stat-group-count');
        if (count.textContent !== (amount ? '(2)' : '(1)')) throw Error('Folded count did not follow row insertion/removal');
        if (attack.querySelector('.stat-container[data-stat="physicalPen"]:not([hidden])')) throw Error('Inserted row escaped its closed group');
      }
      for (const amount of [12.34567, 45.67891]) {
        const old = structuredClone(probe.stats);
        probe.baseStats.physicalDamage = amount; recompute();
        const beforeDisplay = JSON.stringify(probe);
        P.syncDOMWithStats(old, probe.stats, probe.id, probe);
        const visible = physical.querySelector('.entite-stat').textContent;
        if (/\d+[.,]\d{3,}/.test(visible) || !visible.includes(String(Math.round(amount * 100) / 100))) throw Error('Live stat update lost display precision');
        if (JSON.stringify(probe) !== beforeDisplay) throw Error('Display rounding changed entity stats');
      }
      E.entites.splice(0, E.entites.length, entity);
    });
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log(`PASS ${checks.reduce((sum, check) => sum + check.results.length, 0)} statistic helpers; desktop/mobile, player/admin, reconstructed views, read-only state. Reports: ${output}`);
} catch (error) {
  console.error('Browser errors:', errors);
  throw error;
} finally {
  await browser?.close();
  await new Promise(done => server.close(done));
}
