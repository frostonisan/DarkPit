import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, relative, sep, extname } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = resolve('docs');
const output = resolve('outputs/codex-opening');
await mkdir(output, { recursive: true });
const probes = {
  "/js/ui/codex/index.js": [
    ['function  createCodexEntityScan(entite, container, codexId, positionClass = \'\') {', 'buildCodex'],
    ['function EntityCodexDetails(entiteId, shiftKey = false) {', 'openCodexHandler'],
  ],
  "/js/ui/statistics/details.js": [
    ['export function calculateStatsDisplay(statKey, entite, statValue, options = {}) {', 'displayStat', 'statKey'],
  ],
  "/js/entities/statProvenance.js": [
    ['export function getStatContributions(entity, stat, { resolveLabels = true, includePreview = false, includePlus = false } = {}) {', 'statContributions'],
  ],
  "/js/entities/statInputs.js": [
    ['export function getStatSystemInputs(entity, { preview = true, combat = true } = {}) {', 'statInputs'],
  ],
};
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  const file = resolve(root, '.' + decodeURIComponent(path));
  if (relative(root, file).startsWith('..' + sep)) return res.writeHead(403).end();
  try {
    let content = await readFile(file);
    if (probes[path]) {
      content = content.toString();
      for (const [needle, name, arg] of probes[path]) {
        if (!content.includes(needle)) throw Error('Probe missing: ' + name);
        content = content.replace(needle, needle + `\nglobalThis.__codexProbe?.record('${name}'${arg ? ', ' + arg : ''});\n`);
      }
    }
    res.setHeader('Content-Type', ({'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml'})[extname(file)] || 'application/octet-stream');
    res.end(content);
  } catch (e) { res.writeHead(404).end(String(e)); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
let browser;
try {
  browser = await chromium.launch({channel:'msedge',headless:true});
  const page = await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];
  page.on('pageerror', e=>errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  const fixture = await page.evaluate(async () => {
    const UI = await Promise.all([import("/js/ui/application.js"), import("/js/ui/attacks.js"), import("/js/ui/codex/index.js"), import("/js/ui/codex/profile.js"), import("/js/ui/codex/stats.js"), import("/js/ui/dialogue.js"), import("/js/ui/display.js"), import("/js/ui/drag.js"), import("/js/ui/essences.js"), import("/js/ui/inventory.js"), import("/js/ui/navigation.js"), import("/js/ui/statistics/components.js"), import("/js/ui/statistics/details.js"), import("/js/ui/statistics/helpers.js")]).then(parts => Object.defineProperties({}, Object.fromEntries(parts.flatMap(part => Object.keys(part).map(key => [key, { enumerable: true, get: () => part[key] }])))));
    const E = await import("/js/entities/runtime.js");
    const S = await import("/js/storage/gameStorage.js");
    const G = await import("/js/app/state.js");
    window.levelRunning = 'worldmap'; G.setGameOver(false);
    const template = E.entitesNestUp.find(e=>/mouche astic/i.test(e.name)) || E.entitesNestUp.find(e=>e.type==='sbire');
    const actor = structuredClone(template);
    actor.id = 999761; actor.side = 'A';
    const actors = [actor, ...[1,2].map(offset => ({...structuredClone(actor),id:actor.id+offset}))];
    S.saveToLocalStorage('selectedArmyA', actors); window.selectedArmyA = actors;
    E.entites.splice(0,E.entites.length,...actors);
    UI.createGameContainer(); UI.GameUi();
    document.querySelectorAll('.entitylootContainer,#black-overlay').forEach(n=>n.remove());
    const icons = document.querySelector('.menu-player-icons');
    UI.PlayerArmyCodex(icons);
    icons.querySelector('.army-codex-icon').click();
    window.__fixture={UI,S,E,actor,actors};
    window.__codexProbe={active:false,counts:{},stats:{},record(name,stat){
      if(!this.active)return; this.counts[name]=(this.counts[name]||0)+1;
      if(stat)this.stats[stat]=(this.stats[stat]||0)+1;
    }};
    return {name:actor.name,statKeys:Object.keys(actor.stats||{}).length,attacks:actor.attackDetails?.length,entries:document.querySelectorAll('.codex-entity-list').length};
  });
  const measure = async (mode, menu) => page.evaluate(async ({mode,menu}) => {
    const {UI,S,actor}=window.__fixture;
    document.querySelectorAll('.codex-entity-scan').forEach(n=>n.remove());
    S.saveToLocalStorage('CodexMenuIndex',menu); S.saveToLocalStorage('CodexSubstatMode','umbra');
    const probe=window.__codexProbe; probe.counts={};probe.stats={};probe.active=true;
    const start=performance.now();
    if(mode==='click')document.getElementById('CodexEntityList_'+actor.id).querySelector('img').click();
    else UI.EntityCodexDetails(actor.id);
    const syncMs=performance.now()-start;
    const immediateCounts={...probe.counts},immediateStats={...probe.stats};
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
    const frameMs=performance.now()-start;
    probe.active=false;
    const codex=document.querySelector('.codex-entity-scan');
    return {mode,menu,syncMs,frameMs,counts:immediateCounts,stats:immediateStats,open:!!codex,nodes:codex?.querySelectorAll('*').length,statsPanels:codex?[...codex.querySelectorAll('.codex-attack-stat-block,.codex-substat-container')].map(n=>({class:n.className,display:getComputedStyle(n).display,nodes:n.querySelectorAll('*').length})):[]};
  }, {mode,menu});
  const results=[];
  for(const menu of [1,3])for(const mode of ['click','direct','click','direct'])results.push(await measure(mode,menu));
  for (const result of results) {
    assert.equal(result.counts.openCodexHandler,1,'A single handler per opening');
    assert.equal(result.counts.buildCodex,1,'A single Codex construction per opening');
    assert.ok(result.open,'The thumbnail leaves its Codex open');
    assert.ok(result.counts.statInputs < 300,'Repeated reads stay below the old thousands of preparations');
    if(result.menu===3) assert.equal(result.statsPanels.find(panel=>panel.display==='none').nodes,0,'Hidden statistics are not constructed');
  }
  const checks = await page.evaluate(async () => {
    const {UI,S,E,actor,actors}=window.__fixture;
    const D = await import("/js/combat/statistics.js"),System = await import("/js/entities/statSystem.js");
    const checks=[];
    const check=(ok,label)=>{if(!ok)throw Error(label);checks.push(label);};
    const click=(id,shiftKey=false)=>document.getElementById('CodexEntityList_'+id).querySelector('img').dispatchEvent(new MouseEvent('click',{bubbles:true,shiftKey}));
    const codices=()=>[...document.querySelectorAll('.codex-entity-scan')];
    click(actor.id);check(codices().length===0,'Second click closes once');
    click(actor.id);click(actors[1].id,true);
    check(codices().length===2&&codices().every(node=>node.classList.contains('dual-view')),'Shift-click opens comparison');
    click(actors[1].id,true);check(codices().length===2,'Shift-click on an open entity is stable');
    click(actors[2].id,true);
    check(codices().length===2&&codices().find(node=>node.classList.contains('left'))?.id===`codex-entity_${actors[1].id}`
      &&codices().find(node=>node.classList.contains('right'))?.id===`codex-entity_${actors[2].id}`,'Third comparison keeps the two newest entities');
    click(actor.id);check(codices().length===1&&codices()[0].id===`codex-entity_${actor.id}`,'Normal click exits comparison');
    const card=codices()[0];
    check(card.querySelector('.codex-attack-stat-block').childElementCount===0,'Statistics remain deferred while Umbras are selected');
    const latest=structuredClone(actor);latest.baseStats.physicalDamage=1234;
    E.recomputeEntityStats(latest,{equippedItems:[],persistEquipment:false,skipReverseArchetype:true});
    S.saveToLocalStorage('selectedArmyA',[latest,...actors.slice(1)]);window.selectedArmyA=[latest,...actors.slice(1)];
    card.querySelector('.section-content.stats [data-mode="stat"]').click();
    const shown=Number(card.querySelector('.codex-attack-stat-block [data-stat="physicalDamage"] .entite-stat').textContent);
    check(shown===D.getSafe(latest,'physicalDamage'),'Deferred panel reads changes made since opening');
    const content=card.querySelector('.codex-attack-stat-block').firstElementChild;
    card.querySelector('.section-content.stats [data-mode="umbra"]').click();
    card.querySelector('.section-content.stats [data-mode="stat"]').click();
    check(content===card.querySelector('.codex-attack-stat-block').firstElementChild,'Switching modes preserves existing panels');
    card.querySelector('.codex-inner-menu .codex-stat').parentElement.click();
    card.querySelector('.section-content.stats [data-mode="umbra"]').click();
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
    check(card.querySelector('.section-content.stats [data-mode="umbra"]').classList.contains('active'),'A quick tab choice is never replaced by deferred navigation restoration');
    // Measure absolute edges with the roster open. Relative tab offsets alone
    // cannot detect a narrower sheet moving the entire navigation bar.
    function checkTabAlignment(sheet) {
      const roster=sheet.parentElement.querySelector('.army-codex-list');
      check(roster?.offsetWidth>0,'Army list sits beside the Codex');
      let profile;
      for(const icon of ['codex-profil','codex-attacks','codex-stat','codex-soul','codex-lore','codex-inventory-icon']) {
        sheet.querySelector('.codex-inner-menu .'+icon).parentElement.click();
        check(!!sheet.querySelector('.section-content'),'Section opens: '+icon);
        const nodes=[sheet,roster,sheet.querySelector(':scope > .codex-colomn-2'),sheet.querySelector('.close-button'),
          sheet.querySelector('.codex-inner-menu .codex-profil')];
        if(icon!=='codex-soul' && icon!=='codex-lore') {
          nodes.push(sheet.querySelector(':scope > .codex-colomn-1'),sheet.querySelector(':scope > .codex-colomn-4'),
            sheet.querySelector('.codex-profile-portrait'));
        }
        const geometry=nodes.flatMap(node=>{
          const {x,y,width,height}=node.getBoundingClientRect();
          return [x,y,width,height];
        });
        profile ??= geometry;
        check(geometry.every((v,i)=>Math.abs(v-profile[i])<.1),
          'Sheet, roster, navigation and shared columns stay aligned: '+icon);
      }
    }
    check(card.parentElement.classList.contains('two-menus'),'Single sheet with roster');
    checkTabAlignment(card);
    card.querySelector('.close-button').click();UI.closePlayerArmyCodex();
    document.querySelector('.army-codex-icon').click();
    const probe=window.__codexProbe;probe.counts={};probe.active=true;click(actor.id);probe.active=false;
    check(probe.counts.openCodexHandler===1&&probe.counts.buildCodex===1,'Reopening the army list never accumulates click handlers');
    const entity={baseStats:{vision:10,agility:6}};
    const first=System.withStatDisplayReads(()=>System.getStatSystemResult(entity,'bullsEye').value);
    entity.baseStats.vision=81;
    check(System.withStatDisplayReads(()=>System.getStatSystemResult(entity,'bullsEye').value)>first,'Display cache does not survive a calculation');
    try{System.withStatDisplayReads(()=>{System.getStatSystemResult(entity,'bullsEye');throw Error('test');});}catch{}
    entity.baseStats.vision=1;check(System.getStatSystemResult(entity,'bullsEye').value===1,'Display cache is cleared after exceptions');
    const Items=await import('/js/items/itemManager.js');
    const recruit=Items.addEntityLootToArmyA(structuredClone(actor),{source:'loot'});
    check(!!document.getElementById(`CodexEntityList_${recruit.id}`),'Recruitment adds its thumbnail to the open army list');
    probe.counts={};probe.active=true;click(recruit.id);probe.active=false;
    check(probe.counts.openCodexHandler===1&&probe.counts.buildCodex===1
      &&codices().length===1&&codices()[0].id===`codex-entity_${recruit.id}`,'A newly recruited entity opens once and stays open');
    probe.counts={};probe.active=true;click(recruit.id);probe.active=false;
    check(probe.counts.openCodexHandler===1&&!probe.counts.buildCodex&&codices().length===0,'Clicking the recruit again closes it once');
    click(recruit.id);
    const {canRecruitEntity}=await import('/js/entities/armies.js');
    const otherTemplate=E.entitesNestUp.find(candidate=>candidate.type==='sbire'&&candidate.serial!==actor.serial
      &&canRecruitEntity(candidate,{source:'loot'}));
    const otherRecruit=Items.addEntityLootToArmyA(structuredClone(otherTemplate),{source:'loot'});
    check(!!otherRecruit,'The second recruit is available to the player outside Admin');
    const menu=document.querySelector('.menu-player-icons');
    const anchor=menu.getBoundingClientRect();
    probe.counts={};probe.active=true;click(otherRecruit.id,true);probe.active=false;
    check(probe.counts.openCodexHandler===1&&probe.counts.buildCodex===1&&codices().length===2
      &&codices().every(node=>node.classList.contains('dual-view'))
      &&codices().some(node=>node.id===`codex-entity_${recruit.id}`)
      &&codices().some(node=>node.id===`codex-entity_${otherRecruit.id}`),'Shift-click compares two newly recruited entities');
    const comparison=menu.getBoundingClientRect();
    check(comparison.width>0&&comparison.left===anchor.left&&comparison.top===anchor.top,'Comparison keeps the shortcuts visible and still');
    const shortcut=menu.querySelector('.entity-codex-icon');
    check(shortcut.matches(':enabled[aria-pressed="true"]'),'Codex stays active during comparison');
    checkTabAlignment(codices().find(node=>node.classList.contains('right')));
    document.getElementById(`codex-entity_${recruit.id}`).querySelector('.close-button').click();
    check(codices().length===1&&codices()[0].id===`codex-entity_${otherRecruit.id}`,'Closing one recruited entity preserves the other Codex');
    check(shortcut.matches(':enabled[aria-pressed="true"]'),'Closing one of two sheets keeps Codex active');
    UI.closePlayerArmyCodex();document.querySelector('.army-codex-icon').click();
    for(const id of [recruit.id,otherRecruit.id,actor.id]) {
      probe.counts={};probe.active=true;click(id);probe.active=false;
      check(probe.counts.openCodexHandler===1&&probe.counts.buildCodex===1&&codices().length===1
        &&codices()[0].id===`codex-entity_${id}`,'Rebuilt army list opens the correct entity once: '+id);
    }
    return checks;
  });
  // The wide, compact and comparison layouts have different row heights.
  // Check the position of the clicked row as well as the raw scroll offset.
  const checkRosterScroll = async () => {
    const { UI, S, actor } = window.__fixture;
    const toggle = () => document.querySelector('.army-codex-icon').click();
    const settle = () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    const closeCard = () => document.querySelector('.codex-entity-scan .close-button').click();
    if (document.querySelector('.codex-entity-scan')) closeCard();
    UI.closePlayerArmyCodex();
    const army = Array.from({ length: 60 }, (_, i) => ({ ...structuredClone(actor), id: actor.id + i }));
    S.saveToLocalStorage('selectedArmyA', army);
    S.saveToLocalStorage('CodexMenuIndex', 1);
    toggle();
    await settle();
    const list = document.querySelector('.army-codex-list');
    const rows = list.querySelectorAll('.codex-entity-list');
    const results = [];
    const check = (ok, label) => { if (!ok) throw Error(label); results.push(label); };
    const click = async (index, shiftKey = false) => {
      rows[index].querySelector('img').dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey }));
      await settle();
      if (!list.isConnected || list.nextElementSibling) throw Error('Roster moved or was replaced');
    };
    const y = index => rows[index].offsetTop - list.scrollTop;
    const atEnd = () => list.scrollHeight - list.clientHeight - list.scrollTop <= 1;
    check(rows.length === 60 && list.scrollHeight > list.clientHeight, 'Long roster is scrollable');
    list.scrollTop = rows[38].offsetTop + 12;
    const initial = y(42);
    await click(42);
    check(Math.abs(y(42) - initial) <= 1 && rows[42].classList.contains('active'), 'Opening keeps the clicked row in place');
    list.scrollTop = rows[28].offsetTop + 24;
    const manual = list.scrollTop;
    await click(31);
    check(manual > 0 && list.scrollTop === manual, 'Switching cards respects the latest manual scroll');
    const comparison = y(33);
    await click(33, true);
    check(list.classList.contains('dual') && Math.abs(y(33) - comparison) <= 1, 'Comparison anchors the second row');
    const dual = list.scrollTop;
    await click(34, true);
    check(list.scrollTop === dual, 'Replacing a comparison keeps the scroll offset');
    await click(35);
    list.scrollTop = list.scrollHeight;
    await click(59);
    check(atEnd(), 'Last entity stays visible after switching cards');
    closeCard();
    await settle();
    check(atEnd(), 'Closing only the card keeps the end of the list visible');
    await click(58);
    check(atEnd(), 'Opening from the end of the full roster stays at the end');
    toggle();
    toggle();
    await settle();
    const reopened = document.querySelector('.army-codex-list');
    check(!list.isConnected && reopened.scrollTop === 0, 'Reopening the roster starts at the top even with a card open');
    return results;
  };
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    const results = await page.evaluate(checkRosterScroll);
    checks.push(...results.map(label => viewport.width + 'px ' + label));
  }
  assert.deepEqual(errors,[]);
  const report={fixture,results,checks,errors};
  await writeFile(resolve(output,'report.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify({timings:results.map(({mode,menu,syncMs,frameMs,counts})=>({mode,menu,syncMs,frameMs,counts})),checks:checks.length,errors},null,2));
}finally{await browser?.close();await new Promise(done=>server.close(done));}
