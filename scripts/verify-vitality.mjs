import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { installEntityTestEnvironment } from './entity-test-environment.mjs';
await installEntityTestEnvironment();
const E = await import('../docs/js/entities/runtime.js');
const S = await import('../docs/js/entities/statSystem.js');
const U = await import('../docs/js/entities/progression.js');
const H = await import('../docs/js/ui/statistics/details.js');
const F = await import('../docs/js/data/helpers.js');
const P = globalThis.umbraProgression;
const options = { equippedItems: [], persistEquipment: false, skipReverseArchetype: true };
const make = (v, f = v, limit = 150, extra = {}) => {
  const e = { id: 987612, type: 'sbire', side: 'A', awakening: 3, level: 1, seuilUmbra: limit,
    attacks: ['autoAttack'], stuff: {}, stats: {}, baseStats: { HP: 1000, vitality: v, strength: f, ...extra } };
  E.recomputeEntityStats(e, options); return e;
};
let checks = 0;
const eq = (a, b, label) => { assert.ok(Number.isFinite(a) && Math.abs(a - b) < 1e-6, `${label}: ${a} != ${b}`); checks++; };
const ok = (a, label) => { assert.ok(a, label); checks++; };
const html = await readFile('docs/index-14.html', 'utf8');
const script = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes('window.umbraLab ='));
const sandbox = { window: {}, structuredClone, console, umbraProgression: P }; vm.createContext(sandbox); vm.runInContext(script, sandbox);
const Lab = sandbox.window.umbraLab;
for (const [v, f, limit, hp, rate] of [[1, 1, 150, 10, .01926312039060874], [30, 30, 150, 91, .7706721714836738],
  [150, 150, 150, 567, 5], [1500, 1500, 1500, 22875, 72.46879334257974]]) {
  const e = make(v, f, limit), row = S.getStatSystemResult(e, 'dayHpRegen');
  eq(e.stats.HP.max, 1000 + hp, 'Approved HP calibration'); eq(row.vitalityRegen.percent, rate, 'Approved regeneration calibration');
}
for (const limit of [150, 1500]) for (const v of [0, 1, 30, 149, 150, 151, 300, 1500])
for (const f of [0, 1, 150, 1500]) for (const [normal, plus] of [[0, 0], [3, 5], [0, 10], [100000, 100000], [-10, 0]]) {
  const e = make(v, f, limit, { HPPlus: plus, dayHpRegen: normal, dayHpRegenPlus: plus });
  const before = JSON.stringify(e), ui = H.calculateStatsDisplay('vitality', e);
  const lab = Lab.calculate({ ...Lab.initialState(), mode: 'maj', seuilUmbra: limit, limit, attributes: { strength: f }, umbras: { vitality: v },
    fixed: { HP: 1000, dayHpRegen: normal }, plus: { HP: plus, dayHpRegen: plus } });
  for (const [key, id] of [['HP', 'vitalityBonus'], ['dayHpRegen', 'HpRegenAmount']]) {
    const row = S.getStatSystemResult(e, key), model = S.buildStatSystemModel(row, e);
    const entry = ui.umbraPresentation.entries.find(entry => entry.id === id);
    const own = model.contributions.find(p => p.kind === 'umbra');
    eq(row.value, key === 'HP' ? e.stats.HP.max : e.stats.dayHpRegen, 'Engine total');
    if (normal >= 0) eq(lab.results[key].total, row.value, `Laboratory and engine agree ${key} ${v}/${f}/${limit}/${normal}/${plus}`);
    eq(entry.value, own.value, 'Card shows Umbra contribution'); eq(entry.total.value, row.value, 'Entity total in value helper');
    eq(model.contributions.reduce((sum, p) => sum + p.value, 0), row.value, 'No source counted twice');
    for (const part of model.contributions) eq(part.parts.reduce((sum, p) => sum + (p.operator === '−' ? -p.value : p.value), 0), part.value, 'Source arithmetic');
    assert.equal(row.state, v > 0 ? 'X' : plus > 0 ? '+' : 'normal'); checks++;
    assert.doesNotMatch(F.buildUmbraEntryExplanation(entry, ui, { admin: true }), /undefined|NaN/); checks++;
    if (!v) eq(own.value, 0, 'No Umbra contribution without Vitality');
  }
  ok(e.stats.dayHpRegen <= Math.floor(e.stats.HP.max * .99), '99% ceiling includes every source');
  assert.equal(JSON.stringify(e), before, 'Reads preserve entity');
  E.recomputeEntityStats(e, options); eq(e.stats.HP.max, JSON.parse(before).stats.HP.max, 'Repeated calculation does not accumulate HP');
  const copy = JSON.parse(JSON.stringify(e)); E.recomputeEntityStats(copy, options);
  eq(copy.stats.HP.max, e.stats.HP.max, 'HP reload'); eq(copy.stats.dayHpRegen, e.stats.dayHpRegen, 'Regeneration reload');
}
eq(S.calculateStatSources({ HP: 1000, strength: 150 }, 'HP').value, 1000, 'Normal HP ignores Force');
eq(S.calculateStatSources({ HP: 1000, HPPlus: 10, strength: 150 }, 'HP').value, 1085, 'HP+ has fixed Force ratio');
eq(S.calculateStatSources({ HP: 1000, dayHpRegen: 10, strength: 150 }, 'dayHpRegen').value, 10, 'Normal daily HP is autonomous');
ok(S.calculateStatSources({ HP: 1000, dayHpRegenPlus: 10, strength: 150 }, 'dayHpRegen').value > 10, 'Daily HP+ receives Force');
for (const [natural, external, crystal, expected] of [[160, 0, 0, 151], [150, 10, 0, 155], [150, 0, 10, 160]]) {
  eq(P.calculateStatPointLimit(natural, external, crystal, 150).value, expected, 'Natural/external/crystal overflow');
}
const e = make(149, 149), hp = e.stats.HP.max;
e.modifierStats.preview = { statLeveled: { vitality: 10, strength: 10 } };
U.ComputeStatPreview(e);
const preview = e.modifierStats.preview.total.HP.max;
ok(preview > hp, 'Preview crosses entity threshold');
eq(preview, S.getStatSystemResult(e, 'HP').value, 'Preview and live helper agree at threshold');
e.modifierStats.preview = {}; eq(S.getStatSystemResult(e, 'HP').value, hp, 'Cancelling preview restores original');
const cfg = P.vitality.hp, saved = cfg.ratios.attribute;
try { cfg.ratios.attribute *= 2; ok(S.getStatSystemResult(e, 'HP').value > hp, 'Configuration change is immediately visible'); }
finally { cfg.ratios.attribute = saved; }
console.log(`PASS Vitalité: ${checks} checks (HP, regeneration, sources, variants, thresholds, helpers, reload, preview, laboratory)`);
