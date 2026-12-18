import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { chromium, webkit } from 'playwright';

const root = resolve('docs');
const output = resolve(process.env.HEX_ROLE_OUTPUT || 'outputs/hex-role-visibility');
await mkdir(output, { recursive: true });
const html = '<!doctype html><link rel="stylesheet" href="/css/combat.css"><link rel="stylesheet" href="/css/animation.css">'
  + '<style>body{margin:0;background:#171717}#hexGrid{position:absolute;left:80px;top:140px;width:800px;height:250px;--w:160px;--h:180px}'
  + '.hex:not([data-role]) .socle{opacity:1}.hex-details{color:white}</style><div id="hexGrid"></div><style id="reference"></style>';
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (path === '/') return res.writeHead(200, { 'Content-Type': 'text/html' }).end(html);
  const file = resolve(root, '.' + path);
  if (!file.startsWith(root + sep)) return res.writeHead(403).end();
  try {
    res.setHeader('Content-Type', ({ '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' })[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const safari = process.env.HEX_ROLE_ENGINE === 'webkit';
const browser = await (safari ? webkit : chromium).launch({ headless: true, ...(safari ? {} : { channel: 'chrome' }) });
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 550 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  const cases = [
    { name: 'hidden', state: 'hidden', time: 0 },
    { name: 'enter', state: 'enter', time: 450 },
    { name: 'visible', state: 'enter', time: 1500 },
    { name: 'leave', state: 'leave', time: 750 },
    { name: 'leave-end', state: 'leave', time: 1501 },
    { name: 'reverse', state: 'reverse', time: 120 },
  ];
  const strips = await page.evaluate(() => {
    function sample(executed, time) {
      const owner = document.createElement('div');
      owner.innerHTML = '<div class="hud-ingame"><div class="attaque-timers">' +
        '<div class="attack-image"></div><div class="attack-bar-fill"></div></div></div>';
      document.body.append(owner);
      const strip = owner.querySelector('.attaque-timers');
      const state = () => {
        const style = getComputedStyle(strip);
        return { opacity: Number(style.opacity), visibility: style.visibility };
      };
      const initial = state();
      const item = executed ? strip.firstElementChild : strip.lastElementChild;
      const token = executed ? 'attack-executed' : 'empty';
      item.classList.add(token);
      for (const transition of strip.getAnimations()) {
        transition.pause();
        transition.currentTime = time;
      }
      const faded = state();
      item.classList.remove(token);
      const resumed = state();
      owner.classList.add('entity-cooldown-waiting');
      item.classList.add(token, 'cooldown-preview');
      const preview = state();
      owner.remove();
      return { initial, faded, resumed, preview };
    }
    return [sample(false, 50), sample(false, 101), sample(true, 420), sample(true, 541)];
  });
  for (const [index, strip] of strips.entries()) {
    assert.deepEqual(strip.initial, { opacity: 1, visibility: 'visible' });
    if (index % 2) assert.deepEqual(strip.faded, { opacity: 0, visibility: 'hidden' });
    else {
      assert.equal(strip.faded.visibility, 'visible');
      assert.ok(strip.faded.opacity > 0 && strip.faded.opacity < 1);
    }
    assert.equal(strip.resumed.visibility, 'visible');
    assert.deepEqual(strip.preview, strip.initial);
  }
  const report = [];
  for (const scenario of cases) {
    const current = await page.evaluate(scenario => {
      document.querySelector('#reference').textContent = '';
      const grid = document.querySelector('#hexGrid');
      grid.innerHTML = ['neutre', 'tank', 'fantassin', 'mage'].map((role, i) =>
        `<div class="hex" data-position="${i}" style="left:${i * 195}px;top:0"><div class="socle ${role}"><div class="image-role-hex-info"></div><div class="hex-details">${role}</div></div></div>`).join('');
      const icons = [...grid.querySelectorAll('.image-role-hex-info')];
      const flush = () => icons.map(icon => getComputedStyle(icon).opacity);
      const seek = time => { for (const icon of icons) for (const animation of icon.getAnimations()) {
        animation.pause(); animation.currentTime = animation.animationName === 'Pulsation' ? 1234 : time;
      } flush(); };
      flush(); seek(0);
      window.originalPulses = icons.map(icon => icon.getAnimations().find(a => a.animationName === 'Pulsation'));
      if (scenario.state !== 'hidden') {
        for (const hex of grid.children) hex.classList.add('hovered');
        flush(); seek(scenario.state === 'enter' ? scenario.time : 1500);
        if (scenario.state === 'leave' || scenario.state === 'reverse') {
          for (const hex of grid.children) hex.classList.remove('hovered');
          flush(); seek(scenario.state === 'leave' ? scenario.time : 300);
          if (scenario.state === 'reverse') {
            for (const hex of grid.children) hex.classList.add('hovered');
            flush(); seek(scenario.time);
          }
        }
      }
      window.sampleRoles = () => icons.map((icon, i) => {
        const css = getComputedStyle(icon), rect = icon.getBoundingClientRect();
        const pulse = icon.getAnimations().find(a => a.animationName === 'Pulsation');
        const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
        return { opacity: css.opacity, visibility: css.visibility, transform: css.transform,
          rect: [rect.x, rect.y, rect.width, rect.height], image: css.backgroundImage,
          samePulse: pulse === originalPulses[i], pulseTime: pulse.currentTime,
          duration: pulse.effect.getTiming().duration, hitHex: hit?.closest('.hex')?.dataset.position || null };
      });
      return sampleRoles();
    }, scenario);
    await page.screenshot({ path: resolve(output, `${scenario.name}-current.png`) });
    const reference = await page.evaluate(() => {
      // The pre-change rule only had opacity and the uninterrupted Pulsation.
      document.querySelector('#reference').textContent = '.image-role-hex-info{visibility:visible;transition:opacity 1.5s ease-in-out}';
      return sampleRoles();
    });
    await page.screenshot({ path: resolve(output, `${scenario.name}-reference.png`) });
    for (let i = 0; i < current.length; i++) {
      const { visibility, ...after } = current[i];
      const { visibility: ignored, ...before } = reference[i];
      assert.deepEqual(after, before, `Unchanged pulse, opacity, geometry and pointer target: ${scenario.name}/${i}`);
      assert.equal(after.samePulse, true, 'The pulse must not restart');
      assert.equal(after.duration, 4000);
      assert.equal(visibility, ['hidden', 'leave-end'].includes(scenario.name) ? 'hidden' : 'visible');
      if (visibility === 'hidden') assert.equal(Number(after.opacity), 0, 'Only fully faded markers may be hidden');
    }
    report.push({ scenario, current, reference });
  }
  // A new board gets the default hidden state, and the invisible clock still runs.
  const clock = await page.evaluate(async () => {
    document.querySelector('#reference').textContent = '';
    const grid = document.querySelector('#hexGrid');
    grid.innerHTML = '<div class="hex"><div class="socle tank"><div class="image-role-hex-info"></div></div></div>';
    const icon = grid.querySelector('.image-role-hex-info');
    const pulse = icon.getAnimations().find(a => a.animationName === 'Pulsation');
    await pulse.ready; const start = pulse.currentTime;
    await new Promise(done => setTimeout(done, 150));
    return { elapsed: pulse.currentTime - start, visibility: getComputedStyle(icon).visibility, state: pulse.playState };
  });
  assert.ok(clock.elapsed > 0); assert.equal(clock.visibility, 'hidden'); assert.equal(clock.state, 'running');
  const shared = await page.evaluate(async () => {
    const { bindHexRoles, revealHexRole } = await import('/js/rendering/hexRoles.js');
    const grid = document.querySelector('#hexGrid');
    grid.innerHTML = ['neutre', 'tank', 'fantassin', 'mage'].map((role, i) =>
      `<div class="hex" data-role="${role}" style="left:${i * 195}px;top:0"><div class="socle ${role}"><div class="image-role-hex-info" data-role-pulse="${i ? 'idle' : 'clock'}"></div></div></div>`).join('');
    bindHexRoles(grid);
    const [clock, marker] = grid.querySelectorAll('.image-role-hex-info');
    const base = marker.parentElement, hex = base.parentElement;
    const pulse = icon => icon.getAnimations().find(a => a.animationName === 'Pulsation');
    const count = () => document.getAnimations().filter(a => a.animationName === 'Pulsation').length;
    const phase = () => Math.abs(pulse(marker).currentTime - pulse(clock).currentTime);
    const hidden = () => getComputedStyle(base).visibility === 'hidden';
    const frame = () => new Promise(requestAnimationFrame);
    const wait = ms => new Promise(done => setTimeout(done, ms));
    await pulse(clock).ready;
    const r = hex.getBoundingClientRect();
    const initial = { count: count(), hidden: hidden(),
      target: document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('.hex') === hex };
    await wait(260);
    const enter = () => { hex.classList.add('hovered'); revealHexRole(hex); };
    enter();
    const first = pulse(marker);
    await first.ready;
    await wait(300);
    const during = { count: count(), phase: phase(), hidden: hidden(),
      sameScale: getComputedStyle(marker).transform === getComputedStyle(clock).transform };
    hex.classList.remove('hovered');
    await frame(); await wait(90);
    const fading = pulse(marker) === first && Number(getComputedStyle(marker).opacity) > 0;
    enter();
    const reversed = pulse(marker) === first;
    await frame();
    hex.classList.remove('hovered');
    await frame(); await wait(1650);
    const after = { count: count(), hidden: hidden(), opacity: getComputedStyle(base).opacity };
    const reveals = [];
    for (const state of ['occupied', 'summonable', 'consommable-summoned', 'battle-item-drop-target']) {
      hex.classList.add(state);
      await frame(); await frame();
      reveals.push(!hidden());
      hex.classList.remove(state);
      for (const a of base.getAnimations()) if (a.transitionProperty) a.finish();
    }
    for (const opacity of ['0.2', '1', '0']) {
      base.style.opacity = opacity;
      for (const a of base.getAnimations()) if (a.transitionProperty) a.finish();
      reveals.push(hidden() === (opacity === '0'));
    }
    enter(); await pulse(marker).ready;
    return { initial, during, fading, reversed, after, reveals, nextPhase: phase() };
  });
  assert.deepEqual(shared.initial, { count: 1, hidden: true, target: true });
  assert.equal(shared.during.count, 2);
  assert.equal(shared.during.hidden, false);
  assert.ok(shared.during.sameScale && shared.during.phase < 0.1 && shared.nextPhase < 0.1, JSON.stringify(shared));
  assert.ok(shared.fading && shared.reversed, JSON.stringify(shared));
  assert.deepEqual(shared.after, { count: 1, hidden: true, opacity: '0' });
  assert.ok(shared.reveals.every(Boolean), JSON.stringify(shared));
  assert.deepEqual(errors, []);
  await writeFile(resolve(output, 'report.json'), JSON.stringify({ engine: safari ? 'webkit' : 'chrome', report, clock, shared, errors }, null, 2));
  console.log('PASS hidden/reveal/fade/reversal/rebuild: same pulse phase, opacity, geometry and pointer targets for four roles');
} finally { await browser.close(); await new Promise(done => server.close(done)); }
