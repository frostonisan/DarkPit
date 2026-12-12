import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = resolve('docs'), output = resolve('outputs/fix-umbra-effects-20261203/browser');
await mkdir(output, { recursive: true });
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  if (!file.startsWith(root + sep)) return res.writeHead(403).end();
  try { res.setHeader('Content-Type', ({ '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml' })[extname(file)] || 'application/octet-stream'); res.end(await readFile(file)); }
  catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome', headless: true });

const errors = [];
async function fixture(config = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', error => errors.push(error.message));
  page.testLog=[];page.on('console',message=>page.testLog.push(message.text()));
  page.on('console', message => { if (message.type()==='error' && !message.text().includes('Failed to load resource')) console.error(message.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  await page.evaluate(async config => {
    window.P = await import("/js/combat/pause.js"); await P.restorePausedCombat();
    window.Clock = await import("/js/combat/clock.js");
    const U = await import("/js/ui/application.js");
    const E = await import("/js/entities/runtime.js");
    const C = await import("/js/rendering/entities.js");
    const S = await import("/js/storage/gameStorage.js");
    const template = (await import("/js/data/entityTemplates.js")).entitesNest.find(e => e.serial === 900013);
    U.createGameContainer(); U.GameUi(); S.setAdminMode(true); window.levelRunning = 'admin';
    document.querySelector('.worldmap')?.remove();
    const store = await import("/js/storage/sessionStorage.js");
    store.beginAdminSession(); window.currentStageId = 'pause-test';
    store.gameStorage.setItem('GameStages', JSON.stringify({stages:[{id:'pause-test',level_type:'admin'}]}));
    store.gameStorage.setItem('currentLevel','pause-test');
    window.baseStorage = JSON.stringify(Object.entries(window.localStorage).sort());
    const grid = document.createElement('div'); grid.id = 'hexGrid';
    grid.style.cssText = 'position:absolute;top:100px;left:180px;width:850px;height:500px';
    document.getElementById('game-container').append(grid); E.entites.length = 0;
    for (const [i, side] of ['A', 'B'].entries()) {
      const hex = document.createElement('div'); hex.className = `hex Side${side} occupied`; hex.dataset.position = String(i + 1);
      hex.style.cssText = `position:absolute;left:${i * 400}px;top:50px;width:180px;height:200px`; grid.append(hex);
      const own = config[side] || {};
      const magic = own.magic || false;
      const entity = E.enrichEntityStats({ ...structuredClone(template), id: 999820 + i, name: `Simultané ${side}`, side,
        type: 'sbire', role: 'gueux', position: String(i+1), level: 1, awakening: 1, stuff: {}, stats: {}, modifierStats: {},
        baseStats: { HP: 1000, strength: 0, intelligence: 0, agility: side === 'A' ? 150 : 0, physicalDamage: 40, magicalDamage: 40,
          speed: config.speed ?? 60000, extraLife: own.extraLife || 0, astrality: side === 'A' ? 1 : 0 },
        attacks: [{ functionName: 'simultaneous-test', attackId: 'simultaneous-test', displayName: 'Impact simultané',
          combatFunction: own.support ? 'Support' : 'Attaquant', attacknature: [magic ? 'magicalDamage' : 'physicalDamage'],
          attackRange: [own.range || 'melee'], attackTarget: [own.support ? 'ally' : 'enemy'], deadTarget: ['no'], type: [], effets: own.support ? ['heal'] : [], selfEffects: [],
          preparationTime: own.preparation ?? 500, executionTime: own.execution ?? 1800, recoveryTime: own.recovery ?? 300, cooldown: 20000,
          physicalRatio: magic ? 0 : 1, magicalRatio: magic ? 1 : 0, piercingRatio: 0 }] });
      entity.statut = ['alive']; entity.isDEAD = false; E.entites.push(entity);
      const created = C.createEntiteInDOM(entity); hex.append(created.element); await created.spriteReady;
    }
    window.E = E; window.G = await import("/js/app/state.js"); window.F = await import("/js/combat/loop.js");
    G.configureBattleActionManager({ createStartButton: container=>container, createFleeButton: container=>container, createQuitButton: container=>container });
    window.Timeline = await import("/js/combat/timeline.js"); window.Attacks = await import("/js/combat/attacks.js");
    window.Sim = await import("/js/debug/simulation.js"); window.snapshot = Sim.captureSimulationBoard();
    window.entries = [];
    window.addEventListener('combatLogEntry', event => {
      const { type, data } = event.detail;
      entries.push({ type, at: Timeline.combatNow(), side: data.attacker?.side || data.entity?.side, damage: data.damage });
    });
  }, config);
  return page;
}

try {
 const page=await fixture();
 const result=await page.evaluate(async()=>{
  const A=await import('/js/combat/effects.js'),D=await import('/js/combat/statistics.js');
  const e=E.entites[0];e.seuilUmbra=1500;Object.assign(e.baseStats,{astrality:1500,strength:1500,intelligence:1500,agility:1500,HP:1000});
  E.recomputeEntityStats(e,{equippedItems:[],persistEquipment:false,skipReverseArchetype:true});
  G.startGame();await P.pauseCombat();
  A.clearAstralityEffects(e);A.startAstralCooldown(e);
  const cooldown={actual:A.astralCooldownRemaining(e),expected:D.calculateAstralCooldown(e).seconds};
  A.clearAstralityEffects(e);A.startAstralReturn(e);
  const actual=structuredClone(A.getAstralityRuntime(e).return),expected=D.calculateAstralReturn(e);
  A.clearAstralityEffects(e);
  return {cooldown,return:{actualHP:actual.amount,expectedHP:expected.amount,actualSeconds:actual.durationMs/1000,expectedSeconds:expected.seconds}};
 });
 assert.equal(result.return.actualHP,result.return.expectedHP,'Combat and helper use the same owner limit');
 assert.ok(Math.abs(result.cooldown.actual-result.cooldown.expected)<1e-6);
 assert.ok(Math.abs(result.return.actualSeconds-result.return.expectedSeconds)<1e-6);
 const resetPage=await browser.newPage();
 await resetPage.route('**/__tests/entity-reset.js', route => route.fulfill({ contentType: 'text/javascript',
   path: resolve('scripts/browser-fixtures/entityReset.js') }));
 resetPage.on('pageerror',error=>errors.push(error.message));
 await resetPage.goto(`http://127.0.0.1:${server.address().port}/index.html`);
 const reset=await resetPage.evaluate(async()=>
   (await import('/__tests/entity-reset.js')).runEntityResetBrowserChecks());
 assert.equal(reset.ok,true);
 await resetPage.close();
 assert.deepEqual(errors,[]);
 await writeFile(resolve(output,'astral-limit-fixed.json'),JSON.stringify({result,errors},null,2));
 console.log(JSON.stringify({passed:true,...result,errors}));
 await page.close();
} finally {await browser.close();await new Promise(done=>server.close(done));}
