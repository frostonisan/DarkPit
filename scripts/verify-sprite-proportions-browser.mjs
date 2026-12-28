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
        const sprite = element.querySelector('.sprite.hb');
        const hitbox = parseFloat(getComputedStyle(sprite).width);
        if (getComputedStyle(sprite).clipPath !== 'none' || getComputedStyle(canvas).clipPath !== 'none'
          || !getComputedStyle(sprite, '::after').clipPath.startsWith('polygon(')) {
          throw new Error('La découpe doit rester sur la zone interactive de ' + name);
        }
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
    // Deux vues de production en chevauchement. Neutraliser seulement leur
    // placement sur le plateau pour tester des points stables dans le PNG.
    const points = await page.evaluate(async () => {
      const { entitesNestUp, recomputeEntityStats, entites } = await import('/js/entities/runtime.js');
      const { createEntiteInDOM } = await import('/js/rendering/entities.js');
      const { bindTouchDrag } = await import('/js/ui/touchDrag.js');
      bindTouchDrag();
      const grid = document.createElement('div');
      grid.id = 'hexGrid';
      grid.style.cssText = 'position:fixed;inset:0;transform:none;width:100%;height:100%;z-index:2147483646';
      document.body.append(grid);
      const nodes = [];
      for (const [i, name] of ['porc-bas-fond', 'domingo-lacte'].entries()) {
        const entity = structuredClone(entitesNestUp.find(entry => entry.class === name));
        Object.assign(entity, { id: 915001 + i, side: 'A', position: String(i + 1) });
        recomputeEntityStats(entity, { equippedItems: [], persistEquipment: false, skipReverseArchetype: true });
        entites.push(entity);
        const { element, spriteReady } = createEntiteInDOM(entity);
        const holder = document.createElement('div');
        holder.className = 'hex';
        grid.append(holder);
        holder.append(element);
        await spriteReady;
        const sprite = element.querySelector('.sprite.hb');
        element.replaceChildren(sprite);
        holder.style.cssText = 'position:absolute;inset:0;transform:none;clip-path:none;width:100%;height:100%;pointer-events:none';
        element.style.cssText = 'position:absolute;transform:none;top:80px;left:15px;width:300px;height:170px';
        sprite.style.cssText = 'animation:none;width:300px;height:170px';
        sprite.querySelector('canvas').style.cssText = 'width:100%;height:100%';
        nodes.push(sprite);
      }
      const [back, front] = nodes;
      const rect = front.getBoundingClientRect();
      const at = (u,v) => document.elementFromPoint(rect.x + rect.width * u, rect.y + rect.height * v);
      let hole;
      for (let y = .37; y < .78 && !hole; y += .02) {
        for (let x = .22; x < .70; x += .02) {
          if ([-.01,0,.01].every(dx => [-.015,0,.015].every(dy => at(x+dx,y+dy) === back))) {
            hole = { x: rect.x + rect.width * x, y: rect.y + rect.height * y };
            break;
          }
        }
      }
      if (!hole || at(.36,.35) !== front) throw Error('Superposition incorrecte ' + JSON.stringify({
        hole, rect, target: at(.36,.35)?.outerHTML.slice(0,100), back: back.getBoundingClientRect(),
        pointer: getComputedStyle(front,'::after').pointerEvents, clip: getComputedStyle(front,'::after').clipPath.slice(0,50),
      }));
      front.classList.add('dragged');
      if (getComputedStyle(back, '::after').pointerEvents !== 'none') throw Error('Dépôt sur la case bloqué');
      front.classList.remove('dragged');
      const log = document.createElement('output');
      log.id = 'last-drag';
      document.body.append(log);
      document.addEventListener('dragstart', e => { log.value = e.target.id; }, true);
      return [hole, { x: rect.x + rect.width * .36, y: rect.y + rect.height * .35 }];
    });
    for (const [i, { x, y }] of points.entries()) {
      if (mobile) {
        const session = await page.context().newCDPSession(page);
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        await session.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
        await session.detach();
      } else {
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + 25, y + 20, { steps: 4 });
        await page.mouse.up();
      }
      assert.equal(await page.locator('#last-drag').textContent(), 'DragSprite_' + (915001 + i));
    }
    assert.deepEqual(errors, []);
    console.log('PASS', mobile ? 'mobile' : 'desktop', 'sprite proportions, fixed widths and hitboxes');
    await page.close();
  }
} finally {
  await browser.close();
}
