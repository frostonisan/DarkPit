import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { chromium } from 'playwright';
import { dismissStarterForFixture } from './browser-test-fixture.mjs';

const root = resolve('docs');
const output = resolve(`outputs/umbra-focus-${new Date().toISOString().replace(/[:.]/g, '-')}`);
await mkdir(output, { recursive: true });
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  if (!file.startsWith(root + sep)) return res.writeHead(403).end();
  try {
    res.setHeader('Content-Type', ({ '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml' })[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const reports = [];
const pinned = '.stat-hover[data-umbra-pinned="true"]:not([data-umbra-detail])';
const settled = () => {
  const helper = document.querySelector('.stat-hover[data-umbra-pinned="true"]:not([data-umbra-detail])');
  return helper?.dataset.umbraFocus === 'centered' && !helper._umbraFocusAnimation && !helper.inert;
};
async function assertCentered(card, label) {
  const state = await card.evaluate(async helper => {
    const { overlayRect, overlayBounds } = await import('/js/ui/viewport.js');
    const rect = overlayRect(helper, helper), viewport = overlayBounds(helper);
    const column = helper._helperHost.closest('.codex-colomn-3.umbra');
    const target = column ? overlayRect(helper, column) : viewport;
    const bounds = { left: Math.max(viewport.left, target.left), top: Math.max(viewport.top, target.top),
      right: Math.min(viewport.right, target.right), bottom: Math.min(viewport.bottom, target.bottom) };
    return { rect, bounds, inColumn: Boolean(column), opacity: Number(getComputedStyle(helper).opacity) };
  });
  assert.ok(Math.abs((state.rect.left + state.rect.right - state.bounds.left - state.bounds.right) / 2) < 1, `${label}: horizontally centered`);
  assert.ok(Math.abs((state.rect.top + state.rect.bottom - state.bounds.top - state.bounds.bottom) / 2) < 1, `${label}: vertically centered`);
  assert.equal(state.opacity, 1);
  return state;
}
try {
  for (const [name, options] of [
    ['desktop', { viewport: { width: 1440, height: 900 } }],
    ['portrait', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
    ['landscape', { viewport: { width: 915, height: 412 }, isMobile: true, hasTouch: true }],
    ['reduced-motion', { viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' }],
  ]) {
    const context = await browser.newContext(options);
    const page = await context.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
    await dismissStarterForFixture(page);
    await page.evaluate(async () => {
      const E = await import('/js/entities/runtime.js'), G = await import('/js/storage/gameStorage.js');
      const C = await import('/js/ui/statistics/components.js'), H = await import('/js/ui/statistics/helpers.js');
      const entity = { id: 986745, name: 'Umbra focus', type: 'sbire', side: 'A', awakening: 3,
        level: { current: 30, max: 250 }, attacks: ['autoAttack'], stuff: {},
        baseStats: { HP: 100, resilience: 25, ambidextry: 25, intelligence: 25, agility: 25 } };
      E.recomputeEntityStats(entity, { equippedItems: [], persistEquipment: false, skipReverseArchetype: true });
      G.setAdminMode(false); window.levelRunning = 'worldmap';
      const host = document.createElement('main');
      host.id = 'umbra-focus-fixture'; host.className = 'codex-entity-scan codex-substat-panel--umbra';
      host.style.cssText = 'position:fixed;inset:0;background:#101319;overflow:auto';
      document.getElementById('game-shell').append(host);
      const column = document.createElement('section');
      column.className = 'codex-colomn-3 umbra';
      column.style.cssText = 'position:absolute;left:27%;top:9%;right:3%;bottom:5%;height:auto;width:auto;box-sizing:border-box';
      host.append(column);
      for (const [index, key] of ['resilience', 'ambidextry'].entries()) {
        C.createUmbraBlock(column, key, () => entity.stats[key], entity, key);
        const row = host.querySelector(`.stat-container[data-stat="${key}"]`);
        row.tabIndex = 0;
        row.style.cssText = `position:absolute;left:40px;top:${50 + index * 190}px;width:240px;height:160px;`;
        H.bindHelperEntity(row, entity);
      }
      window.focusAudit = { E, H, G, entity, host, column };
      await document.fonts.ready;
    });
    const source = page.locator('#umbra-focus-fixture .stat-container[data-stat="resilience"]');
    const card = page.locator(pinned);
    if (options.hasTouch) await source.tap();
    else {
      await source.hover();
      await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('.stat-hover[data-stat="resilience"]')).opacity) >= .99);
      assert.equal(await page.locator('[data-umbra-close]').count(), 0, 'Hover alone does not display a close button');
      const leaving = await source.evaluate(node => {
        const helper = document.querySelector('.stat-hover[data-stat="resilience"]');
        focusAudit.hover = helper;
        const before = { left: helper.style.left, top: helper.style.top };
        node.click();
        const animation = helper._umbraFocusAnimation;
        if (animation) { animation.pause(); animation.currentTime = 90; }
        return { before, after: { left: helper.style.left, top: helper.style.top },
          phase: helper.dataset.umbraFocus, opacity: Number(getComputedStyle(helper).opacity),
          backdrop: getComputedStyle(helper.parentElement, '::before').content };
      });
      if (options.reducedMotion === 'reduce') assert.equal(leaving.phase, 'centered');
      else {
        assert.equal(leaving.phase, 'leaving');
        assert.deepEqual(leaving.after, leaving.before, 'The source helper stays in place during fade-out');
        assert.ok(leaving.opacity > 0 && leaving.opacity < 1);
        assert.equal(leaving.backdrop, 'none', 'Focus backdrop waits for the source fade-out');
        await card.evaluate(node => node._umbraFocusAnimation.finish());
        await page.waitForFunction(() => document.querySelector('[data-umbra-pinned]')?.dataset.umbraFocus === 'centered');
        const entering = await card.evaluate(node => {
          const animation = node._umbraFocusAnimation;
          animation.pause(); animation.currentTime = 130;
          const opacity = Number(getComputedStyle(node).opacity);
          animation.finish();
          return opacity;
        });
        assert.ok(entering > 0 && entering < 1, 'The centered card fades back in');
      }
      assert.equal(await card.evaluate(node => node === focusAudit.hover), true, 'Focus reuses the same helper node');
    }
    await page.waitForFunction(settled);
    const centered = await assertCentered(card, name);
    assert.equal(centered.inColumn, true, 'Focus uses the off-center Umbra column');
    reports.push({ name, ...centered });
    const closeButton = card.getByRole('button', { name: 'Fermer la fiche Umbra' });
    assert.equal(await closeButton.isVisible(), true);
    const closePosition = await closeButton.evaluate(async button => {
      const { overlayRect } = await import('/js/ui/viewport.js');
      const helper = button.closest('.stat-hover');
      return { button: overlayRect(helper, button), card: overlayRect(helper, helper) };
    });
    assert.ok(Math.abs(closePosition.button.right - closePosition.card.right) < 2, 'Close button sits at the right edge');
    assert.ok(closePosition.button.top >= closePosition.card.top && closePosition.button.top < closePosition.card.top + 20, 'Close button sits at the top');
    await page.screenshot({ path: resolve(output, `${name}-centered.png`) });
    await card.locator('[data-helper-value]').first().click();
    assert.ok(await page.locator('[data-umbra-detail]').count() > 0, 'Centered card keeps its nested details');
    await assertCentered(card, `${name}: nested detail`);
    await page.keyboard.press('Escape');
    await page.evaluate(() => {
      focusAudit.entity.baseStats.resilience += 5;
      focusAudit.E.recomputeEntityStats(focusAudit.entity, { equippedItems: [], persistEquipment: false, skipReverseArchetype: true });
      window.dispatchEvent(new CustomEvent('entityCombatStatsChanged', { detail: { entity: focusAudit.entity } }));
    });
    await page.waitForFunction(settled);
    await assertCentered(card, `${name}: refresh`);
    assert.equal(await closeButton.count(), 1, 'Live refresh preserves exactly one close button');
    await page.setViewportSize({ width: options.viewport.width + 30, height: options.viewport.height + 20 });
    await assertCentered(card, `${name}: resize`);
    await page.locator('#umbra-focus-fixture').click({ position: { x: 10, y: 10 } });
    assert.equal(await card.count(), 0, 'A click in empty space closes focus');
    const cancelled = await source.evaluate(node => {
      node.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      const helper = document.querySelector('.stat-hover[data-stat="resilience"]');
      helper.style.transition = 'none'; helper.style.opacity = '1';
      node.click();
      const animation = helper._umbraFocusAnimation;
      focusAudit.H.closeOpenHelpers();
      return { connected: helper.isConnected, animation: animation?.playState || 'none' };
    });
    assert.equal(cancelled.connected, false);
    assert.ok(['idle', 'none'].includes(cancelled.animation), 'Closing cancels the pending fade');
    const switched = await source.evaluate(node => {
      node.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      const old = document.querySelector('.stat-hover[data-stat="resilience"]');
      old.style.transition = 'none'; old.style.opacity = '1';
      node.click();
      const animation = old._umbraFocusAnimation;
      focusAudit.host.querySelector('[data-stat="ambidextry"]').click();
      return { connected: old.isConnected, animation: animation?.playState || 'none' };
    });
    assert.equal(switched.connected, false);
    assert.ok(['idle', 'none'].includes(switched.animation), 'Switching cards cancels the previous transition');
    await page.waitForFunction(settled);
    assert.equal(await card.count(), 1);
    assert.equal(await card.getAttribute('data-stat'), 'ambidextry');
    await assertCentered(card, `${name}: natural-height card`);
    await closeButton.click();
    assert.equal(await card.count(), 0, 'The cross closes focus');
    assert.equal(await page.locator('#umbra-focus-fixture').count(), 1, 'The cross keeps the Codex open');
    if (!options.hasTouch) {
      await source.focus(); await page.keyboard.press('Enter');
      await page.waitForFunction(settled);
      await assertCentered(card, `${name}: keyboard focus`);
      await closeButton.focus(); await page.keyboard.press('Enter');
      assert.equal(await card.count(), 0);
    }
    await page.evaluate(() => { focusAudit.column.classList.remove('umbra'); });
    await source.evaluate(node => node.click());
    await page.waitForFunction(settled);
    assert.equal((await assertCentered(card, `${name}: other view`)).inColumn, false, 'Other views preserve viewport focus');
    await page.keyboard.press('Escape');
    await source.evaluate(node => { node.click(); focusAudit.host.remove(); });
    await page.waitForFunction(() => !document.querySelector('[data-umbra-pinned]'));
    await page.waitForTimeout(500);
    assert.equal(await card.count(), 0, 'Removed sources cannot reappear after animation completion');

    await page.evaluate(async () => {
      const { createCodexEntityScan } = await import('/js/ui/codex/index.js');
      const { refreshStageAccess } = await import('/js/app/state.js');
      focusAudit.G.setAdminMode(true); refreshStageAccess();
      const host = document.createElement('main');
      host.id = 'umbra-focus-real'; host.style.cssText = 'position:fixed;inset:0;background:#101319;overflow:auto';
      document.getElementById('game-shell').append(host);
      createCodexEntityScan(focusAudit.entity, host, `codex-entity_${focusAudit.entity.id}`);
      host.querySelector('.codex-inner-menu:has(.codex-stat)').click();
      host.querySelector('.section-content.stats [data-mode="umbra"]').click();
    });
    await page.locator('#umbra-focus-real .codex-colomn-3.umbra .stat-container[data-stat="resilience"]').click();
    await page.waitForFunction(settled);
    assert.equal((await assertCentered(card, `${name}: real Codex`)).inColumn, true);
    await page.screenshot({ path: resolve(output, `${name}-codex-centered.png`) });
    await card.locator('[data-helper-value]').first().click();
    assert.ok(await page.locator('[data-umbra-detail]').count() > 0);
    await closeButton.click();
    assert.equal(await card.count(), 0);
    assert.equal(await page.locator('[data-umbra-detail]').count(), 0, 'Closing focus also closes its nested detail');
    assert.equal(await page.locator('#umbra-focus-real .codex-colomn-3.umbra').count(), 1);
    assert.deepEqual(errors, [], `${name}: browser errors`);
    await context.close();
  }
  await writeFile(resolve(output, 'report.json'), JSON.stringify(reports, null, 2));
  console.log('PASS: Umbra column centering, fade-out/in, close cross, empty-space closing, nested details, live refresh, resize, cancellation, reduced motion and touch.');
} finally {
  await browser.close(); await new Promise(done => server.close(done));
}
