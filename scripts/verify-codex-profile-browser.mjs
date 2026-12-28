import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, extname, relative } from 'node:path';
import { chromium } from 'playwright';
const root = resolve('docs'), output = resolve(process.env.PROFILE_OUTPUT || 'outputs/codex-profile');
await mkdir(output, { recursive: true });
const mime = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.gif': 'image/gif' };
const server = createServer(async (req, res) => {
  let path = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  if (relative(root, path).startsWith('..')) { res.writeHead(403).end(); return; }
  if (path === root) path = resolve(root, 'index.html');
  try { res.setHeader('Content-Type', mime[extname(path)] || 'application/octet-stream'); res.end(await readFile(path)); }
  catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const reports = [], errors = [];

async function verifyLoreImages(page) {
  const attempts = await page.evaluate(async () => {
    const { createEntityLore } = await import('/js/ui/codex/profile.js');
    const { entitesLore } = await import('/js/data/entityLore.js');
    const directory = './media/lore/entites/';
    function load(className, ambiance) {
      entitesLore.unshift({ class: className, ambiance });
      try {
        const { ambianceDiv } = createEntityLore({ class: className });
        const image = ambianceDiv.querySelector('img');
        const filename = () => image.src.split('/').pop();
        const files = [filename()];
        return new Promise((resolve, reject) => {
          image.addEventListener('load', () => resolve(files));
          image.addEventListener('error', () => {
            if (files.length >= 3 || image.complete) reject(new Error(`Lore image failed: ${files.join(', ')}`));
            else files.push(filename());
          });
        });
      } finally {
        entitesLore.shift();
      }
    }
    return Promise.all([
      load('pleureuse-transcandee', directory + 'lore-alpha-poulet.jpg'),
      load('test-missing', directory + 'lore-alpha-poulet.jpg'),
      load('test-missing', directory + 'test-missing-custom.jpg'),
      load('test-missing', 'media/lore/entites/lore-test-missing.jpg'),
      load('test-missing', null),
    ]);
  });
  assert.deepEqual(attempts, [
    ['lore-pleureuse-transcandee.jpg'],
    ['lore-test-missing.jpg', 'lore-alpha-poulet.jpg'],
    ['lore-test-missing.jpg', 'test-missing-custom.jpg', 'lore-unknown.jpg'],
    ['lore-test-missing.jpg', 'lore-unknown.jpg'],
    ['lore-test-missing.jpg', 'lore-unknown.jpg'],
  ], 'Lore uses the class image, then the configured image, then the placeholder, without retries');
}

try {
  for (const [label, viewport, touch, side] of [
    ['desktop', { width: 1920, height: 900 }, false, 'A'],
    ['laptop', { width: 1280, height: 800 }, false, 'B'],
    ['portrait', { width: 390, height: 844 }, true, 'A'],
    ['landscape', { width: 844, height: 390 }, true, 'B'],
  ]) {
    const page = await browser.newPage({ viewport, hasTouch: touch, isMobile: touch });
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelector('#game-version')?.textContent.includes('-dev'));
    if (label === 'desktop') await verifyLoreImages(page);
    await page.evaluate(async side => {
      const { entites, enrichEntityStats } = await import('/js/entities/runtime.js');
      const { createCodexEntityScan } = await import('/js/ui/codex/index.js');
      const owner = enrichEntityStats({ id: 777060, name: 'Mouche asticoteuse', class: 'mouche-asticoteuse', gender: 'w',
        type: 'sbire', sprite: './media/entites/mouche-asticoteuse/sprite.png', portrait: './media/entites/mouche-asticoteuse/portrait.jpg',
        side, nickname: 'Zéphyr', role: 'tank', level: 1, attacks: ['autoAttack'],
        baseStats: { HP: 80, extraLife: 2, will: 10, strength: 8, intelligence: 8, agility: 6, physicalDamage: 35, magicalDamage: 6, weaponMastery: 30, indestructibility: 80, bloodFury: 20 }, stuff: [] });
      entites.splice(0, entites.length, owner);
      window.selectedArmyA = [owner];
      localStorage.setItem('selectedArmyA', JSON.stringify([owner]));
      document.querySelectorAll('.entitylootContainer, #black-overlay').forEach(node => node.remove());
      const host = document.querySelector('#game-windows .Game-UI');
      host.style.cssText = 'position:fixed;inset:0;z-index:2000000;display:block;background:#191414;';
      const menu = document.createElement('div'); menu.className = 'menu-map-container'; host.replaceChildren(menu);
      const codex = createCodexEntityScan(owner, menu, `codex-entity_${owner.id}`);
      codex.querySelector('.codex-profil').parentElement.click();
      const reference = document.createElement('div'); reference.id = 'combat-portrait-reference';
      reference.className = 'portrait-container sbire'; reference.style.cssText = 'position:absolute;width:110px;height:120px;visibility:hidden;';
      const frame = document.createElement('div'); frame.className = `portrait-cadre sbire ${side}`;
      const image = document.createElement('img'); image.className = `portrait-sprite side-${side}`; image.src = owner.portrait;
      reference.append(frame, image); host.append(reference);
    }, side);
    await page.locator('.codex-profile-title-portrait img, #combat-portrait-reference img').evaluateAll(nodes => Promise.all(nodes.map(node => node.decode())));
    const measurements = await page.evaluate(async () => {
      const { screenEffectRect } = await import('/js/ui/viewport.js');
      const rect = node => screenEffectRect(node.getBoundingClientRect());
      const root = document.querySelector('.codex-profile-details'), heading = root.querySelector('.codex-profile-heading');
      const portrait = heading.querySelector('.codex-profile-title-portrait'), identity = heading.querySelector('.codex-profile-identity');
      const imageGeometry = container => {
        const c = rect(container), image = container.querySelector('img'), i = rect(image);
        return [i.left - c.left, i.top - c.top, i.width, i.height, getComputedStyle(image).transform];
      };
      const h = rect(heading), p = rect(portrait), i = rect(identity), summary = rect(root.querySelector('.codex-profile-summary-title'));
      return { portrait: imageGeometry(portrait), reference: imageGeometry(document.getElementById('combat-portrait-reference')),
        identityBeside: i.left >= p.right && Math.abs((i.top + i.bottom - p.top - p.bottom) / 2) <= 1,
        summaryGap: summary.top - h.bottom, summaryHeight: summary.height, headingHeight: h.height,
        overflow: heading.scrollWidth - heading.clientWidth,
        history: heading.querySelector('.codex-profile-history').textContent,
        version: document.querySelector('#game-version').textContent };
    });
    assert.ok(measurements.portrait.slice(0, 4).every((value, i) => Math.abs(value - measurements.reference[i]) < .01)
      && measurements.portrait[4] === measurements.reference[4], label + ': portrait framing matches combat');
    assert.ok(measurements.identityBeside && measurements.summaryGap <= 10 && measurements.summaryGap >= 0
      && measurements.summaryHeight < 28 && measurements.overflow <= 1, label + ': compact aligned heading ' + JSON.stringify(measurements));
    assert.match(measurements.history, /Jours possédés.*Combats menés.*Rôle principal en combat/);
    await page.screenshot({ path: `${output}/${label}.png` });
    if (label === 'desktop') {
      await page.locator('.codex-profile-details').screenshot({ path: `${output}/profile-panel.png` });
      await page.locator('.section-content.profil').evaluate(node => { node.style.width = '380px'; });
      await page.locator('.codex-profile-identity .entite-stat-name').evaluate(node => { node.textContent = 'Mouche asticoteuse au nom exceptionnellement long'; });
      assert.ok(await page.locator('.codex-profile-heading').evaluate(node => node.scrollWidth <= node.clientWidth + 1), 'Narrow heading wraps long names without overflow');
      await page.locator('.codex-profile-heading').screenshot({ path: `${output}/narrow-heading.png` });
    }
    const ownerCheck = await page.evaluate(async () => {
      const { entites } = await import('/js/entities/runtime.js');
      const { createExtraLifeView } = await import('/js/ui/codex/stats.js');
      const owner = entites[0];
      const view = createExtraLifeView(owner), text = view.querySelector('.resurrections-owner-name');
      return { text: text.textContent, tooltip: text.title };
    });
    assert.equal(ownerCheck.text, 'de Zéphyr');
    assert.equal(ownerCheck.tooltip, 'Mouche asticoteuse — Niveau 1');
    reports.push({ label, measurements, ownerCheck }); console.log('PASS', label, 'combat framing, adjacent text, compact spacing, overflow');
    await page.close();
  }
  assert.deepEqual(errors, [], 'No browser runtime errors');
  await writeFile(`${output}/report.json`, JSON.stringify({ reports, errors }, null, 2));
} finally { await browser.close(); await new Promise(done => server.close(done)); }
