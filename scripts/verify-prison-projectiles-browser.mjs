import { positionCampaign } from './worldmap-fixture.mjs';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { chromium } from 'playwright';

const root = resolve('docs'), output = resolve(process.env.VERIFY_OUTPUT || 'outputs/prison-projectiles');
await mkdir(output, { recursive: true });
const mime = { '.js':'text/javascript', '.html':'text/html', '.css':'text/css', '.svg':'image/svg+xml', '.webp':'image/webp',
  '.png':'image/png', '.gif':'image/gif', '.jpg':'image/jpeg', '.mp3':'audio/mpeg' };
const server = createServer(async (req, res) => {
  const path = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  if (!path.startsWith(root + sep)) return res.writeHead(403).end();
  try { res.setHeader('Content-Type', mime[extname(path)] || 'application/octet-stream'); res.end(await readFile(path)); }
  catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ channel: process.env.VERIFY_BROWSER || 'chrome', headless: true });

// Only prepare the player's roster. The map generates the opposing army, places
// the units and starts its own combat through the ordinary level controls.
async function equipArmy() {
  // Both ranged profiles are reserved for the editor, including after reload.
  const { setAdminMode } = await import('/js/storage/playerState.js');
  setAdminMode(true);
  const { entitesNest } = await import('/js/data/entityNest.js');
  const { enrichEntityStats } = await import('/js/entities/model.js');
  const { updateEntityAttackDefinition } = await import('/js/combat/attackResolution.js');
  const { ATTACK_ESSENCE_COLORS, attackDetails } = await import('/js/data/attackList.js');
  const { saveToLocalStorage } = await import('/js/storage/valueStorage.js');
  const colors = Object.values(ATTACK_ESSENCE_COLORS);
  const squad = Array.from({ length: 8 }, (_, mask) => {
    const essences = colors.filter((_, i) => mask & (1 << i));
    const base = entitesNest.find(unit => unit.serial === (mask & 2 ? 4 : 8));
    const actor = enrichEntityStats({ ...structuredClone(base), id: 78100 + mask, side: 'A', level: 1,
      statut: ['alive'], stats: {}, stuff: {}, resourceStocks: {} });
    const essenceSlots = (essences.length ? essences : [null]).map(color => ({ kind: 'open', color }));
    updateEntityAttackDefinition(actor, actor.attackDetails[0], { essences, essenceSlots }, attackDetails);
    return actor;
  });
  saveToLocalStorage('selectedArmyA', squad);
  window.selectedArmyA = squad;
}
try {
  for (const blocked of [false, true]) {
    const mode = blocked ? 'sans-webp' : 'normal';
    const context = await browser.newContext({ viewport: { width: 1536, height: 864 } });
    const page = await context.newPage();
    const requests = new Map(), errors = [];
    let fallbackLoaded = false;
    page.on('pageerror', err => errors.push(err.message));
    await page.addInitScript(() => {
      window.impacts = 0;
      addEventListener('combatLogEntry', ({ detail }) => {
        if (detail.type === 'damage_resolution') window.impacts++;
      });
    });
    page.on('response', r => {
      if (r.url().endsWith('/projectileFallback.js')) fallbackLoaded = true;
      if (r.url().includes('/projectiles/nature-')) requests.set(r.url(), (requests.get(r.url()) || 0) + 1);
    });
    if (blocked) await page.route('**/projectiles/nature-*.webp', route => route.fulfill({ status: 404, body: '' }));
    await page.goto('http://127.0.0.1:' + server.address().port + '/index.html');
    await page.locator('.entity-loot').first().waitFor();
    await page.evaluate(equipArmy);
    await page.evaluate(positionCampaign, { seed: 41, here: 3 });
    await page.reload();
    await page.locator('[data-id="9"] .level-button[data-biome="prison"][data-totalpoints="15"]').click();
    await page.locator('.loading-h2.loaded').click();
    await page.waitForFunction(() => {
      const hud = document.querySelector('.hud-ingame');
      return !document.querySelector('.loading-screen') && hud?.style.opacity === '1' && !hud.style.transition;
    });
    const before = await page.evaluate(async () => {
      const { entites } = await import('/js/entities/battleRoster.js');
      const { getAttackNatureRules } = await import('/js/combat/attackNature.js');
      const { cachedResourceImage } = await import('/js/data/loaderList.js');
      const shots = entites.filter(e => e.side === 'A').map(e => getAttackNatureRules(e.attackDetails[0]).key);
      const images = shots.map(key => cachedResourceImage(`./media/assets/projectiles/nature-${key}.webp`)).filter(Boolean);
      const enemies = entites.filter(e => e.side === 'B').map(e => ({ id: e.id, name: e.name, hp: e.stats.HP.current }));
      // Check the decoded art before launch. The head anchor is (120, 32)
      // and the trail sample is 40 CSS pixels behind it, on a 2x sheet.
      const sheet = document.createElement('canvas');
      sheet.width = 304;
      sheet.height = 2144;
      const ctx = sheet.getContext('2d', { willReadFrequently: true });
      const artwork = images.map(image => {
        ctx.clearRect(0, 0, sheet.width, sheet.height);
        ctx.drawImage(image, 0, 0);
        const rgba = ctx.getImageData(0, 0, sheet.width, sheet.height).data;
        const alpha = (x, y) => rgba[(y * sheet.width + x) * 4 + 3];
        const poses = Array.from({ length: 12 }, (_, frame) => {
          let head = 0, tail = 0;
          for (let y = frame * 128; y < (frame + 1) * 128; y++) {
            if (alpha(240, y) >= 128) head++;
            tail += alpha(160, y);
          }
          return { head: head / 2, tail: tail / 510 };
        });
        const impacts = Array.from({ length: 8 }, (_, frame) => {
          const x = frame % 2 * 152, y = 1536 + Math.floor(frame / 2) * 152;
          for (let j = y; j < y + 152; j++) {
            for (let i = x; i < x + 152; i++) if (alpha(i, j) > 0) return true;
          }
          return false;
        });
        return { poses, impacts };
      });
      return {
        shots, enemies, artwork, mode: window.levelRunning,
        training: entites.some(e => e.isTrainingDummy) || !!document.querySelector('#composition-menu') || !!window.__combatSimulation,
        decoded: images.filter(img => img.naturalWidth === 304 && img.naturalHeight === 2144).length,
        urls: images.map(img => img.src)
      };
    });
    console.log(mode, before.shots, before.enemies);
    assert.equal(before.decoded, blocked ? 0 : 8);
    for (const [i, art] of before.artwork.entries()) {
      const key = before.shots[i];
      for (const { head, tail } of art.poses) {
        assert.ok(head > 0 && head <= 12, `${key} head thickness ${head}px`);
        assert.ok(tail > 0 && tail < 6, `${key} trail coverage ${tail}px`);
      }
      assert.ok(art.impacts.every(Boolean), `${key} must keep all eight impact poses`);
    }
    assert.equal(new Set(before.urls).size, blocked ? 0 : 8);
    assert.ok(before.urls.every(url => url.startsWith('blob:')));
    assert.equal(requests.size, 8);
    assert.ok([...requests.values()].every(count => count === (blocked ? 2 : 1)));
    assert.equal(fallbackLoaded, false, 'A missing sheet uses the original trail without synthesizing another sheet');
    assert.equal(before.mode, 'randomized');
    assert.equal(before.training, false);
    assert.ok(before.enemies.length > 0);
    assert.equal(new Set(before.shots).size, 8);
    // At rest the HUD must match the end of the entrance without keeping a
    // filled animation. Use disposable siblings so the real fight is untouched.
    const hud = await page.evaluate(() => {
      const box = document.querySelector('#hexGrid .entity-visual-calibrated');
      const grid = box.closest('#hexGrid');
      const wasDense = grid.hasAttribute('data-dense-hud');
      grid.toggleAttribute('data-dense-hud', true);
      const icon = box.querySelector('.hud-ingame .role-img:not(.last-target)');
      const copy = icon.cloneNode(false);
      copy.removeAttribute('id');
      icon.after(copy);
      const entrance = copy.getAnimations().find(a => a.animationName === 'GrowHexIcon');
      entrance.finish();
      const pose = getComputedStyle(copy).transform;
      const released = !copy.getAnimations().includes(entrance);
      copy.style.transform = entrance.effect.getKeyframes().at(-1).transform;
      const reference = getComputedStyle(copy).transform;
      copy.remove();
      const anchors = ['aura-container', 'effects-container', 'cast-animation-container'].map(name => {
        const source = box.querySelector('.' + name);
        const anchor = source.cloneNode(false);
        anchor.removeAttribute('id');
        source.after(anchor);
        const bounds = anchor.getBoundingClientRect();
        const hidden = getComputedStyle(anchor).visibility;
        const effect = anchor.appendChild(document.createElement('span'));
        const visible = getComputedStyle(effect).visibility;
        const populated = anchor.getBoundingClientRect();
        effect.remove();
        const cleared = getComputedStyle(anchor).visibility;
        anchor.remove();
        return { name, hidden, visible, cleared, bounds: bounds.toJSON(), populated: populated.toJSON() };
      });
      grid.toggleAttribute('data-dense-hud', wasDense);
      return { pose, reference, released, anchors };
    });
    assert.ok(hud.released && hud.pose !== 'none');
    assert.equal(hud.pose, hud.reference);
    for (const { name, hidden, visible, cleared, bounds, populated } of hud.anchors) {
      assert.deepEqual([hidden, visible, cleared], ['hidden', 'visible', 'hidden'], name);
      assert.deepEqual(bounds, populated, name + ' keeps its anchor');
    }
    const start = page.locator('#startButton');
    await start.evaluate(node => node.scrollIntoView({ block: 'start', inline: 'start' }));
    await start.click();
    assert.equal(await page.locator('#hexGrid').getAttribute('data-dense-hud'), null);
    assert.deepEqual(await page.locator('#game-windows').evaluate(node => [node.scrollLeft, node.scrollTop]), [0, 0]);
    // Random interruptions can delay individual attacks. Require a group of
    // distinct, fully rendered trails passing through the play area together.
    await page.waitForFunction(urls => {
      const visible = new Set();
      if (!urls.length) {
        for (const trail of document.querySelectorAll('.projectile-magic-trail,.projectile-speed-trail')) {
          const head = trail.parentElement.querySelector('.projectile');
          const {x, y, width, height} = trail.getBoundingClientRect();
          const style = getComputedStyle(trail);
          if (width > 0 && height > 0 && x > innerWidth * .37 && x < innerWidth * .78 &&
              y > 0 && y + height < innerHeight && style.visibility === 'visible' && Number(style.opacity) > 0 &&
              getComputedStyle(head).backgroundImage.includes('data:image/png') && style.backgroundImage !== 'none') {
            visible.add(style.backgroundImage);
          }
        }
        return visible.size >= 5;
      }
      for (const node of document.querySelectorAll('.nature-flight.full-tail:not(.head-only)')) {
        const { x, y, width, height } = node.getBoundingClientRect();
        const style = getComputedStyle(node);
        if (width > 0 && height > 0 && x > innerWidth * .37 && x < innerWidth * .78 &&
            y > 0 && y + height < innerHeight && style.visibility === 'visible' &&
            style.width === '152px' && style.backgroundPositionX === '0px' &&
            getComputedStyle(node, '::before').display === 'none' &&
            urls.some(url => style.backgroundImage.includes(url))) visible.add(style.backgroundImage);
      }
      return visible.size >= 5;
    }, before.urls);
    await page.screenshot({ path: resolve(output, mode + '-vol.png') });
    if (blocked) {
      const paused = () => {
        const control = document.querySelector('#combat-pause-control');
        return control?.textContent.includes('Espace pour reprendre') && !control.disabled;
      };
      await page.keyboard.press('Space');
      await page.waitForFunction(paused);
      const readTrails = () => page.locator('.projectile-magic-trail,.projectile-speed-trail').evaluateAll(nodes =>
        nodes.map(node => [node.parentElement.id, getComputedStyle(node).backgroundImage, node.style.transform]));
      const frozen = await readTrails();
      assert.ok(frozen.length > 0);
      assert.equal(await page.locator('.nature-flight').count(), 0);
      await page.reload();
      await page.waitForFunction(paused);
      assert.deepEqual(await readTrails(), frozen, 'Reload keeps each fallback texture, direction and length');
      assert.equal(fallbackLoaded, false);
      await page.keyboard.press('Space');
    }
    await page.waitForFunction(() => window.impacts > 0);
    const readDamage = await page.evaluateHandle(async enemies => {
      const roster = await import('/js/entities/battleRoster.js');
      return () => {
        for (const unit of [...roster.entites, ...roster.removedEntities]) {
          const initial = enemies.find(e => String(e.id) === String(unit.id));
          if (initial && unit.stats.HP.current < initial.hp) return { ...initial, remaining: unit.stats.HP.current };
        }
      };
    }, before.enemies);
    const damage = await (await page.waitForFunction(read => read(), readDamage)).jsonValue();
    assert.ok(damage.remaining < damage.hp);
    console.log('Enemy hit', damage);
    await page.screenshot({ path: resolve(output, mode + '-impacts.png') });
    console.log('PASS', mode, 'impacts', await page.evaluate(() => window.impacts));
    if (!blocked) {
      // Refuse the next *real* army publication, after staging its changes.
      // No synthetic attack or alteration of game state.
      await page.evaluate(() => {
        const set = Storage.prototype.setItem;
        Storage.prototype.setItem = function(key, text) {
          if (this === localStorage && (key === 'ArmyB' || key === 'selectedArmyA'))
            throw new DOMException('Quota de test', 'QuotaExceededError');
          return set.call(this, key, text);
        };
      });
      const pausedOnWrite = () => {
        const button = document.querySelector('#combat-pause-resume');
        return button?.textContent.includes('Réessayer') && !button.hidden && !button.disabled
          && sessionStorage.getItem('DarkPitPausedCombat:available') === '1';
      };
      await page.waitForFunction(pausedOnWrite);
      const pending = await page.evaluate(async () => {
        const s = await import('/js/storage/sessionStorage.js');
        const [key, next, old] = s.captureBlockedWrites()[0];
        return { key, next, old, persistent: localStorage.getItem(key) };
      });
      assert.equal(pending.persistent, pending.old);
      assert.notEqual(pending.next, pending.old);
      page.on('dialog', dialog => dialog.accept());
      await page.reload();
      await page.waitForFunction(pausedOnWrite);
      assert.ok(await page.evaluate(async ({ key, next }) => {
        const s = await import('/js/storage/sessionStorage.js');
        const [k, v] = s.captureBlockedWrites()[0];
        const set = Storage.prototype.setItem;
        Storage.prototype.setItem = function(name, text) {
          set.call(this, name, text);
          if (this === localStorage && name === key && text === next) window.savedRefusedWrite = true;
        };
        return k === key && v === next;
      }, pending));
      await page.locator('#combat-pause-resume').click();
      await page.waitForFunction(() => window.savedRefusedWrite && !document.body.classList.contains('combat-paused'));
      assert.ok(await page.evaluate(async () => !(await import('/js/storage/sessionStorage.js')).hasBlockedWrites()
        && !(await import('/js/combat/clock.js')).isCombatPaused()));
      const navigation = page.waitForEvent('load');
      await page.keyboard.press('F5');
      await navigation;
      await page.locator('#combat-pause-resume').waitFor();
      const armies = async () => {
        const { gameStorage } = await import('/js/storage/sessionStorage.js');
        return ['selectedArmyA', 'ArmyB'].map(key => gameStorage.getItem(key));
      };
      const afterF5 = await page.evaluate(armies);
      assert.ok(afterF5.every(text => JSON.parse(text)));
      await page.close();
      const reader = await context.newPage();
      // Same origin, no boot logic or previous tab's pause snapshot.
      await reader.goto('http://127.0.0.1:' + server.address().port + '/css/base.css');
      assert.deepEqual(await reader.evaluate(armies), afterF5);
      console.log('PASS quota in real combat, reload with pending write, retry, F5 and tab closure');
    }
    assert.deepEqual(errors, []);
    await context.close();
  }
} finally { await browser.close(); server.close(); }
