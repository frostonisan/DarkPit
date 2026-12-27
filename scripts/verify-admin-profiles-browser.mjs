import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, extname, relative, sep } from 'node:path';
import { chromium } from 'playwright';
import { dismissStarterForFixture } from './browser-test-fixture.mjs';

const root = resolve('docs'), output = resolve('outputs/admin-profiles-20261204');
await mkdir(output, { recursive: true });
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  const rel = relative(root, file);
  if (rel === '..' || rel.startsWith('..' + sep)) return res.writeHead(403).end();
  try {
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' })[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ channel: process.env.VERIFY_BROWSER || 'chrome', headless: true });
const reports = [];
try {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport, hasTouch: viewport.width < 500 });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
    await dismissStarterForFixture(page);
    const checks = await page.evaluate(async () => {
      const E = await import('/js/entities/runtime.js'), S = await import('/js/storage/gameStorage.js');
      const A = await import('/js/entities/armies.js'), Admin = await import('/js/debug/admin.js');
      const C = await import('/js/ui/codex/index.js'), U = await import('/js/ui/application.js');
      const Items = await import('/js/items/itemManager.js'), Loot = await import('/js/items/loot.js');
      const Spawn = await import('/js/entities/spawn.js');
      const { isAdminEntity } = await import('/js/data/entityNest.js');
      const checks = [], check = (condition, label) => { if (!condition) throw Error(label); checks.push(label); };
      const rejects = async (action, label) => { let rejected = false; try { await action(); } catch { rejected = true; } check(rejected, label); };
      const profiles = E.entitesNestUp.filter(isAdminEntity);
      const normal = E.entitesNestUp.find(e => e.serial === 11);
      const { attackDetails } = await import('/js/data/attackList.js');
      const { adminAttackDetails, isAdminAttack } = await import('/js/data/adminAttacks.js');
      const { resolveAttackDefinitionForEntity } = await import('/js/combat/attackResolution.js');
      const checkCatalog = enabled => {
        check(attackDetails.length === (enabled ? 25 : 18), 'Catalogue size for admin=' + enabled);
        for (const shot of adminAttackDetails) {
          const resolved = resolveAttackDefinitionForEntity({}, shot.functionName, attackDetails);
          check(Boolean(resolved) === enabled, shot.functionName + ' availability for admin=' + enabled);
        }
      };
      checkCatalog(false);
      check(profiles.length === 19, 'All 14 new carriers and five existing admin profiles are reserved');
      check(profiles.every(e => e.attackDetails.length > 0), 'Reserved templates keep attacks on a normal boot');
      check(E.entitesNestUp.filter(e => !isAdminEntity(e)).every(e => !e.attackDetails.some(isAdminAttack)),
        'No playable template depends on a test attack');
      window.levelRunning = 'worldmap'; S.setAdminMode(false);
      document.body.innerHTML = '<div id="game-shell"><div id="game-container"><div class="Game-UI"></div><div id="hexGrid" class="hex-grid"></div></div></div>';
      const host = document.querySelector('.Game-UI');
      U.EntityNewGameStarter([...profiles.map(e => e.id), normal.id, 1], 'game-container');
      const starters = [...document.querySelectorAll('.entite-loot-name')].map(e => e.textContent);
      check(starters.length === 2 && starters.every(name => !name.includes('-admin')), 'Only playable Grouille and Mouche in starter choices');
      document.querySelector('.entitylootContainer').remove();
      for (const profile of profiles) {
        check(!A.canRecruitEntity(profile, { source: 'shop' }), `${profile.name}: normal recruitment rejected`);
        await rejects(() => A.generateArmyA({ unitIds: [profile.id] }, E.entitesNestUp), `${profile.name}: normal army creation rejected`);
        await rejects(() => Spawn.createEntityIngame(profile, { side: 'A' }), `${profile.name}: normal spawn rejected`);
        check(C.createEntityCodex(profile, host) === null, `${profile.name}: normal Codex rejected`);
      }
      for (const admin of [false, true]) {
        S.setAdminMode(admin);
        checkCatalog(admin);
        for (let trial = 0; trial < 8; trial++) {
          window.currentStageId = `profiles-${admin}-${trial}`;
          S.saveToLocalStorage('ArmyB', { armies: {} });
          const army = A.selectRandomEntitiesForSideB(E.entitesNestUp, 15, 3, 5, 100, 0, 0);
          check(army.length > 0 && army.every(e => !isAdminEntity(e)), `Random army ${admin}/${trial} excludes admin profiles`);
        }
        E.entites.splice(0, E.entites.length, ...profiles.map(e => ({ ...e, side: 'B' })));
        for (let i = 0; i < 80; i++) {
          const bundle = Loot.rewardPlayerA(`profiles-loot-${admin}-${i}`);
          check(bundle.entities.length === 1 && bundle.entities.every(e => !isAdminEntity({ serial: e.sourceSerial })), `Reward ${admin}/${i}: admin-only context falls back to normal catalogue`);
        }
        E.entites.length = 0;
      }
      S.setAdminMode(false);
      window.currentStageId = 'profiles-scripted';
      S.saveToLocalStorage('ArmyB', { armies: {} });
      S.saveToLocalStorage('GameStages', { stages: [{ id: window.currentStageId, scripted_entites: { sbires: [{ serial: profiles[0].serial, level: 1 }], lords: [] } }] });
      await rejects(() => A.selectScriptedEntitiesForSideB(E.entitesNestUp), 'Scripted normal army refuses reserved serial');
      S.saveToLocalStorage('ArmyB', { armies: { ArmyB_profiles: { entities: [...profiles, normal] } } });
      window.currentStageId = 'profiles';
      check(A.selectScriptedEntitiesForSideB(E.entitesNestUp).length === 1, 'Stored scripted army filters reserved profiles');
      check(A.selectRandomEntitiesForSideB(E.entitesNestUp, 15, 3, 5, 100, 0, 0).length === 1, 'Stored random army filters reserved profiles');
      S.setAdminMode(true);
      S.saveToLocalStorage('selectedArmyA', []);
      const owned = profiles.map(e => A.addEntityToArmyA(structuredClone(e), 1, { source: 'shop' }));
      const saved = JSON.stringify(S.loadFromLocalStorage('selectedArmyA', []));
      owned.forEach(e => C.createEntityCodex(e, host));
      check(host.querySelectorAll('[data-admin-entity]').length === profiles.length, 'All owned admin Codex entries visible in admin');
      const mosaic = document.createElement('div'); host.append(mosaic);
      Items.displayShopItems(mosaic);
      const offers = [...mosaic.querySelectorAll('.item-wrapper')].map(n => n._shopEntity).filter(isAdminEntity);
      check(offers.length === profiles.length && profiles.every(e => offers.some(offer => offer.serial === e.serial)),
        'Admin shop offers every reserved profile');
      window.levelRunning = 'admin'; window.currentStageId = 'admin-profiles';
      S.saveToLocalStorage('GameStages', { stages: [{ id: window.currentStageId, level_type: 'admin' }] });
      Admin.initializeAdminLevel(E.entitesNestUp);
      const list = document.getElementById('admin-entity-list');
      check(profiles.every(e => [...list.querySelectorAll('.admin-entity-catalog-main')].some(n => n.textContent === e.name)), 'Admin spawn catalogue exposes every reserved profile by name');
      // Real spawn through the common pipeline, then live mode switch.
      const hex = document.createElement('div'); hex.id = 'hex_1'; hex.className = 'hex SideA';
      Object.assign(hex.dataset, { position: 'hex_1', row: '0', col: '0' });
      hex.innerHTML = '<div class="socle"></div>'; document.getElementById('hexGrid').append(hex);
      const actor = await Spawn.createEntityIngame(profiles.find(e => e.name === 'porc-admin'), { side: 'A', position: 'hex_1' });
      checkCatalog(true);
      check(actor.currentAttack?.functionName === 'shot-p-c', 'Admin spawn has a functional contact shot');
      const modified = { ...structuredClone(normal), id: 'editor-shot', attacks: ['shot-b-r'],
        attackDetails: [structuredClone(adminAttackDetails.find(a => a.functionName === 'shot-b-r'))] };
      window.selectedArmyA = [modified, normal];
      check(E.entites.includes(actor) && document.getElementById(`Box_Entite_${actor.id}`), 'Reserved profile can actually spawn in admin');
      S.setAdminMode(false);
      checkCatalog(false);
      check(window.selectedArmyA.length === 1 && window.selectedArmyA[0] === normal,
        'A custom test loadout is excluded while the regular unit stays playable');
      check(!E.entites.some(isAdminEntity) && !document.getElementById(`Box_Entite_${actor.id}`), 'Switching to normal removes active admin actors');
      check(!host.querySelector('[data-admin-entity]'), 'Switching to normal removes open admin Codex entries');
      check(![...mosaic.querySelectorAll('.item-wrapper')].some(n => isAdminEntity(n._shopEntity)), 'Open shop refreshes to normal without reserved offers');
      check(JSON.stringify(S.loadFromLocalStorage('selectedArmyA', [])) === saved, 'Mode switch preserves saved admin instances');
      E.entites.length = 0; E.injectSavedEntities();
      check(E.entites.length === 0, 'Saved admin army cannot be injected into normal play');
      S.setAdminMode(true); E.injectSavedEntities();
      checkCatalog(true);
      check(E.entites.length === profiles.length, 'Saved profiles available again after admin reactivation');
      return checks;
    });
    for (const enabled of [true, false]) {
      await page.evaluate(async enabled => {
        const S = await import('/js/storage/gameStorage.js');
        S.setAdminMode(enabled);
        S.saveToLocalStorage('selectedArmyA', []);
      }, enabled);
      await page.reload();
      const names = await page.evaluate(async () => {
        await import('/js/storage/gameStorage.js');
        const { attackDetails } = await import('/js/data/attackList.js');
        return attackDetails.map(a => a.functionName);
      });
      assert.equal(names.length, enabled ? 25 : 18);
      assert.ok(names.includes('regard-vide'));
      assert.equal(names.filter(name => name.startsWith('shot-')).length, enabled ? 7 : 0);
    }
    assert.deepEqual(errors, [], 'No uncaught browser errors');
    await page.screenshot({ path: resolve(output, `${viewport.width}.png`) });
    reports.push({ viewport, checks });
    await page.close();
  }
  await writeFile(resolve(output, 'checks.json'), JSON.stringify(reports, null, 2));
  console.log(`PASS: ${reports.reduce((n, r) => n + r.checks.length, 0)} checks, desktop and portrait mobile.`);
} finally { await browser.close(); await new Promise(done => server.close(done)); }
