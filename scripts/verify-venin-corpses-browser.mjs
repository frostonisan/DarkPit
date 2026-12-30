import assert from 'node:assert/strict';
import { createProjectileFixture } from './projectile-test-fixture.mjs';

const fixture = await createProjectileFixture(process.env.VERIFY_OUTPUT || 'outputs/venin-corpses');
try {
  const { page, context, errors } = await fixture.open({ viewport: { width: 1536, height: 864 } });
  await page.locator('.entity-loot').first().waitFor({ state: 'attached' });
  page.on('console', message => {
    if (message.text().startsWith('[ProjectileVisual]')) errors.push(message.text());
  });
  const scene = await page.evaluateHandle(async () => {
    const { entites, entitesNestUp, recomputeEntityStats } = await import('/js/entities/runtime.js');
    const { createEntiteInDOM, stabilizeDeadEntityVisual } = await import('/js/rendering/entities.js');
    const { cleanupEntityAuras } = await import('/js/rendering/auras.js');
    const { createAttackFlight } = await import('/js/combat/attackFlight.js');
    const { resolveAttackImpact } = await import('/js/combat/attackExecution.js');
    const { presentAttackTransport } = await import('/js/rendering/attackTransport.js');
    const { getActiveEffectStates, clearCombatEffects } = await import('/js/combat/effects.js');
    const { loadResource, preloadPracticeProjectiles } = await import('/js/data/loaderList.js');
    const { DEFAULT_DEAD_SPRITE } = await import('/js/data/entityVisuals.js');
    const host = document.getElementById('projectile-fixture');
    host.replaceChildren();
    async function place(serial, id, side, left) {
      const actor = structuredClone(entitesNestUp.find(e => e.serial === serial));
      Object.assign(actor, { id, side, position: 'hex_' + id });
      recomputeEntityStats(actor, { equippedItems: [], persistEquipment: false, skipReverseArchetype: true });
      const hex = document.createElement('div');
      hex.className = 'hex Neutral';
      hex.dataset.position = hex.id = actor.position;
      hex.style.cssText = 'position:absolute;top:45%;left:' + left + '%;width:120px;height:120px';
      host.append(hex);
      entites.push(actor);
      const { element, spriteReady } = createEntiteInDOM(actor);
      hex.append(element);
      await spriteReady;
      return actor;
    }
    const attacker = await place(12, 998001, 'A', 15);
    const target = await place(1, 998002, 'B', 75);
    const venin = attacker.attackDetails.find(a => a.functionName === 'venin');
    let done;
    async function shot(preload) {
      if (preload) await preloadPracticeProjectiles([attacker]);
      const flight = createAttackFlight(attacker, target, venin);
      const duration = 1400;
      const impact = resolveAttackImpact(flight, { at: clock.clockNow() + duration });
      done = presentAttackTransport(flight, impact, { duration, isRange: true, options: {} });
      const node = document.getElementById(flight.id);
      const start = node.style.transform;
      await new Promise(resolve => requestAnimationFrame(resolve));
      clock.freezeCombatClock();
      const pose = node.querySelector('.projectile.poison-fx .nature-flight');
      return { id: flight.id, moving: node.isConnected && node.style.transform !== start,
        cached: !!pose && getComputedStyle(pose).backgroundImage.includes('blob:'),
        fallback: !!node.querySelector('.projectile-magic-trail') };
    }
    async function finish() {
      clock.resumeCombatClock();
      const result = await done;
      const poisons = getActiveEffectStates(target).filter(s => s.kind === 'poison').length;
      clearCombatEffects(target);
      return { result, poisons };
    }
    async function useBlackSphere() {
      const items = await import('/js/items/itemManager.js');
      const { ItemDetails } = await import('/js/data/itemList.js');
      const state = await import('/js/app/state.js');
      const store = await import('/js/storage/gameStorage.js');
      const victim = await place(1, 998003, 'B', 55);
      window.levelRunning = 'worldmap';
      state.refreshStageAccess();
      store.saveToLocalStorage('PlayerSave', { Playerinventory: [], items: [], battleSlots: [] });
      store.savePlayerInfo({ battleSlotCount: 4 });
      const sphere = items.acquireItem(ItemDetails.find(item => item.functionName === 'BlackSphere'), 'test');
      if (!items.moveBattleItem(sphere.itemId, 0)) throw new Error('Sacoche inaccessible');
      window.levelRunning = 'scripted';
      store.setCurrentLevel('satchel-test-stage');
      state.startGame();
      victim.stats.HP.current = 1;
      const result = await items.useConsumableItem(sphere.itemId, victim);
      if (!result.ok || result.warning || !victim.isDEAD || items.getBattleInventoryState().battleSlots.includes(sphere.itemId)) {
        throw new Error('Coup fatal depuis la sacoche non résolu ' + JSON.stringify(result));
      }
      return victim;
    }
    async function death(cached) {
      const victim = cached ? target : await useBlackSphere();
      const canvas = cached ? stabilizeDeadEntityVisual(victim) : document.querySelector('#spriteCanvas_998003.dead-sprite');
      const ctx = canvas.getContext('2d');
      const painted = () => ctx.getImageData(0, 0, canvas.width, canvas.height).data.some((v,i) => i%4 === 3 && v > 0);
      const immediate = painted();
      if (!cached) {
        // L'impact commence avant l'arrivée de l'image du cadavre.
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      }
      cleanupEntityAuras(victim);
      await loadResource(DEFAULT_DEAD_SPRITE);
      await new Promise(resolve => requestAnimationFrame(resolve));
      const loaded = painted();
      if (!cached) await new Promise(resolve => setTimeout(resolve, 900));
      cleanupEntityAuras(victim);
      return { immediate, loaded, retained: painted(), same: stabilizeDeadEntityVisual(victim) === canvas };
    }
    return { shot, finish, death };
  });
  const sheet = '**/projectiles/nature-*.webp';
  await page.route(sheet, route => route.abort());
  for (const preload of [false, true]) {
    if (preload) await page.unroute(sheet);
    const { id, moving, cached, fallback } = await scene.evaluate(({ shot }, ready) => shot(ready), preload);
    assert.ok(moving);
    assert.equal(cached, preload);
    assert.equal(fallback, !preload);
    // Un élément transparent peut avoir des dimensions et se déplacer normalement.
    // Mesurer les pixels effectivement affichés au centre pendant la pause.
    const head = page.locator('#' + id + ' > .projectile');
    const png = await head.screenshot();
    const lit = await page.evaluate(async data => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + data;
      await image.decode();
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.drawImage(image, 0, 0);
      const pixels = ctx.getImageData(image.width / 2 - 2, image.height / 2 - 2, 5, 5).data;
      return pixels.some((channel, i) => i % 4 === 1 && channel > 210);
    }, png.toString('base64'));
    assert.ok(lit, 'La pointe de Venin doit être visible, même sans planche de projectile');
    assert.deepEqual(await scene.evaluate(({ finish }) => finish()), { result: 'hit', poisons: 1 });
    await head.waitFor({ state: 'detached' });
  }
  await page.route('**/0-dead.png', async route => {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
    await route.continue();
  });
  for (const cached of [false, true]) {
    const corpse = await scene.evaluate(({ death }, ready) => death(ready), cached);
    assert.deepEqual(corpse, { immediate: cached, loaded: true, retained: true, same: true });
  }
  assert.deepEqual(errors, []);
  console.log('PASS Venin avec et sans WebP, un poison par tir, cadavres intacts après Sphère noire et nettoyage des auras.');
  await context.close();
} finally {
  await fixture.close();
}
