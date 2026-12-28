import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInThisContext } from 'node:vm';

// Le laboratoire doit aussi fonctionner en file://. Exécuter le même modèle
// autonome que le navigateur sans charger son interface ni les images.
const html = readFileSync(new URL('../docs/index-17.html', import.meta.url), 'utf8');
const model = html.slice(html.indexOf('const clamp ='), html.indexOf('function drawWaters('));
const { expedition, landscapes, makeTerrain, pointOnTrail } = runInThisContext(
  '(() => { "use strict";' + model + '\nreturn {expedition, landscapes, makeTerrain, pointOnTrail}; })()'
);
let previous, bridges = 0, rivers = 0, stages = 0, trails = 0;
const seen = new Set(), styles = new Set();
const formations = { ranges: 0, rifts: 0, craters: 0, islands: 0, whirlpool: 0 };
let longRanges = 0, tallRanges = 0;
const variants = new Set();
const total = Number(process.env.INDEX17_MAPS || 12);
for (let run = 0; run < total; run++) {
  const seed = (1207 + Math.imul(run, 1244778)) >>> 0;
  const { world, nodes } = expedition(seed, previous);
  const label = world.template + ' / ' + seed;
  assert.notEqual(world.template, previous);
  seen.add(world.template);
  previous = world.template;
  const { h, biome, down, flow, cols, rows } = world;
  assert.equal(h.length, cols * rows);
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
    for (const key of [...Object.keys(formations), 'marks', 'distance']) {
      assert.deepEqual(copy[key], terrain[key], 'Gravure différente à graine constante ' + key);
    }
  }
  assert.deepEqual(h, heights, 'La gravure ne doit pas créer de terre sous les chemins');
  assert.deepEqual(biome, climates, 'Le décor local ne doit pas altérer le climat');
  const shore = ({ u, v }) => terrain.distance[Math.round((u - terrain.u0) * terrain.res)
    + terrain.cols * Math.round((v - terrain.v0) * terrain.res)];
  const reached = new Set([0]);
  for (const n of nodes) {
    assert.ok(shore(n) > 0, label + ' case dans l’eau ' + n.id);
    if (n.kind !== 'beacon' && [...n.links].some(id => reached.has(id))) reached.add(n.id);
  }
  assert.ok(reached.has(nodes.at(-1).id), label + ' progression sans balise impossible');
  styles.add(nodes.at(-1).links.size);
  assert.equal(terrain.trails.length * 2, nodes.reduce((sum, n) => sum + n.links.size, 0));
  const corridor = [];
  for (const trail of terrain.trails) {
    corridor.push(trail.a, trail.b);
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
    variants.add(fire ? 'magma' : 'abîme');
    if (arms.length > 1) variants.add('bifurcations');
    for (const arm of arms) assert.ok(path.includes(arm[0]), label + ' faille détachée');
    for (const p of [...path, ...arms.flat()]) {
      assert.ok(shore(p) > 0 && outside(p, .27), label + ' faille');
    }
  }
  for (const p of craters) {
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
assert.ok(bridges && rivers && styles.size > 1);
for (const key of ['ranges', 'rifts', 'craters', 'islands']) assert.ok(formations[key] >= total * .75, key);
assert.ok(formations.whirlpool > 0 && formations.whirlpool < total);
assert.ok(longRanges >= total / 2 && tallRanges >= total / 2, 'Les grands massifs sont devenus trop rares');
assert.equal(variants.size, 5);
console.log({ maps: total, styles: seen.size, stages, trails, bridges, rivers, formations, longRanges, tallRanges });
