import { readFile, writeFile, readdir } from 'node:fs/promises';
import { STAT_SYSTEM_ORIGINS } from '../docs/js/data/statSources.js';
import { POWER_BAREME } from '../docs/js/data/powerBareme.js';

// Catalogue embarqué pour pouvoir ouvrir le laboratoire directement en file://.
const page = new URL('../docs/index-16.html', import.meta.url);
const icons = new Set(await readdir(new URL('media/assets/ui/', page)));
const names = { HP:'hp', intelligence:'intel', physicalDamage:'physical-damage', magicalDamage:'magic-damage',
  piercingDamage:'piercing-damage', hybridalDamage:'hybrid-damage', physicalResistance:'physic-resistance',
  magicalResistance:'magic-resistance', criticalChance:'crit-power', criticalDamage:'crit-damage' };
const { statistiques, umbras, niveaux, facteurs, types_objets, case_supplementaire } = POWER_BAREME;
const entries = [];
function add(key, tariff, category, parent = '', name = tariff.nom) {
  const base = key.replace(/Plus$/, '');
  const icon = [names[base], base, parent, 'attack-stats'].find(id => icons.has('picto-'+id+'.svg'));
  if (!icon || !name) throw Error(key);
  const fixed = tariff.special || !category
    ? [tariff.deblocage ?? 0, (key === 'weight' ? -1 : 1) * (tariff.valeur_par_point ?? 0)]
    : undefined;
  entries.push({key, name, category, level:tariff.niveau || 0, icon, parent, fixed});
}
for (const key of ['HP','strength','agility','intelligence','will']) add(key, statistiques[key], 0);
add('equipment', types_objets.equipement, 0, '', 'Socle d’équipement');
add('footprint', case_supplementaire, 0);
for (const [key, stat] of Object.entries(umbras)) add(key, stat, 1);
for (const [key, stat] of Object.entries(statistiques)) {
  if (entries.some(row => row.key === key)) continue;
  const parent = STAT_SYSTEM_ORIGINS[key.replace(/Plus$/, '')];
  add(key, stat, key.endsWith('Plus') ? 3 : 2, parent, key === 'speed' ? 'Vitesse (fréquence en %)' : stat.nom);
}
const catalogue = { entries, levels: niveaux, factors: [0, facteurs.umbra, facteurs.autonome, facteurs.plus] };
const html = await readFile(page, 'utf8');
const pattern = /(<script id="catalog" type="application\/json">)[\s\S]*?(<\/script>)/;
if (!pattern.test(html)) throw Error('Catalogue absent');
const json = JSON.stringify(catalogue).replaceAll('<','\\u003c');
const result = html.replace(pattern, (_, start, end) => start + json + end);
if (process.argv.includes('--check')) {
  if (html !== result) throw Error('Relancer node scripts/build-hidden-power.mjs');
} else await writeFile(page, result);
console.log(entries.length, 'propriétés');
