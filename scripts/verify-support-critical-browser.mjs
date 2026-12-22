import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, relative, extname, sep } from 'node:path';
import { chromium } from 'playwright';

const root = resolve('docs'), output = resolve(process.env.SUPPORT_OUTPUT || 'outputs/support-integration-20261204/tests');
await mkdir(output, { recursive: true });
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  const rel = relative(root, file);
  if (rel === '..' || rel.startsWith('..' + sep)) return res.writeHead(403).end();
  try { res.setHeader('Content-Type', ({ '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml' })[extname(file)] || 'application/octet-stream'); res.end(await readFile(file)); }
  catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } }), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    const nativeTimeout = window.setTimeout.bind(window), nativeClear = window.clearTimeout.bind(window);
    window.__nativeTimeout = nativeTimeout;
    window.setTimeout = (...args) => (window.__supportTimers?.setTimeout || nativeTimeout)(...args);
    window.clearTimeout = (...args) => (window.__supportTimers?.clearTimeout || nativeClear)(...args);
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  const checks = await page.evaluate(async () => {
    const E = await import('/js/entities/runtime.js'), V = await import('/js/combat/vitals.js');
    const Fx = await import('/js/combat/effects.js'), R = await import('/js/combat/attackResolution.js');
    const Stats = await import('/js/combat/statistics.js'), C = await import('/js/combat/clock.js');
    const T = await import('/js/combat/timeline.js'), F = await import('/js/combat/attacks.js');
    const DR = await import('/js/combat/damageRules.js');
    const Control = await import('/js/combat/control.js'), State = await import('/js/app/state.js');
    const Helpers = await import('/js/data/helpers.js');
    const checks = [], ok = (value, label) => { if (!value) throw Error(label); checks.push(label); };
    const eq = (a, b, label) => ok(Math.abs(a - b) < 1e-6, `${label}: ${a} / ${b}`);
    State.setGameOver(false); window.levelRunning = 'worldmap';
    let id = 997000, now = Date.now(), timerId = 0;
    const timers = new Map(), nativeDate = Date.now, nativeRandom = Math.random;
    const flush = () => new Promise(done => window.__nativeTimeout(done, 0));
    Date.now = () => now;
    window.__supportTimers = { setTimeout: (fn, ms = 0, ...args) => { const id = ++timerId; timers.set(id, { fn: () => fn(...args), at: now + ms }); return id; }, clearTimeout: id => timers.delete(id) };
    const advance = async ms => {
      const end = now + ms; let guard = 0;
      for (;;) {
        await flush(); await T.settleCombatTimeline(); await flush();
        const due = [...timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        if (++guard > 10000) throw Error('Unbounded support timers');
        const [id, task] = due; now = Math.max(now, task.at); timers.delete(id); task.fn();
      }
      now = end; await flush(); await T.settleCombatTimeline(); await flush();
    };
    const host = document.createElement('main'); host.className = 'hex-grid'; document.body.append(host);
    const actor = (stats = {}, side = 'A', row = 10, col = ++id) => {
      const hex = document.createElement('div'); hex.className = 'hex Neutral';
      Object.assign(hex.dataset, { position: `hex_${++id}`, row, col });
      const entity = E.enrichEntityStats({ id: ++id, name: 'Soutien test', type: 'sbire', side, awakening: 3, level: 1,
        role: 'gueux', attacks: ['autoAttack'], stuff: {}, baseStats: { HP: 1000, weight: 40, ...stats }, position: hex.dataset.position });
      entity.isDEAD = false; entity.statut = ['alive']; entity.stats.HP.current = 100; entity.stats.shift = { current: 0, max: 10 };
      hex.innerHTML = `<div id="Box_Entite_${entity.id}" class="entite-box" data-position="${entity.position}"><div id="effectsContainer_${entity.id}"></div><div id="PopDow_${entity.id}"></div></div>`;
      host.append(hex); E.entites.push(entity); return entity;
    };
    const spell = (colors, extra = {}) => ({ functionName: 'support-test', launchContextId: 'support-test', combatFunction: 'Support',
      attackRange: ['melee'], attackTarget: ['ally'], deadTarget: ['no'], effets: [], selfEffects: [], executionTime: 100,
      essenceSlots: colors.map(color => ({ color, active: true })), ...extra });
    const hit = (source, target, attack, amount = 100) => {
      const sources = DR.splitDamageByNature(R.getAttackNatureRules(attack), amount);
      return V.applyDamage(target, amount, source, { ...attack, forceDamageSources: sources }, sources);
    };
    const critical = { isCritical: true, bonus: 60, precision: 6 };
    try {
      Math.random = () => .5;
      for (const [name, colors, immediate, hot] of [
        ['physical', ['red'], 160, 0], ['magic', ['blue'], 100, 60], ['piercing', ['yellow'], 160, 0],
        ['hybrid', ['red', 'red', 'red', 'blue'], 130, 30],
        ['kinetic', ['red', 'red', 'red', 'yellow'], 160, 0],
        ['spectral', ['blue', 'blue', 'blue', 'yellow'], 115, 45], ['inert', [], 160, 0],
      ]) {
        const source = actor(), target = actor({ physicalResistance: 100, magicalResistance: 100, criticalResistance: 100, alterationResistance: 100 });
        const attack = spell(colors, { criticalRoll: critical });
        const result = hit(source, target, attack);
        eq(result.healedHP, immediate, `${name}: immediate healing ignores defenses`);
        const dot = Fx.getActiveEffectStates(target).find(state => state.support);
        eq(dot ? Object.values(dot.sources).reduce((s, v) => s + v.remaining, 0) : 0, hot, `${name}: HOT budget`);
        const desc = Helpers.buildAttackCriticalDescription(R.getAttackNatureRules(attack), DR.criticalNaturePlan(R.getAttackNatureRules(attack), 100, 60), { support: true });
        ok(desc.lines.length && !desc.lines.join().includes('pas encore'), `${name}: positive critical description`);
        if (hot) {
          const vfx = document.querySelector(`#effectsContainer_${target.id} .support-regeneration`);
          ok(vfx && getComputedStyle(vfx).filter.includes('hue-rotate'), `${name}: regeneration uses support filter`);
          await advance(6001); eq(target.stats.HP.current, 100 + immediate + hot, `${name}: exact HOT total`);
        }
        if (name === 'kinetic') {
          eq(target.stats.shift.current, 1, 'Kinetic restores one available movement');
          const effects = C.captureCombatState()['nature-effects'].find(e => e.entity === target.id).effects;
          eq(effects[0].amounts.length, 6, 'Anti-rupture critical stacks');
          hit(source, target, attack); eq(C.captureCombatState()['nature-effects'].find(e => e.entity === target.id).effects[0].amounts.length, 10, 'Anti-rupture cap');
        }
        Fx.clearCombatEffects(target);
      }
      const source = actor({ bloodThirsty: 20, physicalPen: 100, magicalPen: 100 }), target = actor({ physicalResistance: 300, magicalResistance: 0 });
      const plain = spell(['yellow'], { criticalRoll: { isCritical: false } });
      const healed = hit(source, target, plain).healedHP;
      eq(healed, Math.round(100 * DR.piercingResistanceMultiplier(300, 0)), 'Piercing uses raw resistance ratio, ignores penetration');
      eq(source.stats.HP.current, 100 + Math.round(healed * Stats.calculateBloodThirstyPercent(source) / 100), 'Life steal includes actual healing');
      target.stats.HP.current = target.stats.HP.max; const before = source.stats.HP.current;
      hit(source, target, plain); eq(source.stats.HP.current, before, 'Overhealing does not feed life steal');
      const physical = spell(['red'], { attackRange: ['range'], executionTime: 800, criticalRoll: { isCritical: false } });
      target.stats.HP.current = 100;
      eq(hit(source, target, physical).healedHP, 100, 'Pure physical healing ignores distance');
      const balanced = actor({ physicalResistance: 70, magicalResistance: 70 });
      eq(hit(source, balanced, plain).healedHP, 100, 'Balanced defenses do not diminish piercing heals');
      const master = actor({ bloodThirsty: 20 }), summon = actor(), enemy = actor({}, 'B'); summon.casterId = master.id;
      const harm = spell(['red'], { combatFunction: 'Attaquant', attackTarget: ['enemy'], criticalRoll: { isCritical: false } });
      hit(summon, enemy, harm, 50);
      eq(master.stats.HP.current, 100 + Math.round(50 * Stats.calculateBloodThirstyPercent(master) / 100), 'Summon damage heals its master');
      const backfireCaster = actor({ bloodThirsty: 20 }), backfireTarget = actor({}, 'B');
      hit(backfireCaster, backfireTarget, { ...harm, isBrokenSpell: true }, 50);
      eq(backfireCaster.stats.HP.current, 100 + Math.round(50 * Stats.calculateBloodThirstyPercent(backfireCaster) / 100), 'Offensive backfire preserves life steal');
      const prism = actor(), prismAttack = spell(['red', 'blue', 'yellow'], { criticalRoll: critical });
      hit(source, prism, prismAttack);
      eq(prism.stats.HP.max, 1060, 'Blessing adds temporary maximum HP');
      const hp = prism.stats.HP.current;
      const snapshot = C.captureCombatState(); await C.restoreCombatState(snapshot, { entities: E.entites, removed: [] });
      eq(prism.stats.HP.current, hp, 'Restore does not replay blessing heal');
      E.recomputeEntityStats(prism, { persistEquipment: false, skipReverseArchetype: true });
      eq(prism.stats.HP.max, 1060, 'Recompute preserves blessing');
      prism.stats.HP.current = 1060; await advance(20001);
      eq(prism.stats.HP.max, 1000, 'Blessing expires'); eq(prism.stats.HP.current, 1000, 'Expiry clamps current HP');
      const spectral = actor(); spectral._combatAction = { stage: 'preparation', preparationRecoils: [] };
      hit(source, spectral, spell(['blue', 'blue', 'blue', 'yellow'], { criticalRoll: critical }));
      ok(spectral._combatAction.preparationRecoils[0].percent < 0, 'Enphasage advances preparation');
      const current = spectral.stats.HP.current, paused = C.clockNow(); C.freezeCombatClock(paused);
      await advance(2500); eq(spectral.stats.HP.current, current, 'HOT freezes while paused'); C.resumeCombatClock();
      const hotSnapshot = C.captureCombatState(); await C.restoreCombatState(hotSnapshot, { entities: E.entites, removed: [] });
      await advance(4501); eq(spectral.stats.HP.current, 260, 'HOT resumes without replay or loss');
      ok(spectral._combatAction.preparationRecoils.length > 1, 'Spectral HOT also advances gauges');
      for (const phase of ['speedTimer', 'recoveryTime']) {
        const unit = actor(); unit._phaseTimer = { phase, recoils: [] }; Fx.enphasage(unit, 20);
        eq(unit._phaseTimer.recoils[0].percent, -20, `Enphasage advances ${phase}`);
      }
      const melee = actor(); melee._combatAction = { stage: 'transport', attack: { attackRange: ['melee'] }, executions: {} };
      const at = C.clockNow(); Fx.enphasage(melee, 20); eq(Control.getExecutionProgress(melee, at, at, 1000), 200, 'Enphasage advances melee progress');
      melee._combatAction.attack.attackRange = ['range']; ok(!Fx.enphasage(melee, 20), 'Enphasage excludes projectiles');
      const brokenTarget = actor(), brokenCaster = actor();
      const broken = spell(['blue'], { isBrokenSpell: true, criticalRoll: critical });
      hit(brokenCaster, brokenTarget, broken, 25); hit(brokenCaster, brokenCaster, broken, 25);
      eq(brokenTarget.stats.HP.current, 125, 'Melee overload heals target with reduced amount'); eq(brokenCaster.stats.HP.current, 125, 'Overload heals caster');
      eq(Fx.getActiveEffectStates(brokenTarget).length, 0, 'Broken spell does not gain critical HOT');
      const thirstyCaster = actor({ bloodThirsty: 20 });
      hit(thirstyCaster, thirstyCaster, broken, 25);
      eq(thirstyCaster.stats.HP.current, 125 + Math.round(25 * Stats.calculateBloodThirstyPercent(thirstyCaster) / 100), 'Support backfire feeds life steal once without recursion');
      ok(!R.getAttackResolutionFlags(physical).canBeDodged && R.getAttackResolutionFlags(spell(['blue'])).canBrokenSpell, 'Support dodging disabled, overload enabled');
      ok(!R.getAttackResolutionFlags(spell(['blue'], { combatFunction: 'Invocateur' })).canBrokenSpell, 'Invocation keeps its existing overload rules');
      const a = actor({ criticalChance: 100, criticalDamage: 10 }, 'A', 1, 1), b = actor({}, 'A', 1, 2), c = actor({}, 'A', 1, 3);
      const Board = await import('/js/board/controller.js');
      Board.invalidateFootprintGeometry(host); Board.rebuildBoardOccupancy(host);
      ok(Board.getAdjacentEntities(b).includes(c), 'Fixture contains adjacent allies');
      Math.random = () => 0;
      hit(a, b, spell(['blue'], { criticalRoll: critical }), 500);
      ok([a, b, c].every(e => e.stats.HP.current <= e.stats.HP.max), 'Healing explosion chain terminates at actual HP caps');
      ok(c.stats.HP.current > 100, 'Healing explosion reaches adjacent ally');
      Math.random = () => .5;
      const real = actor({ criticalChance: 100, criticalDamage: 10 }), realTarget = actor({ criticalResistance: 100 });
      const flight = F.resolveAttackImpact(F.createAttackFlight(real, realTarget, spell(['red']), { physical: 100 }));
      await advance(0); eq(await flight === 'hit', true, 'Actual support impact lands'); eq(realTarget.stats.HP.current, 260, 'Support impact uses unreduced critical bonus');
      const Targeting = await import('/js/combat/minionTargeting.js');
      const invisible = actor({ occultism: 1 }), allyCaster = actor(); invisible.isInvisible = true;
      eq(Targeting.sbireFocusAlly(allyCaster, [invisible], 'gueux') === invisible, true, 'Only invisible ally remains selectable');
      Math.random = () => 0;
      const missed = F.resolveAttackImpact(F.createAttackFlight(allyCaster, invisible, spell(['red']), { physical: 100 }));
      await advance(0); eq(await missed === 'miss', true, 'Physical support can miss an invisible ally'); eq(invisible.stats.HP.current, 100, 'Invisible miss performs no healing');
      const precise = actor({ precision: 1000 }); Stats.markForcedInvisibleTargetAccuracy(precise, invisible);
      ok(Stats.calculateInvisibleTargetAvoidChance(precise) < Stats.calculateInvisibleTargetAvoidChance(allyCaster), 'Precision mitigates support invisibility');
      Math.random = () => .5;
      const accurate = F.resolveAttackImpact(F.createAttackFlight(precise, invisible, spell(['red']), { physical: 100 }));
      await advance(0); eq(await accurate === 'hit', true, 'Precise support can reach invisible ally');
      const balancedSource = actor({ bloodThirsty: 20 }), balancedTarget = actor();
      hit(balancedSource, balancedTarget, spell(['red'], { isBalancedNoAggro: true, criticalRoll: { isCritical: false } }));
      eq(balancedSource.totalBalancedHeal, balancedSource.totalHeal, 'Balanced healing and its life steal contribute no aggro');
      for (const range of ['range', 'melee']) {
        const caster = actor({ magicalDamage: 100 }), patient = actor();
        const catalog = (await import('/js/data/attackList.js')).attackDetails;
        const def = { ...catalog.find(a => a.functionName === 'soin'), ...spell(['blue']),
          attackRange: [range], preparationTime: 0, executionTime: 100, recoveryTime: 0, cooldown: 0, magicalRatio: 1, physicalRatio: 0, piercingRatio: 0 };
        Math.random = () => 0;
        const task = F.executeAttack(caster, patient, def); await advance(2500); await task;
        ok(caster.stats.HP.current > 100, `${range}: full overload execution heals caster`);
        eq(patient.stats.HP.current > 100, range === 'melee', `${range}: overload target behavior`);
      }
      const double = actor({ physicalDamage: 100, ambidextryChance: 100, ambidextryDamage: 50 }), doubleTarget = actor();
      const catalog = (await import('/js/data/attackList.js')).attackDetails;
      const doubleDef = { ...catalog.find(a => a.functionName === 'soin'), ...spell(['red']),
        preparationTime: 0, executionTime: 100, recoveryTime: 0, cooldown: 0, ratio: { physicalDamage: 1 } };
      Math.random = () => 0;
      const doubleTask = F.executeAttack(double, doubleTarget, doubleDef); await advance(2500); await doubleTask;
      ok(doubleTarget.stats.HP.current > 200, 'Ambidextry executes a second support impact');
      Math.random = () => .5;
      return checks;
    } finally { Fx.clearCombatEffects(); Math.random = nativeRandom; Date.now = nativeDate; delete window.__supportTimers; }
  });
  assert.deepEqual(errors, []);
  await page.evaluate(async () => {
    const E = await import('/js/entities/runtime.js'), A = await import('/js/ui/attacks.js');
    const R = await import('/js/combat/attackResolution.js'), catalog = (await import('/js/data/attackList.js')).attackDetails;
    document.querySelectorAll('.hex-grid, #game-windows').forEach(node => node.remove());
    for (const node of [document.documentElement, document.body]) {
      node.style.height = 'auto'; node.style.overflow = 'visible';
    }
    const board = document.createElement('main'); board.id = 'support-ui-preview';
    board.style.cssText = 'position:relative;z-index:200000;background:#181819;padding:16px;box-sizing:border-box;width:100%;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:16px;color:white';
    document.body.append(board);
    for (const [index, colors] of [['red'], ['blue'], ['yellow'], ['red', 'blue'], ['red', 'yellow'], ['blue', 'yellow'], ['red', 'blue', 'yellow'], []].entries()) {
      const owner = E.enrichEntityStats({ id: 998800 + index, name: 'Soutien', type: 'sbire', side: 'A', awakening: 3, level: 1,
        role: 'mage', baseStats: { HP: 1000, criticalChance: 50, criticalDamage: 10, magicalDamage: 100, physicalDamage: 100, piercingDamage: 100 }, stuff: {}, attacks: ['soin'] });
      E.entites.push(owner);
      R.setEntityAttackDefinitions(owner, [{ ...catalog.find(a => a.functionName === 'soin'), essenceSlots: colors.map(color => ({ color, active: true })) }], catalog);
      const context = document.createElement('section'); context.className = 'section-attaques';
      const menu = A.createAttackSubmenu(owner, catalog, { compact: false, contextHost: context });
      board.append(menu); menu.classList.add('section-attaques');
      const properties = context.querySelector('.attack-property-sheet');
      if (!properties?.querySelector('.attack-critical-panel.support-properties')) throw Error('Missing support critical UI');
      if (properties.querySelector('[data-stat="perforation"]')) throw Error('Support exposes armor penetration');
      menu.replaceChildren(properties);
      properties.querySelectorAll('details').forEach(node => node.open = true);
      const icon = properties.querySelector('.criticalHit');
      if (getComputedStyle(icon).filter === 'none') throw Error('Missing support color filter');
    }
  });
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.locator('#support-ui-preview').screenshot({ path: resolve(output, `support-properties-${width}.png`) });
    assert.ok(await page.locator('#support-ui-preview').evaluate(node => node.scrollWidth <= node.clientWidth + 2), `Support properties fit ${width}px`);
    const version = page.locator('#game-version');
    const metadata = JSON.parse(await readFile(resolve('package.json'), 'utf8'));
    assert.ok((await version.innerText()).includes(metadata.gameVersion));
    assert.ok(await version.isVisible(), 'Current version remains visible');
  }
  assert.deepEqual(errors, []);
  await writeFile(resolve(output, 'checks.json'), JSON.stringify(checks, null, 2));
  console.log(`Support critical integration: ${checks.length} checks passed.`);
} finally { await browser.close(); await new Promise(done => server.close(done)); }
