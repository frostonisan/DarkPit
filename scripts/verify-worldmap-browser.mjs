import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { chromium } from 'playwright';
import { positionCampaign } from './worldmap-fixture.mjs';

const root = resolve('docs'), output = resolve('outputs/worldmap');
await mkdir(output, { recursive: true });
const mime = { '.js':'text/javascript', '.html':'text/html', '.css':'text/css', '.svg':'image/svg+xml', '.webp':'image/webp',
  '.png':'image/png', '.gif':'image/gif', '.jpg':'image/jpeg', '.mp3':'audio/mpeg' };
const server = createServer(async (req, res) => {
  const path = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  if (!path.startsWith(root + sep)) return res.writeHead(403).end();
  try { res.setHeader('Content-Type', mime[extname(path)] || 'application/octet-stream'); res.end(await readFile(path)); }
  catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ channel: process.env.VERIFY_BROWSER || 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: {width:1536,height:864}, hasTouch:true });
  page.setDefaultTimeout(45000);
  const errors = [];
  page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
  const state = () => page.evaluate(() => ({
    ...JSON.parse(localStorage.getItem('GameStages')).campaign,
    day: Number(localStorage.getItem('gameDay') || 1)
  }));
  const photo = async name => {
    await page.mouse.move(2,2);
    await page.waitForFunction(() => Number(getComputedStyle(document.getElementById('game-windows')).opacity) >= .99);
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.worldmap #map'),'::after').opacity === '0');
    await page.screenshot({path:resolve(output,name+'.jpg'),quality:92});
  };
  const ready = () => page.waitForSelector('.worldmap #map[data-pending="false"]');
  const rendered = async () => {
    await ready();
    await page.locator('.worldmap #decor :is(.landform,.scenery-tile)').first().waitFor({state:'attached'});
  };
  // Vérifier les deux faces publiées, y compris les pixels transparents.
  // Un simple contrôle du nombre de tuiles ne détecterait pas une mauvaise
  // campagne en cache ou un décor disparu pendant un aller-retour.
  const terrainPixels = () => page.locator('.worldmap #map').evaluate(async map => {
    const terrain=map.querySelector('#terrain');
    const layers=terrain instanceof HTMLCanvasElement ? [terrain] : map.querySelectorAll('.scenery-tile');
    return Promise.all([...layers].map(async canvas => {
      const copy=document.createElement('canvas');
      copy.width=canvas.width;copy.height=canvas.height;
      const ctx=copy.getContext('2d');
      ctx.drawImage(canvas,0,0);
      const pixels=ctx.getImageData(0,0,copy.width,copy.height).data;
      const digest=await crypto.subtle.digest('SHA-256',pixels);
      return [...new Uint8Array(digest)];
    }));
  });
  const checkTiles = async () => {
    const map=page.locator('.worldmap #map');
    assert.equal(await map.getAttribute('data-render'),'tiles');
    const count=Number(await map.getAttribute('data-sectors'));
    assert.ok(count>0);
    assert.equal(await map.locator('#terrain > .scenery-tile').count(),count);
    assert.equal(await map.locator('#tracks ~ .scenery-tile').count(),count);
    assert.equal(await map.locator('#engraving, #decor .landform').count(),0);
  };
  const admin = on => page.evaluate(async enabled =>
    (await import('/js/storage/playerState.js')).setAdminMode(enabled), on);
  const sectors = () => page.locator('.worldmap #map').evaluate(map => ({
    loaded: Number(map.dataset.sectors), total: Number(map.dataset.total),
    grid: map.querySelectorAll('.map-sector').length, overview: map.classList.contains('overview')
  }));
  const header = () => page.locator('.worldmap #biome').innerText();
  const gate = to => page.locator('.passage[data-to="'+to+'"]').click();
  const route = page.locator('#route-preview');
  const golden = page.locator('.worldmap #tracks canvas.direct');
  const directLinks = () => golden.evaluateAll(nodes => nodes.map(node => {
    if (node.hidden || !getComputedStyle(node).filter.includes('drop-shadow')) return 'missing glow';
    return node.dataset.link.split('-').sort().join('-');
  }).sort());
  // Isoler les deux voiles sur du blanc et vérifier les pixels réellement
  // affichés le long des pistes, avant tout survol, même en écran tourné.
  const checkGoldenRoads = async () => {
    assert.ok(await page.locator('#refugeMask rect').evaluate(rect=>{
      const box=rect.getBBox(),map=document.querySelector('#map');
      return box.width>=map.clientWidth && box.height>=map.clientHeight;
    }),'La brume doit couvrir toute la carte même après rotation');
    const png=await page.screenshot({style:`
      #map {background:white !important}
      #map > :not(#mist,#survey) {visibility:hidden}
      #clouds {background:black}
      #clouds::before,#clouds::after {display:none}`});
    const minima=await page.evaluate(async data=>{
      const image=new Image();
      image.src='data:image/png;base64,'+data;
      await image.decode();
      const canvas=document.createElement('canvas');
      canvas.width=image.width;
      canvas.height=image.height;
      const ctx=canvas.getContext('2d');
      ctx.drawImage(image,0,0);
      const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      return [...document.querySelectorAll('#roads .trail.direct')].map(path=>{
        const transform=path.getScreenCTM(),length=path.getTotalLength();
        const steps=Math.ceil(length/8);
        let min=255;
        for (let i=0;i<=steps;i++) {
          const p=path.getPointAtLength(length*i/steps).matrixTransform(transform);
          const pixel=Math.floor(p.x)+Math.floor(p.y)*canvas.width;
          min=Math.min(min,pixels[4*pixel]);
        }
        return min;
      });
    },png.toString('base64'));
    assert.equal(minima.length,await golden.count());
    assert.ok(minima.length && minima.every(v=>v>210),'Brouillard sur une route dorée, minima '+minima);
  };
  const site = id => page.locator('.worldmap .site[data-id="'+id+'"]');
  const levelInfo = id => site(id).locator('.fightInfos').innerText();
  // Tester le retour et la découverte sans rejouer les décisions du combat.
  const returnFromLevel = async ({victory}) => {
    await page.locator('.loading-h2.loaded').click();
    await page.locator('.loading-screen').waitFor({state:'detached'});
    await page.evaluate(async victory => {
      const {QuitCurrentLevel}=await import('/js/app/stages.js');
      if (victory) {
        const {registerStageVictory}=await import('/js/storage/lootStorage.js');
        registerStageVictory(window.currentStageId);
      }
      QuitCurrentLevel();
    },victory);
    await page.waitForFunction(()=>window.levelRunning==='worldmap' && !window.__QUIT_LEVEL_LOCK__);
  };
  const marker = async id => {
    assert.equal(await page.locator('.worldmap .army-arrow').count(),1);
    assert.ok(await site(id).evaluate(async node => {
      const {overlayRect}=await import('/js/ui/viewport.js');
      const arrow=node.querySelector('.army-arrow'), art=node.querySelector('.art');
      return node.getAttribute('aria-current')==='location' && arrow &&
        overlayRect(node,arrow).bottom < overlayRect(node,node.querySelector('.place')).top &&
        getComputedStyle(art).filter.includes('drop-shadow') && getComputedStyle(arrow).pointerEvents==='none';
    }));
  };
  const checkRoute = async (from,to) => {
    assert.equal(await route.getAttribute('data-to'),String(to));
    assert.ok(await route.evaluate((svg,[from,to]) => {
      const position = id => {
        const {left,top}=document.querySelector('.site[data-id="'+id+'"]').style;
        return {x:parseFloat(left),y:parseFloat(top)};
      };
      const a=position(from), b=position(to), arrows=[...svg.querySelectorAll('path')];
      return getComputedStyle(svg).pointerEvents==='none' && svg.querySelectorAll('circle').length>1 &&
        arrows.length>0 && arrows.every(arrow=>{
          const m=arrow.getCTM(), root=svg.getCTM();
          const direction=root.inverse().multiply(m);
          return direction.a*(b.x-a.x)+direction.b*(b.y-a.y)>0;
        });
    },[from,to]),'Les flèches doivent suivre le sens réel du trajet');
  };
  let preparations = 0, tileWorkers = 0;
  page.on('worker', worker => {
    if (worker.url().endsWith('/geographyWorker.js')) preparations++;
    if (worker.url().endsWith('/tilePainter.js')) tileWorkers++;
  });
  await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');
  await rendered();
  assert.equal(preparations, 1);
  assert.equal(await page.evaluate(() => window.selectedArmyA.length), 0);
  const prepared = await state();
  const tile = await page.locator('#terrain > .scenery-tile').first().elementHandle();
  const camera = () => page.locator('.worldmap #world').evaluate(el => el.style.transform);
  const initialFraming = await camera();
  await page.locator('.entity-loot').first().click();
  await page.locator('.starter-select-button:not([hidden])').first().click();
  await page.locator('.entitylootContainer').waitFor({state:'detached'});
  await rendered();
  const first = await state();
  assert.deepEqual(first, prepared, 'Le choix du personnage conserve les niveaux préparés');
  assert.ok(await tile.evaluate(el => el.isConnected), 'Le premier secteur reste affiché');
  await tile.dispose();
  assert.equal(await camera(), initialFraming);
  await page.reload();
  await rendered();
  assert.equal(preparations, 1, 'Une sauvegarde ne relance pas le calcul anticipé');
  assert.deepEqual(await state(),first);
  assert.equal(await page.locator('.worldmap .outcomes, .worldmap .levelname, #restart, #overview').count(),0);
  assert.equal(await page.locator('.worldmap .site[data-id="2"] .pin').innerText(),'!');
  assert.equal(await page.locator('.worldmap .site[data-id="1"]').getAttribute('data-symbol'),'cross');
  assert.equal(await site(3).getAttribute('data-symbol'),'unknown');
  assert.ok(await site(3).locator('.place').isHidden() && await site(3).locator('.art').isVisible());
  await admin(true);
  assert.ok(await site(3).locator('.place').isVisible() && await site(3).locator('.place').isEnabled());
  await admin(false);
  assert.ok(await site(3).locator('.place').isHidden() && await site(3).locator('.place').isDisabled());
  assert.equal(new Set(first.ids).size,first.ids.length);
  const full = page.locator('#generate-all');
  assert.equal(await full.isVisible(),false);
  await full.evaluate(button => button.click());
  const initial = await sectors();
  assert.ok(!initial.overview && initial.loaded > 0 && initial.loaded < initial.total);
  assert.ok(await page.locator('.worldmap img[data-sheet]:not([src])').count() > 0);
  assert.ok(await page.locator('.worldmap img[data-sheet][src]').evaluateAll(sheets =>
    sheets.length > 0 && sheets.every(s => new URL(s.src).pathname.startsWith('/media/worldmap/') && s.naturalWidth > 0)));
  await photo('camp');
  await marker(0);
  assert.deepEqual(await directLinks(),['0-1','0-2'],'Halo sur les seules routes directes, avant survol');
  assert.equal(await route.locator('*').count(),0);
  await site(1).locator('.place').hover();
  await checkRoute(0,1);
  assert.equal(await levelInfo(1),'La Lande\nNon exploré\nCombat facile');
  await page.screenshot({path:resolve(output,'chemin.png')});
  await site(2).locator('.art').hover();
  await checkRoute(0,2);
  assert.match(await levelInfo(2),/^La Lande\nNon exploré\nCombat (moyen|difficile)$/);
  await page.mouse.move(2,2);
  assert.equal(await page.locator('.fightInfos').count(),0);
  assert.equal(await route.locator('*').count(),0);
  assert.deepEqual(await directLinks(),['0-1','0-2'],'Le halo reste visible après le survol');
  await site(1).locator('.place').focus();
  await checkRoute(0,1);
  assert.equal(await levelInfo(1),'La Lande\nNon exploré\nCombat facile');
  await page.locator('#map').focus();
  assert.equal(await route.locator('*').count(),0);
  assert.deepEqual(await state(),first,'Aperçu sans déplacement ni découverte');

  // Depuis le refuge de la Lande, les deux routes de la Prison aboutissent
  // à un repère dégagé. La sortie derrière ces deux entrées reste cachée.
  await page.evaluate(positionCampaign, {seed:1218,here:4,conquered:[2,4]});
  await page.reload();
  await rendered();
  const border = await state();
  assert.equal(await header(),'Lande');
  for (const id of [8,9]) {
    assert.ok(await site(id).locator('.pin').isVisible() && await site(id).locator('.place').isEnabled());
    assert.equal(await site(id).locator('.place').evaluate(button=>{
      const canvas=document.querySelector('#uncharted'), area=canvas.getBoundingClientRect();
      const pin=button.getBoundingClientRect();
      const x=(pin.left+pin.width/2-area.left)*canvas.width/area.width;
      const y=(pin.top+pin.height/2-area.top)*canvas.height/area.height;
      return canvas.getContext('2d').getImageData(x,y,1,1).data[3];
    }),0,'Le voile noir doit être transparent sur le repère');
  }
  assert.equal(await site(10).count(),0);
  await photo('frontiere');
  await checkGoldenRoads();
  await site(8).locator('.place').hover();
  await checkRoute(4,8);
  assert.match(await levelInfo(8),/^La Prison\nNon exploré\nCombat /);
  assert.deepEqual(await state(),border);
  await page.screenshot({path:resolve(output,'frontiere.png')});
  await site(8).locator('.place').click();
  await page.locator('.loading-h2.loaded').waitFor();
  assert.equal(await page.evaluate(()=>window.currentStageId),border.ids[8]);
  await returnFromLevel({victory:true});
  await rendered();
  assert.equal(await header(),'Prison');
  assert.equal((await state()).here,8);
  assert.ok(await site(10).locator('.place').isEnabled());

  // A coastal victory changes the camera and extends visibility. Check
  // every frame, including the ones before data-pending becomes false.
  await page.evaluate(positionCampaign, {seed:4276970249,here:0});
  await page.reload();
  await rendered();
  assert.ok(await page.locator('#map').evaluate(m=>m.style.backgroundImage.includes('gravures-mer')));
  await page.locator('.worldmap .level-button.scripted').first().click();
  await page.locator('.loading-h2.loaded').click();
  await page.locator('.loading-screen').waitFor({state:'detached'});
  const arrival = await page.evaluate(async () => {
    const {registerStageVictory}=await import('/js/storage/lootStorage.js');
    const {QuitCurrentLevel}=await import('/js/app/stages.js');
    const {entites}=await import('/js/entities/battleRoster.js');
    const {saveEntityHPToStorage,updateEntityStatusInStorage}=await import('/js/storage/entityStorage.js');
    for (const enemy of entites.filter(e=>e.side==='B')) {
      enemy.stats.HP.current=0;
      enemy.statut=['dead'];
      saveEntityHPToStorage(enemy);
      updateEntityStatusInStorage(enemy);
    }
    registerStageVictory(window.currentStageId);
    QuitCurrentLevel();
    return new Promise((resolve,reject) => {
      const frames=[];
      const deadline=performance.now()+40000;
      function sample() {
        if (performance.now()>deadline) return reject(new Error('Map return timed out'));
        const map=document.querySelector('.worldmap #map');
        if (map) {
          const terrain=map.querySelector('#terrain');
          frames.push({
            pending:map.dataset.pending==='true',
            camera:map.querySelector('#world').style.transform,
            sea:map.style.backgroundImage.includes('gravures-mer'),
            land:(terrain.width>0 && terrain.height>0 || !!terrain.querySelector('canvas.scenery-tile')) &&
              getComputedStyle(terrain).visibility==='visible',
            decor:!!map.querySelector('#decor :is(.landform,.scenery-tile)'),
            covered:getComputedStyle(map,'::after').opacity==='1'
          });
          if (map.dataset.pending==='false') return resolve(frames);
        }
        requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    });
  });
  assert.ok(arrival.some(f=>f.pending),'Test must see the buffered frames');
  assert.ok(arrival.every(f=>f.sea && f.land && f.decor && !f.covered),'Coastal view must stay complete throughout the return');
  assert.equal(new Set(arrival.map(f=>f.camera)).size,1,'No late camera jump');
  await photo('retour-niveau');
  await marker(1);
  await site(1).locator('.place').hover();
  assert.equal(await levelInfo(1),'La Lande\nConquis\nCombat facile');
  const links = await directLinks();
  assert.ok(links.includes('0-1') && !links.includes('0-2'),'Le halo suit le déplacement et le retour reste praticable');
  await site(0).locator('.place').hover();
  await checkRoute(1,0);
  await page.screenshot({path:resolve(output,'chemin-retour.png')});
  // La visite du joueur reste paisible. En admin, les mêmes adversaires
  // reviennent à pleine vie, uniquement pour la durée de la relance.
  const enterConquered=async()=>{
    await site(1).locator('.place').click();
    await page.locator('.loading-h2.loaded').click();
    await page.locator('.loading-screen').waitFor({state:'detached'});
  };
  const leaveConquered=async()=>{
    await page.locator('.quit-level-button').click();
    await page.waitForFunction(()=>window.levelRunning==='worldmap' && !window.__QUIT_LEVEL_LOCK__);
    await rendered();
  };
  await enterConquered();
  await page.locator('.quit-level-button').waitFor();
  assert.equal(await page.locator('#startButton').count(),0);
  await leaveConquered();
  await admin(true);
  const snapshot=()=>page.evaluate(()=>Object.fromEntries(
    ['GameStages','gameDay','ArmyB','selectedArmyA','ChestLoot','playerExperience','IngameItems']
      .map(key=>[key,localStorage.getItem(key)])));
  const beforeReplay=await snapshot();
  const defeatedIds=await page.evaluate(async id=>{
    const {loadFromLocalStorage}=await import('/js/storage/valueStorage.js');
    return loadFromLocalStorage('ArmyB').armies['ArmyB_'+id].entities
      .filter(e=>e.statut.includes('dead') && e.stats.HP.current===0).map(e=>e.id);
  },(await state()).ids[1]);
  assert.ok(defeatedIds.length);
  for (const outcome of ['victory','defeat']) {
    await enterConquered();
    const replay=page.locator('#startButton');
    assert.equal(await replay.innerText(),'Relancer le combat');
    assert.deepEqual(await page.evaluate(async()=>{
      const {entites}=await import('/js/entities/battleRoster.js');
      return entites.filter(e=>e.side==='B' && !e.isDEAD && !e.hasFled && e.stats.HP.current>0
        && e.stats.HP.current===e.stats.HP.max).map(e=>e.id);
    }),defeatedIds);
    await replay.click();
    assert.equal(await page.evaluate(async outcome=>{
      const game=await import('/js/app/state.js');
      const {entites}=await import('/js/entities/battleRoster.js');
      if (!game.gameStarted) return null;
      for (const actor of entites.filter(e=>e.side===(outcome==='victory'?'B':'A'))) actor.isDEAD=true;
      game.resolveBattleOutcome();
      return game.battleOutcome;
    },outcome),outcome);
    assert.equal(await page.locator('.overlay-end-screen').count(),0);
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('globalGameOverScreen')),null);
    await leaveConquered();
    assert.deepEqual(await snapshot(),beforeReplay);
  }
  await admin(false);
  await page.evaluate(positionCampaign, {seed:4276970249,here:4,conquered:[1,4]});
  await page.reload();
  await rendered();
  await page.locator('#out').click();
  const zoom = await page.locator('#scale').innerText();
  const entrance = await state();
  assert.equal(await header(),'Lande');
  await rendered();
  await photo('lande');
  const framing = await camera(), local = await sectors();
  await checkTiles();
  const saved = () => page.evaluate(() => localStorage.getItem('GameStages'));
  const campaign = await saved();
  await admin(true);
  await page.locator('#sector-toggle').click();
  assert.equal(local.grid,local.loaded);
  assert.ok(local.loaded > 0 && local.loaded < local.total);
  assert.ok(await page.locator('#sector-count').isVisible());
  await photo('secteurs');
  await page.locator('#sector-toggle').click();
  // Pan beyond the explored land, then come back to the exact same framing.
  const pan = key => page.locator('.worldmap #map').evaluate((map,key) => {
    for (let i=0; i<120; i++) map.dispatchEvent(new KeyboardEvent('keydown', {key}));
  }, key);
  const localTerrain = await terrainPixels();
  const beforePan = tileWorkers;
  const routeCanvas = await golden.first().elementHandle();
  await pan('ArrowRight');
  await ready();
  assert.equal((await sectors()).loaded,0);
  assert.equal(await page.locator('#decor canvas:not(#tracks canvas)').count(),0);
  assert.equal(await page.locator('.session-tile').count(),2 * local.loaded);
  await page.waitForFunction(count => document.querySelectorAll('img.session-tile').length === count, 2 * local.loaded);
  assert.ok(await routeCanvas.evaluate(el => el.isConnected), 'La piste reste disponible hors champ');
  await pan('ArrowLeft');
  await rendered();
  assert.deepEqual(await sectors(),local);
  await checkTiles();
  assert.equal(await page.locator('.session-tile').count(),0, 'Aucun doublon sous les tuiles actives');
  assert.equal(tileWorkers,beforePan,'Le retour ne nécessite ni disque ni nouveau rendu');
  assert.equal(Number(await page.locator('#map').getAttribute('data-cache')),local.loaded);
  assert.ok(await routeCanvas.evaluate(el => el.isConnected));
  await routeCanvas.dispose();
  assert.deepEqual(await terrainPixels(),localTerrain,'Returning to an explored sector must reproduce its terrain');
  await full.click();
  await rendered();
  const all = await sectors();
  assert.equal(await page.locator('#map').getAttribute('data-render'),'classic');
  assert.equal(await page.locator('.session-tile').count(),0);
  assert.ok(all.overview && all.loaded === local.total);
  assert.equal(await golden.count(),0);
  assert.equal(await route.locator('*').count(),0);
  assert.equal(await page.locator('.worldmap .site').count(), entrance.ids.length);
  const enabledLevels = () => page.locator('.worldmap .site button:enabled')
    .evaluateAll(buttons => buttons.map(button => button.dataset.storageid).sort());
  assert.deepEqual(await enabledLevels(),entrance.ids.slice(1).sort());
  await photo('entière');
  await page.locator('#sample-map').click();
  await rendered();
  assert.equal((await sectors()).overview,true);
  assert.deepEqual(await enabledLevels(),[],'La carte d’essai reste indépendante de la campagne');
  await photo('essai');
  await page.locator('#leave-preview').click();
  await rendered();
  assert.deepEqual(await sectors(),local);
  assert.equal(await camera(),framing);
  assert.equal(tileWorkers,beforePan,'Une carte de test ne chasse pas les secteurs de la campagne');
  assert.deepEqual(await terrainPixels(),localTerrain);
  assert.deepEqual(await state(),entrance);
  // Passer deux fois le seuil de haute définition. Le tout premier
  // passage peut peindre les détails, les suivants doivent les retrouver.
  const changeResolution = async direction => {
    await page.locator('.worldmap #map').evaluate((map,id) => {
      for (let i=0; i<4; i++) map.querySelector(id).click();
    }, direction);
    await rendered();
    await checkTiles();
  };
  await changeResolution('#in');
  assert.ok(parseInt(await page.locator('#scale').innerText()) > 100);
  const afterZoom = tileWorkers;
  await changeResolution('#out');
  await changeResolution('#in');
  await changeResolution('#out');
  assert.equal(tileWorkers,afterZoom);
  assert.equal(await camera(),framing);
  assert.deepEqual(await terrainPixels(),localTerrain);
  // Interrupt a reveal before its jobs finish. Late callbacks must not
  // publish an admin canvas after the permission is turned off.
  await page.locator('#reveal-map').click();
  assert.ok((await sectors()).overview);
  assert.deepEqual(await enabledLevels(),entrance.ids.slice(1).sort());
  assert.equal(await camera(),framing);
  await admin(false);
  await rendered();
  assert.equal(await full.isVisible(),false);
  assert.deepEqual(await sectors(),local);
  assert.equal(await saved(),campaign);
  await gate(11);
  assert.equal(await header(),'Grotte');
  assert.equal(await page.locator('.worldmap .site').count(),3);
  assert.equal(await page.locator('.worldmap .site .level-button:enabled').count(),1);
  assert.ok(await page.locator('#map.inside-cave').evaluate(map => {
    const rect = map.getBoundingClientRect(), panel = map.parentElement.getBoundingClientRect();
    return ['x','y','width','height'].every(prop => Math.abs(rect[prop]-panel[prop]) < 1)
      && getComputedStyle(map).pointerEvents !== 'none';
  }), 'Cave viewport must fill the map and accept gestures');
  await ready();
  assert.ok((await sectors()).loaded < local.total);
  assert.equal(await page.locator('.session-tile').count(),0, 'Pas de surface dans une grotte');
  await checkTiles();
  await photo('grotte');
  assert.deepEqual(await directLinks(),['11-4'],'Seule la liaison du seuil est ouverte');
  await site(11).locator('.place').hover();
  assert.equal(await route.getAttribute('data-to'),'11');
  const afterEntry = tileWorkers;
  await gate(4);
  await rendered();
  assert.equal(tileWorkers,afterEntry,'Pas de nouvelle génération en sortant de la grotte');
  assert.deepEqual(await terrainPixels(),localTerrain);
  assert.deepEqual(await state(),entrance);
  await gate(11);
  await rendered();
  assert.equal(tileWorkers,afterEntry,'La version souterraine est conservée séparément');
  await page.locator('.site[data-id="11"] .level-button').click();
  await page.locator('.loading-h2.loaded').waitFor();
  assert.equal(await page.evaluate(()=>window.currentStageId),entrance.ids[11]);
  assert.equal(await page.locator('.worldmap').count(),0);
  assert.deepEqual(await page.evaluate(()=>performance.getEntriesByType('resource')
    .filter(r=>r.initiatorType==='fetch' && r.name.includes('/media/worldmap/')).map(r=>r.name)),[]);
  await returnFromLevel({victory:true});
  await rendered();
  assert.equal((await state()).here,11);
  assert.equal((await state()).day,entrance.day+1);
  assert.equal(await header(),'Grotte');
  assert.equal(await page.locator('#scale').innerText(),zoom);
  await photo('galeries');
  await page.reload();
  await rendered();
  assert.equal(await header(),'Grotte');
  assert.equal((await state()).here,11);
  const beforeReturn = await state();
  const armies = () => page.evaluate(() => ['selectedArmyA', 'ArmyB'].map(key => localStorage.getItem(key)));
  const beforeTravel = await armies();
  await page.locator('#returns').click();
  assert.match(await page.locator('[data-return="0"]').innerText(), /Gratuit/i);
  await page.locator('[data-return="0"]').click();
  assert.equal((await state()).day,entrance.day+1, 'A three-step return is free');
  assert.equal((await state()).light, beforeReturn.light);
  assert.deepEqual(await armies(), beforeTravel, 'No army updates while travelling');
  assert.equal(await header(),'Homecamp');
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
  await page.setViewportSize({width:390,height:844});
  await page.waitForSelector('#game-shell[data-rotated="true"]');
  await page.locator('#out').tap();
  assert.notEqual(await page.locator('#scale').innerText(),zoom);
  await page.waitForFunction(()=>document.querySelector('.day-value').textContent.trim()===localStorage.getItem('gameDay'));
  await ready();
  await photo('portrait');
  await marker(0);

  // Dans le brouillard dense, le lieu sans plaque reste jouable au toucher.
  const extinguishLight = () => page.evaluate(async () => {
    const { readStages, writeStages } = await import('/js/worldmap/campaign.js');
    const data=readStages();
    data.campaign.light=0;
    writeStages(data);
  });
  await extinguishLight();
  await page.reload();
  await rendered();
  await page.waitForSelector('#game-shell[data-rotated="true"]');
  const fogSite=site(2).locator('.place');
  const preview=page.locator('.worldmap .touch-level-info');
  const checkTouchPreview=async (from,to,info)=>{
    await checkRoute(from,to);
    assert.equal(await page.locator('.worldmap .fightInfos').count(),1);
    assert.match(await preview.innerText(),info);
    assert.equal(await preview.locator('.touch-combat-hint').innerText(),'Appuyer à nouveau pour combattre');
    assert.ok(await preview.evaluate((tip,id)=>{
      const map=document.querySelector('#map').getBoundingClientRect();
      const button=document.querySelector('.site[data-id="'+id+'"] .place').getBoundingClientRect();
      const box=tip.getBoundingClientRect();
      return box.left>=map.left && box.top>=map.top && box.right<=map.right && box.bottom<=map.bottom &&
        (box.right<=button.left || box.left>=button.right || box.bottom<=button.top || box.top>=button.bottom);
    },to),'La fiche doit rester dans la carte et laisser la cible libre');
  };
  assert.ok(await fogSite.isEnabled() && await site(2).locator('.pin').isHidden());
  assert.equal(await fogSite.evaluate(el=>getComputedStyle(el,'::before').display),'none');
  await photo('brume');
  const beforeVisit = await state();
  const beforeTap=await saved();
  await fogSite.tap();
  await checkTouchPreview(0,2,/^La Lande\nNon exploré\nCombat /);
  assert.equal(await saved(),beforeTap);
  assert.ok(await site(2).locator('.pin').isHidden());
  await fogSite.tap();
  await page.locator('.loading-h2.loaded').waitFor();
  assert.equal(await page.evaluate(()=>window.currentStageId),(await state()).ids[2]);
  await returnFromLevel({victory:false});
  assert.equal((await state()).day,beforeVisit.day, 'Leaving before combat is free');
  assert.equal((await state()).light,beforeVisit.light);
  assert.equal(await page.evaluate(id=>JSON.parse(localStorage.getItem('GameStages')).stages
    .find(stage=>stage.id===id).statut,beforeVisit.ids[2]),'unknown', 'Preview is not exploration');

  // Sans balise ni lumière, seule la frontière déroge à la règle des
  // boutons masqués. Un appui sur la gravure ouvre le même combat.
  await page.evaluate(positionCampaign, {seed:1,here:3,conquered:[1,3]});
  await extinguishLight();
  await page.reload();
  await rendered();
  await page.waitForSelector('#game-shell[data-rotated="true"]');
  assert.equal(await site(9).getAttribute('data-symbol'),'unknown');
  assert.ok(await site(9).locator('.pin').isHidden());
  assert.ok(await site(8).locator('.pin').isVisible());
  assert.equal(await site(10).count(),0);
  assert.deepEqual(await directLinks(),['1-3','2-3','3-4','3-5','3-8','3-9']);
  await page.locator('#mist').evaluate(mist=>Promise.all(mist.getAnimations().map(anim=>anim.finished)));
  await photo('frontiere-brume');
  await checkGoldenRoads();
  const beforeSelection=await saved();
  await site(1).locator('.place').tap();
  await checkRoute(3,1);
  assert.match(await preview.innerText(),/Conquis/);
  assert.equal(await preview.locator('.touch-combat-hint').count(),0,'Un retour ne lance pas de combat');
  const prison=site(8).locator('.place');
  await prison.tap();
  await checkTouchPreview(3,8,/^La Prison\nNon exploré\nCombat /);
  await site(4).locator('.place').tap();
  await checkTouchPreview(3,4,/^Le Village\nNon exploré\nCombat /);
  await page.screenshot({path:resolve(output,'apercu-tactile.png')});
  const ground=await page.locator('#map').evaluate(map=>{
    const r=map.getBoundingClientRect();
    for (let x=r.left+40;x<r.right;x+=20) for (let y=r.top+60;y<r.bottom;y+=20) {
      if (document.elementFromPoint(x,y)===map) return {x,y};
    }
  });
  await page.touchscreen.tap(ground.x,ground.y);
  assert.equal(await preview.count(),0);
  assert.equal(await route.locator('*').count(),0);
  // Chrome peut omettre le clic de compatibilité après un glissement.
  // Le lever du doigt seul suffit à ouvrir la fiche, sans déplacer l'armée.
  await site(8).locator('.art').evaluate(art=>{
    for (const type of ['pointerdown','pointerup']) {
      art.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'touch',pointerId:91}));
    }
  });
  await checkTouchPreview(3,8,/^La Prison\nNon exploré\nCombat /);
  assert.equal(await saved(),beforeSelection);
  await page.touchscreen.tap(ground.x,ground.y);
  assert.equal(await preview.count(),0);
  await prison.tap();
  const finger=await page.context().newCDPSession(page);
  const pin=await prison.boundingBox();
  for (const [type,dx] of [['touchStart',0],['touchMove',32],['touchEnd',null]]) {
    const touchPoints=dx===null?[]:[{x:pin.x+pin.width/2+dx,y:pin.y+pin.height/2}];
    await finger.send('Input.dispatchTouchEvent',{type,touchPoints});
  }
  await finger.detach();
  assert.equal(await preview.count(),0);
  assert.equal(await route.locator('*').count(),0);
  await site(8).locator('.art').tap();
  await checkTouchPreview(3,8,/^La Prison\nNon exploré\nCombat /);
  assert.equal(await saved(),beforeSelection);
  await prison.tap();
  await page.locator('.loading-h2.loaded').waitFor();
  assert.equal(await page.evaluate(()=>window.currentStageId),(await state()).ids[8]);
  await returnFromLevel({victory:false});

  // Un niveau conquis s'ouvre en admin, même si le joueur y irait par un retour gratuit.
  await rendered();
  await admin(true);
  await page.locator('#reveal-map').click();
  await rendered();
  const conquered=site(1).locator('.place');
  await conquered.tap();
  assert.ok(await preview.isVisible());
  assert.equal(await preview.locator('.touch-combat-hint').count(),0);
  await conquered.tap();
  await page.locator('.loading-h2.loaded').waitFor();
  assert.equal(await page.evaluate(()=>window.currentStageId),(await state()).ids[1]);
  await returnFromLevel({victory:false});
  assert.equal((await state()).here,3);

  // Depuis la carte entière, atteindre un niveau hors de portée sans valider le trajet.
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
  await page.setViewportSize({width:1536,height:864});
  await page.evaluate(positionCampaign, {seed:4276970249,here:0});
  await page.reload();
  await rendered();
  const startZoom=await page.locator('#scale').innerText();
  assert.equal(await site(38).count(),0);
  await full.click();
  await rendered();
  await site(38).locator('.place').click();
  await page.locator('.loading-h2.loaded').waitFor();
  assert.equal(await page.evaluate(()=>window.currentStageId),(await state()).throneId);
  await returnFromLevel({victory:false});
  await rendered();
  assert.equal((await state()).here,0);
  assert.equal(await page.locator('#scale').innerText(),startZoom);
  await admin(false);
  assert.equal(await site(38).count(),0);

  // The Throne is followed by optional points in the array. Conquering it
  // must still end the campaign, without needing to clear every side path.
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
  await page.setViewportSize({width:1536,height:864});
  await page.evaluate(positionCampaign, {seed:4276970249,here:36});
  await page.reload();
  await rendered();
  const finale = await state();
  assert.equal(finale.throneId, finale.ids[38]);
  assert.notEqual(finale.throneId, finale.ids.at(-1));
  await page.locator('.site[data-id="38"] .level-button[data-biome="throne"]').click();
  await page.locator('.loading-h2.loaded').click();
  await page.locator('.loading-screen').waitFor({state:'detached'});
  assert.equal(await page.evaluate(async () => {
    const {resolveBattleOutcome} = await import('/js/app/state.js');
    const {entites} = await import('/js/entities/battleRoster.js');
    const enemies = entites.filter(entity=>entity.side==='B');
    if (!enemies.length || !entites.some(entity=>entity.side==='A')) return false;
    for (const enemy of enemies) enemy.isDEAD = true;
    return resolveBattleOutcome();
  }),true);
  await page.locator('.overlay-victory').waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS: campaign, sectors, admin previews, real cave encounter, free gates, victory, free return, zoom, reload, mobile and Throne.');
} finally {
  await browser.close();
  server.close();
}
