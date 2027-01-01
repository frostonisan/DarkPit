import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, relative } from 'node:path';
import assert from 'node:assert/strict';

const root = resolve('docs');
const mime = { '.js':'text/javascript', '.css':'text/css', '.html':'text/html', '.png':'image/png', '.svg':'image/svg+xml', '.jpg':'image/jpeg', '.gif':'image/gif', '.ttf':'font/ttf', '.json':'application/json' };
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  if (relative(root, file).startsWith('..')) return res.writeHead(403).end();
  try {
    res.setHeader('Content-Type', mime[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ channel:'chrome', headless:true });
const errors = [];
async function mount(page, key, step, attributes, restore = false) {
  await page.evaluate(async ({ key, step, attributes, restore }) => {
    const E = await import('/js/entities/runtime.js');
    const S = await import('/js/storage/gameStorage.js');
    const U = await import('/js/entities/progression.js');
    const G = await import('/js/app/state.js');
    const UI = await import('/js/ui/application.js');
    const C = await import('/js/ui/codex/index.js');
    window.levelRunning = 'worldmap';
    G.setGameOver(false);
    const actor = restore ? S.loadFromLocalStorage('selectedArmyA')[0]
      : structuredClone(E.entitesNestUp.find(e => /mouche astic/i.test(e.name)));
    if (!restore) {
      const current = { key, level:1, step, uid:'arc-test', milestone:Array(step).fill('force') };
      Object.assign(actor, { id:999769, side:'A', level:{current:step+2, max:100}, archetypeFrozen:false,
        Archetype:{ current, inProgress:[structuredClone(current)], achieve:[] } });
      Object.assign(actor.baseStats, attributes);
      delete actor.reverseArchetype;
      actor.modifierStats.durable.levelUpMeta = {source:'manualLevelUp', confirmedLevel:step+2};
      E.recomputeEntityStats(actor, {skipReverseArchetype:true});
      S.saveToLocalStorage('selectedArmyA', [actor]);
      U.setPlayerExperience(10000000);
    }
    E.entites.splice(0, E.entites.length, actor);
    window.selectedArmyA = [actor];
    UI.createGameContainer();
    UI.GameUi();
    document.querySelectorAll('.entitylootContainer,#black-overlay').forEach(el => el.remove());
    S.saveToLocalStorage('CodexMenuIndex', 4);
    C.EntityCodexDetails(actor.id);
  }, {key,step,attributes,restore});
  await page.waitForSelector('.level-up-section .axis-line',{state:'attached'});
}
const action = (page, selector) => page.locator('.level-up-section ' + selector).first().evaluate(el => el.click());
const point = (page, short, side = 'right') => action(page, '.axis-line[data-short='+short+'] .'+side+'-arrow');
const saved = page => page.evaluate(async () => (await import('/js/storage/gameStorage.js')).loadFromLocalStorage('selectedArmyA')[0]);
async function open(page) {
  page.on('pageerror', e => { errors.push(e.stack); console.warn(e.message); });
  await page.goto('http://127.0.0.1:' + server.address().port + '/index.html');
  await page.waitForSelector('#game-container',{state:'attached'});
}
const waitFree = page => page.waitForSelector('.level-up-section:not([aria-busy])', {state:'attached'});
const confirm = page => action(page, '.confirm-button.yes');
const earned = actor => actor.attackEssenceInventory.linkedItems.filter(item => item.provenance?.rewardId);
function checkHypercognition(actor, id) {
  assert.equal(actor.modifierStats.durable.statLeveled.hypercognition, 1);
  assert.deepEqual(earned(actor).map(item => [item.provenance.rewardId, item.color]), [[id, 'blue']]);
}

try {
  const page = await browser.newPage({ viewport:{width:1440,height:900} });
  page.setDefaultTimeout(15000);
  await open(page);
  // Titan avant le point, Golgoth après la réparation, retour à Titan après le sertissage.
  await mount(page, 'golgoth', 23, {strength:17, agility:1, intelligence:0});
  await point(page, 'F');
  await page.waitForSelector('.milestone-scene[data-effect=broken] .gemme.force', {state:'attached'});
  await point(page, 'I');
  await point(page, 'F', 'left');
  await confirm(page);
  assert.equal(await page.locator('.level-up-section .level-future').textContent(), '26');
  assert.equal((await saved(page)).level.current, 25);
  await waitFree(page);
  const repaired = '.level-up-section [data-index="24"].attaque-3:not(.filled)';
  await page.waitForSelector(repaired, {state:'attached'});
  await confirm(page);
  const first = await saved(page);
  assert.equal(first.Archetype.current.key, 'golgoth');
  assert.equal(first.Archetype.current.step, 24);
  assert.deepEqual(first.modifierStats.durable.statLeveled, {strength:1});
  assert.equal(earned(first).length, 0);

  await page.reload();
  await page.waitForSelector('#game-container', {state:'attached'});
  await mount(page, null, null, null, true);
  await page.waitForSelector(repaired, {state:'attached'});
  await point(page, 'I');
  await waitFree(page);
  await point(page, 'I', 'left');
  await page.waitForSelector(repaired, {state:'attached'});
  await point(page, 'I');
  await waitFree(page);
  await confirm(page);
  const second = await saved(page);
  assert.equal(second.level.current, 27);
  assert.equal(second.Archetype.current.key, 'titan');
  assert.equal(second.Archetype.current.step, 0);
  const previous = second.Archetype.inProgress.find(entry => entry.key === 'golgoth');
  assert.equal(previous.step, 25);
  assert.deepEqual(previous.milestone.slice(-2), ['force', 'intelligence']);
  checkHypercognition(second, 'golgoth:1:25');

  // Le point crée une égalité. Seule la Force était dominante avant la dépense.
  const mobile = await browser.newPage({
    isMobile:true, hasTouch:true, viewport:{width:390,height:844}, reducedMotion:'reduce',
  });
  await open(mobile);
  await mount(mobile, 'archon', 19, {strength:15, agility:14, intelligence:14});
  await point(mobile, 'I');
  await waitFree(mobile);
  await mobile.waitForSelector('.level-up-section [data-index="19"].attaque-3.filled.intelligence');
  await confirm(mobile);
  const mutation = await saved(mobile);
  assert.equal(mutation.Archetype.current.step, 20);
  assert.deepEqual(mutation.Archetype.current.mutationStages, {19:'attaque-3'});
  checkHypercognition(mutation, 'archon:1:20');

  // La dernière Mutation se termine avant l'animation de fin de cycle.
  await page.reload();
  await page.waitForSelector('#game-container', {state:'attached'});
  await page.emulateMedia({reducedMotion:'reduce'});
  await mount(page, 'archon', 59, {strength:21, agility:20, intelligence:20});
  const finish = async () => {
    await point(page, 'I');
    await page.waitForFunction(() =>
      document.querySelector('.level-up-section .archetype-lvl-label')?.textContent.includes('0/60') &&
      document.querySelector('.level-up-section .confirm-button.yes').style.pointerEvents !== 'none');
  };
  await finish();
  await point(page, 'I', 'left');
  await page.waitForFunction(() =>
    document.querySelector('.level-up-section .archetype-lvl-label')?.textContent.includes('59/60'));
  await finish();
  await confirm(page);
  const final = await saved(page);
  assert.equal(final.Archetype.current.level, 2);
  assert.equal(final.Archetype.current.step, 0);
  assert.equal(final.Archetype.achieve.find(a => a.key === 'archon').mutationStages[59], 'attaque-3');
  assert.equal(final.modifierStats.durable.statLeveled.hypercognition, 1);
  assert.deepEqual(errors, []);
  console.log('OK · Codex, blocage, rechargement, changement de voie, annulation et Mutation mobile.');
} finally {
  await browser.close();
  server.close();
}
