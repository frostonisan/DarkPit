import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readModuleGraph, findModuleCycles } from './verify-module-graph.mjs';

async function fixture(t, files) {
  const root = await mkdtemp(join(tmpdir(), 'darkpit-module-graph-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await Promise.all(Object.entries(files).map(([name, text]) => writeFile(join(root, name), text)));
  return root;
}

test('shared dependencies and repeated imports do not form a cycle', async t => {
  const root = await fixture(t, {
    'a.js': "import './b.js'; import './c.js'; import './d.js';",
    'b.js': "import './d.js';", 'c.js': "export * from './d.js';", 'd.js': 'export const value = 1;',
  });
  assert.deepEqual(findModuleCycles(await readModuleGraph(root)), []);
});

for (const [label, dependency] of [
  ['static imports', "import './a.js';"],
  ['reexports', "export * from './a.js';"],
  ['deferred imports', "export async function load() { return import('./a.js'); }"],
]) test(`cycles through ${label} are rejected`, async t => {
  const root = await fixture(t, { 'a.js': "import './b.js';", 'b.js': dependency });
  const cycles = findModuleCycles(await readModuleGraph(root));
  assert.equal(cycles.length, 1); assert.equal(cycles[0].length, 2);
});

test('self imports and writes to imported state are detected', async t => {
  const root = await fixture(t, { 'a.js': "import './a.js';" });
  assert.equal(findModuleCycles(await readModuleGraph(root))[0].length, 1);
  await writeFile(join(root, 'a.js'), "import { value } from './b.js'; value = 2;");
  await writeFile(join(root, 'b.js'), 'export let value = 1;');
  await assert.rejects(readModuleGraph(root), /Assignment to imported bindings/);
});
