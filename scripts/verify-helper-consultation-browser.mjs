import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { chromium } from 'playwright';
import { dismissStarterForFixture } from './browser-test-fixture.mjs';

const root = resolve('docs');
const output = resolve(`outputs/helper-consultation-${new Date().toISOString().replace(/[:.]/g, '-')}`);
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
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const checks = [], errors = [], fadeSamples = [];
try {
  // Timers are checked with a virtual clock; real fades are checked separately below.
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  await dismissStarterForFixture(page);
  await page.evaluate(async () => {
    const E = await import('/js/entities/runtime.js'), G = await import('/js/storage/gameStorage.js');
    const C = await import('/js/ui/statistics/components.js'), H = await import('/js/ui/statistics/helpers.js');
    const { isEntityAvailableInMode } = await import('/js/data/entityNest.js');
    const e = structuredClone(E.entitesNestUp.find(entity => entity.sprite && entity.type === 'sbire'
      && isEntityAvailableInMode(entity, false)));
    Object.assign(e, { id: 986754, side: 'A', name: 'Consultation HELPER', attacks: ['autoAttack'], stuff: {},
      baseStats: { HP: 1000, strength: 50, agility: 50, intelligence: 50, resilience: 50, bloodFury: 50, brutality: 50, physicalDamage: 30, vitality: 50 } });
    E.recomputeEntityStats(e, { equippedItems: [], persistEquipment: false, skipReverseArchetype: true });
    E.entites.splice(0, E.entites.length, e);
    G.saveToLocalStorage('selectedArmyA', [e]); G.saveToLocalStorage('equippedItems', []);
    G.setAdminMode(false); window.levelRunning = 'worldmap';
    const host = document.createElement('main'); host.id = 'consultation-audit';
    host.style.cssText = 'position:fixed;inset:30px;background:#141211;padding:30px;overflow:auto';
    document.getElementById('game-shell').append(host);
    window.audit = { e, E, C, H, G, host, baseline: JSON.stringify(e), rebuild(className = 'codex-entity-scan') {
      H.closeOpenHelpers(); host.replaceChildren(); host.className = className; host.style.display = 'block';
      H.bindHelperEntity(host, e);
      for (const [stat, label] of [['strength', 'Force'], ['agility', 'Agilité']]) {
        const row = C.createFullStatDom({ stat, label, entite: e, showZero: true });
        row.tabIndex = 0; H.bindHelperEntity(row, e); host.append(row);
      }
      for (const [key, label] of [['resilience', 'Résilience'], ['bloodFury', 'Fureur sanguinaire'], ['brutality', 'Brutalité']]) C.createUmbraBlock(host, label, () => e.stats[key], e, key);
      host.querySelectorAll('.stat-container').forEach(row => H.bindHelperEntity(row, e));
    }, move(selector) {
      const next = selector ? document.querySelector(selector) : document.body;
      if (!next) throw Error('Missing target ' + selector);
      this.pointer?.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: next }));
      next.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, movementX: 1, pointerType: 'mouse' }));
      next.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: this.pointer || document.body }));
      this.pointer = next;
    } };
    audit.rebuild(); await document.fonts.ready;
  });
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  const advance = ms => page.clock.runFor(ms);
  const move = selector => page.evaluate(selector => audit.move(selector), selector);
  const reset = async className => { await move(null); await page.evaluate(className => audit.rebuild(className), className); };
  const source = key => `#consultation-audit .stat-container[data-stat="${key}"]`;
  const name = key => `${source(key)} .stat-name`;
  const value = key => `${source(key)} .entite-stat`;
  const icon = key => `${source(key)} .picto-stat`;
  const helpers = page.locator('.stat-hover'), main = page.locator('.stat-hover:not([data-umbra-detail])');
  const details = page.locator('[data-umbra-detail]');
  const click = selector => page.locator(selector).dispatchEvent('click');
  const escape = () => page.keyboard.press('Escape');

  for (const className of ['codex-entity-scan', 'entite-details', 'codex-information-battle']) {
    await reset(className);
    await move(name('strength')); await advance(1900);
    assert.equal(await helpers.count(), 0, className + ': no name hover before 2 seconds');
    await move(value('strength')); await advance(110);
    assert.equal(await main.count(), 1, className + ': moving from name to number in the same row preserves the wait');
    await move(name('agility')); await advance(1900);
    assert.equal(await main.count(), 0, 'Another statistic always waits the full 2 seconds');
    await advance(110); assert.equal(await main.getAttribute('data-stat'), 'agility');
    await move(name('strength')); await advance(1900);
    assert.equal(await main.count(), 0, 'Returning to a previous statistic also waits');
    await advance(110); assert.equal(await main.getAttribute('data-stat'), 'strength');
    await move(null); await advance(201);
    assert.equal(await helpers.count(), 0);
    await move(name('agility')); await advance(1900);
    assert.equal(await helpers.count(), 0, 'Closing a helper never enables instant hover');
    await advance(110); assert.equal(await main.count(), 1);
    checks.push(className + ': every opening waits 2 seconds, same-source travel preserves the wait');
  }

  await reset(); await move(icon('strength'));
  assert.equal(await main.count(), 0, 'Pictogram does not bypass the opening delay');
  await advance(1000); await move(name('strength')); await advance(990);
  assert.equal(await main.count(), 0, 'Pictogram and name share the same two-second wait');
  await move(value('strength')); await advance(20);
  assert.equal(await main.count(), 1, 'Moving across icon, name and value preserves the wait');
  await move(name('agility'));
  await advance(1900); assert.equal(await main.count(), 0, 'An icon hover never enables instant opening afterwards');
  await advance(110); assert.equal(await main.getAttribute('data-stat'), 'agility');
  await reset(); await click(source('strength'));
  await move(name('agility')); await advance(1900);
  assert.equal(await main.count(), 1, 'Click opens and pins directly without bypassing the next hover wait');
  await advance(110); assert.equal(await main.count(), 1);
  assert.equal(await main.getAttribute('data-stat'), 'agility', 'A new main helper replaces the pinned one');
  await reset(); await move(icon('strength')); await advance(1000);
  await move(null); await advance(2100);
  assert.equal(await helpers.count(), 0, 'Leaving cancels pending opening');
  await move(name('strength')); await escape(); await advance(2100);
  assert.equal(await helpers.count(), 0, 'Escape cancels pending opening');
  await page.locator(name('strength')).dispatchEvent('mouseover'); await advance(2100);
  assert.equal(await helpers.count(), 0, 'A stationary pointer cannot reopen after Escape');
  checks.push('Unified icon/name/value delay, direct click, cancelled waits and Escape suppression');

  await reset(); await move(name('strength')); await advance(2010);
  await click(`${source('strength')} .entite-stat`);
  assert.equal(await main.getAttribute('data-umbra-pinned'), 'true');
  assert.equal(await main.locator('[data-helper-close]').count(), 1);
  await move(null); await advance(7000);
  assert.equal(await main.count(), 1, 'Click pins the aid away from the source');
  await click(source('strength'));
  assert.equal(await main.count(), 1, 'Another click on the source keeps its helper displayed');
  await move(name('agility')); await advance(1900);
  assert.equal(await main.getAttribute('data-stat'), 'strength', 'The pinned aid stays until the next opening');
  await advance(110);
  assert.equal(await main.count(), 1, 'Only one main helper may be displayed');
  assert.equal(await main.getAttribute('data-stat'), 'agility');
  await click(source('agility'));
  await main.locator('[data-helper-close]').dispatchEvent('click');
  await move(name('strength')); await advance(1900);
  assert.equal(await main.count(), 0, 'Closing an aid does not shorten the next wait');
  await advance(110); assert.equal(await main.getAttribute('data-stat'), 'strength');
  await escape(); assert.equal(await helpers.count(), 0);

  await reset(); await move(icon('strength')); await advance(2200);
  await move('.stat-hover .stat-hover-header'); await advance(500);
  assert.equal(await main.count(), 1, 'Pointer can enter the transient aid');
  await main.locator('.stat-hover-header').dispatchEvent('click'); await move(null); await advance(500);
  assert.equal(await main.getAttribute('data-umbra-pinned'), 'true', 'Clicking the aid itself pins it');
  await page.locator('body').dispatchEvent('click'); assert.equal(await helpers.count(), 0, 'Outside click closes aids');
  checks.push('Pinning by source or aid, close cross, hover bridge and outside click');

  await reset(); await click(source('resilience')); await advance(600);
  const nestedIcon = '.stat-hover [data-helper-picto-stat="hindranceResistance"] .picto-stat';
  await move(nestedIcon); assert.equal(await details.count(), 0, 'Nested pictogram uses the opening delay');
  await advance(1990); assert.equal(await details.count(), 0);
  await advance(20); assert.equal(await details.count(), 1);
  await click(nestedIcon); assert.equal(await details.getAttribute('data-umbra-pinned'), 'true');
  await escape(); assert.equal(await helpers.count(), 0, 'One Escape closes main and nested aid');
  await advance(4000); assert.equal(await helpers.count(), 0);
  await click(source('resilience')); await advance(600);
  await move('.stat-hover [data-helper-value="hindranceResistanceUmbraGrant"]');
  await advance(1900); assert.equal(await details.count(), 0, 'Nested value waits too');
  await advance(110); assert.equal(await details.count(), 1);
  await details.locator('.stat-hover-header').dispatchEvent('click');
  assert.equal(await details.locator('[data-helper-close]').count(), 1);
  await details.locator('[data-helper-close]').dispatchEvent('click');
  assert.equal(await main.count(), 1, 'Detail cross keeps the main aid');
  assert.equal(await details.count(), 0);
  checks.push('Nested timing, pinning, independent close and Escape closes everything');

  await reset(); await move(name('strength'));
  await page.evaluate(() => audit.host.style.display = 'none'); await advance(2100);
  assert.equal(await helpers.count(), 0, 'Hidden source cancels its pending wait');
  await page.evaluate(() => audit.host.style.display = 'block');
  await reset(); await click(source('strength'));
  await page.evaluate(() => {
    const previous = audit.host.querySelector('[data-stat="strength"]');
    const replacement = previous.cloneNode(true); previous.replaceWith(replacement);
    audit.H.bindHelperEntity(replacement, audit.e);
  });
  await advance(50);
  assert.equal(await main.evaluate(node => node._helperHost.isConnected), true, 'Pinned aid rebinds after source replacement');
  await page.evaluate(() => audit.host.style.display = 'none'); await advance(50);
  assert.equal(await helpers.count(), 0, 'Hiding the view removes pinned aids');
  await page.evaluate(() => audit.host.style.display = 'block');
  await reset(); await move(name('strength'));
  await page.evaluate(async () => (await import('/js/ui/drag.js')).beginDragHelperCleanup());
  await advance(2100); assert.equal(await helpers.count(), 0, 'Drag cancels waits');
  await page.evaluate(async () => (await import('/js/ui/drag.js')).endDragHelperCleanup());
  await reset(); await move(name('strength'));
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await advance(2100); assert.equal(await helpers.count(), 0, 'Window blur cancels waits');
  checks.push('Reconstruction, hidden view, drag and blur cleanup');

  for (const exempt of ['inventory', 'shop', 'essenceur', 'level-up-section', 'codex-entity-scan section-content inventaire', 'item-description-card']) {
    await reset(exempt); await move(name('strength'));
    assert.equal(await main.count(), 1, exempt + ': existing instant hover is preserved');
    assert.equal(await main.getAttribute('data-helper-consultation'), null);
  }
  await reset();
  await page.locator(source('strength')).dispatchEvent('focusin');
  assert.equal(await main.count(), 0, 'Keyboard focus does not bypass the delay');
  await page.locator(source('strength')).dispatchEvent('focusout', { relatedTarget: null });
  await advance(2100); assert.equal(await main.count(), 0, 'Leaving keyboard focus cancels the pending opening');
  await page.locator(source('strength')).focus(); await page.keyboard.press('Enter');
  assert.equal(await main.getAttribute('data-umbra-pinned'), 'true');
  await escape(); assert.equal(await helpers.count(), 0);
  assert.equal(await page.evaluate(() => JSON.stringify(audit.e) === audit.baseline), true, 'Consultation never changes entity data');
  checks.push('Exempt menus, keyboard and read-only entity data');
  await reset();
  await page.evaluate(async () => {
    const A = await import('/js/ui/attacks.js'), { attackDetails } = await import('/js/data/attackList.js');
    audit.host.append(A.AttackDetailInfos(attackDetails.find(attack => attack.functionName === 'autoAttack'), audit.e, false, 0, { codexLayout: true }));
  });
  for (const selector of ['.attack-role-picto', '.attack-target-picto', '.attack-range .picto-stat', '.attack-nature .picto-stat']) {
    await page.evaluate(() => audit.H.closeOpenHelpers());
    await move('#consultation-audit ' + selector);
    assert.equal(await main.count(), 0, selector + ': real attack pictogram waits too');
    await advance(1990); assert.equal(await main.count(), 0);
    await advance(20); assert.equal(await main.count(), 1);
    const text = await main.locator('.stat-hover-body').textContent();
    await click('#consultation-audit ' + selector);
    assert.equal(await main.getAttribute('data-umbra-pinned'), 'true');
    assert.equal(await main.locator('.stat-hover-body').textContent(), text, 'Pinning preserves custom helper content');
  }
  checks.push('Attack role, target, range and nature pictograms use the same rules');

  // Finite fades are retained without any warm-mode or reset clock.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const finishVisibleAnimations = () => page.evaluate(async () => {
    await Promise.all([...document.querySelectorAll('.stat-hover')].flatMap(node => node.getAnimations()).map(animation => {
      const finished = new Promise(resolve => animation.addEventListener('finish', resolve, { once: true }));
      animation.finish(); return finished;
    }));
  });
  for (const closeMethod of ['outside', 'escape']) {
    await reset(); await click(source('resilience'));
    await advance(50); await finishVisibleAnimations();
    await click(nestedIcon); await advance(50); await finishVisibleAnimations();
    assert.equal(await helpers.count(), 2, 'A main helper and its calculation detail may coexist');
    await page.evaluate(closeMethod => {
      if (closeMethod === 'escape') document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      else document.body.click();
      for (const helper of document.querySelectorAll('.stat-hover')) {
        const animation = helper.getAnimations()[0];
        if (!animation) throw Error('Expected an outgoing fade');
        animation.pause(); animation.currentTime = animation.effect.getTiming().duration / 2;
      }
    }, closeMethod);
    assert.equal(await page.locator('[data-helper-closing]').count(), 2);
    await advance(2000); await finishVisibleAnimations();
    assert.equal(await helpers.count(), 0);
    await move(name('agility')); await advance(1900);
    assert.equal(await main.count(), 0, 'Completed fades never shorten a new hover wait');
    await advance(110); assert.equal(await main.count(), 1);
    checks.push(closeMethod + ': parent and detail fade out, the next hover still waits 2 seconds');
  }
  // Main Umbra exclusivity applies even while cards are appearing/disappearing.
  await reset(); await click(source('bloodFury')); await advance(50);
  await move(source('brutality')); await advance(1990);
  assert.equal(await main.count(), 1);
  assert.equal(await main.getAttribute('data-stat'), 'bloodFury');
  await advance(20);
  assert.equal(await main.count(), 1, 'Hover replaces the pinned Umbra without overlapping outgoing cards');
  assert.equal(await main.getAttribute('data-stat'), 'brutality');
  await click(source('bloodFury'));
  assert.equal(await main.count(), 1, 'Click replacement is immediate during the opening fade');
  await main.locator('[data-helper-close]').dispatchEvent('click');
  await click(source('brutality'));
  assert.equal(await main.count(), 1, 'Opening during an exit fade retires the previous Umbra');
  assert.equal(await main.getAttribute('data-stat'), 'brutality');
  await click(source('resilience')); await advance(50); await finishVisibleAnimations();
  await click(nestedIcon); await advance(50);
  await click(source('bloodFury'));
  assert.equal(await helpers.count(), 1, 'Replacement also removes the old Umbra calculation branch');
  checks.push('Blood Fury / Brutality: exactly one main Umbra during click, hover, opening and exit fades; old details cleaned');
  await page.clock.resume();

  // Measure rendered opacity, not just the presence of a transition declaration.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await reset();
  const active = page.locator('.stat-hover:not([data-helper-closing])');
  // Watch in the page before triggering the fade. Waiting for visibility and
  // then fetching a handle can miss the whole 500 ms animation under load.
  const captureFade = async (trigger, { outgoing = null, nested = false } = {}) => {
    const [handle] = await Promise.all([
      page.waitForFunction(({ outgoing, nested }) => {
        const selector = nested ? '[data-umbra-detail]' : ':not([data-umbra-detail])';
        const node = outgoing || document.querySelector('.stat-hover:not([data-helper-closing])' + selector);
        if (!node || node.hasAttribute('data-helper-closing') !== Boolean(outgoing)) return false;
        const animation = node.getAnimations().find(item => item.playState === 'running'
          && Number(item.effect.getKeyframes().at(-1).opacity) === (outgoing ? 0 : 1));
        if (!animation) return false;
        animation.pause();
        return node;
      }, { outgoing, nested }),
      trigger(),
    ]);
    return handle.asElement();
  };
  const sampleFade = async (card, label, closing = false) => {
    const samples = await card.evaluate(node => {
      const animation = node.getAnimations().find(item => item.playState === 'paused');
      const duration = animation.effect.getTiming().duration;
      const values = [.1, .5, .9].map(progress => {
        animation.currentTime = duration * progress;
        return Number(getComputedStyle(node).opacity);
      });
      animation.play();
      return values;
    });
    assert.ok(samples.every(value => value > 0 && value < 1), label + ': intermediate opacity is visible');
    assert.ok(closing ? samples[0] > samples[1] && samples[1] > samples[2]
      : samples[0] < samples[1] && samples[1] < samples[2], label + ': opacity progresses in the right direction');
    fadeSamples.push({ label, samples });
    await page.waitForFunction((node) => !node.isConnected || !node.getAnimations().length, card);
  };
  await sampleFade(await captureFade(() => move(icon('strength'))), 'Main helper appears');
  await active.locator('.stat-hover-header').dispatchEvent('click');
  let outgoing = await active.elementHandle();
  await captureFade(() => active.locator('[data-helper-close]').dispatchEvent('click'), { outgoing });
  assert.equal(await outgoing.evaluate(node => node.isConnected && node.inert && getComputedStyle(node).pointerEvents === 'none'), true);
  await sampleFade(outgoing, 'Cross closes the pinned helper', true);
  assert.equal(await outgoing.evaluate(node => node.isConnected), false);

  await move(icon('strength'));
  await page.waitForFunction(() => {
    const helper = document.querySelector('.stat-hover');
    return helper && Number(getComputedStyle(helper).opacity) === 1;
  });
  outgoing = await active.elementHandle();
  await captureFade(() => move(null), { outgoing });
  await sampleFade(outgoing, 'Hover exit fades out', true);
  assert.equal(await outgoing.evaluate(node => node.isConnected), false);

  await click(source('resilience'));
  await page.waitForFunction(() => document.querySelector('.stat-hover')?.dataset.umbraFocus === 'centered'
    && !document.querySelector('.stat-hover').getAnimations().length);
  await sampleFade(await captureFade(() => move(nestedIcon), { nested: true }), 'Nested helper appears');
  await details.locator('.stat-hover-header').dispatchEvent('click');
  outgoing = await details.elementHandle();
  await captureFade(() => details.locator('[data-helper-close]').dispatchEvent('click'), { outgoing });
  await sampleFade(outgoing, 'Nested cross fades out', true);
  assert.equal(await active.count(), 1, 'Closing a detail preserves its parent');
  outgoing = await active.elementHandle();
  await captureFade(escape, { outgoing });
  await sampleFade(outgoing, 'Escape fades out', true);
  assert.equal(await helpers.count(), 0);

  await move(icon('strength'));
  await page.waitForFunction(() => {
    const helper = document.querySelector('.stat-hover');
    return helper && Number(getComputedStyle(helper).opacity) === 1;
  });
  outgoing = await active.elementHandle();
  const outsideClick = () => page.locator('body').dispatchEvent('click');
  await captureFade(outsideClick, { outgoing });
  const reopened = await captureFade(() => click(source('strength')));
  assert.equal(await active.count(), 1, 'A click during fade immediately opens a new helper');
  assert.equal(await active.evaluate((node, previous) => node !== previous, outgoing), true);
  assert.equal(await outgoing.evaluate(node => node.isConnected), false, 'Replacement retires the outgoing helper immediately');
  await sampleFade(reopened, 'Rapid reopening fades in');
  await captureFade(outsideClick, { outgoing: reopened });
  await sampleFade(reopened, 'Outside click fades out', true);
  await page.waitForFunction(() => !document.querySelector('.stat-hover'), null, { timeout: 2000 });
  assert.equal(await helpers.count(), 0, 'All finished fades release their DOM nodes');
  await reset(); await move(icon('strength'));
  await active.waitFor({ state: 'visible' });
  await page.evaluate(async () => (await import('/js/ui/drag.js')).beginDragHelperCleanup());
  assert.equal(await helpers.count(), 0, 'Drag cancels an active fade immediately');
  await page.evaluate(async () => (await import('/js/ui/drag.js')).endDragHelperCleanup());
  checks.push('Rendered fade-in/fade-out, nested aids, Escape, cross, hover exit, outside click, rapid reopening and animation cleanup');

  // The attack opens the essence requirements. The full calculation controls
  // belong to the Umbra in Stats, not to the nested description of its name.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await reset();
  await page.evaluate(async () => {
    const A = await import('/js/ui/attacks.js'), { attackDetails } = await import('/js/data/attackList.js');
    audit.host.append(A.AttackDetailInfos(attackDetails.find(attack => attack.functionName === 'autoAttack'), audit.e, false, 0, { codexLayout: true }));
  });
  const checkBloodFuryLayout = async (card, lastContent) => {
    const layout = await card.evaluate(async (node, selector) => {
      const { overlayRect, overlayBounds } = await import('/js/ui/viewport.js');
      const rect = overlayRect(node, node), bounds = overlayBounds(node), body = node.querySelector('.stat-hover-body');
      body.scrollTop = body.scrollHeight;
      const end = [...body.querySelectorAll(selector)].filter(element => element.getClientRects().length).at(-1);
      const endRect = end && overlayRect(node, end), bodyRect = overlayRect(node, body);
      const endVisible = !!endRect && endRect.bottom <= bodyRect.bottom + 2 && endRect.bottom > bodyRect.top;
      body.scrollTop = 0;
      return { rect, bounds, horizontalOverflow: body.scrollWidth > body.clientWidth + 2, endVisible };
    }, lastContent);
    assert.ok(layout.rect.width <= 900, 'A long Blood Fury card never stretches to desktop viewport width');
    assert.ok(layout.rect.left >= layout.bounds.left && layout.rect.right <= layout.bounds.right
      && layout.rect.top >= layout.bounds.top && layout.rect.bottom <= layout.bounds.bottom, 'Whole frame stays inside the viewport');
    assert.equal(layout.horizontalOverflow, false, 'Body does not overflow horizontally');
    assert.equal(layout.endVisible, true, 'Last visible entry remains accessible: ' + lastContent);
  };
  for (const [width, height] of [[1920, 860], [1280, 720], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => audit.H.closeOpenHelpers());
    await click('#consultation-audit .attack-umbra-entry[data-stat="attackUmbraAccess-bloodFury"]');
    await active.waitFor({ state: 'visible' });
    const requirements = active.locator('.attack-umbra-requirements');
    assert.equal(await requirements.count(), 1, 'Real attack requirements are present');
    await checkBloodFuryLayout(active, '.attack-umbra-requirements [data-requirement-state]');
    await requirements.locator('[data-helper-picto-stat="bloodFury"]').first().dispatchEvent('click');
    const linked = details.filter({ hasText: /Fureur Sanguinaire/i });
    await linked.waitFor({ state: 'visible' });
    assert.equal(await linked.getAttribute('data-stat'), 'bloodFury');
    assert.equal(await main.locator('.attack-umbra-requirements').count(), 1, 'The requirements stay open behind the description');
    await page.evaluate(() => audit.H.closeOpenHelpers());
    await click(source('bloodFury'));
    await active.waitFor({ state: 'visible' });
    const toggle = active.locator('[data-umbra-info-toggle]');
    for (const expanded of [false, true, false]) {
      if ((await toggle.getAttribute('aria-expanded') === 'true') !== expanded) {
        await toggle.dispatchEvent('click');
      }
      assert.equal(await toggle.getAttribute('aria-expanded'), String(expanded));
      await checkBloodFuryLayout(active, expanded ? '[data-umbra-calculation-details]' : '[data-umbra-detail-toggle]');
    }
    await page.screenshot({ path: resolve(output, 'blood-fury-' + width + '.png') });
    checks.push('Blood Fury ' + width + ': compact frame, contained height, reachable attack requirements and expanded calculations');
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  // Real hit testing during the opening fade: no synthetic click may hide a
  // pointer-events/inert bug by dispatching straight to a non-interactive card.
  await page.evaluate(() => {
    const button = document.createElement('button'); button.id = 'helper-underlay-probe';
    button.style.cssText = 'position:fixed;inset:0;z-index:2147483646;background:transparent;border:0';
    audit.underlayHits = 0;
    for (const type of ['pointerdown', 'mousedown', 'click']) button.addEventListener(type, () => audit.underlayHits++);
    document.getElementById('game-shell').append(button);
  });
  for (const kind of ['hover', 'umbra-hover', 'umbra', 'nested']) {
    // Keep the physical cursor outside the rebuilt fixture until the click.
    // Otherwise its native mouseout can cancel the simulated source hover.
    await page.mouse.move(1, 1);
    await reset();
    const card = await captureFade(async () => {
      if (kind === 'hover') return move(icon('strength'));
      if (kind === 'umbra-hover') return move(source('resilience'));
      await click(source('resilience'));
      if (kind === 'nested') {
        await finishVisibleAnimations();
        await click(nestedIcon);
      }
    }, { nested: kind === 'nested' });
    assert.ok(await card.isVisible(), kind + ': the opening helper is visible');
    const point = await card.evaluate(node => {
      const animation = node.getAnimations().find(item => item.playState === 'paused');
      animation.currentTime = animation.effect.getTiming().duration * .05;
      audit.helperHits = 0; node.addEventListener('click', () => audit.helperHits++);
      const rect = node.getBoundingClientRect();
      return { x: rect.x + 8, y: rect.y + 8 };
    });
    await page.mouse.click(point.x, point.y);
    assert.equal(await page.evaluate(() => audit.underlayHits), 0, kind + ': a new helper must block pointer/click events from reaching the button beneath it');
    assert.equal(await page.evaluate(() => audit.helperHits), 1, kind + ': the new helper receives the real click');
    assert.equal(await card.getAttribute('data-umbra-pinned'), 'true', 'The click pins or keeps the helper pinned');
    if (kind === 'umbra-hover') {
      await page.mouse.click(point.x, point.y);
      assert.equal(await page.evaluate(() => audit.underlayHits), 0, 'Recentring a newly pinned Umbra must still block the underlying button');
      assert.equal(await page.evaluate(() => audit.helperHits), 2);
    }
  }
  await reset();
  await page.locator('#helper-underlay-probe').evaluate(node => node.remove());
  checks.push('Real pointer clicks during hover/Umbra/nested opening fades never reach the underlying button');

  // Real Codex, real pointer/tap and portrait auto-landscape, without simulated time.
  for (const [width, height] of [[1440, 1000], [390, 844]]) {
    const visual = await browser.newPage({ viewport: { width, height }, hasTouch: width === 390, isMobile: width === 390 });
    visual.on('pageerror', error => errors.push(error.message));
    await visual.goto(`http://127.0.0.1:${server.address().port}/index.html`); await dismissStarterForFixture(visual);
    await visual.evaluate(async e => {
      const E = await import('/js/entities/runtime.js'), G = await import('/js/storage/gameStorage.js');
      const C = await import('/js/ui/codex/index.js');
      E.entites.splice(0, E.entites.length, e); G.saveToLocalStorage('selectedArmyA', [e]);
      const host = document.createElement('main'); host.className = 'menu-map-container';
      host.style.cssText = 'position:fixed;inset:0;background:#141211';
      document.getElementById('game-shell').append(host);
      if (!C.createCodexEntityScan(e, host, `codex-entity_${e.id}`)) throw Error('Player Codex fixture is unavailable');
    }, await page.evaluate(() => audit.e));
    const row = visual.locator('.codex-profile-vitals [data-stat="HP"]').first();
    if (width === 390) await row.tap(); else await row.click();
    const aid = visual.locator('.stat-hover[data-umbra-pinned="true"]');
    await aid.waitFor({ state: 'visible' });
    await visual.waitForFunction(() => Number(getComputedStyle(document.querySelector('.stat-hover[data-umbra-pinned="true"]')).opacity) >= .99);
    assert.equal(await aid.locator('[data-helper-close]').count(), 1);
    const bounds = await aid.boundingBox();
    assert.ok(bounds.x >= -1 && bounds.y >= -1 && bounds.x + bounds.width <= width + 1 && bounds.y + bounds.height <= height + 1);
    assert.equal(await visual.locator('#game-shell').getAttribute('data-rotated'), String(width === 390));
    const release = JSON.parse(await readFile('package.json', 'utf8'));
    assert.match(await visual.locator('#game-version').innerText(), new RegExp(release.gameVersion.replaceAll('.', '\\.')));
    await visual.screenshot({ path: resolve(output, `codex-${width}.png`) });
    await aid.locator('[data-helper-close]').click(); await aid.waitFor({ state: 'detached' });
    assert.equal(await visual.locator('.stat-hover').count(), 0);
    await visual.locator('.codex-inner-menu[data-section="Stats"]').click();
    await visual.locator('.codex-stats-tabs [data-mode="umbra"]').click();
    const blood = visual.locator('.codex-substat-panel--umbra .stat-container[data-stat="bloodFury"]').first();
    if (width === 390) await blood.tap(); else await blood.click();
    await aid.waitFor({ state: 'visible' });
    await visual.waitForFunction(() => {
      const helper = document.querySelector('.stat-hover[data-stat="bloodFury"]');
      return helper?.dataset.umbraFocus === 'centered' && !helper.getAnimations().length;
    });
    const bloodBounds = await aid.boundingBox();
    assert.ok(bloodBounds.x >= -1 && bloodBounds.y >= -1 && bloodBounds.x + bloodBounds.width <= width + 1
      && bloodBounds.y + bloodBounds.height <= height + 1, 'Real Codex Blood Fury stays inside the rotated viewport');
    assert.equal(await visual.locator('.umbra-helper-card').count(), 1);
    await visual.screenshot({ path: resolve(output, 'codex-blood-fury-' + width + '.png') });
    await aid.locator('[data-helper-close]').click(); await aid.waitFor({ state: 'detached' });
    await visual.evaluate(async () => {
      const { entites } = await import('/js/entities/runtime.js');
      const inspectionViews1 = await import('/js/ui/entityInspection.js');
    const R = await import('/js/rendering/entities.js');
      const codex = document.querySelector('.codex-entity-scan'), host = codex.parentElement;
      codex.remove();
      if (!document.querySelector('.AllEntitiesHud')) {
        const hud = document.createElement('div'); hud.className = 'AllEntitiesHud'; host.append(hud);
      }
      const created = R.createEntiteInDOM(entites[0]);
      host.append(created.element); await created.spriteReady;
      inspectionViews1.createHeadUpInDom(entites[0].id);
      inspectionViews1.createEntiteScanInDOM(entites[0].id);
      (await import('/js/ui/display.js')).toggleScanEntity(`ScanEntity_${entites[0].id}`, false);
      const scan = document.getElementById(`ScanEntity_${entites[0].id}`);
      host.append(scan); scan.style.cssText = 'display:block;position:absolute;inset:10px;overflow:auto';
    });
    const battleRow = visual.locator('.entite-details .stat-container[data-stat="physicalDamage"]').first();
    if (width === 390) await battleRow.tap(); else await battleRow.click();
    await aid.waitFor({ state: 'visible' });
    await visual.waitForFunction(() => Number(getComputedStyle(document.querySelector('.stat-hover[data-umbra-pinned="true"]')).opacity) >= .99);
    assert.match(await aid.innerText(), /physique/i);
    await visual.screenshot({ path: resolve(output, `battle-infos-${width}.png`) });
    await visual.locator('.entite-details-Container').evaluate(node => node.classList.remove('active'));
    await aid.waitFor({ state: 'detached' });
    await visual.locator('.entite-details-Container').evaluate(node => node.classList.add('active'));
    if (width === 390) await battleRow.tap(); else await battleRow.click();
    await aid.waitFor({ state: 'visible' });
    await aid.locator('[data-helper-close]').click();
    await aid.waitFor({ state: 'detached' });
    assert.equal(await visual.locator('.stat-hover').count(), 0);
    await visual.reload();
    assert.ok(await visual.locator('#game-version').isVisible());
    await visual.close();
    checks.push(`Real Codex and Battle Infos ${width}: ${width === 390 ? 'touch and auto-landscape' : 'mouse'}, close, bounds and version reload`);
  }
  assert.deepEqual(errors, []);
  await writeFile(resolve(output, 'report.json'), JSON.stringify({ checks, fadeSamples, errors }, null, 2));
  console.log('PASS helper consultation: ' + checks.join('; '));
} finally { await browser.close(); await new Promise(done => server.close(done)); }
