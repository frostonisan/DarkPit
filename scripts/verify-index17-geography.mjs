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
  for (const trail of terrain.trails) {
    for (let k = 1; k < 40; k++) {
      const t = k / 40;
      if (shore(pointOnTrail(trail, t)) > 0) continue;
      assert.ok(terrain.bridges.some(b => b.trail === trail && b.from <= t && t <= b.to),
        label + ' traversée sans pont');
    }
  }
  stages += nodes.length;
  bridges += terrain.bridges.length;
  rivers += terrain.rivers.length;
  trails += terrain.trails.length;
}
assert.equal(seen.size, Object.keys(landscapes).length);
assert.ok(bridges && rivers && styles.size > 1);
console.log({ maps: total, styles: seen.size, stages, trails, bridges, rivers });
