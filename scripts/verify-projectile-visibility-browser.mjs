import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';
import { createProjectileFixture } from './projectile-test-fixture.mjs';

const output = resolve('outputs/projectile-visibility');
const fixture = await createProjectileFixture(output), reports = [];
try {
  for (const status of ['hit', 'miss', 'dodged']) {
    const { page, context, errors, missing } = await fixture.open({ viewport: { width: 915, height: 412 }, isMobile: true, hasTouch: true });
    await page.locator('.entity-loot').first().waitFor({ state: 'attached' });
    const ids = await page.evaluate(async status => {
      const { preloadResources } = await import('/js/data/loaderList.js');
      await preloadResources(['blue', 'red'].map(key => './media/assets/projectiles/nature-' + key + '.webp'));
      window.bursts=[];
      const ids=Array.from({ length: 12 }, (_, i) =>
        launchShot({ duration: 1000, status, scheduled: true, nature: i % 2 ? 'magicalDamage' : 'physicalDamage' }));
      new MutationObserver(records=>{
        for(const record of records) for(const node of record.addedNodes) {
          if(node.matches?.('.nature-impact')) bursts.push(node.style.backgroundImage);
        }
      }).observe(document.getElementById('game-screen-effects'),{childList:true});
      return ids;
    }, status);
    // Sample the frame that crosses the threshold, before another trip to the driver.
    const visible = await (await page.waitForFunction(ids => {
      const sample = ids.map(id => readShot(id));
      return sample.every(shot => shot.x > innerWidth * .2) && sample;
    }, ids)).jsonValue();
    for (const shot of visible) {
      assert.ok(shot.exists && shot.width > 0 && shot.height > 0 && shot.x < 915 && shot.y < 412);
      assert.equal(shot.visibility, 'visible'); assert.ok(Number(shot.opacity) > 0);
      assert.notEqual(shot.display, 'none'); assert.equal(shot.hits, 0);
    }
    await page.screenshot({ path: resolve(output, `${status}.png`), scale: 'css' });
    const outcomes = await page.evaluate(async () => {
      await Promise.all(shots.map(shot => shot.done));
      return shots.map(({ hits, logicalImpacts, result }) => ({ hits, logicalImpacts, result }));
    });
    for (const shot of outcomes) assert.deepEqual(shot, { hits: 1, logicalImpacts: 1, result: status });
    const bursts=await page.evaluate(()=>window.bursts);
    assert.equal(bursts.length,status==='hit'?12:0,'One burst per hit and none on a miss or dodge');
    if(status==='hit')assert.equal(new Set(bursts).size,2);
    await page.locator('.nature-impact').first().waitFor({state:'detached',timeout:2000});
    assert.equal(await page.locator('.projectile-parent').count(), 0, 'No completed projectile remains');
    if (status === 'hit') {
      const reuse = await page.evaluate(async () => {
        const { createNatureTrail, removeProjectileTrail, clearProjectileTrails } =
          await import('/js/rendering/projectileTrails.js');
        const holder = document.createElement('div');
        document.body.append(holder);
        const first = createNatureTrail(holder, '/media/assets/projectiles/nature-red.webp');
        first.visual.classList.add('head-only', 'full-tail');
        first.visual.style.transform = 'scaleX(-1)';
        first.visual.dataset.combatVisualKey = 'old';
        removeProjectileTrail(first);
        const next = createNatureTrail(holder, '/media/assets/projectiles/nature-blue.webp');
        removeProjectileTrail(first);
        const node = next.visual;
        const result = {
          reused: node === first.visual, attached: node.isConnected,
          clean: node.className === 'nature-flight' && !node.style.transform &&
            !node.dataset.combatVisualKey && node.style.backgroundImage.includes('nature-blue.webp')
        };
        removeProjectileTrail(next);
        clearProjectileTrails();
        const last = createNatureTrail(holder, '/media/assets/projectiles/nature-red.webp');
        result.released = last.visual !== node;
        clearProjectileTrails();
        result.empty = !holder.childElementCount;
        holder.remove();
        return result;
      });
      assert.deepEqual(reuse, { reused: true, attached: true, clean: true, released: true, empty: true });
    }
    await page.evaluate(() => { launchShot({ duration: 5000 }); renderer.clearProjectileEffects(actors); });
    assert.equal(await page.evaluate(() => shots.at(-1).done), 'removed');
    assert.equal(await page.evaluate(() => shots.at(-1).hits), 0, 'Cancellation never triggers an impact');
    await page.waitForTimeout(100);
    assert.equal(await page.locator('.projectile-parent').count(), 0, 'Cleanup cannot revive a cancelled projectile');
    assert.deepEqual(errors, []); assert.deepEqual(missing, []);
    reports.push({ status, visible, outcomes, errors, missing }); await context.close();
  }
  await writeFile(resolve(output, 'report.json'), JSON.stringify(reports, null, 2));
  console.log('PASS: 36 visible HTML projectiles, scheduled hit/miss/dodge, unique impacts and cancellation cleanup.');
} finally { await fixture.close(); }
