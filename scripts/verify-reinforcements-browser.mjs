import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { chromium } from 'playwright';
import { positionCampaign } from './worldmap-fixture.mjs';

const root = resolve('docs'), output = resolve('outputs/renforts');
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
const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, hasTouch: true });
const errors = [];
page.on('pageerror', err => { errors.push(err.message); console.error(err); });
page.on('console', msg => { if (msg.type() === 'error' || msg.text().startsWith('[Renfort]')) console.log(msg.text()); });
page.setDefaultTimeout(15000);
const shot = name => page.screenshot({path:resolve(output, name + '.jpg'), quality:85});
const slot = index => page.locator('[data-reinforcement="' + index + '"]');
const horn = page.locator('.battle-reinforcements > button');
async function checkCount(available) {
    const counter = horn.locator('.reinforcement-count');
    await counter.filter({hasText:available + '/4'}).waitFor();
    assert.equal(await counter.textContent(),available + '/4');
    assert.equal(await horn.getAttribute('aria-label'),'Renforts disponibles, ' + available + ' sur 4');
    assert.equal(await page.locator('.battle-reinforcements .reinforcement-slot[draggable=true]').count(),available);
    assert.ok(await counter.evaluate(badge => {
        const day = badge.closest('.Game-UI').querySelector('.day-counter');
        if (!day?.getClientRects().length) return true;
        const a = badge.getBoundingClientRect(), b = day.getBoundingClientRect();
        return a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom;
    }), 'Le compteur du cor doit laisser le jour lisible');
}
const entry = id => page.locator('.composition-army [data-unit="' + id + '"]');
const ready = () => page.locator('.worldmap #map[data-pending="false"]').waitFor({ timeout: 50000 });
const version = JSON.parse(await readFile('package.json', 'utf8')).gameVersion;
async function checkVersion() {
    const label = page.locator('#game-version');
    assert.ok(await label.isVisible());
    assert.equal(await label.textContent(), 'The Dark Pit v' + version);
}
const finger = await page.context().newCDPSession(page);
async function touchDrag(from, to, onMove) {
    for (const [type, locator] of [['touchStart',from],['touchMove',to],['touchEnd',null]]) {
        const box = await locator?.boundingBox();
        await finger.send('Input.dispatchTouchEvent', {type, touchPoints: box ? [{x:box.x + box.width/2,y:box.y + box.height/2}] : []});
        if (type === 'touchMove') await onMove?.();
    }
}
const hints = page.locator('#hexGrid :is(.reinforcement-available, .reinforcement-target)');
async function checkHighlights(id) {
    await page.locator('.hex.reinforcement-available').first().waitFor();
    const result = await page.evaluate(async id => {
        const { reinforcementCells } = await import('/js/board/reinforcementReservation.js');
        const { loadFromLocalStorage } = await import('/js/storage/valueStorage.js');
        const unit = loadFromLocalStorage('selectedArmyA').find(e=>e.id===id);
        const cells = [...document.querySelectorAll('#hexGrid .hex')];
        const expected = cells.filter(hex=>reinforcementCells(unit,hex));
        const marked = cells.filter(hex=>hex.classList.contains('reinforcement-available'));
        const positions = list => list.map(hex=>hex.dataset.position);
        return { expected:positions(expected), actual:positions(marked),
            fill:getComputedStyle(marked[0],'::before').backgroundImage };
    },id);
    assert.ok(result.expected.length > 1);
    assert.deepEqual(result.actual,result.expected);
    assert.match(result.fill,/gradient/);
}
async function pickUp(index) {
    const box = await slot(index).boundingBox();
    const x = box.x + box.width/2, y = box.y + box.height/2;
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.mouse.move(x+18,y,{steps:4});
    await checkHighlights(index+502);
}
async function aimAt(hex) {
    // Cross the cell boundary, then trigger a native dragover inside the cell.
    const box = await hex.boundingBox();
    const x = box.x + box.width/2, y = box.y + box.height/2;
    await page.mouse.move(x-3,y);
    await page.mouse.move(x,y);
}
try {
    await page.goto('http://127.0.0.1:' + server.address().port + '/index.html');
    await ready();
    await page.locator('.entity-loot').first().click();
    await page.locator('.starter-select-button:not([hidden])').first().click();
    await page.locator('.entitylootContainer').waitFor({state:'detached'});
    await page.evaluate(positionCampaign, {seed:4276970249,here:0});
    await page.evaluate(async () => {
        const S = await import('/js/storage/valueStorage.js');
        const E = await import('/js/entities/model.js');
        const { entitesNest } = await import('/js/data/entityNest.js');
        const team = [11,9,10,12,9,9].map((serial, i) => {
            const template = entitesNest.find(unit => unit.serial === serial);
            const unit = E.enrichEntityStats({ ...structuredClone(template), id: 501+i, side: 'A', level: i+1,
                stats: {}, baseStats: { ...template.baseStats, HP: 1000, shift: 10, speed: i ? 2200 : 60000 },
                statut: ['alive'], stuff: {}, resourceStocks: {} });
            unit.stats.shift.current = i === 3 ? 0 : 3;
            if (i === 4) unit.stats.HP.current = 0;
            return unit;
        });
        S.saveToLocalStorage('selectedArmyA', team);
    });
    await page.reload();
    await ready();
    await page.locator('.composition-icon').click();
    assert.equal(await page.locator('.reinforcement-slot').count(),0);
    await page.locator('.composition-close').click();
    await page.locator('.shop-icon').click();
    assert.equal(await page.locator('.shop-item-mosaic .item-wrapper.relic:not([hidden])').count(),2);
    await page.locator('.shop-interface .close-button').click();
    const relics = await page.evaluate(async () => {
        const items = await import('/js/items/itemManager.js');
        const session = await import('/js/storage/gameSession.js');
        const player = await import('/js/storage/playerState.js');
        const { loadFromLocalStorage } = await import('/js/storage/valueStorage.js');
        const capacity = [];
        player.creditPlayerExperience(60000);
        const ids = ['i46','i46','i69','i69','i69','i69'].map(serial => {
            if (!items.BuyItems({serial})) throw new Error('Achat ' + serial);
            const item = loadFromLocalStorage('PlayerSave').Playerinventory.at(-1);
            capacity.push(session.reinforcementCapacity());
            return item?.itemId;
        });
        if (player.getNormalPlayerExperience() !== 0 || items.BuyItems({serial:'i69'})) throw new Error('Prix');
        const potion = items.acquireItem({serial:'i0'},'shop');
        if (!items.moveBattleItem(potion.itemId,0)) throw new Error('Sacoche');
        return { count:new Set(ids).size, capacity, bag:items.getBattleInventoryState().battleSlots.length };
    });
    assert.deepEqual(relics,{ count:6,capacity:[0,0,1,2,3,4],bag:6 });
    await page.locator('.player-inventory-icon').click();
    await page.locator('[data-inventory-tab="objects"]').click();
    assert.equal(await page.locator('.inventory-content .inventory-item.relic').count(),0);
    await page.locator('[data-inventory-tab="relics"]').click();
    assert.equal(await page.locator('.inventory-content .inventory-item.relic').count(),6);
    assert.equal(await page.locator('.inventory-item.relic [draggable=true]').count(),0);
    await page.locator('.inventory-transfer-popup').first().waitFor({state:'detached'});
    await shot('reliques');
    await page.locator('.inventory-interface .close-button').click();
    await page.locator('.composition-icon').click();
    await entry(502).dragTo(slot(0));
    assert.equal(await slot(0).getAttribute('data-unit'),'502');
    await page.setViewportSize({width:390,height:844});
    await checkVersion();
    await touchDrag(entry(503).locator('.codex-entity-sprite-container'), slot(1));
    assert.equal(await slot(1).getAttribute('data-unit'),'503');
    await shot('formation-mobile');
    // Wait for the touch adapter to stop suppressing synthetic clicks.
    await page.waitForTimeout(650);
    await page.setViewportSize({width:1366,height:768});
    for (const id of [504,505]) {
        await entry(id).click();
        await slot(id-502).click();
        assert.equal(await slot(id-502).getAttribute('data-unit'),String(id));
    }
    await page.locator('.composition-save').click();
    assert.deepEqual(await page.evaluate(async () => (await import('/js/storage/gameSession.js')).loadArmyComposition().reinforcements),
        {502:0,503:1,504:2,505:3});
    await shot('formation');
    await page.locator('.composition-close').click();
    await page.locator('.army-codex-icon').click();
    assert.equal(await page.locator('.army-codex-list [data-deployment=reinforcement]').count(),4);
    await page.evaluate(async () => {
        const session = await import('/js/storage/gameSession.js');
        const original = session.loadArmyComposition();
        session.saveArmyComposition({...original,name:'Sans renfort',reinforcements:{}});
        if (Object.keys(session.loadArmyComposition().reinforcements).length) throw new Error('Formations liées');
        session.selectArmyFormation(0);
        if (session.loadArmyComposition().reinforcements['502'] !== 0) throw new Error('Renfort perdu');
    });
    await page.reload();
    await ready();
    await checkVersion();
    await page.locator('.worldmap .level-button.scripted').first().click();
    await page.locator('.loading-h2.loaded').click({timeout:45000});
    await page.locator('.loading-screen').waitFor({state:'detached'});
    assert.deepEqual(await page.evaluate(async () => (await import('/js/entities/battleRoster.js')).entites
        .filter(e=>e.side==='A').map(e=>e.id).sort()),[501,506]);
    await page.evaluate(async () => {
        for (const unit of (await import('/js/entities/battleRoster.js')).entites) {
            unit.baseStats.speed = 60000;
            unit.stats.speed = 60000;
        }
    });
    await page.locator('#startButton').click();
    await checkCount(2);
    await shot('compteur');
    await horn.click();
    await shot('combat');
    console.log(await page.locator('.reinforcement-slot').evaluateAll(nodes=>nodes.map(n=>n.title)));
    assert.equal(await slot(2).getAttribute('draggable'),'false');
    assert.equal(await slot(3).getAttribute('draggable'),'false');
    const free = zone => page.locator('#hexGrid .hex.' + zone + ':not(.occupied):not(:has(.entite-box, .battle-element, .reinforcement-marker))');
    const campA = free('SideA'), campB = free('SideB');
    await pickUp(0);
    assert.equal(await page.locator('.reinforcement-target').count(),0);
    const hovered = campA.nth(1);
    await aimAt(hovered);
    await page.locator('.hex.reinforcement-target').first().waitFor();
    await shot('placements');
    // A competing order reserves then releases the hovered cell while the mouse is still.
    const position = await hovered.getAttribute('data-position');
    const anchor = page.locator('#hexGrid .hex[data-position="' + position + '"]');
    await anchor.evaluate(async hex => {
        const { reserveCells } = await import('/js/board/reinforcementReservation.js');
        window.releaseTestOrder = reserveCells([hex], hex.dataset.position);
    });
    await page.waitForFunction(() => !document.querySelector('.hex.reinforcement-target'));
    await checkHighlights(502);
    await page.evaluate(() => { window.releaseTestOrder(); delete window.releaseTestOrder; });
    await page.locator('.hex.reinforcement-target').first().waitFor();
    await checkHighlights(502);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await hints.first().waitFor({state:'detached'});
    assert.equal(await page.locator('.reinforcement-marker, .reinforcement-progress').count(),0);
    await page.evaluate(async () => {
        const { planEntityPlacements } = await import('/js/board/occupancy.js');
        const { reinforcementCells } = await import('/js/board/reinforcementReservation.js');
        for (const side of ['A','B']) {
            const entity = { id: -1, side, sizeInCells: 2 };
            const edge = [...document.querySelectorAll('#hexGrid .hex.Side' + side)].find(hex => {
                const plan = planEntityPlacements([{entity,hex}]);
                return plan.valid && plan.moves.get('-1').members.some(cell=>!cell.classList.contains('Side' + side));
            });
            if (!edge) throw new Error('Frontière libre introuvable pour le camp ' + side);
            if (reinforcementCells(entity,edge) || reinforcementCells(entity,edge,{restoring:true})) {
                throw new Error('La seconde case du renfort dépasse le camp ' + side);
            }
        }
    });
    await slot(0).dragTo(page.locator('#hexGrid .hex.occupied').first());
    assert.equal(await page.locator('.reinforcement-marker').count(),0);
    for (const forbidden of [campB.nth(1),free('Neutral').first()]) {
        await slot(0).dragTo(forbidden);
        assert.match(await page.locator('[data-popup-key="reinforcement-call"]').innerText(),/dans le camp du renfort/);
        assert.equal(await page.locator('.reinforcement-marker, .reinforcement-progress').count(),0);
    }
    await checkCount(2);
    await slot(0).dragTo(campA.nth(1));
    await checkCount(1);
    await shot('appel');
    assert.equal(await page.locator('.hex.SideA > .reinforcement-marker').count(),1);
    assert.match(await page.locator('[data-popup-key="reinforcement-call"]').innerText(),/Vous avez demandé Jeune Salamandron en renfort/);
    const orderState = () => page.evaluate(async () => {
        const {captureCombatState} = await import('/js/combat/clock.js');
        return captureCombatState().reinforcements;
    });
    const pause = async () => {
        assert.ok(await page.evaluate(async () => (await import('/js/combat/pause.js')).pauseCombat()));
    };
    const resume = async () => {
        await page.waitForFunction(async () => !(await import('/js/combat/pause.js')).isCombatCheckpointBusy());
        assert.ok(await page.evaluate(async () => (await import('/js/combat/pause.js')).resumeCombat()));
    };
    const verify = await page.evaluate(async () => {
        const board = await import('/js/board/occupancy.js');
        const { entites } = await import('/js/entities/battleRoster.js');
        const { turnDuration } = await import('/js/entities/statAccess.js');
        const { loadFromLocalStorage } = await import('/js/storage/valueStorage.js');
        const unit = loadFromLocalStorage('selectedArmyA').find(e=>e.id===502);
        const hex = document.querySelector('.reinforcement-marker').parentElement;
        const blocked = ['A','B'].every(side=>!board.planEntityPlacements(
            [{entity:entites.find(e=>e.side===side),hex}],{push:true,allowGroundConsumables:true}).valid);
        const items = await import('/js/items/itemManager.js');
        const potion = items.dropBattleItemOnHex(items.getBattleInventoryState().battleSlots[0],hex);
        return {blocked,potion:!!potion,duration:turnDuration(unit)*2,movement:unit.stats.shift.current,position:hex.dataset.position};
    });
    assert.ok(verify.blocked && verify.potion,JSON.stringify(verify));
    assert.equal(verify.movement,3);
    const first = (await orderState()).orders[0];
    assert.equal(first.duration,verify.duration);
    assert.equal(first.position,verify.position);
    await page.waitForTimeout(380);
    await shot('appel');
    await pause();
    const gauge = page.locator('.reinforcement-progress i').first();
    const frozen = await gauge.evaluate(n=>n.style.transform);
    await page.waitForTimeout(350);
    assert.equal(await gauge.evaluate(n=>n.style.transform),frozen);
    await page.reload();
    await page.waitForFunction(()=>document.querySelector('#combat-pause-control')?.textContent.includes('Pause tactique')
        && !document.querySelector('#combat-pause-control').disabled);
    assert.deepEqual((await orderState()).orders,[first]);
    assert.equal(await page.locator('.reinforcement-marker').count(),1);
    assert.equal(await page.locator('.reinforcement-progress').count(),1);
    await page.setViewportSize({width:390,height:844});
    assert.ok(await page.locator('.Game-UI .day-counter').isVisible());
    await checkCount(1);
    await horn.tap();
    await touchDrag(slot(1),page.locator('.hex.SideA:has(.reinforcement-marker)'));
    assert.equal((await orderState()).orders.length,1,'Une seule réservation par case');
    await touchDrag(slot(1),campB.nth(1));
    assert.equal((await orderState()).orders.length,1,'Camp adverse interdit sur mobile');
    await checkCount(1);
    await touchDrag(slot(1),campA.nth(1),async () => {
        await page.locator('.hex.reinforcement-target').first().waitFor();
        await checkHighlights(503);
        await shot('placements-mobile');
    });
    assert.equal(await hints.count(),0);
    assert.equal((await orderState()).orders.length,2);
    await checkCount(0);
    assert.equal(await page.locator('.hex.SideA > .reinforcement-marker').count(),2);
    await shot('double-appel-mobile');
    const second = (await orderState()).orders[1];
    await page.evaluate(async position => {
        // Simulate a forced, out-of-band relocation bypassing all ordinary placement guards.
        const {entites} = await import('/js/entities/battleRoster.js');
        const board = await import('/js/board/occupancy.js');
        const unit = entites.find(e=>e.id===506);
        const cell = board.getBoardHex(position);
        cell.append(document.getElementById('Box_Entite_' + unit.id));
        unit.position = position;
        board.rebuildBoardOccupancy();
        window.arrivals = [];
        window.addEventListener('eventSpawnAnimationStarted',({detail})=>{
            window.arrivals.push([detail.entityId,detail.direction,detail.entity.stats.shift.current]);
        });
    },second.position);
    await resume();
    await page.waitForFunction(()=>window.arrivals.length>=2);
    await pause();
    await shot('arrivee-mobile');
    const result = await page.evaluate(async () => {
        const {entites} = await import('/js/entities/battleRoster.js');
        const {loadFromLocalStorage} = await import('/js/storage/valueStorage.js');
        return { events:window.arrivals, army:entites.map(e=>[e.id,e.position,e.stats.shift.current,e.turnCount]),
            saved:loadFromLocalStorage('selectedArmyA').filter(e=>[502,503].includes(e.id)).map(e=>e.stats.shift.current) };
    });
    assert.deepEqual(result.events,[[502,'left',2],[503,'left',2]]);
    assert.deepEqual(result.saved,[2,2]);
    assert.deepEqual(result.army.find(([id])=>id===502),[502,first.position,2,1]);
    assert.deepEqual(result.army.find(([id])=>id===503),[503,second.position,2,1]);
    assert.notEqual(result.army.find(([id])=>id===506)[1],second.position);
    assert.equal(await page.locator('.reinforcement-marker, .reinforcement-progress').count(),0);
    assert.equal(await page.locator('.reinforcement-slot[draggable=true]').count(),0);
    await checkCount(0);
    assert.ok(await page.locator('.spawn-charge').count(), 'Pause pendant la charge');
    await page.reload();
    await page.waitForFunction(()=>document.querySelector('#combat-pause-control')?.textContent.includes('Pause tactique')
        && !document.querySelector('#combat-pause-control').disabled);
    await resume();
    await page.locator('.spawn-charge, .event-spawn-charge-trail').first().waitFor({state:'detached'});
    assert.equal(await page.locator('#Box_Entite_503').evaluate(n=>n.style.pointerEvents),'');
    assert.equal(await page.locator('#Box_Entite_503').count(),1);
    assert.deepEqual((await orderState()).orders,[]);
    await checkCount(0);
    await page.setViewportSize({width:1366,height:768});
    await page.evaluate(async () => {
        const game = await import('/js/app/state.js');
        game.StopGame();
        // Inject an opposing two-cell reinforcement to exercise the mirrored animation.
        const {loadFromLocalStorage,saveToLocalStorage} = await import('/js/storage/valueStorage.js');
        const army = loadFromLocalStorage('selectedArmyA');
        const unit = army.find(e=>e.id===504);
        unit.side = 'B';
        unit.sizeInCells = 2;
        unit.stats.shift.current = 1;
        saveToLocalStorage('selectedArmyA',army);
        game.startGame();
        window.arrivals = [];
        window.addEventListener('eventSpawnAnimationStarted',({detail})=>{
            window.arrivals.push([detail.entityId,detail.direction,detail.entity.stats.shift.current]);
        });
    });
    await checkCount(1);
    await horn.click();
    await slot(2).dragTo(campA.nth(1));
    assert.equal(await page.locator('.reinforcement-marker, .reinforcement-progress').count(),0);
    await pickUp(2);
    await aimAt(campB.nth(1));
    await page.waitForFunction(()=>document.querySelectorAll('.hex.SideB.reinforcement-target').length===2);
    await shot('placements-b');
    await page.mouse.up();
    await hints.first().waitFor({state:'detached'});
    assert.equal(await page.locator('.hex.SideB > .reinforcement-marker').count(),2);
    await checkCount(0);
    await page.evaluate(async () => (await import('/js/app/state.js')).StopGame());
    assert.equal(await page.locator('.battle-reinforcements, .reinforcement-marker, .reinforcement-progress').count(),0);
    await page.evaluate(async () => (await import('/js/app/state.js')).startGame());
    await checkCount(1);
    await horn.click();
    await slot(2).dragTo(campB.nth(1));
    await page.waitForFunction(()=>window.arrivals.length===1);
    assert.deepEqual(await page.evaluate(()=>window.arrivals),[[504,'right',0]]);
    await checkCount(0);
    assert.equal(await page.locator('.reinforcement-marker').count(),0);
    await page.evaluate(async () => (await import('/js/app/state.js')).StopGame());
    assert.equal(await page.locator('.battle-reinforcements').count(),0);
    assert.deepEqual(await page.evaluate(async () => {
        const items = await import('/js/items/itemManager.js');
        items.setBattleSlotCount(23,{admin:true});
        const added = items.acquireItem({serial:'i46'},'loot');
        const refused = items.acquireItem({serial:'i46'},'loot');
        const data = items.getBattleInventoryState();
        return [!!added?.itemId,refused,data.battleSlots.length,
            data.Playerinventory.filter(item=>item.serial==='i46').length,items.validateBattleInventoryState().ok];
    }),[true,null,24,3,true]);
    console.log('PASS renforts, appel, consommable, réservation, sauvegarde, reprise, déplacement forcé et arrivée',result);
    assert.deepEqual(errors,[]);
} catch (error) {
    await shot('echec');
    throw error;
} finally {
    await browser.close();
    server.close();
}
