// Outil de développement. Chrome décode uniquement les PNG nouveaux ou modifiés.
// Les empreintes restent dans la feuille produite. Aucune lecture de PNG en jeu.
import { createHash, randomUUID } from 'node:crypto';
import { readFile, readdir, writeFile, rename, unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { automaticHitbox, traceAlpha, simplifyContours, toClipPath, hitboxRule } from '../docs/js/debug/hitboxContours.js';

const start = '/* Début des hitbox générées par npm run hitboxes */';
const end = '/* Fin des hitbox générées */';
const digest = data => createHash('sha256').update(data).digest('hex').slice(0, 24);
const tool = digest((await readFile(new URL('../docs/js/debug/hitboxContours.js', import.meta.url), 'utf8')).replaceAll('\r\n', '\n'));
const automatic = { mode: 'auto' };
const className = /^[a-z][a-z0-9_-]*$/;
const percent = /^-?(?:\d+(?:\.\d+)?|\.\d+)%\s+-?(?:\d+(?:\.\d+)?|\.\d+)%$/;

function validate(setting) {
  const { mode, threshold, tolerance, minArea, clipPath } = setting;
  if (mode === 'auto' && Object.keys(setting).length === 1) return;
  if (mode === 'custom' && Object.keys(setting).length === 4
    && Number.isInteger(threshold) && threshold >= 1 && threshold <= 255
    && typeof tolerance === 'number' && Number.isInteger(tolerance * 4) && tolerance >= 0 && tolerance <= 6
    && Number.isInteger(minArea) && minArea >= 0 && minArea <= 250) return;
  if (mode === 'manual' && Object.keys(setting).length === 2 && typeof clipPath === 'string') {
    const points = /^polygon\((?:evenodd,\s*)?(.+)\)$/.exec(clipPath)?.[1].split(',');
    if (points?.length >= 3 && points.every(pair => percent.test(pair.trim()))) return;
  }
  throw new Error('Réglage invalide. Choisir auto, custom avec trois paramètres, ou manual avec un polygon en %.');
}

async function replaceFile(path, text, original) {
  if (text === original) return;
  const temp = path + '.' + randomUUID() + '.tmp';
  await writeFile(temp, text, { flag: 'wx' });
  try {
    if (await readFile(path, 'utf8') !== original) throw new Error('Modification simultanée de ' + path);
    await rename(temp, path);
  } finally {
    await unlink(temp).catch(() => {});
  }
}

async function decode(page, png) {
  const { width, height, bytes } = await page.evaluate(async data => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + data;
    await image.decode();
    const { naturalWidth: width, naturalHeight: height } = image;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    const rgba = ctx.getImageData(0, 0, width, height).data;
    const alpha = new Uint8Array(width * height);
    for (let i = 0; i < alpha.length; i++) alpha[i] = rgba[i * 4 + 3];
    let binary = '';
    for (let i = 0; i < alpha.length; i += 8192) binary += String.fromCharCode(...alpha.subarray(i, i + 8192));
    return { width, height, bytes: btoa(binary) };
  }, png.toString('base64'));
  return { width, height, alpha: Buffer.from(bytes, 'base64') };
}

export async function buildHitboxes({ root = resolve('docs'), check = false, change } = {}) {
  const cssPath = resolve(root, 'css/monstre-hitbox.css');
  const settingsPath = resolve(root, 'js/debug/hitboxSettings.json');
  const entities = resolve(root, 'media/entites');
  const css = await readFile(cssPath, 'utf8');
  const raw = await readFile(settingsPath, 'utf8');
  const settings = JSON.parse(raw);
  if (!settings || Array.isArray(settings) || typeof settings !== 'object') throw new Error('Fichier de réglages invalide');
  const keys = [];
  for (const entry of await readdir(entities, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === '_commun') continue;
    const folder = resolve(entities, entry.name);
    if (!(await readdir(folder)).includes('sprite.png')) continue;
    if (!className.test(entry.name)) throw new Error('Classe de sprite invalide : ' + entry.name);
    keys.push(entry.name);
  }
  if (!keys.length) throw new Error('Aucun sprite.png trouvé');
  if (change) {
    const { key, setting, previous } = change;
    if (!keys.includes(key)) throw new Error('Créature inconnue');
    if (JSON.stringify(settings[key] ?? automatic) !== JSON.stringify(previous)) {
      throw new Error('Réglage déjà modifié, recharge l’atelier.');
    }
    validate(setting);
    if (setting.mode === 'auto') delete settings[key];
    else settings[key] = setting;
  }
  for (const [key, setting] of Object.entries(settings)) {
    if (!keys.includes(key)) throw new Error('Réglage sans sprite : ' + key);
    validate(setting);
  }
  const parts = css.split(start);
  const rest = parts[1]?.split(end);
  if (parts.length !== 2 || rest?.length !== 2) throw new Error('Délimiteurs de hitbox absents ou ambigus');
  const previousRules = new Map();
  for (const line of rest[0].trim().split(/\r?\n/).filter(Boolean)) {
    const match = /^\/\* ([a-f0-9]{24}) ([a-f0-9]{24}) \*\/ (\.sprite\.hb\.([a-z0-9_-]+)::after .+)$/.exec(line);
    if (!match || digest(match[3]) !== match[2] || previousRules.has(match[4])) {
      throw new Error('Modification manuelle du bloc généré. Conserver le tracé en mode manual dans hitboxSettings.json avant régénération.');
    }
    previousRules.set(match[4], { stamp: match[1], line });
  }
  const rules = [], changed = [];
  let browser, page;
  try {
    for (const key of keys.sort()) {
      const setting = settings[key] ?? automatic;
      const png = await readFile(resolve(entities, key, 'sprite.png'));
      const stamp = digest(JSON.stringify([key, tool, digest(png), setting]));
      const cached = previousRules.get(key);
      previousRules.delete(key);
      if (cached?.stamp === stamp) {
        rules.push(cached.line);
        continue;
      }
      changed.push(key);
      if (check) continue;
      let shape = setting.clipPath;
      if (setting.mode !== 'manual') {
        if (!browser) {
          browser = await chromium.launch({ channel: 'chrome', headless: true }).catch(() => chromium.launch({ headless: true }));
          page = await browser.newPage();
        }
        try {
          const { alpha, width, height } = await decode(page, png);
          const paths = setting.mode === 'auto' ? automaticHitbox(alpha, width, height).paths
            : simplifyContours(traceAlpha(alpha, width, height, setting.threshold), setting.tolerance, setting.minArea);
          if (!paths.length) throw new Error('zone vide');
          shape = toClipPath(paths, width, height);
        } catch (error) {
          throw new Error(key + ' : ' + error.message);
        }
      }
      const rule = hitboxRule(key, shape);
      rules.push('/* ' + stamp + ' ' + digest(rule) + ' */ ' + rule);
    }
  } finally {
    await browser?.close();
  }
  changed.push(...previousRules.keys());
  const eol = css.includes('\r\n') ? '\r\n' : '\n';
  const next = parts[0] + [start, ...rules, end].join(eol) + rest[1];
  if (check && (changed.length || next !== css)) {
    throw new Error('Hitbox à régénérer (' + changed.join(', ') + '). Lancer npm run hitboxes.');
  }
  if (!check) {
    if (await readFile(settingsPath, 'utf8') !== raw) throw new Error('Réglages modifiés en cours de génération');
    const updated = change ? JSON.stringify(settings, null, 2) + '\n' : raw;
    await replaceFile(settingsPath, updated, raw);
    try {
      await replaceFile(cssPath, next, css);
    } catch (error) {
      await replaceFile(settingsPath, raw, updated);
      throw error;
    }
  }
  return { count: keys.length, changed };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  const result = await buildHitboxes({ check });
  console.log(result.count + ' hitbox à jour. ' + (result.changed.length ? result.changed.join(', ') : 'Aucune modification.'));
}
