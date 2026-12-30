import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = resolve('docs'), output = resolve(process.env.PAUSE_OUTPUT || 'outputs/paused-combat');
await mkdir(output, { recursive: true });
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  if (!file.startsWith(root + sep)) return res.writeHead(403).end();
  try { res.setHeader('Content-Type', ({ '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml' })[extname(file)] || 'application/octet-stream'); res.end(await readFile(file)); }
  catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'msedge', headless: true });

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
    const { loadResource } = await import('/js/data/loaderList.js');
    const gif = await loadResource('/media/assets/effects/ambidextry.gif');
    const bytes = new Uint8Array(await gif.blob.arrayBuffer());
    const native = new Uint8Array(await (await fetch('/media/assets/effects/ambidextry.gif')).arrayBuffer());
    if (bytes.length !== native.length || bytes.some((value, index) => value !== native[index])) {
      throw Error('Resource cache must preserve the native GIF frames and loop count');
    }

    const U = await import("/js/ui/application.js");
    const E = await import("/js/entities/runtime.js");
    const C = await import("/js/rendering/entities.js");
    const S = await import("/js/storage/gameStorage.js");
    const template = (await import("/js/data/entityNest.js")).entitesNest.find(e => e.serial === (config.serial ?? 900013));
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
      const actor = { ...structuredClone(template), id: 999820 + i, side, position: String(i + 1), level: 1 };
      const entity = E.enrichEntityStats(config.native ? actor : { ...actor, name: `Simultané ${side}`,
        type: 'sbire', role: 'gueux', awakening: 1, stuff: {}, stats: {}, modifierStats: {},
        baseStats: { HP: 1000, strength: 0, intelligence: 0, agility: 0, physicalDamage: 40, magicalDamage: 40,
          speed: config.speed ?? 100, extraLife: own.extraLife || 0 },
        attacks: [{ functionName: 'simultaneous-test', attackId: 'simultaneous-test', displayName: 'Impact simultané',
          combatFunction: own.support ? 'Support' : 'Attaquant', attacknature: [magic ? 'magicalDamage' : 'physicalDamage'],
          attackRange: [own.range || 'melee'], attackTarget: [own.support ? 'ally' : 'enemy'], deadTarget: ['no'], type: [], effets: own.support ? ['heal'] : [], selfEffects: [],
          preparationTime: own.preparation ?? 500, executionTime: own.execution ?? 1800, recoveryTime: own.recovery ?? 300, cooldown: 20000,
          physicalRatio: magic ? 0 : 1, magicalRatio: magic ? 1 : 0, piercingRatio: 0 }] });
      entity.statut = ['alive']; entity.isDEAD = false; E.entites.push(entity);
      const created = C.createEntiteInDOM(entity); hex.append(created.element); await created.spriteReady;
    }
    const boardController = await import('/js/board/controller.js');
    boardController.invalidateFootprintGeometry(grid); boardController.rebuildBoardOccupancy(grid);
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
  if (!process.env.PAUSE_EXTRA_ONLY) {
  for (const mode of (process.env.PAUSE_TEST_MODE ? [process.env.PAUSE_TEST_MODE] : ['range', 'melee'])) {
  // Ranged recovery starts at launch. Keep the next volley outside the 2.4 s
  // observation window so only the two saved shots can land during the check.
  const attack = { range: mode, recovery: mode === 'range' ? 4000 : 300 };
  const page = await fixture({ A: attack, B: attack });
  await page.evaluate(async () => {
    const { preloadPracticeProjectiles } = await import('/js/data/loaderList.js');
    await preloadPracticeProjectiles(E.entites);
    G.startGame();
    const { poison } = await import("/js/combat/effects.js");
    poison(E.entites[0], { effectDot: 9, effectDuration: 4, type: ['alteration'] }, E.entites[1]);
  });
  await page.waitForSelector(mode === 'range' ? '.projectile-parent' : 'canvas[id^=meleeClone_]');
  await page.waitForTimeout(150);
  await page.evaluate(async () => {
    const Fx = await import('/js/combat/effects.js');
    Fx.applySpectralRecoil(E.entites[0], E.entites[1], 100, 1000);
    Fx.brulure(E.entites[0], { criticalBurn: true, spectralBurn: true, effectDot: 50, effectDuration: 5 }, E.entites[1]);
  });
  await page.keyboard.press('Space');
  await page.waitForFunction(() => document.querySelector('#combat-pause-control')?.textContent === 'Pause tactique · Espace pour reprendre' && !document.querySelector('#combat-pause-control').disabled);
  const read = () => page.evaluate(async () => {
    const { entites } = await import("/js/entities/runtime.js");
    const clock = await import("/js/combat/clock.js");
    return { paused: clock.isCombatPaused(), now: clock.clockNow(),
      e: entites.map(e => ({ id:e.id,hp:e.stats.HP.current,turn:e.turnCount,prep:e.preparationTime,speed:e.speedTimer,action:e._combatAction,cooldowns:e.attackSelection?.readyAt,
        phaseTimer:e._phaseTimer,executionRecoils:e.executionRecoils })),
      spectralBurns:(await import('/js/combat/effects.js')).getActiveEffectStates().filter(state=>state.criticalBurn),
      spectralBars: [...document.querySelectorAll('.spectral-delay')].map(el=>({id:el.id,color:getComputedStyle(el,'::after').backgroundColor})),
      projectiles:[...document.querySelectorAll('.projectile-parent')].map(el=>{
        const sprite=el.querySelector('.nature-flight');
        return {id:el.id,transform:el.style.transform,row:sprite?.style.backgroundPositionY,
          direction:sprite?.style.transform,reveal:sprite?.style.getPropertyValue('--tail-scale')};
      }),
      effects: [...document.querySelectorAll('.effect-vfx')].map(el=>el.id),
      melee: [...document.querySelectorAll('canvas[id^=meleeClone_]')].map(el=>({id:el.id, transform:getComputedStyle(el).transform,opacity:getComputedStyle(el).opacity})),
    };
  });
  const before = await read();
  assert.equal(before.paused,true);
  if (mode === 'range') {
    assert.equal(before.projectiles.length,2);
    assert.ok(before.projectiles.every(p=>p.row && p.direction && p.reveal));
  }
  await page.waitForTimeout(2600);
  assert.deepEqual(await read(),before,'live pause freezes deadlines, positions, damage and phases');
  await page.reload();
  await page.waitForFunction(() => document.querySelector('#combat-pause-control')?.textContent === 'Pause tactique · Espace pour reprendre' && !document.querySelector('#combat-pause-control').disabled);
  const restored = await read();
  const compare=(actual,expected,message)=>{
    const {melee:am,...a}=actual,{melee:bm,...b}=expected;assert.deepEqual(a,b,message);
    assert.equal(am.length,bm.length);
    for(let i=0;i<am.length;i++) {
      assert.equal(am[i].id,bm[i].id);
      const x=am[i].transform.match(/-?\d*\.?\d+/g).map(Number),y=bm[i].transform.match(/-?\d*\.?\d+/g).map(Number);
      x.forEach((v,j)=>assert.ok(Math.abs(v-y[j]) < (j < 4 ? 0.00001 : 0.01),'CSS matrix serialization precision: '+JSON.stringify({x,y})));
      assert.ok(Math.abs(Number(am[i].opacity)-Number(bm[i].opacity))<0.00001);
    }
  };
  compare(restored,before,'F5 restores the exact paused fight');
  await page.waitForTimeout(1800);
  compare(await read(),before,'reload does not restart timers');
  await page.screenshot({path:resolve(output,'restored-paused.png')});
  if (mode === 'range') await page.evaluate(() => {
    window.resumedHits = [];
    window.addEventListener('combatLogEntry', ({ detail: { type, data } }) => {
      if (type === 'damage_resolution' && data.attack?.functionName === 'simultaneous-test') {
        window.resumedHits.push(data.attacker.id);
      }
    });
  });
  await page.keyboard.press('Space');
  await page.waitForFunction(async () => !(await import("/js/combat/clock.js")).isCombatPaused());
  await page.waitForTimeout(2400);
  const after = await read();
  if (mode === 'range') assert.deepEqual(await page.evaluate(() => window.resumedHits.sort()),
    before.e.map(e => e.id).sort(), 'Each saved shooter lands exactly one hit after reload');
  assert.ok(after.e.every((e,i)=>e.hp<before.e[i].hp),'both saved impacts apply after resume');
  const burnRemaining = (snapshot,id) => snapshot.spectralBurns.filter(state=>String(state.target)===String(id))
    .reduce((total,state)=>total+Object.values(state.sources).reduce((sum,source)=>sum+source.remaining,0),0);
  assert.ok(after.e.every((e,i)=>before.e[i].hp-e.hp
    -(burnRemaining(before,e.id)-burnRemaining(after,e.id))<100),'no duplicate impact after accounting for spectral burn');
  await page.evaluate(async () => (await import("/js/combat/pause.js")).pauseCombat());
  const pausedAgain = await read();
  await page.reload();
  await page.waitForFunction(() => document.querySelector('#combat-pause-control')?.textContent === 'Pause tactique · Espace pour reprendre' && !document.querySelector('#combat-pause-control').disabled);
  compare(await read(),pausedAgain,'second pause/reload retains elapsed combat time');
  await page.evaluate(async () => (await import("/js/app/state.js")).StopGame({preserveScene:true}));
  assert.equal(await page.evaluate(async () => (await import("/js/combat/clock.js")).isCombatPaused()),false);
  await page.close();
  console.log('PASS pause/restoration: '+mode);
  }
  for (const phase of ['speed', 'preparation', 'recovery']) {
    const page = await fixture({ speed: phase === 'speed' ? 2000 : 100,
      A: { range: 'melee', preparation: phase === 'preparation' ? 2000 : 100, execution: 250, recovery: 2000 },
      B: { range: 'melee', preparation: phase === 'preparation' ? 2000 : 100, execution: 250, recovery: 2000 } });
    await page.evaluate(() => G.startGame());
    await page.waitForFunction(phase => E.entites[0]._combatAction?.stage === phase || phase === 'speed' && E.entites[0]._turnStage === 'speed',phase);
    if (phase === 'speed') {
      await page.evaluate(() => { const i=document.createElement('input');i.id='pause-text-test';document.body.append(i);i.focus(); });
      await page.keyboard.press('Space');
      assert.equal(await page.evaluate(()=>Clock.isCombatPaused()),false,'typing space does not pause');
      await page.evaluate(()=>document.getElementById('pause-text-test').remove());
    }
    await page.evaluate(async () => {
      const U = await import("/js/ui/display.js"), An = await import("/js/rendering/animations.js");
      U.EffectMessage(E.entites[0], 'Test pause');
      An.animateEsoterism(E.entites[0].id);
      const { entityBattleBooste } = await import("/js/entities/rules.js");
      entityBattleBooste(E.entites[0],{stat:'strength',value:7,durationMs:1200,source:'pause-test'});
    });
    await page.waitForTimeout(90);
    await page.evaluate(async () => {
      const Fx = await import('/js/combat/effects.js');
      Fx.applySpectralRecoil(E.entites[0], E.entites[1], 100, 1000);
      Fx.brulure(E.entites[0], { criticalBurn: true, spectralBurn: true, effectDot: 50, effectDuration: 5 }, E.entites[1]);
    });
    // Freeze in the same browser turn that observes the short indication;
    // a round trip through the test runner can outlive an early clamped recoil.
    await page.waitForFunction(() => {
      if (!['atbFill_', 'currentAttackBar_'].some(prefix => document.getElementById(prefix + E.entites[0].id)?.classList.contains('spectral-delay'))) return false;
      void P.pauseCombat(); return true;
    });
    await page.waitForFunction(() => Clock.isCombatPaused() && !document.querySelector('#combat-pause-control').disabled);
    const read=()=>page.evaluate(async()=>{
      const { entites } = await import("/js/entities/runtime.js");
      const Fx = await import('/js/combat/effects.js');
      return entites.map(e=>({hp:e.stats.HP.current,speed:e.speedTimer,prep:e.preparationTime,recovery:e.recoveryTime,turn:e.turnCount,
        action:e._combatAction,phaseTimer:e._phaseTimer,executionRecoils:e.executionRecoils,
        spectralBurns:Fx.getActiveEffectStates(e).filter(state=>state.criticalBurn),
        spectralBars:['atbFill_', 'currentAttackBar_'].map(prefix=>{const el=document.getElementById(prefix+e.id);return {green:el.classList.contains('spectral-delay'),color:getComputedStyle(el,'::after').backgroundColor};}),
        boosts:Object.values(e.battleBoosts||{}).flat().map(b=>({id:b.id,value:b.value,expiresAt:b.expiresAt})),
        filter:document.getElementById(`spriteCanvas_${e.id}`).style.filter,
        popup:document.getElementById(`PopUp_${e.id}`).textContent}));
    });
    const before=await read();assert.ok(before[0].spectralBars.some(bar=>bar.green),'pause captures active spectral indication');
    await page.waitForTimeout(1400);assert.deepEqual(await read(),before);
    await page.reload();
    await page.waitForFunction(()=>document.querySelector('#combat-pause-control')?.textContent==='Pause tactique · Espace pour reprendre' && !document.querySelector('#combat-pause-control').disabled);
    assert.deepEqual(await read(),before,phase+' restore');
    await page.keyboard.press('Space');
    await page.waitForTimeout(2300);
    assert.ok((await read()).every(e=>!e.boosts.some(b=>b.value===7)),'restored boost expires');
    await page.evaluate(async()=>(await import("/js/app/state.js")).StopGame({preserveScene:true}));
    await page.close();console.log('PASS phase: '+phase+' with spectral recoil/burn, popup, canvas tint and timed boost');
  }
  }
  {
    const page = await fixture({speed:500,A:{support:true},B:{support:true}});
    await page.evaluate(()=>G.startGame());
    await page.waitForFunction(()=>E.entites[1].orderPhase==='orderDecision');
    await page.waitForTimeout(200); await page.evaluate(()=>P.pauseCombat());
    const read=()=>page.evaluate(async()=>{
      const { entites } = await import("/js/entities/runtime.js");
      return entites.map(e=>({id:e.id,phase:e.orderPhase,timer:e._phaseTimer,hp:e.stats.HP.current,stats:e.combatStats}));
    });
    const before=await read();await page.reload();
    await page.waitForFunction(()=>document.querySelector('#combat-pause-control')?.textContent==='Pause tactique · Espace pour reprendre' && !document.querySelector('#combat-pause-control').disabled);
    assert.deepEqual(await read(),before,'flee phase restores without a new order or roll');
    await page.waitForTimeout(2300); assert.deepEqual(await read(),before);
    await page.keyboard.press('Space');
    await page.evaluate(async()=>{window.RestoredState=await import("/js/app/state.js");});
    await page.waitForFunction(()=>RestoredState.battleOutcome==='victory',null,{timeout:20000});
    await writeFile(resolve(output,'flee-reload-log.txt'),page.testLog.join('\n'));
    const fleeResult=await page.evaluate(async()=>({message:document.querySelector('#gameOverMessage')?.textContent,paused:(await import("/js/combat/clock.js")).isCombatPaused(),outcome:(await import("/js/app/state.js")).battleOutcome,started:(await import("/js/app/state.js")).gameStarted,entities:(await import("/js/entities/runtime.js")).entites.map(e=>({id:e.id,side:e.side,hasFled:e.hasFled,isDEAD:e.isDEAD,hp:e.stats.HP.current,phase:e.orderPhase}))}));
    assert.equal(fleeResult.entities.filter(e=>e.side==='B'&&!e.hasFled&&!e.isDEAD).length,0,JSON.stringify(fleeResult));
    await page.close();console.log('PASS flee: F5 during decision, paused remaining time, normal victory after resume');
  }
  {
    const page=await fixture({speed:10000});
    await page.evaluate(async()=>{
      const hex=document.createElement('div');hex.className='hex Neutral';hex.dataset.position='3';hex.id='pause-ground-hex';
      document.getElementById('hexGrid').append(hex);
      const board=await import('/js/board/controller.js');
      board.invalidateFootprintGeometry(document.getElementById('hexGrid')); board.syncEntityFootprints();
      const {summons}=await import('/js/data/summons.js');
      const template=summons.find(s=>s.summonType==='consommable');
      const { spawnConsumableSummon } = await import("/js/combat/summons.js");
      G.startGame();
      const jarret = (await import('/js/data/attackList.js')).attackDetails.find(a => a.functionName === 'lancedejarret');
      window.groundId=spawnConsumableSummon(hex,{...template,summonDuration:2},{attacker:E.entites[0],
        attack: { ...jarret, summonCritical: { isCritical:true, bonus:100 } }}).summonId;
      (await import("/js/rendering/animations.js")).animateDodge(E.entites[0].id);
    });
    await page.waitForTimeout(40);await page.evaluate(()=>P.pauseCombat());
    const id=await page.evaluate(()=>groundId), base=await page.evaluate(()=>baseStorage);
    const style=await page.locator('#Animationsprite_999820').getAttribute('style');
    assert.match(style,/translateX/,'dodge is active at pause');
    await page.reload();
    await page.waitForFunction(()=>document.querySelector('#combat-pause-control')?.textContent==='Pause tactique · Espace pour reprendre' && !document.querySelector('#combat-pause-control').disabled);
    assert.equal(await page.locator('#Animationsprite_999820').getAttribute('style'),style,'dodge position restored');
    await page.waitForTimeout(2400);
    assert.equal(await page.locator('[id="'+id+'"]').count(),1,'ground lifetime frozen');
    assert.equal(await page.locator('[id="'+id+'"].summon-critical').count(),1,'critical glow restored on the same Jarret');
    assert.equal(await page.evaluate(async id => (await import('/js/combat/clock.js')).captureCombatState()
      .ground.records.find(record => record.id === id)?.power, id),10,'critical power survives reload without scaling twice');
    assert.equal(await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort())),base,'admin checkpoint never writes ordinary saves');
    await page.keyboard.press('Space');
    await page.waitForTimeout(2300);
    assert.equal(await page.locator('[id="'+id+'"]').count(),0,'saved remaining ground lifetime expires after resume');
    assert.equal(await page.locator('#Animationsprite_999820').evaluate(el=>el.style.transform),'','dodge returns to original position');
    await page.evaluate(async()=>(await import("/js/app/state.js")).StopGame({preserveScene:true}));
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('DarkPitPausedCombat:available')),null);
    await page.reload();
    assert.equal(await page.locator('#combat-pause-control').count(),0,'stop clears saved battle');
    await page.close();console.log('PASS ground expiry, dodge, admin storage isolation, stopped checkpoint invalidation');
  }
  {
    // Disabling admin mode removes the reserved 900013 actors before combat.
    const page=await fixture({serial:11,A:{range:'range'},B:{range:'range'}});
    await page.evaluate(async()=>{
      (await import("/js/storage/sessionStorage.js")).endAdminSession();
      (await import("/js/storage/gameStorage.js")).setAdminMode(false);
      window.levelRunning='scripted'; F.initFightEntites(); G.startGame();
    });
    await page.waitForSelector('.projectile-parent');await page.evaluate(()=>P.pauseCombat());
    const before=await page.evaluate(()=>E.entites.map(e=>({id:e.id,hp:e.stats.HP.current,action:e._combatAction})));
    await page.reload();
    await page.waitForFunction(()=>document.querySelector('#combat-pause-control')?.textContent==='Pause tactique · Espace pour reprendre' && !document.querySelector('#combat-pause-control').disabled);
    assert.deepEqual(await page.evaluate(async()=>(await import("/js/entities/runtime.js")).entites.map(e=>({id:e.id,hp:e.stats.HP.current,action:e._combatAction}))),before,'normal battle restored');
    assert.equal(await page.evaluate(async()=>(await import("/js/storage/sessionStorage.js")).isAdminSessionActive()),false,'normal restored game stays outside admin');
    await page.keyboard.press('Space');await page.waitForTimeout(2400);
    assert.ok(await page.evaluate(async()=>(await import("/js/entities/runtime.js")).entites.every(e=>e.stats.HP.current<1000)),'normal restored impacts complete');
    await page.close();console.log('PASS ordinary combat F5 outside admin');
  }
  {
    const page = await fixture({ serial: 17, native: true });
    await page.evaluate(() => { G.startGame(); });
    await page.waitForFunction(() => E.entites.every(e => e._phaseTimer?.phase === 'executionTime'));
    await page.waitForTimeout(500);
    await page.evaluate(() => P.pauseCombat());
    const read = () => page.evaluate(async () => {
      const { entites } = await import('/js/entities/runtime.js');
      return entites.map(e => [e.stats.HP.current, e.turnCount, e._combatAction?.attack.functionName,
        e.executionTime, e.attackDetails[0].mastery.points]);
    });
    const before = await read();
    assert.equal(before.length, 2);
    assert.ok(before.every(([hp, turn, key, time, points]) =>
      hp === 18 && turn === 1 && key === 'regard-vide' && time > 0 && time < 2000 && points === 0));
    await page.reload();
    await page.waitForFunction(() => document.querySelector('#combat-pause-control')?.textContent === 'Pause tactique · Espace pour reprendre'
      && !document.querySelector('#combat-pause-control').disabled);
    assert.deepEqual(await read(), before, 'Regard vide retains the remaining execution time across F5');
    const roster = await page.evaluateHandle(async () => (await import('/js/entities/runtime.js')).entites);
    await page.keyboard.press('Space');
    await page.waitForFunction(units => units.length === 2 && units.every(e => e.turnCount === 2), roster);
    assert.deepEqual(await read(), Array.from({ length: 2 }, () => [18, 2, undefined, 0, 0]));
    await page.close(); console.log('PASS Regard vide resumes without damage or mastery');
  }
  {
    const page=await fixture({speed:10000});
    await page.evaluate(async()=>{
      const C = await import("/js/rendering/entities.js");
      const third=structuredClone(E.entites[1]);third.id=999822;third.position='3';
      const hex=document.createElement('div');hex.className='hex SideB occupied';hex.dataset.position='3';hex.id='survivor-hex';
      document.getElementById('hexGrid').append(hex);E.entites.push(third);
      const created=C.createEntiteInDOM(third);hex.append(created.element);await created.spriteReady;
      const board=await import('/js/board/controller.js');
      board.invalidateFootprintGeometry(document.getElementById('hexGrid')); board.syncEntityFootprints();
      G.startGame();
      (await import("/js/combat/effects.js")).poison(E.entites[0],{effectDot:40,effectDuration:4,type:['alteration']},E.entites[1]);
      const caster=E.entites[1];caster.hasFled=true;(await import("/js/combat/orders.js")).fledEntities.push(caster);E.RemoveEntite(caster,'runaway');
    });
    await page.evaluate(()=>P.pauseCombat());await page.reload();
    await page.waitForFunction(()=>document.querySelector('#combat-pause-control')?.textContent==='Pause tactique · Espace pour reprendre' && !document.querySelector('#combat-pause-control').disabled);
    assert.deepEqual(await page.evaluate(async()=>(await import("/js/combat/orders.js")).fledEntities.map(e=>e.id)),[999821]);
    await page.keyboard.press('Space');await page.waitForTimeout(2500);
    assert.ok(await page.evaluate(async()=>(await import("/js/entities/runtime.js")).entites.find(e=>e.side==='A').stats.HP.current<1000),'poison persists after its caster left');
    assert.equal(await page.locator('#Box_Entite_999821').count(),0,'saved departure visual finishes');
    await page.close();console.log('PASS departed caster: poison continues and partial retreat is retained');
  }
  assert.deepEqual(errors,[]);
  console.log('PASS: space, frozen ranged flights and poison, F5 exact paused restoration, resume with no duplicate damage, repeated checkpoint, stop.');
} finally { await browser.close(); await new Promise(done=>server.close(done)); }
