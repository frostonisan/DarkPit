import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { chromium } from 'playwright';

const root = resolve('docs'), output = resolve('outputs/loot-discovery-20261201');
await mkdir(output, { recursive: true });
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  if (!file.startsWith(root + sep)) return res.writeHead(403).end();
  try {
    res.setHeader('Content-Type', ({ '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.png': 'image/png' })[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome', headless: true });
const checks = [], errors = [];
let page;
try {
  page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, hasTouch: true });
  page.on('pageerror', error => errors.push(error.stack || error.message));
  page.on('console', async message => {
    if (message.type() !== 'error' || !message.text().startsWith('[LOOT TRACE]')) return;
    const details = await Promise.all(message.args().map(arg => arg.evaluate(value =>
      JSON.stringify(value, (key, entry) => entry instanceof Error ? entry.stack : entry))));
    errors.push(details.join(' '));
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  await page.waitForSelector('#game-version');
  await page.evaluate(async () => {
    const A = await import('/js/debug/admin.js'), E = await import('/js/entities/runtime.js');
    const S = await import('/js/storage/gameStorage.js'), State = await import('/js/app/state.js');
    const V = await import('/js/ui/viewport.js');
    S.setAdminMode(true); S.setCurrentLevel('collector-demo');
    window.currentStageId = 'collector-demo'; window.levelRunning = 'admin';
    S.saveToLocalStorage('GameStages', { stages: [{ id: 'collector-demo', level_type: 'admin' }] });
    S.saveToLocalStorage('ChestLoot', { chests: [] });
    S.saveToLocalStorage('PlayerSave', { Playerinventory: [], battleSlots: [], battleGroundItems: [], equippedItems: [] });
    S.saveToLocalStorage('selectedArmyA', []); S.saveToLocalStorage('ArmyB', { armies: {} });
    E.entites.length = 0; State.setGameOver(false); State.refreshStageAccess();
    const version = document.getElementById('game-version');
    document.body.innerHTML = '<div id="game-shell"><div id="game-container"><div class="Game-UI"></div><div class="Game-helper"></div><div id="hexGrid" class="hex-grid"></div></div></div>';
    document.getElementById('game-shell').append(version); V.layoutGameShell();
    const grid = document.getElementById('hexGrid');
    grid.style.cssText = 'position:absolute;left:350px;top:180px;display:grid;grid-template-columns:repeat(5,100px);gap:10px;transform:none';
    for (let row = 0; row < 3; row++) for (let col = 0; col < 5; col++) {
      const hex = document.createElement('div'); hex.id = `hex_${row * 5 + col + 1}`;
      Object.assign(hex.dataset, { position: hex.id, row, col });
      hex.className = `hex ${col < 2 ? 'SideA' : col > 2 ? 'SideB' : 'Neutral'}`;
      hex.style.cssText = 'width:100px;height:100px;position:relative;transform:none;background:#20252a';
      hex.appendChild(Object.assign(document.createElement('div'), { className: 'socle' }));
      grid.appendChild(hex);
    }
    A.initializeAdminLevel(E.entitesNestUp);
    window.lootAudit = { L: await import('/js/items/loot.js'), S, C: await import('/js/combat/clock.js'), traces: [] };
  });
  await page.locator('#admin-entity-form [data-admin-tab-key="misc"]').click();
  const row = page.locator('#admin-entity-list > .admin-entity-row').filter({ has: page.locator('span', { hasText: /^Collec chest$/ }) });
  assert.equal(await row.count(), 0, 'Collector demo must not appear at the Misc root');
  await page.getByRole('button', { name: 'Options coffre', exact: true }).click();
  assert.equal(await row.count(), 1);
  await row.dblclick();
  await page.waitForFunction(() => lootAudit.S.getChestStorage().chests.some(c => c.metadata?.collectorDemo));
  const demo = await page.evaluate(() => {
    const chest = lootAudit.S.getChestStorage().chests.find(c => c.metadata?.collectorDemo);
    lootAudit.id = chest.id;
    lootAudit.template = structuredClone(chest);
    return { id: chest.id, normal: chest.loot.stuff.filter(i => !i.collectorLoot).length,
      collector: chest.loot.stuff.filter(i => i.collectorLoot).length, entity: chest.loot.entities.length, consumable: chest.loot.consommables.length };
  });
  assert.deepEqual({ ...demo, id: null }, { id: null, normal: 1, collector: 1, entity: 1, consumable: 1 });
  checks.push('Admin Misc / Chest / Collec chest: real spawn with three ordinary rewards and one collector reward');
  // The first chest spawns on a random hex; use a clear target far from it.
  const dropHex = await page.evaluate(() => {
    const chest = lootAudit.S.getChestStorage().chests.find(c => c.id === lootAudit.id);
    const origin = document.getElementById(chest.battlePosition).getBoundingClientRect();
    return [...document.querySelectorAll('#hexGrid .hex')].filter(hex => {
      const rect = hex.getBoundingClientRect();
      return hex.id !== chest.battlePosition && document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)?.closest('.hex') === hex;
    }).sort((a, b) => {
      const distance = node => { const rect = node.getBoundingClientRect(); return Math.hypot(rect.x - origin.x, rect.y - origin.y); };
      return distance(b) - distance(a);
    })[0]?.id;
  });
  assert.ok(dropHex, 'An unobstructed drop target must exist');
  await row.dragTo(page.locator(`#${dropHex}`), { targetPosition: { x: 50, y: 50 } });
  await page.waitForFunction(() => lootAudit.S.getChestStorage().chests.filter(c => c.metadata?.collectorDemo).length === 2);
  const dropped = await page.evaluate(() => lootAudit.S.getChestStorage().chests.find(c => c.metadata?.collectorDemo && c.id !== lootAudit.id));
  assert.equal(dropped.battlePosition, dropHex);
  assert.equal(dropped.loot.stuff.filter(i => i.collectorLoot).length, 1);
  checks.push('Collec chest drag/drop preserves its demo rewards and requested hex');
  await page.locator('#admin-entity-form').screenshot({ path: resolve(output, 'admin-collec-chest.png') });
  await page.evaluate(() => {
    document.getElementById('admin-entity-form').style.visibility = 'hidden';
    document.getElementById('admin-combat-simulation')?.remove();
    document.querySelector('.Game-UI').style.cssText = 'position:absolute;inset:0;z-index:20';
  });

  const fresh = async () => page.evaluate(() => {
    lootAudit.L.closeOpenLootInterfaces();
    const chest = structuredClone(lootAudit.template);
    chest.id = `reveal-case-${crypto.randomUUID()}`;
    for (const rewards of Object.values(chest.loot)) for (const reward of rewards) reward.lootInstanceId = crypto.randomUUID();
    const storage = lootAudit.S.getChestStorage();storage.chests.push(chest);
    lootAudit.S.saveToLocalStorage('ChestLoot',storage);
    lootAudit.id = chest.id;
  });
  const open = async () => page.evaluate(() => {
    const { L, id } = lootAudit; L.closeOpenLootInterfaces();
    const ui = L.openChestLootInterface(id); lootAudit.ui = ui;
    const cards = [...ui.querySelectorAll('[data-loot-reveal]')];
    const start = performance.now(), traces = [], seen = new Set();
    const record = () => cards.forEach((card, index) => {
      const state = card.dataset.lootReveal, key = `${index}:${state}`, host = card.querySelector('.loot-collector-burst');
      if (state === 'pending') return;
      if (host && !seen.has(`${index}:burst`)) {
        seen.add(`${index}:burst`);
        traces.push({ index, state: 'burst', time: performance.now() - start, collector: true });
        const particles = [...host.querySelectorAll('.glitter-loot')];
        // Freeze only the decorative particles at their peak for the screenshot;
        // the production reveal timers and reward ordering continue normally.
        if (lootAudit.captureBurst) for (const particle of particles) for (const animation of particle.getAnimations()) {
          animation.pause(); animation.currentTime = 180;
        }
        lootAudit.spark = { count: particles.length, color: getComputedStyle(host).color,
          colors: particles.map(p => getComputedStyle(p).backgroundColor),
          loops: particles.map(p => getComputedStyle(p).animationIterationCount),
          opacity: particles.map(p => getComputedStyle(p).opacity),
          visible: particles.map(p => getComputedStyle(p).visibility),
          widths: particles.map(p => p.getBoundingClientRect().width),
          size: host.getBoundingClientRect().toJSON(), state };
      }
      if (!seen.has(key)) {
        seen.add(key); traces.push({ index, state, time: performance.now() - start, collector: !!card.querySelector('.item-collector-mark') });
      }
    });
    lootAudit.spark = null; record(); lootAudit.observer?.disconnect();
    lootAudit.observer = new MutationObserver(record);
    lootAudit.observer.observe(ui, { subtree: true, attributes: true, attributeFilter: ['data-loot-reveal'] });
    lootAudit.traces = traces;
    return cards.map(card => ({ state: card.dataset.lootReveal, inert: card.inert }));
  });
  const ready = () => page.waitForFunction(() => [...lootAudit.ui.querySelectorAll('[data-loot-reveal]')].every(n => n.dataset.lootReveal === 'ready'));
  await page.evaluate(() => { lootAudit.captureBurst = true; });
  assert.deepEqual(await open(), [{ state: 'ready', inert: false }, ...Array.from({ length: 3 }, () => ({ state: 'pending', inert: true }))]);
  await page.waitForFunction(() => lootAudit.spark);
  const spark = await page.evaluate(() => lootAudit.spark);
  assert.equal(spark.count, 24); assert.ok(spark.colors.every(c => c === spark.color));
  assert.ok(spark.loops.every(n => n === '1')); assert.equal(spark.state, 'ready');
  assert.ok(spark.opacity.every(n => Number(n) > .5));
  assert.ok(spark.visible.every(n => n === 'visible'));
  assert.ok(spark.widths.some(width => width >= 25), JSON.stringify(spark.widths));
  assert.ok(spark.size.width > 0 && spark.size.height > 0);
  await page.screenshot({ path: resolve(output, 'collector-burst.png') });
  await page.evaluate(() => { lootAudit.captureBurst = false; });
  await ready();
  const timing = await page.evaluate(() => lootAudit.traces);
  assert.deepEqual(timing.map(t => [t.index, t.state, t.collector]), [[0, 'ready', false], [1, 'ready', false], [2, 'ready', false], [3, 'burst', true], [3, 'ready', true]]);
  const readyTimes=timing.filter(t=>t.state==='ready');
  for (let i = 1; i < readyTimes.length; i++) {
    const interval=readyTimes[i].time-readyTimes[i-1].time;
    assert.ok(interval>=250&&interval<650,JSON.stringify(timing));
  }
  assert.ok(timing.at(-1).time-timing.at(-2).time<50,'Explosion and sprite appear together');
  assert.ok(timing.at(-1).time < 2000, JSON.stringify(timing));
  await page.waitForFunction(() => !document.querySelector('.loot-collector-burst'));
  await page.waitForFunction(() => [...lootAudit.ui.querySelectorAll('[data-loot-reveal]')].every(n => n.getAnimations({subtree:true}).every(a => a instanceof CSSAnimation)));
  const geometry = await page.evaluate(() => [...lootAudit.ui.querySelectorAll('[data-loot-reveal]')].map(n => ({
    rect: n.getBoundingClientRect().toJSON(), state: n.dataset.lootReveal,
    visibility: getComputedStyle(n).visibility, opacity: getComputedStyle(n).opacity,
    collector: !!n.querySelector('.item-collector-mark'),
  })));
  assert.ok(geometry.every(g => g.visibility === 'visible' && g.opacity === '1' && g.rect.height > 0));
  await page.screenshot({ path: resolve(output, 'desktop-revealed.png') });
  checks.push('All rewards appear at 300 ms intervals; 24 colored sparks explode together with the collector pop-in');

  const noReplay = async () => {
    assert.ok((await open()).every(entry => entry.state === 'ready' && !entry.inert));
    assert.equal(await page.evaluate(() => lootAudit.ui.querySelectorAll('.loot-collector-burst').length),0);
    assert.equal(await page.evaluate(() => [...lootAudit.ui.querySelectorAll('[data-loot-reveal]')].flatMap(n=>n.getAnimations({subtree:true})).filter(a=>!(a instanceof CSSAnimation)).length),0);
  };
  await noReplay();
  checks.push('Discovered rewards reappear immediately without replaying delay, pop-in or burst');

  // Closing saves only what appeared, and cancels all remaining UI work.
  await fresh();
  await open();
  await page.evaluate(() => { lootAudit.closed = lootAudit.ui; lootAudit.L.closeOpenLootInterfaces(); });
  await page.waitForTimeout(800);
  assert.equal(await page.evaluate(() => lootAudit.closed.querySelectorAll('[data-loot-reveal="ready"]').length), 1);
  assert.equal(await page.evaluate(()=>Object.values(lootAudit.S.getChestStorage().chests.find(c=>c.id===lootAudit.id).loot).flat().filter(r=>r.discovered).length),1);
  assert.deepEqual(await open(), [{state:'ready',inert:false},{state:'ready',inert:false},{state:'pending',inert:true},{state:'pending',inert:true}]);
  await ready();
  await noReplay();
  checks.push('An interrupted sequence resumes only undiscovered rewards and preserves earlier discoveries');
  await fresh();await open(); await page.waitForFunction(() => document.querySelector('.loot-collector-burst'));
  await page.evaluate(() => { lootAudit.closed = lootAudit.ui; lootAudit.L.closeOpenLootInterfaces(); });
  assert.equal(await page.evaluate(() => lootAudit.closed.querySelectorAll('.loot-collector-burst').length), 0);
  await noReplay();
  checks.push('Closing during the sequence or the burst cancels timers, animations and particles');

  await fresh();await open();
  await page.locator('.loot-item-wrapper[data-loot-reveal="ready"]').dblclick();
  await ready();
  const afterEarlyCollect=await page.evaluate(()=>lootAudit.S.getChestStorage().chests.find(c=>c.id===lootAudit.id).loot);
  assert.ok(afterEarlyCollect.entities[0].collected,'Later discovery writes must preserve earlier collection');
  assert.ok(Object.values(afterEarlyCollect).flat().every(reward=>reward.discovered));
  checks.push('Collecting during the reveal cannot be undone by subsequent discovery saves');

  await fresh();
  await page.evaluate(() => lootAudit.C.freezeCombatClock());
  await open(); await ready();
  await page.evaluate(() => lootAudit.C.resumeCombatClock());
  checks.push('Loot menu reveal remains responsive while combat time is paused');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fresh();
  await open(); await ready();
  assert.equal(await page.evaluate(() => lootAudit.traces.some(t => t.state === 'burst')), false);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  checks.push('Reduced-motion preference suppresses the burst and scaling');

  await page.setViewportSize({ width: 390, height: 844 });
  await fresh();
  await open(); await ready();
  await page.waitForFunction(() => document.querySelector('#game-shell').dataset.rotated === 'true');
  await page.waitForFunction(() => [...lootAudit.ui.querySelectorAll('[data-loot-reveal]')].every(n => n.getAnimations({subtree:true}).every(a => a instanceof CSSAnimation)));
  await page.screenshot({ path: resolve(output, 'mobile-revealed.png') });
  await fresh();
  await open();
  await page.locator('.collect-all').tap();
  const collected = await page.evaluate(() => lootAudit.S.getChestStorage().chests.find(c => c.id === lootAudit.id).loot);
  assert.ok(Object.values(collected).flat().every(reward => reward.collected === true), JSON.stringify({collected, errors}));
  assert.ok(Object.values(collected).flat().every(reward=>reward.discovered===true));
  assert.equal(await page.locator('.loot-item-wrapper').count(), 0);
  assert.equal(await page.locator('.loot-collector-burst').count(), 0);
  checks.push('Mobile landscape: Tout ramasser skips the sequence and collects each reward once');
  assert.deepEqual(errors, []);
  await writeFile(resolve(output, 'report.json'), JSON.stringify({ checks, timing, spark, geometry }, null, 2));
  console.log(checks.join('\n'));
} catch (error) {
  await page?.screenshot({path:resolve(output,'failure.png')}).catch(()=>{});
  throw error;
} finally { await browser.close(); await new Promise(done => server.close(done)); }
