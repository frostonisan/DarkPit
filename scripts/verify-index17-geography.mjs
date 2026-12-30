import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { runInThisContext } from 'node:vm';

// Le laboratoire doit aussi fonctionner en file://. Exécuter le même modèle
// autonome que le navigateur sans charger son interface ni les images.
const {locationNest, mapSettings, siteAtlas, createGeography} = runInThisContext(
  "(() => {"+ ["locationNest","mapSettings","geography"].map(name =>
    readFileSync(new URL("../docs/js/worldmap/"+name+".js", import.meta.url), "utf8")).join("\n") +
  "\nreturn {locationNest,mapSettings,siteAtlas,createGeography}; })()");
function loadModel(configure) {
  const regions = locationNest(), settings = mapSettings();
  configure?.(regions, settings);
  return createGeography(() => regions, () => settings, siteAtlas);
}
const { expedition, landscapes, makeTerrain, pointOnTrail, riverBanks, floorType, regions, settings, permission } = loadModel();

// Une coupe de vallée à pente et pluie contrôlées. L'écotone doit occuper
// plusieurs cellules contiguës, s'adapter à la météo et s'arrêter à la mer.
{
  const { climateBelts, belt } = loadModel();
  const cols=20,rows=9,size=cols*rows,at=x=>4*cols+x;
  const x=Array.from({length:size},(_,i)=>i%cols),y=x.map((_,i)=>Math.floor(i/cols));
  const links=x.map((_,i)=>[i-1,i+1,i-cols,i+cols].filter(j=>j>=0 && j<size && Math.abs(x[i]-x[j])<=1));
  const world={cols,rows,scale:6,ox:0,oy:0,x,y,links,h:new Uint8Array(size).fill(28),
    flow:new Float32Array(size),temp:new Float32Array(size).fill(14),prec:new Float32Array(size).fill(.25)};
  function cross(right=8,channel=false) {
    const soil=Uint8Array.from(x,c=>c<10 ? 9:channel && c===10 ? 0:right);
    return climateBelts(world,[],soil,new Float32Array(size),()=>0);
  }
  const dry=cross();
  assert.deepEqual([...dry.slice(at(8),at(12))],[belt.tundra,belt.tundra,belt.steppe,belt.steppe]);
  assert.equal(dry[at(0)]+dry[at(19)],0, 'Le climat a envahi toute la vallée');
  assert.ok(!cross(8,true).some(Boolean), 'Propagation des climats à travers un détroit');
  world.h.fill(80);
  assert.equal(cross()[at(9)],belt.scree, 'Col sans pierrier');
  world.h.fill(28);
  world.temp.fill(-2);
  assert.equal(cross(5)[at(10)],belt.tundra, 'Gel sans toundra');
  world.temp.fill(12);
  world.prec.fill(.9);
  assert.equal(cross(5)[at(10)],belt.fen, 'Précipitations sans prairie humide');
  assert.equal(cross(10)[at(9)],belt.basalt, 'Glacier au contact de la lave sans roche');
  assert.throws(()=>loadModel((_,s)=>{s.climat.noyau=-1;}),/climat/);
}

const places = regions.flatMap(biome => biome.points);
assert.ok(places.length >= 66);
assert.equal(places.length, siteAtlas.count);
assert.equal(new Set(places.map(p => p.key)).size, places.length, 'Identifiant de lieu en double');
assert.equal(new Set(places.map(p => p.tile)).size, places.length, 'Gravure de lieu en double');
// Le même atlas sert à toutes les tailles de lieux. Le décor des quartiers
// doit rester indépendant de cette planche de 9 × 8 cases de 384 pixels.
// Le jeu et le laboratoire en file:// partagent les mêmes médias.
const media = new URL('../docs/media/worldmap/', import.meta.url);
const artwork = readFileSync(new URL('../docs/js/worldmap/atlas.js', import.meta.url), 'utf8');
const sheets = new Set([siteAtlas.file, ...Array.from(artwork.matchAll(/['"]([a-z-]+\.(?:png|jpg))['"]/g), m=>m[1])]);
assert.deepEqual([...sheets].sort(),readdirSync(media).filter(f=>/\.(?:png|jpg)$/.test(f)).sort(),
  'Planche de carte manquante ou inutilisée');
const atlas = readFileSync(new URL(siteAtlas.file, media));
assert.equal(atlas.readUInt32BE(16), siteAtlas.cols * 384);
assert.equal(atlas.readUInt32BE(20), siteAtlas.rows * 384);
// Le PNG optimisé conserve son détourage via la transparence de la palette.
function transparentAtlas(png) {
  if (png[25]===6) return true; // RGBA
  if (png[25]!==3) return false;
  for (let offset=8; offset+12<=png.length; ) {
    const size=png.readUInt32BE(offset);
    const type=png.toString('ascii',offset+4,offset+8);
    if (type==='IDAT') break;
    if (type==='tRNS') return png.subarray(offset+8,offset+8+size).includes(0);
    offset+=size+12;
  }
  return false;
}
assert.ok(transparentAtlas(atlas), 'Le fond de la planche des lieux doit rester transparent');
const firstTiles = [0,1,9,17,22,27,35,40,45,49,53,57,61,66];
for (const [rank,{points}] of regions.entries()) {
  for (const {tile} of points) {
    assert.ok(Number.isInteger(tile) && tile < siteAtlas.count);
    if (tile < 66) assert.ok(tile >= firstTiles[rank] && tile < firstTiles[rank + 1], 'Gravure hors biome');
  }
}
assert.equal(regions[3].points.find(p => p.key === 'tour-de-garde').tile, 17);
assert.equal(regions[3].points.find(p => p.key === 'forteresse').tile, 19);
assert.ok(regions[7].points.some(p => p.key === 'cabane-sorciere'));
assert.deepEqual(regions.filter(r => r.poids?.lieu).map(r => r.classe), ['village', 'prison', 'grotte']);
assert.equal(regions[7].hotes.forest, 'zone');
assert.equal(regions[7].hotes.marecage, 'zone');
assert.equal(regions[7].hotes.desert, undefined);
assert.equal(regions[8].hotes.lande, 'moyenne');

// Changer seulement les fiches et les paramètres, à graine et territoire fixes.
// Ces essais utilisent les mêmes fabriques de données que la page.
{
  const seed = 2068714938;
  const {nodes} = expedition(seed);
  assert.deepEqual(expedition(seed).nodes, nodes, 'Tirage de lieux non reproductible');
  const simple = loadModel((catalog, options) => {
    options.repartition.lieu = options.repartition.zone = 0;
    options.maxCases = 35;
    catalog.find(r => r.classe === 'prison').active = false;
    catalog[0].points[0].combat = 'village';
    catalog[0].points[0].title = 'Repos des voyageurs';
  });
  const small = simple.expedition(seed).nodes;
  assert.equal(small.length, 35);
  assert.ok(small.every(n => n.extent === 'region' && n.environment !== 3 && n.host !== 3));
  assert.equal(small[0].combat, 'village');
  assert.equal(small[0].place.title, 'Repos des voyageurs');
  assert.equal(nodes[0].place.title, 'Campement de départ');
  const custom = loadModel((catalog, options) => {
    options.lieu.bonus = [37, 37];
    options.lieu.maxParCarte = 1;
    options.zone.bonus = [13, 13];
    options.zone.min = 2;
    options.biome.min = 4;
    for (const r of catalog) if (!r.fixe) r.poids.lieu = r.classe === 'grotte' ? 1 : 0;
    catalog[4].points.find(p => p.key === 'treuil').lieu = false;
  });
  const customNodes = custom.expedition(seed).nodes;
  const solos = customNodes.filter(n => n.extent === 'solo');
  assert.equal(solos.length, 1);
  assert.equal(solos[0].place.key, 'grotte-isolee');
  assert.equal(solos[0].bonus, 37);
  const zones = customNodes.filter(n => n.extent === 'enclave');
  assert.ok(zones.length && zones.every(n => n.bonus === 13 && zones.some(m => m !== n && m.rank === n.rank)));
  assert.throws(() => loadModel(catalog => { catalog[7].hotes.foretInconnue = 'libre'; }), /Hôte inconnu/);
  assert.throws(() => loadModel(catalog => { catalog[1].points[0].key = 'campement'; }), /répétée/);
}

// Un confluent en T, avec un exutoire décalé de quatre points par
// l'affinage du littoral. Le masque doit rejoindre la mer sans barrage.
{
  const cols = 64, rows = 40;
  const distance = Float32Array.from({ length: cols * rows }, (_, i) => 55.5 - i % cols);
  const coast = distance.slice();
  const junction = { u: 28, v: 23, flow: 42 };
  const rivers = [
    { line: [{ u: 5, v: 23, flow: 15 }, junction, { u: 52, v: 23, flow: 72, outlet: true }] },
    { line: [{ u: 28, v: 4, flow: 16 }, junction] }
  ];
  const grid = { cols, rows, res: 1, u0: 0, v0: 0, distance, rivers };
  const bank = riverBanks(grid);
  assert.deepEqual(distance, coast, 'Le lit a modifié la géographie de la campagne');
  assert.deepEqual(riverBanks({ ...grid, rivers: rivers.toReversed() }), bank, 'Confluent dépendant de l’ordre');
  for (let x = 5; x <= 56; x++) assert.ok(bank[x + 23 * cols] < 0, 'Embouchure fermée');
  for (let y = 4; y <= 23; y++) assert.ok(bank[28 + y * cols] < 0, 'Affluent interrompu');
  assert.ok(bank[5 + 24 * cols] > 0 && bank[48 + 24 * cols] < 0, 'Largeur constante de la source à la mer');
  assert.ok(bank[42 + 17 * cols] > 0 && bank[42 + 29 * cols] > 0, 'Berges absentes');
}
let previous, bridges = 0, rivers = 0, stages = 0, trails = 0;
let previousHeight, overlap = 0, archipelagos = 0;
function countIslands({ h, links }) {
  const visited = new Uint8Array(h.length);
  let islands = 0;
  for (let i = 0; i < h.length; i++) {
    if (visited[i] || h[i] < 20) continue;
    const queue = [i];
    visited[i] = 1;
    for (const cell of queue) for (const neighbor of links[cell]) {
      if (visited[neighbor] || h[neighbor] < 20) continue;
      visited[neighbor] = 1;
      queue.push(neighbor);
    }
    if (queue.length > 100) islands++;
  }
  return islands;
}
const seen = new Set(), styles = new Set();
const formations = { ranges: 0, rifts: 0, craters: 0, islands: 0, whirlpool: 0 };
let longRanges = 0, tallRanges = 0;
let glades = 0, woodlandTrails = 0, crossings = 0;
const scenery = new Set();
const districts = new Map([[2, [64, 71]], [3, [74, 75, 72, 82, 83]], [4, [80, 87]],
  [6, [88, 95, 120, 121, 122, 123]], [7, [88, 95]], [8, [76, 79]], [9, [116, 119]], [10, [112, 115, 58]]]);
const districtArt = new Set();
let localTrails = 0, decorated = 0;
let enclosedSites = 0;
function encloses(path, site) {
  let inside = false;
  for (const [j, a] of path.entries()) {
    const b = path.at(j - 1);
    if ((a.v > site.v) === (b.v > site.v)) continue;
    if (site.u < a.u + (site.v - a.v) * (b.u - a.u) / (b.v - a.v)) inside = !inside;
  }
  return inside;
}
const variants = new Set(), trips = new Set();
const zoneSizes = new Set(), soloTypes = new Set();
const counts = {region:0,enclave:0,solo:0};
// Les flèches d'accès ne sont pas des rencontres. Vérifier la taille
// avant le rendu et compter uniquement les cases appartenant au territoire.
let giant=false;
for (let seed=1;seed<=64;seed++) {
  const {nodes}=expedition(seed);
  const rooms=nodes.filter(n=>n.rank===4 && n.extent!=='solo');
  assert.ok(!rooms.length || rooms.length>=3, 'Grotte trop petite / '+seed);
  const galleries=new Set(rooms.slice(0,1));
  for (const n of galleries) for (const id of n.links) if (rooms.includes(nodes[id])) galleries.add(nodes[id]);
  assert.equal(galleries.size,rooms.length,'Galeries inaccessibles sans sortir / '+seed);
  for (const r of regions) {
    const sites=nodes.filter(n=>n.rank===r.serial && n.extent!=='solo');
    assert.ok(sites.length<=settings.biome.max);
    if (sites.length!==10) continue;
    const reached=new Set([sites[0]]);
    for (const n of reached) for (const id of n.links) if (sites.includes(nodes[id])) reached.add(nodes[id]);
    assert.equal(reached.size,10,'Territoire gigantesque morcelé / '+seed);
    giant=true;
  }
}
assert.ok(giant,'Aucun biome de dix cases');
let absent = 0, expanded = 0;
const total = Number(process.env.INDEX17_MAPS || 12);
for (let run = 0; run < total; run++) {
  const seed = (1207 + Math.imul(run, 1244778)) >>> 0;
  const { world, nodes } = expedition(seed, previous);
  const label = world.template + ' / ' + seed;
  assert.ok(nodes.length >= 35 && nodes.length <= settings.maxCases);
  assert.ok(nodes.filter(n => n.extent === 'solo').length <= settings.lieu.maxParCarte);
  assert.ok(new Set(nodes.filter(n => n.extent === 'enclave').map(n => n.rank)).size <= settings.zone.maxParCarte);
  assert.notEqual(world.template, previous);
  seen.add(world.template);
  previous = world.template;
  const { h, biome, down, flow, cols, rows } = world;
  assert.equal(h.length, cols * rows);
  // Mesurer le recouvrement des terres avant les îlots décoratifs, sur la
  // même grille. Changer les biomes ou le nom du modèle ne suffit pas.
  if (previousHeight) {
    let common = 0, union = 0;
    for (let i = 0; i < h.length; i++) {
      if (h[i] >= 20 && previousHeight[i] >= 20) common++;
      if (h[i] >= 20 || previousHeight[i] >= 20) union++;
    }
    overlap += common / union;
  }
  previousHeight = h;
  if (world.template === 'shattered' && countIslands(world) >= 3) archipelagos++;
  assert.ok(h.some(z => z < 20) && h.some(z => z > 30), label);
  assert.ok(new Set(biome).size >= 4, label);
  for (let i = 0; i < h.length; i++) {
    assert.equal(biome[i] === 0, h[i] < 20, label);
    if (!biome[i]) continue;
    assert.ok(world.links[i].includes(down[i]), label);
    // L'embouchure peut ne recevoir que son dernier affluent.
    assert.ok(biome[down[i]] ? flow[down[i]] > flow[i] : flow[down[i]] >= flow[i], label);
  }
  const heights = h.slice(), climates = biome.slice();
  const terrain = makeTerrain(nodes, world, seed);
  if (!run) {
    const copy = makeTerrain(nodes, world, seed);
    for (const key of [...Object.keys(formations), 'marks', 'distance', 'forest', 'soil', 'biome', 'surface', 'belts', 'tint', 'rivers', 'scenes', 'enclosures', 'floor', 'bridges']) {
      assert.deepEqual(copy[key], terrain[key], 'Gravure différente à graine constante ' + key);
    }
  }
  assert.deepEqual(h, heights, 'La gravure ne doit pas créer de terre sous les chemins');
  assert.deepEqual(biome, climates, 'Le décor local ne doit pas altérer le climat');
  assert.ok(terrain.surface.every((rank,i) => terrain.biome[i] ? rank < regions.length : rank === 255),
    label + ' matériau inconnu ou terrain peint en mer');
  for (let i=0;i<h.length;i++) {
    if (terrain.belts[i]) {
      assert.ok(h[i]>=20 && terrain.surface[i]===1 && !terrain.influence[i], label+' écotone hors terrain libre');
    }
    if (terrain.surface[i]!==9) continue;
    for (const j of world.links[i]) {
      if (Math.abs(j-i)!==1 && Math.abs(j-i)!==cols && h[i-i%cols+j%cols]<20 && h[j-j%cols+i%cols]<20) continue;
      assert.ok(![6,7,8,10].includes(terrain.surface[j]), label+' contact direct du glacier avec le biome '+terrain.surface[j]);
    }
  }
  const shore = ({ u, v }) => terrain.distance[Math.round((u - terrain.u0) * terrain.res)
    + terrain.cols * Math.round((v - terrain.v0) * terrain.res)];
  const banks = riverBanks(terrain);
  assert.deepEqual(terrain.bank, banks, label + ' lit des ponts différent du lit gravé');
  for (const { line } of terrain.rivers) {
    for (const p of line.slice(1)) {
      if (p.outlet) continue; // La côte affinée peut décaler l'embouchure.
      const i = Math.round((p.u - terrain.u0) * terrain.res) + terrain.cols * Math.round((p.v - terrain.v0) * terrain.res);
      assert.ok(banks[i] < 0, label + ' lit interrompu en amont');
    }
  }
  const main = nodes.filter(n => n.extent !== 'solo');
  const boss = main.find(n => n.kind === 'boss');
  const reached = new Set([0]);
  const ranks = new Map();
  for (const n of nodes) {
    assert.ok(shore(n) > 0, label + ' case dans l’eau ' + n.id);
    assert.ok([...n.links].every(j => nodes[j].links.has(n.id)), label + ' liaison à sens unique');
    if (n.kind !== 'beacon' && n.extent !== 'solo' && [...n.links].some(id => reached.has(id))) reached.add(n.id);
    if (!n.rank || n === boss) continue;
    counts[n.extent]++;
    assert.equal(n.level, n.host * (100 + n.bonus) / 100);
    const cell = Math.round(n.u * world.scale + world.ox) + cols * Math.round(n.v * world.scale + world.oy);
    assert.equal(terrain.belts[cell],0,label+' écotone sur un lieu '+n.place.key);
    assert.equal(terrain.surface[cell], n.extent === 'solo' ? n.host : n.rank,
      label + ' sol incohérent sous ' + n.place.key);
    if (n.extent === 'solo') {
      trips.add(n.trip);
      soloTypes.add(n.environment);
      assert.ok([2,3,4].includes(n.environment), label + ' famille interdite en solitaire');
      assert.equal(n.place.lieu, true, label + ' gravure interdite en solitaire');
      assert.ok(permission(regions[n.environment],n.host,'lieu',[n],world));
      assert.ok(n.depth<=settings.lieu.profondeur);
      assert.equal(n.rank, n.host);
      assert.notEqual(n.environment, n.host);
      assert.equal(terrain.biome[cell], n.host, label + ' le solitaire a changé le sol');
      assert.ok(n.bonus >= 20 && n.bonus <= 50);
      const neighbors = [...n.links].map(i => nodes[i]);
      assert.ok(neighbors.some(a => a.rank === n.host && a.step === n.step - 1));
      if (n.trip === 'Raccourci') assert.ok(neighbors.some(b => b.step >= n.step + 2 && b !== boss));
      if (n.trip === 'Découverte') assert.ok(neighbors.some(b => b.extent === 'solo'));
      continue;
    }
    assert.equal(n.environment, n.rank);
    assert.notEqual(n.place.key, 'grotte-isolee', label + ' entrée isolée au milieu de la grotte');
    if (!ranks.has(n.rank)) ranks.set(n.rank, []);
    ranks.get(n.rank).push(n);
    if (n.extent === 'enclave') {
      assert.notEqual(n.host, n.rank);
      assert.equal(terrain.biome[cell], n.rank, label + ' enclave sans son propre sol');
      assert.ok(terrain.influence[cell] > 0, label + ' enclave sans texture');
      assert.ok(n.bonus >= 10 && n.bonus <= 30);
      assert.ok(main.some(a => a.rank === n.host && a.extent === 'region'));
    } else {
      assert.equal(n.bonus, 0);
      assert.equal(n.host, n.rank);
    }
  }
  if (ranks.size < 11) absent++;
  for (const sites of ranks.values()) {
    if (sites.length > 4) expanded++;
    const first = sites[0];
    assert.ok(sites.every(n => n.extent === first.extent && n.level === first.level));
    if (first.extent === 'enclave') {
      zoneSizes.add(sites.length);
      assert.ok(sites.length >= settings.zone.min && sites.length <= settings.zone.max);
      assert.ok(permission(regions[first.rank],first.host,'zone',sites,world));
      const adjacent = new Set([first]);
      for (const a of adjacent) for (const id of a.links) if (sites.includes(nodes[id])) adjacent.add(nodes[id]);
      assert.equal(adjacent.size, sites.length, label + ' enclave dispersée');
    } else assert.ok(sites.length >= 3 && sites.length <= settings.biome.max);
  }
  assert.ok(reached.has(boss.id), label + ' progression sans balise ou sans excursion impossible');
  styles.add(boss.links.size);
  assert.equal(terrain.trails.length * 2, nodes.reduce((sum, n) => sum + n.links.size, 0));
  const corridor = [];
  for (const trail of terrain.trails) {
    corridor.push(trail.a, trail.b);
    const spans = terrain.bridges.filter(b => b.trail === trail);
    for (const [i, span] of spans.entries()) {
      assert.ok(span.from >= 0 && span.to <= 1 && span.from < span.to, label + ' pont hors du chemin');
      if (i) assert.ok(spans[i-1].to < span.from, label + ' tabliers superposés');
    }
    // Sonder également les affluents étroits entre les anciens jalons côtiers.
    for (let k = 1; k < 160; k++) {
      const t = k/160, { u, v } = pointOnTrail(trail, t);
      const x = (u - terrain.u0)*terrain.res, y = (v - terrain.v0)*terrain.res;
      const i = Math.floor(y)*terrain.cols + Math.floor(x);
      if ([i, i+1, i+terrain.cols, i+terrain.cols+1].every(j => banks[j] < 0)) {
        assert.ok(spans.some(span => span.from <= t && t <= span.to), label + ' rivière sans pont');
      }
    }
    for (let k = 1; k < 40; k++) {
      const t = k / 40;
      const p = pointOnTrail(trail, t);
      corridor.push(p);
      if (shore(p) > 0) continue;
      assert.ok(terrain.bridges.some(b => b.trail === trail && b.from <= t && t <= b.to),
        label + ' traversée sans pont');
    }
  }
  // Contrôler le masque dessiné et la distance au tracé courbe, y compris
  // sur les ponts. Le relief décoratif n'ajoute aucune étape de campagne.
  const outside = (p, radius) => !corridor.some(q => (q.u - p.u) ** 2 + (q.v - p.v) ** 2 < radius ** 2);
  const { rings, details, entrances } = terrain.enclosures;
  const peaks = terrain.marks.filter(p => p.id === 9 || p.id === 14).concat(terrain.scenes.filter(p => p.rank === 9));
  const onSlope = (p, margin) => peaks.some(m => (p.u - m.u) ** 2 + ((p.v - m.v) / 1.34) ** 2 < (.5 * m.width + margin) ** 2);
  for (const rank of [3, 4]) {
    const loops = rings.filter(r => r.rank === rank);
    const sites = nodes.filter(n => n.rank === rank);
    for (const p of sites) {
      assert.ok(loops.some(r => encloses(r.path, p)), label + ' case ou repère hors enceinte ' + rank);
      enclosedSites++;
    }
    for (const { path } of loops) {
      assert.ok(path.filter(p => !p.open).length > path.length / 2, label + ' enceinte fragmentée');
      for (const [j, p] of path.entries()) {
        const q = path.at(j - 1);
        assert.ok(Math.hypot(p.u - q.u, p.v - q.v) < .069, label + ' rupture du contour');
        if (!p.open) assert.ok(shore(p) > 0 && outside(p, .075), label + ' rempart sur un passage');
        if (!p.open) assert.ok(!onSlope(p, .09), label + ' enceinte sur un versant');
      }
    }
  }
  if (ranks.has(3)) assert.ok(details.some(p => p.id >= 96 && p.id < 100), label + ' tours absentes');
  if (ranks.has(4)) assert.ok(details.some(p => p.id === 80 || p.id === 81), label + ' stalagmites absentes');
  assert.ok(details.every(p => p.id < 104), label + ' stalactite suspendue');
  assert.ok(details.every(p => !onSlope(p, p.width * .7)), label + ' tour ou stalagmite sur un sommet');
  assert.ok(!terrain.marks.some(m => m.layer || [0, 1, 2, 3, 4, 10, 11, 12].includes(m.id)),
    label + ' lieu de campagne ou bouche isolée');
  assert.equal(new Set(nodes.map(n => n.place.key)).size, nodes.length, label + ' lieu en double');
  for (const { environment: rank, place, combat } of nodes) {
    assert.equal(combat, place.combat ?? regions[rank].classe);
    assert.ok(regions[rank].points.includes(place) || regions[rank].extensions?.includes(place), label + ' lieu hors biome');
  }
  for (const p of entrances) {
    assert.ok(p.id === 4 && shore(p) > 0 && !outside(p, .072), label + ' entrée hors piste');
    assert.ok(rings.some(r => r.rank === 4 && r.path.some(q => q.open && Math.hypot(p.u-q.u,p.v-q.v) < .17)),
      label + ' entrée hors de la paroi');
  }
  for (const trail of terrain.trails) {
    if ((trail.a.rank === 4) === (trail.b.rank === 4)) continue;
    const points = Array.from({ length: 101 }, (_, k) => pointOnTrail(trail, k / 100));
    assert.ok(entrances.some(d => points.some(p => Math.hypot(p.u-d.u,p.v-d.v) < .245)), label + ' passage sans grotte');
  }
  const floorAt = ({ u, v }) => terrain.floor[Math.round((u - terrain.u0) * terrain.res)
    + terrain.cols * Math.round((v - terrain.v0) * terrain.res)];
  if (ranks.has(10)) assert.ok(terrain.floor.includes(floorType.lava), label + ' lave absente');
  assert.ok(terrain.floor.every(m => m <= floorType.lava), label + ' ancienne texture incandescente');
  for (const n of nodes) {
    if (n.rank === 10) assert.equal(floorAt(n), floorType.rock, label + ' case sans îlot');
    else assert.equal(floorAt(n), floorType.ground, label + ' case dans une dépression');
  }
  for (const [rank, [low, high, ...other]] of districts) {
    const local = terrain.scenes.filter(p => p.rank === rank);
    if (!ranks.has(rank)) assert.equal(local.length, 0, label + ' quartier fantôme');
    else assert.ok(local.length >= 5, label + ' quartier trop clairsemé ' + rank);
    for (const p of local) {
      if (p.id < 64) scenery.add(p.id);
      else districtArt.add(p.id);
      assert.ok((p.id >= low && p.id <= high) || other.includes(p.id), label + ' motif hors biome');
      assert.ok(shore(p) >= p.width * terrain.res / 2 && outside(p, p.width * .4),
        label + ' décor sur un chemin ou en mer ' + p.id);
    }
    for (const trail of terrain.trails) {
      if (trail.a.rank !== rank || trail.b.rank !== rank) continue;
      const mid = pointOnTrail(trail, .5);
      localTrails++;
      if (local.some(p => (p.u - mid.u) ** 2 + (p.v - mid.v) ** 2 < .88 ** 2)) decorated++;
    }
  }
  const { forest, soil } = terrain;
  assert.ok(forest.trees.some(p => p.rank === 5), label + ' forêt sombre absente');
  const heath = forest.trees.filter(p => p.rank === 1);
  assert.ok(heath.length > 5 && heath.every(p => p.id >= 32 && p.id < 40), label + ' pinède absente');
  assert.equal(soil.length, terrain.distance.length);
  let dark = 0, light = 0;
  for (let i = 0; i < soil.length; i++) {
    if (!soil[i]) continue;
    if (terrain.distance[i] < 0) assert.fail(label + ' texture de sol en mer');
    if (soil[i] < -7) dark++;
    if (soil[i] > 7) light++;
  }
  assert.ok(dark && light, label + ' lavis uniforme');
  for (const p of terrain.marks.filter(p => p.id >= 48)) {
    assert.ok(p.id < 59 && shore(p) >= .49 * p.width * terrain.res && outside(p, p.width * .39),
      label + ' lieu isolé, motif hors terrain ou sur la route ' + p.id);
    scenery.add(p.id);
  }
  assert.ok(forest.trees.length > 100 && forest.glades.length > 0 && forest.glades.length <= 5, label);
  for (const p of forest.trees) {
    assert.ok(p.id >= 32 && p.id < 48 && shore(p) >= .49 * p.width * terrain.res
      && outside(p, p.width * .4), label + ' arbre sur une route ou dans l’eau');
  }
  let enclosed = 0;
  for (const g of forest.glades) {
    const sectors = new Set();
    assert.ok(shore(g) > 0, label + ' clairière dans l’eau');
    for (const p of forest.trees) {
      const x = p.u - g.u, y = p.v - g.v, d = Math.hypot(x, y);
      assert.ok(d > g.r * .56, label + ' arbre au centre du pré');
      if (d < g.r + 1.12) sectors.add(Math.floor(Math.atan2(y, x) * 4 / Math.PI));
    }
    if (sectors.size >= 6) enclosed++;
  }
  assert.ok(enclosed, label + ' aucune clairière entourée de bois');
  glades += forest.glades.length;
  for (const trail of terrain.trails) {
    const { a, b } = trail;
    // Zelen est contrôlé avec les marais. Vérifier la Forêt sombre, ses
    // accès et la pinède du départ jusqu'à la sortie de la Lande.
    if (a.rank !== 5 && b.rank !== 5 && !(a.rank <= 1 && b.rank === 1)) continue;
    woodlandTrails++;
    const mid = pointOnTrail(trail, .5);
    const sides = new Set();
    for (const tree of forest.trees) {
      const x = tree.u - mid.u, y = tree.v - mid.v;
      if (x * x + y * y < .77 ** 2) sides.add(x * (b.v - a.v) > y * (b.u - a.u));
    }
    if (sides.size === 2) crossings++;
  }
  const { ranges, rifts, craters, islands, whirlpool } = terrain;
  for (const key of Object.keys(formations)) {
    if (key === 'whirlpool' ? whirlpool : terrain[key].length) formations[key]++;
  }
  let longest = 0;
  for (const [index, range] of ranges.entries()) {
    // Les crêtes secondaires restent courtes. La chaîne principale peut
    // parcourir toute la grille, à raison d'un sommet au plus par tranche.
    const limit = index ? 15 : Math.ceil(Math.max(cols, rows) / (world.scale * .39));
    assert.ok(range.length >= 4 && range.length <= limit, label);
    let length = 0;
    for (const [k, p] of range.entries()) {
      assert.ok(p.width > 0 && p.width <= 3.26 && p.summitAspect > 0, label + ' dimension du sommet');
      assert.ok(shore(p) > 0 && outside(p, Math.max(.33, p.width * .52 + .06)), label + ' versant');
      if (!k) continue;
      const step = Math.hypot(p.u - range[k - 1].u, p.v - range[k - 1].v);
      assert.ok(step > 0 && step < 1.82, label + ' rupture de crête');
      length += step;
    }
    longest = Math.max(longest, length);
  }
  // L'ancien tracé plafonnait à 14 intervalles de 0,63 et 1,79 de largeur.
  if (longest > 9) longRanges++;
  if (ranges.some(range => range.some(p => p.width > 2))) tallRanges++;
  for (const { path, arms, fire } of rifts) {
    const floor = floorAt(path[Math.floor(path.length / 2)]);
    assert.ok(fire ? floor >= floorType.lava : floor === floorType.chasm, label + ' faille sans relief');
    variants.add(fire ? 'magma' : 'abîme');
    if (arms.length > 1) variants.add('bifurcations');
    for (const arm of arms) assert.ok(path.includes(arm[0]), label + ' faille détachée');
    for (const p of [...path, ...arms.flat()]) {
      assert.ok(shore(p) > 0 && outside(p, .27), label + ' faille');
    }
  }
  for (const p of craters) {
    assert.equal(floorAt(p), p.wet ? floorType.lake : floorType.crater, label + ' cratère sans relief');
    variants.add(p.wet ? 'lac' : 'impact');
    assert.ok(shore(p) > 0 && outside(p, p.r), label + ' cratère');
  }
  for (const group of islands) {
    assert.ok(group.length >= 4 && group.length <= 14, label);
    for (const p of group) {
      assert.ok(shore(p) > 0 && outside(p, p.r / world.scale + .31), label + ' îlot');
      assert.ok(h[Math.round(p.x) + cols * Math.round(p.y)] < 20, label + ' îlot sur la terre ferme');
    }
  }
  if (whirlpool) assert.ok(shore(whirlpool) < 0 && outside(whirlpool, whirlpool.r), label + ' tourbillon');
  stages += nodes.length;
  bridges += terrain.bridges.length;
  rivers += terrain.rivers.length;
  trails += terrain.trails.length;
}
assert.equal(seen.size, Object.keys(landscapes).length);
const meanOverlap = overlap / (total - 1);
assert.ok(meanOverlap < .52, 'Silhouettes trop semblables, recouvrement moyen ' + meanOverlap);
assert.ok(archipelagos, 'Les Terres brisées ne forment plus de grandes îles distinctes');
assert.ok(bridges && rivers && styles.size > 1);
for (const key of ['ranges', 'rifts', 'craters', 'islands']) assert.ok(formations[key] >= total * .75, key);
assert.ok(formations.whirlpool > 0 && formations.whirlpool < total);
assert.ok(longRanges >= total / 2 && tallRanges >= total / 2, 'Les grands massifs sont devenus trop rares');
assert.equal(variants.size, 5);
assert.equal(scenery.size, 11, 'Motifs naturels manquants');
assert.equal(districtArt.size, 42, 'Motifs de biome manquants');
assert.ok(!districtArt.has(84), 'Grotte de la source réutilisée comme décor');
assert.equal(trips.size, 3);
assert.deepEqual([...soloTypes].sort(), [2,3,4]);
assert.deepEqual([...zoneSizes].sort(), [1,2,3]);
assert.ok(absent && expanded);
const playable = counts.region + counts.enclave + counts.solo;
assert.ok(counts.region / playable > .58 && counts.region / playable < .82);
assert.ok(counts.enclave / playable > .10 && counts.enclave / playable < .30);
assert.ok(counts.solo / playable > .055 && counts.solo / playable < .16);
assert.ok(decorated > .95 * localTrails, 'Trop de chemins sans décor entre deux cases du même biome');
assert.ok(crossings > .8 * woodlandTrails, 'Trop de chemins forestiers sans arbres des deux côtés');
console.log({ maps: total, counts, absent, expanded, styles: seen.size, meanOverlap, archipelagos, stages, trails, bridges, rivers, formations, longRanges, tallRanges,
  scenery: scenery.size, glades, woodlandTrails, crossings, districtArt: districtArt.size, localTrails, decorated, enclosedSites });
