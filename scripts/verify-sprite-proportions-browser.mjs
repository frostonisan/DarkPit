import assert from 'node:assert/strict';
import { resolve, relative } from 'node:path';
import { chromium } from 'playwright';

const root = resolve('docs');
const browser = await chromium.launch({ headless: true });
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      isMobile: mobile, hasTouch: mobile,
    });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      const path = resolve(root, '.' + decodeURIComponent(url.pathname));
      if (url.host !== 'darkpit.test' || relative(root, path).startsWith('..')) return route.abort();
      await route.fulfill({ path }).catch(() => route.fulfill({ status: 404 }));
    });
    await page.goto('https://darkpit.test/index.html');
    const sizes = await page.evaluate(async () => {
      const { entitesNestUp, recomputeEntityStats } = await import('/js/entities/runtime.js');
      const { createEntiteInDOM } = await import('/js/rendering/entities.js');
      const results = [];
      for (const name of ['domingo-lacte', 'cloporte-commun', 'poisson-macabe', 'versa-soufle',
        'vers-basique', 'foudre-fange', 'escargot-coulissant', 'cockroach-king']) {
        const entity = structuredClone(entitesNestUp.find(entry => entry.class === name));
        entity.side = results.length % 2 ? 'A' : 'B';
        recomputeEntityStats(entity, { equippedItems: [], persistEquipment: false, skipReverseArchetype: true });
        const { element, canvas, spriteReady } = createEntiteInDOM(entity);
        document.body.append(element);
        const { image } = await spriteReady;
        const height = parseFloat(getComputedStyle(canvas).height);
        const expected = height * image.naturalWidth / image.naturalHeight;
        const width = parseFloat(getComputedStyle(canvas).width);
        const hitbox = parseFloat(getComputedStyle(element.querySelector('.sprite.hb')).width);
        results.push({ name, width, expected, hitbox });
        element.remove();
      }
      return results;
    });
    const fixedWidths = { 'escargot-coulissant': 220, 'cockroach-king': 540 };
    for (const { name, width, expected, hitbox } of sizes) {
      const target = fixedWidths[name] ?? expected;
      assert.ok(Math.abs(width - target) < 0.05, `${name}: expected ${target}px, got ${width}px`);
      assert.equal(hitbox, width, `${name}: hitbox fits the sprite`);
    }
    assert.deepEqual(errors, []);
    console.log('PASS', mobile ? 'mobile' : 'desktop', 'sprite proportions, fixed widths and hitboxes');
    await page.close();
  }
} finally {
  await browser.close();
}
