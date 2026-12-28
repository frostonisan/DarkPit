import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { copyFile, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { chromium } from 'playwright';
import { buildHitboxes } from './build-hitboxes.mjs';

// Le serveur n'écrit que dans cette copie. L'atelier est testé avec un PNG
// ajouté hors catalogue et avec les trois modes d'un véritable monstre.
await mkdir('outputs', { recursive: true });
const cwd = await mkdtemp(resolve('outputs/hitbox-build-'));
const root = resolve(cwd, 'docs');
for (const file of ['index-18.html', 'css/monstre-hitbox.css', 'js/data/entityNest.js',
  'js/data/adminAttacks.js', 'js/data/entityVisuals.js', 'js/debug/hitboxManual.json',
  'js/debug/hitboxContours.js', 'media/entites/domingo-lacte/sprite.png',
  'media/entites/domingo-lacte/portrait.jpg', 'media/typo/EBGaramond-Regular.ttf', 'media/assets/ui/favicon.png']) {
  await mkdir(dirname(resolve(root, file)), { recursive: true });
  await copyFile(resolve('docs', file), resolve(root, file));
}
const cssFile = resolve(root, 'css/monstre-hitbox.css');
const settingsFile = resolve(root, 'js/debug/hitboxSettings.json');
const read = () => readFile(cssFile, 'utf8');
await writeFile(settingsFile, '{}\n');
const extra = resolve(root, 'media/entites/essai-sprite/sprite.png');
await mkdir(dirname(extra));
await copyFile('docs/media/entites/alpha-poulet/sprite.png', extra);
await assert.rejects(buildHitboxes({ root, check: true }), /essai-sprite/);
const outside = (await read()).split('/* Début des hitbox')[0];
const server = spawn(process.execPath, [resolve('scripts/serve-docs.mjs'), '4201'], {
  cwd, windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'],
});
let browser;
try {
  const [line] = await once(server.stdout, 'data');
  const origin = new URL(String(line).trim()).origin;
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const open = async () => {
    await page.goto(origin + '/index-18.html');
    await page.waitForSelector('#apply:enabled');
  };
  const save = async mode => {
    await page.selectOption('#policy', mode);
    await page.click('#apply');
    await page.waitForFunction(() => document.querySelector('#message').textContent.startsWith('Enregistré'));
    assert.equal(await page.inputValue('#policy'), mode);
    await buildHitboxes({ root, check: true });
  };
  await open();
  const original = await read();
  assert.ok(original.startsWith(outside));
  assert.ok(original.includes('.sprite.hb.essai-sprite::after'));
  assert.ok(await page.locator('#creature option[value="essai-sprite"]').count());
  await page.selectOption('#creature', 'essai-sprite');
  await page.waitForSelector('#export:enabled');
  assert.match(await page.innerText('#size'), /\d+ × \d+ px/);
  await page.selectOption('#creature', 'domingo-lacte');
  await page.waitForSelector('#export:enabled');
  await page.locator('#alpha').press('End');
  await page.waitForSelector('#apply:enabled');
  await save('custom');
  await open();
  assert.equal(await page.inputValue('#alpha'), '255');
  assert.equal(await page.inputValue('#policy'), 'custom');
  assert.notEqual(await read(), original);

  await page.click('#manual');
  await save('manual');
  const locked = JSON.parse(await readFile(settingsFile, 'utf8'))['domingo-lacte'].clipPath;
  assert.ok((await read()).includes(locked));
  const sprite = resolve(root, 'media/entites/domingo-lacte/sprite.png');
  await copyFile('docs/media/entites/porc-bas-fond/sprite.png', sprite);
  await copyFile('docs/media/entites/vers-basique/sprite.png', extra);
  assert.deepEqual((await buildHitboxes({ root })).changed, ['domingo-lacte', 'essai-sprite']);
  assert.ok((await read()).includes(locked));
  assert.deepEqual((await buildHitboxes({ root })).changed, []);
  await open();
  assert.equal(await page.inputValue('#policy'), 'manual');
  page.once('dialog', dialog => dialog.accept());
  await save('auto');
  assert.deepEqual(JSON.parse(await readFile(settingsFile, 'utf8')), {});
  const final = await read();
  assert.ok(!final.includes(locked));
  const url = origin + '/js/debug/hitboxSettings.json';
  assert.equal((await fetch(url, { method: 'POST', headers: { origin: 'https://other.invalid',
    'Content-Type': 'application/json' }, body: '{}' })).status, 403);
  const invalid = { key: 'domingo-lacte', previous: { mode: 'auto' }, setting: {
    mode: 'manual', clipPath: 'polygon(1% 2%, 0% 3%, 2% 5%); display: none' } };
  await assert.rejects(buildHitboxes({ root, change: invalid }), /invalide/);
  assert.equal(await read(), final);
  await writeFile(cssFile, final.replace('polygon(evenodd,', 'polygon('));
  await assert.rejects(buildHitboxes({ root }), /Modification manuelle/);
  assert.deepEqual(errors, []);
  console.log('PASS ajout hors catalogue, réglages, verrou, mise à jour, contrôle des écritures.');
} finally {
  await browser?.close();
  server.kill();
}
