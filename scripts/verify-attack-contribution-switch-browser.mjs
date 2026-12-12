import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { chromium } from 'playwright';
import { dismissStarterForFixture } from './browser-test-fixture.mjs';
const root = resolve('docs'), output = resolve('outputs/attack-contribution-switch');
const version = JSON.parse(await readFile('package.json', 'utf8')).gameVersion;
await mkdir(output, { recursive: true });
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  if (!file.startsWith(root + sep)) return res.writeHead(403).end();
  try {
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' })[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  await dismissStarterForFixture(page);
  await page.evaluate(async () => {
    const E = await import('/js/entities/runtime.js'), A = await import('/js/ui/attacks.js');
    const D = await import('/js/combat/statistics.js');
    const actor = { id: 996833, name: 'Contributions', side: 'A', type: 'sbire', awakening: 3,
      level: { current: 1, max: 250 }, attacks: ['autoAttack'], stuff: {},
      baseStats: { HP: 100, strength: 10, agility: 10, intelligence: 10,
        physicalDamage: 20, magicalDamage: 30, piercingDamage: 40, physicalPen: 5, magicalPen: 7,
        criticalChance: 6, criticalDamage: 20, precision: 8, bloodThirsty: 3,
        attackCooldownReduc: 4, attackProjectileSpeed: 10, vigueur: 20 } };
    E.recomputeEntityStats(actor, { equippedItems: [], persistEquipment: false, skipReverseArchetype: true });
    const attack = (color, support = false) => ({ entityAttackId: 'switch-' + color, displayName: color,
      combatFunction: support ? 'Support' : 'Attaquant', attackRange: ['range'],
      essenceSlots: [{ slotId: 'slot-0', kind: 'open', color, essenceSource: 'test' }],
      physicalRatio: color === 'red' ? 1 : 0, magicalRatio: color === 'blue' ? 1 : 0, piercingRatio: color === 'yellow' ? 1 : 0 });
    const host = document.createElement('section');
    host.className = 'codex-entity-scan section-attaques';
    host.style.cssText = 'position:fixed;inset:30px 20%;overflow:auto;background:#111;padding:20px;z-index:200000';
    document.getElementById('game-shell').append(host);
    const before = JSON.stringify(actor);
    const keys = (a, e = actor) => D.getAttackAppliedStats(e, a).map(row => row.key);
    const blue = keys(attack('blue')), red = keys(attack('red'));
    if (!blue.includes('magicalDamage') || blue.includes('physicalDamage') || blue.includes('precision') || blue.includes('physicalPen')) throw Error('Pure magic must filter unrelated powers, penetration and precision');
    if (!red.includes('physicalDamage') || !red.includes('physicalPen') || !red.includes('precision') || red.includes('magicalDamage')) throw Error('Physical attack must show its own relevant stats');
    const support = keys(attack('blue', true));
    if (support.some(key => /Pen$|precision/.test(key)) || !['criticalChance', 'criticalDamage', 'bloodThirsty'].every(key => support.includes(key))) throw Error('Magic support shows critical and life steal, without penetration or physical precision');
    if (JSON.stringify(actor) !== before) throw Error('Reading attack contributions changed the owner');
    window.switchAudit = { actor, host, attack, A, before, render(color = 'blue') {
      host.replaceChildren(A.createAttackUmbraPanel(actor, attack(color)));
    } };
    switchAudit.render();
  });
  const panel = page.locator('.section-attaques > .attack-umbra-panel');
  assert.equal(await panel.locator('.attack-contribution-switch button').count(), 2);
  assert.equal(await panel.getAttribute('data-contribution-view'), 'umbra');
  await panel.getByRole('button', { name: 'Caractéristiques', exact: true }).click();
  assert.equal(await panel.locator('.attack-umbra-content').isVisible(), false);
  assert.equal(await panel.locator('.attack-applied-stats').isVisible(), true);
  assert.match(await panel.locator('[data-stat="magicalDamage"] .entite-stat').innerText(), /30/);
  assert.match(await panel.locator('[data-stat="criticalChance"] .entite-stat').innerText(), /6.*%/);
  assert.equal(await panel.locator('.attack-applied-stats [data-stat="HP"]').count(), 0);
  await panel.getByRole('button', { name: 'Umbras', exact: true }).focus();
  await page.keyboard.press('Enter');
  assert.equal(await panel.getAttribute('data-contribution-view'), 'umbra');
  await panel.getByRole('button', { name: 'Caractéristiques', exact: true }).click();
  await page.evaluate(() => switchAudit.render('red'));
  assert.equal(await panel.getAttribute('data-contribution-view'), 'stats', 'Choice survives attack-panel replacement');
  assert.equal(await panel.locator('.attack-applied-stats [data-stat="magicalDamage"]').count(), 0);
  await panel.locator('.attack-applied-stats .stat-container[data-stat="physicalDamage"]').click();
  await page.locator('.stat-hover[data-umbra-pinned]').waitFor({ state: 'visible' });
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => JSON.stringify(switchAudit.actor) === switchAudit.before), true);
  const setupCodex = async () => {
    globalThis.switchAudit?.host.remove();
    const { createCodexEntityScan } = await import('/js/ui/codex/index.js');
    const { entites, entitesNestUp } = await import('/js/entities/runtime.js');
    const actor = structuredClone(entitesNestUp.find(e => e.name === 'Porc pure physic cac'));
    if (!actor) throw Error('Missing production Porc fixture');
    actor.side = 'A';
    entites.push(actor);
    localStorage.setItem('selectedArmyA', JSON.stringify([actor]));
    const host = document.querySelector('#game-windows .Game-UI');
    host.style.cssText = 'position:fixed;inset:0;z-index:2000000;display:block;background:#191414';
    host.replaceChildren();
    const menu = document.createElement('div'); menu.className = 'menu-map-container'; host.append(menu);
    const codex = createCodexEntityScan(actor, menu, 'switch-codex');
    codex.querySelector('.codex-attacks').parentElement.click();
    document.querySelector('[data-browser-test-fixture="starter-hidden"]')?.remove();
  };
  const touchPage = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  touchPage.on('pageerror', e => errors.push(e.message));
  await touchPage.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  await dismissStarterForFixture(touchPage);
  for (const [name, currentPage] of [['desktop', page], ['portrait', touchPage]]) {
    await currentPage.evaluate(setupCodex);
    const livePanel = currentPage.locator('.section-content.attaques .attack-umbra-panel').filter({ visible: true });
    await livePanel.getByRole('button', { name: 'Caractéristiques', exact: true }).click();
    assert.equal(await livePanel.locator('.attack-umbra-content').isVisible(), false);
    await livePanel.scrollIntoViewIfNeeded();
    assert.ok(await livePanel.evaluate(n => n.scrollWidth <= n.clientWidth + 2), name + ': no horizontal overflow');
    for (const [mode, label] of [['effects', 'Effets'], ['umbra', 'Umbras'], ['stats', 'Caractéristiques']]) {
      await livePanel.getByRole('button', { name: label, exact: true }).click();
      const heading = livePanel.locator(':scope > .attack-umbra-heading');
      assert.equal(await heading.isVisible(), mode !== 'effects');
      const selectedName = await currentPage.evaluate(async () => {
        const { entites } = await import('/js/entities/runtime.js');
        const { readAttackDefinitionsForEntity } = await import('/js/combat/attackResolution.js');
        return readAttackDefinitionsForEntity(entites.at(-1))[0].displayName;
      });
      const expected = mode === 'effects' ? 'Vous trouverez ici les effets actifs sur l’attaque « ' + selectedName + ' ».'
        : mode === 'umbra' ? 'Vous trouverez ici la liste des Umbras compatibles avec l’attaque « ' + selectedName + ' ». La nature de l’attaque détermine quelles Umbras sont actives.'
        : 'Vous trouverez ici toutes les caractéristiques de l’entité dont bénéficie directement l’attaque « ' + selectedName + ' ».';
      assert.equal(await heading.textContent(), expected);
      assert.equal(await heading.locator('br').count(), 0);
      assert.equal(await heading.evaluate(node => getComputedStyle(node).color), 'rgb(153, 153, 153)');
      if (mode === 'stats') assert.ok(await heading.evaluate(node => {
        const stats = node.parentElement.querySelector('.attack-applied-stats');
        return stats.offsetTop - node.offsetTop - node.offsetHeight >= 12;
      }), name + ': statistics stay separated from the introduction');
      const icon = livePanel.locator('[data-mode="' + mode + '"] .attack-contribution-icon');
      assert.equal(await icon.getAttribute('aria-hidden'), 'true');
      const visual = await icon.evaluate(async n => {
        const style = getComputedStyle(n);
        const percent = getComputedStyle(n, '::before');
        if (style.maskImage !== 'none') { const img = new Image(); img.src = style.maskImage.slice(5, -2); await img.decode(); }
        return { mask: style.maskImage, content: percent.content, weight: percent.fontWeight };
      });
      if (mode === 'stats') { assert.ok(visual.mask.includes('picto-statistiques.svg')); assert.notEqual(visual.content, '"%"'); }
      else assert.ok(visual.mask.includes(mode === 'effects' ? 'picto-effect-menu.svg' : 'picto-umbras.svg'));
      assert.ok(await icon.evaluate(n => { const a = n.getBoundingClientRect(), b = n.parentElement.getBoundingClientRect(); return a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom; }), 'Icon stays inside its button');
      await currentPage.screenshot({path: resolve(output, name + '-' + mode + '.png')});
    }
    const box = await livePanel.boundingBox();
    const viewport = currentPage.viewportSize();
    assert.ok(box.x >= -1 && box.x + box.width <= viewport.width + 1, name + ': panel stays within screen');
    if (name === 'portrait') assert.equal(await currentPage.locator('#game-shell').getAttribute('data-rotated'), 'true');
    await currentPage.waitForTimeout(600);
    assert.ok((await currentPage.locator('#game-version').innerText()).includes(version), 'Current version is visible after reload');
    assert.equal(await currentPage.locator('#game-version').isVisible(), true);
    await currentPage.screenshot({ path: resolve(output, name + '.png') });
    await livePanel.getByRole('button', { name: 'Umbras', exact: true }).click();
    assert.equal(await livePanel.locator('.attack-applied-stats').isVisible(), false);
    assert.equal(await livePanel.locator('.attack-umbra-content').isVisible(), true);
  }
  assert.deepEqual(errors, []);
  console.log('PASS Umbras/Stats: relevant powers, autonomous sources, offensive/support filters, keyboard, refresh, helpers and mobile');
} finally { await browser.close(); await new Promise(done => server.close(done)); }
